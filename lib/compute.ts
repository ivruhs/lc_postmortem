// lib/compute.ts
//
// Pure analytics over a complete contest leaderboard. No I/O, no side effects.
//
// LeetCode's ordering (replicated exactly):
//   1. higher score wins
//   2. ties broken by earlier finish, where
//      finish = last accepted submission + 5 min × wrong attempts on solved problems
//
// All "effective" times below include that penalty; "raw" times do not.

import { ContestDataset, ContestInfo, Participant, ProblemTags } from "../types";

export const PENALTY_SECONDS = 300;

// ─── Output types ────────────────────────────────────────────────────────────

export interface ProblemStat {
  index: number;
  questionId: string;
  title: string;
  titleSlug: string;
  credit: number;
  difficulty: string;
  tags: string[];
  solvers: number;
  solveRate: number; // % of all participants
  p25: number | null; // effective seconds
  median: number | null;
  p75: number | null;
  fastest: { username: string; seconds: number } | null; // raw AC time
  histogram: number[]; // AC count per bin of raw AC time
  isRankSeparator: boolean;
}

export interface ContestStats {
  slug: string;
  info: ContestInfo;
  totalParticipants: number;
  fetchedAt: number;
  binSeconds: number;
  problems: ProblemStat[];
  scoreDistribution: { score: number; count: number }[];
  akCount: number;
  zeroCount: number;
  medianScore: number;
}

export interface UserProblemResult {
  index: number;
  questionId: string;
  solved: boolean;
  rawTime: number | null; // seconds from start to AC
  effectiveTime: number | null; // raw + this problem's WA penalty
  fails: number;
  fasterThanPct: number | null; // % of this problem's solvers you beat
  vsMedian: number | null; // effective − median (negative = faster)
  verdict: "fast" | "typical" | "slow" | "unsolved";
}

export interface RootCause {
  kind: "unsolved" | "penalty" | "slow";
  questionIndex: number | null;
  label: string;
  detail: string;
  rankIfFixed: number;
  ranksLost: number;
}

export interface Insight {
  tone: "loss" | "win" | "neutral";
  text: string;
}

export interface WeaknessTag {
  tag: string;
  problems: number[]; // question indices
  severity: "dnf" | "slow";
}

export interface WhatIfModel {
  myScore: number;
  myRank: number;
  myRawLast: number; // raw seconds of last AC (0 if none)
  myPenalty: number; // seconds
  duration: number;
  /** For every score this user could reach by solving more: #participants strictly above it. */
  countAbove: Record<number, number>;
  /** …and the sorted effective finish seconds of everyone sitting exactly at it. */
  finishesAt: Record<number, number[]>;
}

export interface ContestAnalysis {
  stats: ContestStats;
  me: {
    username: string;
    rank: number;
    score: number;
    maxScore: number;
    solved: number;
    fails: number;
    finishSeconds: number | null; // effective
    rawFinishSeconds: number | null;
    topPercent: number; // rank / participants × 100
  };
  results: UserProblemResult[];
  trajectory: (number | null)[]; // rank at each minute; null before first AC
  events: { minute: number; questionIndex: number; rankAfter: number | null }[];
  cohort: {
    score: number;
    size: number;
    medianFinish: number | null;
    fasterThanPct: number;
    bestRank: number;
    worstRank: number;
  };
  rootCauses: RootCause[];
  insights: Insight[];
  weaknessTags: WeaknessTag[];
  whatIf: WhatIfModel;
  neighbors: { rank: number; username: string; score: number; finishSeconds: number | null }[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const quantile = (sorted: number[], q: number): number | null =>
  sorted.length === 0
    ? null
    : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];

/** Index of the first element ≥ x (sorted ascending). */
export function lowerBound(arr: ArrayLike<number>, x: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export const relFinish = (p: Participant, start: number): number | null =>
  p.score > 0 && p.finishTime > 0 ? p.finishTime - start : null;

interface CompactAC {
  q: number;
  raw: number;
  fails: number;
}

/** Per-participant accepted submissions as (question index, raw seconds, fails), sorted by time. */
function compactACs(p: Participant, qIndex: Map<string, number>, start: number): CompactAC[] {
  const out: CompactAC[] = [];
  for (const s of p.submissions) {
    if (s.status !== 10) continue;
    const q = qIndex.get(s.problemSlug);
    if (q === undefined) continue;
    out.push({ q, raw: s.timestamp - start, fails: s.failCount });
  }
  return out.sort((a, b) => a.raw - b.raw);
}

/** Index structure for O(log n) rank queries: (score, finish) → rank. */
export class RankIndex {
  private scores: number[]; // descending distinct scores
  private above = new Map<number, number>();
  private finishes = new Map<number, number[]>();

  constructor(participants: Participant[], start: number) {
    for (const p of participants) {
      const f = relFinish(p, start) ?? Number.MAX_SAFE_INTEGER;
      let arr = this.finishes.get(p.score);
      if (!arr) this.finishes.set(p.score, (arr = []));
      arr.push(f);
    }
    for (const arr of this.finishes.values()) arr.sort((a, b) => a - b);
    this.scores = [...this.finishes.keys()].sort((a, b) => b - a);
    let running = 0;
    for (const s of this.scores) {
      this.above.set(s, running);
      running += this.finishes.get(s)!.length;
    }
    this.total = running;
  }

  total: number;

  countAbove(score: number): number {
    const known = this.above.get(score);
    if (known !== undefined) return known;
    let n = 0;
    for (const s of this.scores) if (s > score) n += this.finishes.get(s)!.length;
    return n;
  }

  finishesAt(score: number): number[] {
    return this.finishes.get(score) ?? [];
  }

  /**
   * Rank a hypothetical (score, finish) against the field. `self` (the user's
   * actual standing) is excluded so a user is never ranked against themselves.
   */
  rankOf(score: number, finish: number, self?: { score: number; finish: number }): number {
    let beaters = this.countAbove(score) + lowerBound(this.finishesAt(score), finish);
    if (self) {
      const selfBeats =
        self.score > score || (self.score === score && self.finish < finish);
      if (selfBeats) beaters--;
    }
    return beaters + 1;
  }
}

// ─── Contest-level statistics (memoized per dataset) ─────────────────────────

interface Parsed {
  acs: CompactAC[][]; // aligned with ds.participants
  effSorted: number[][]; // per question, sorted effective solve seconds
}
const parsedCache = new WeakMap<ContestDataset, Parsed>();

function getParsed(ds: ContestDataset): Parsed {
  let parsed = parsedCache.get(ds);
  if (parsed) return parsed;
  const start = ds.contestInfo.startTime;
  const qIndex = new Map(ds.contestInfo.questions.map((q, i) => [q.questionId, i]));
  const acs = ds.participants.map((p) => compactACs(p, qIndex, start));
  const effSorted = ds.contestInfo.questions.map(() => [] as number[]);
  for (const list of acs) {
    for (const ac of list) effSorted[ac.q].push(ac.raw + ac.fails * PENALTY_SECONDS);
  }
  effSorted.forEach((a) => a.sort((x, y) => x - y));
  parsed = { acs, effSorted };
  parsedCache.set(ds, parsed);
  return parsed;
}

const statsCache = new WeakMap<ContestDataset, ContestStats>();
const rankIndexCache = new WeakMap<ContestDataset, RankIndex>();

export function getRankIndex(ds: ContestDataset): RankIndex {
  let idx = rankIndexCache.get(ds);
  if (!idx) {
    idx = new RankIndex(ds.participants, ds.contestInfo.startTime);
    rankIndexCache.set(ds, idx);
  }
  return idx;
}

// ─── Minute-by-minute standings (memoized per dataset) ───────────────────────
//
// Everyone's standing at minute m is folded into one sortable number:
//   key = −score × KEY_SCALE + effective finish
// so "strictly ahead" (higher score, or same score and earlier finish) is
// exactly "smaller key". Anyone's rank at minute m is then
//   1 + lowerBound(keys[m], theirKey)
// which never counts their own entry or an exact tie — the same definition as
// comparing against every other contestant one by one, at O(log n) a minute.

const KEY_SCALE = 1e7; // larger than any finish in seconds, penalties included
const standingKey = (score: number, finish: number) => -score * KEY_SCALE + finish;

const minuteKeysCache = new WeakMap<ContestDataset, Float64Array[]>();

function getMinuteKeys(ds: ContestDataset): Float64Array[] {
  const hit = minuteKeysCache.get(ds);
  if (hit) return hit;
  const minutes = Math.ceil((ds.contestInfo.duration || 5400) / 60);
  const credits = ds.contestInfo.questions.map((q) => q.credit);
  const buckets: number[][] = Array.from({ length: minutes + 1 }, () => []);
  for (const acs of getParsed(ds).acs) {
    if (acs.length === 0) continue;
    let i = 0;
    let score = 0;
    let last = 0;
    let fails = 0;
    for (let m = 0; m <= minutes; m++) {
      const t = m * 60;
      while (i < acs.length && acs[i].raw <= t) {
        score += credits[acs[i].q];
        last = acs[i].raw;
        fails += acs[i].fails;
        i++;
      }
      // Zero-score standings can never be ahead of a scoring one.
      if (score > 0) buckets[m].push(standingKey(score, last + fails * PENALTY_SECONDS));
    }
  }
  const keys = buckets.map((b) => Float64Array.from(b).sort());
  minuteKeysCache.set(ds, keys);
  return keys;
}

export function computeContestStats(slug: string, ds: ContestDataset): ContestStats {
  const cached = statsCache.get(ds);
  if (cached) return cached;

  const { contestInfo, participants, problemTags } = ds;
  const duration = contestInfo.duration || 5400;
  const binSeconds = 120;
  const nBins = Math.ceil(duration / binSeconds);
  const total = Math.max(1, participants.length);
  const { acs: allACs, effSorted } = getParsed(ds);

  const histos: number[][] = contestInfo.questions.map(() => new Array(nBins).fill(0));
  const fastest: (ProblemStat["fastest"])[] = contestInfo.questions.map(() => null);
  const scoreCounts = new Map<number, number>();
  let akCount = 0;
  let zeroCount = 0;

  participants.forEach((p, pi) => {
    scoreCounts.set(p.score, (scoreCounts.get(p.score) ?? 0) + 1);
    if (p.score === 0) zeroCount++;
    const acs = allACs[pi];
    if (acs.length === contestInfo.questions.length) akCount++;
    for (const ac of acs) {
      const bin = Math.min(nBins - 1, Math.max(0, Math.floor(ac.raw / binSeconds)));
      histos[ac.q][bin]++;
      const f = fastest[ac.q];
      if (ac.raw > 0 && (!f || ac.raw < f.seconds)) {
        fastest[ac.q] = { username: p.username, seconds: ac.raw };
      }
    }
  });

  const problems: ProblemStat[] = contestInfo.questions.map((q, i) => {
    const sorted = effSorted[i];
    const tags = problemTags[q.questionId];
    return {
      index: i,
      questionId: q.questionId,
      title: q.title,
      titleSlug: q.titleSlug,
      credit: q.credit,
      difficulty: tags?.difficulty ?? "Unknown",
      tags: tags?.topicTags.map((t) => t.name) ?? [],
      solvers: sorted.length,
      solveRate: (sorted.length / total) * 100,
      p25: quantile(sorted, 0.25),
      median: quantile(sorted, 0.5),
      p75: quantile(sorted, 0.75),
      fastest: fastest[i],
      histogram: histos[i],
      isRankSeparator: false,
    };
  });

  // The "rank separator" is the hardest problem a meaningful share (>15%) solved:
  // cracking it is the single biggest jump available to most of the field.
  const candidates = problems.filter((p) => p.solveRate > 15);
  if (candidates.length) {
    candidates.reduce((a, b) => (a.solveRate < b.solveRate ? a : b)).isRankSeparator = true;
  }

  const scoreDistribution = [...scoreCounts.entries()]
    .map(([score, count]) => ({ score, count }))
    .sort((a, b) => a.score - b.score);

  const byRank = [...participants].sort((a, b) => a.rank - b.rank);
  const medianScore = byRank[Math.floor(byRank.length / 2)]?.score ?? 0;

  const stats: ContestStats = {
    slug,
    info: contestInfo,
    totalParticipants: ds.totalParticipants,
    fetchedAt: ds.fetchedAt,
    binSeconds,
    problems,
    scoreDistribution,
    akCount,
    zeroCount,
    medianScore,
  };
  statsCache.set(ds, stats);
  return stats;
}

// ─── Per-user analysis ───────────────────────────────────────────────────────

export function findParticipant(ds: ContestDataset, username: string): Participant | null {
  const u = username.trim().toLowerCase();
  return ds.participants.find((p) => p.username.toLowerCase() === u) ?? null;
}

export function computeContestAnalysis(
  slug: string,
  ds: ContestDataset,
  username: string,
): ContestAnalysis {
  const me = findParticipant(ds, username);
  if (!me) throw new UserNotFoundError(username);

  const stats = computeContestStats(slug, ds);
  const { contestInfo, participants } = ds;
  const start = contestInfo.startTime;
  const duration = contestInfo.duration || 5400;
  const qIndex = new Map(contestInfo.questions.map((q, i) => [q.questionId, i]));
  const rankIndex = getRankIndex(ds);
  const total = ds.totalParticipants;

  const myACs = compactACs(me, qIndex, start);
  const myByQ = new Map(myACs.map((a) => [a.q, a]));
  const myFails = myACs.reduce((s, a) => s + a.fails, 0);
  const myRawLast = myACs.length ? myACs[myACs.length - 1].raw : 0;
  const myFinish = relFinish(me, start);
  const maxScore = contestInfo.questions.reduce((s, q) => s + q.credit, 0);
  const selfStanding = { score: me.score, finish: myFinish ?? Number.MAX_SAFE_INTEGER };

  const { effSorted } = getParsed(ds);

  // ── Per-problem results ─────────────────────────────────────────────────
  const results: UserProblemResult[] = stats.problems.map((ps) => {
    const ac = myByQ.get(ps.index);
    if (!ac) {
      return {
        index: ps.index,
        questionId: ps.questionId,
        solved: false,
        rawTime: null,
        effectiveTime: null,
        fails: 0,
        fasterThanPct: null,
        vsMedian: null,
        verdict: "unsolved",
      };
    }
    const eff = ac.raw + ac.fails * PENALTY_SECONDS;
    const arr = effSorted[ps.index];
    const slower = arr.length - lowerBound(arr, eff + 1);
    const others = Math.max(1, arr.length - 1);
    const verdict =
      ps.median !== null && eff <= ps.median
        ? "fast"
        : ps.p75 !== null && eff > ps.p75
          ? "slow"
          : "typical";
    return {
      index: ps.index,
      questionId: ps.questionId,
      solved: true,
      rawTime: ac.raw,
      effectiveTime: eff,
      fails: ac.fails,
      fasterThanPct: (slower / others) * 100,
      vsMedian: ps.median !== null ? eff - ps.median : null,
      verdict,
    };
  });

  // ── Rank trajectory (minute by minute) ──────────────────────────────────
  const minutes = Math.ceil(duration / 60);
  const minuteKeys = getMinuteKeys(ds);
  const credits = contestInfo.questions.map((q) => q.credit);

  const standingAt = (acs: CompactAC[], t: number) => {
    let score = 0;
    let last = 0;
    let fails = 0;
    for (const a of acs) {
      if (a.raw > t) break;
      score += credits[a.q];
      last = a.raw;
      fails += a.fails;
    }
    return { score, finish: last + fails * PENALTY_SECONDS };
  };

  const trajectory: (number | null)[] = [];
  for (let m = 0; m <= minutes; m++) {
    const t = m * 60;
    const mine = standingAt(myACs, t);
    if (mine.score === 0) {
      trajectory.push(null);
      continue;
    }
    trajectory.push(1 + lowerBound(minuteKeys[m], standingKey(mine.score, mine.finish)));
  }
  // Anchor the final point to the official rank (ties at identical seconds are
  // broken by LeetCode internally; this keeps the chart consistent with it).
  if (me.score > 0) trajectory[minutes] = me.rank;

  const events = myACs.map((a) => {
    const minute = Math.min(minutes, Math.ceil(a.raw / 60));
    return { minute, questionIndex: a.q, rankAfter: trajectory[minute] ?? null };
  });

  // ── Cohort (same score) ─────────────────────────────────────────────────
  const cohortFinishes = rankIndex.finishesAt(me.score);
  const cohortSize = cohortFinishes.length;
  const slowerInCohort =
    myFinish === null ? 0 : cohortSize - lowerBound(cohortFinishes, myFinish + 1);
  const cohortAbove = rankIndex.countAbove(me.score);
  const cohort = {
    score: me.score,
    size: cohortSize,
    medianFinish: me.score > 0 ? quantile(cohortFinishes, 0.5) : null,
    fasterThanPct: cohortSize > 1 ? (slowerInCohort / (cohortSize - 1)) * 100 : 100,
    bestRank: cohortAbove + 1,
    worstRank: cohortAbove + cohortSize,
  };

  // ── Root causes: every fixable factor, ranked by places it cost ─────────
  const rootCauses: RootCause[] = [];
  const myPenalty = myFails * PENALTY_SECONDS;

  if (myFails > 0 && me.score > 0) {
    const rankIfFixed = rankIndex.rankOf(me.score, myRawLast, selfStanding);
    rootCauses.push({
      kind: "penalty",
      questionIndex: null,
      label: `${myFails} wrong attempt${myFails > 1 ? "s" : ""}`,
      detail: `+${myFails * 5} min added to your finish time`,
      rankIfFixed,
      ranksLost: Math.max(0, me.rank - rankIfFixed),
    });
  }

  for (const ps of stats.problems) {
    const r = results[ps.index];
    if (!r.solved && ps.median !== null) {
      // Solve it at the field's median time, with no extra wrong attempts.
      const newScore = me.score + ps.credit;
      const rawSolve = Math.max(0, ps.median);
      const finish = Math.max(myRawLast, rawSolve) + myPenalty;
      const rankIfFixed = rankIndex.rankOf(newScore, finish, selfStanding);
      rootCauses.push({
        kind: "unsolved",
        questionIndex: ps.index,
        label: `Q${ps.index + 1} unsolved`,
        detail: `${ps.solveRate.toFixed(1)}% of the field solved it (median ${fmtMinutes(ps.median)})`,
        rankIfFixed,
        ranksLost: Math.max(0, me.rank - rankIfFixed),
      });
    } else if (r.solved && r.verdict === "slow" && ps.median !== null && myFinish !== null) {
      // Problems are solved one after another, so the time attributable to this
      // problem is the gap since the previous accept (plus its own penalty) —
      // NOT its accept time from contest start, which also includes every
      // problem solved before it. Never claim more saving than was spent.
      const order = myACs.findIndex((x) => x.q === ps.index);
      const prevRaw = order > 0 ? myACs[order - 1].raw : 0;
      const spent = r.rawTime! - prevRaw + r.fails * PENALTY_SECONDS;
      const saved = Math.min(r.effectiveTime! - ps.median, spent);
      if (saved >= 60) {
        const rankIfFixed = rankIndex.rankOf(me.score, myFinish - saved, selfStanding);
        rootCauses.push({
          kind: "slow",
          questionIndex: ps.index,
          label: `Q${ps.index + 1} accepted later than 75% of solvers`,
          detail: `accepted at ${fmtMinutes(r.effectiveTime!)} vs median ${fmtMinutes(ps.median)} · ~${fmtMinutes(spent)} spent on it`,
          rankIfFixed,
          ranksLost: Math.max(0, me.rank - rankIfFixed),
        });
      }
    }
  }
  rootCauses.sort((a, b) => b.ranksLost - a.ranksLost);

  // ── Weakness tags ──────────────────────────────────────────────────────
  const tagMap = new Map<string, WeaknessTag>();
  for (const r of results) {
    if (r.verdict !== "unsolved" && r.verdict !== "slow") continue;
    const sev = r.verdict === "unsolved" ? "dnf" : "slow";
    for (const tag of stats.problems[r.index].tags) {
      const t = tagMap.get(tag) ?? { tag, problems: [], severity: sev };
      if (!t.problems.includes(r.index)) t.problems.push(r.index);
      if (sev === "dnf") t.severity = "dnf";
      tagMap.set(tag, t);
    }
  }
  const weaknessTags = [...tagMap.values()].sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === "dnf" ? -1 : 1) ||
      b.problems.length - a.problems.length,
  );

  // ── What-if model: only the scores this user could reach ────────────────
  const unsolvedCredits = results.filter((r) => !r.solved).map((r) => stats.problems[r.index].credit);
  const reachable = new Set<number>([me.score]);
  for (const c of unsolvedCredits) {
    for (const s of [...reachable]) reachable.add(s + c);
  }
  const countAbove: Record<number, number> = {};
  const finishesAt: Record<number, number[]> = {};
  for (const s of reachable) {
    countAbove[s] = rankIndex.countAbove(s);
    // Drop the user's own entry so the client never ranks them against themselves.
    const arr = rankIndex.finishesAt(s);
    if (s === me.score && myFinish !== null) {
      const i = lowerBound(arr, myFinish);
      finishesAt[s] = [...arr.slice(0, i), ...arr.slice(i + 1)];
    } else {
      finishesAt[s] = arr.filter((f) => f !== Number.MAX_SAFE_INTEGER);
    }
  }
  // countAbove never includes the user: every reachable score is ≥ their own.

  // ── Neighbors on the leaderboard ────────────────────────────────────────
  const byRank = [...participants].sort((a, b) => a.rank - b.rank);
  const myPos = byRank.findIndex((p) => p.username === me.username);
  const neighbors = byRank
    .slice(Math.max(0, myPos - 3), myPos + 4)
    .map((p) => ({
      rank: p.rank,
      username: p.username,
      score: p.score,
      finishSeconds: relFinish(p, start),
    }));

  const analysis: ContestAnalysis = {
    stats,
    me: {
      username: me.username,
      rank: me.rank,
      score: me.score,
      maxScore,
      solved: myACs.length,
      fails: myFails,
      finishSeconds: myFinish,
      rawFinishSeconds: myACs.length ? myRawLast : null,
      topPercent: (me.rank / Math.max(1, total)) * 100,
    },
    results,
    trajectory,
    events,
    cohort,
    rootCauses,
    insights: [],
    weaknessTags,
    whatIf: {
      myScore: me.score,
      myRank: me.rank,
      myRawLast,
      myPenalty,
      duration,
      countAbove,
      finishesAt,
    },
    neighbors,
  };
  analysis.insights = generateInsights(analysis);
  return analysis;
}

export class UserNotFoundError extends Error {
  constructor(username: string) {
    super(`Username "${username}" not found in dataset`);
    this.name = "UserNotFoundError";
  }
}

// ─── What-if (shared by server + browser) ────────────────────────────────────

export interface WhatIfScenario {
  addSolves: { credit: number; rawSeconds: number }[];
  removePenalty: boolean;
}

export function whatIfRank(model: WhatIfModel, sc: WhatIfScenario): { rank: number; score: number; finish: number } {
  let score = model.myScore;
  let last = model.myRawLast;
  for (const s of sc.addSolves) {
    score += s.credit;
    last = Math.max(last, s.rawSeconds);
  }
  const finish = last + (sc.removePenalty ? 0 : model.myPenalty);
  if (score === 0) return { rank: model.myRank, score, finish };
  const above = model.countAbove[score] ?? 0;
  const tied = model.finishesAt[score] ?? [];
  return { rank: above + lowerBound(tied, finish) + 1, score, finish };
}

// ─── Deterministic debrief ───────────────────────────────────────────────────

export function fmtMinutes(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function generateInsights(a: ContestAnalysis): Insight[] {
  const out: Insight[] = [];
  const { me, stats, results, cohort, rootCauses } = a;
  const fmtN = (n: number) => n.toLocaleString("en-US");

  if (me.score === 0) {
    out.push({
      tone: "loss",
      text: `No accepted submissions this round. Q1 was solved by ${stats.problems[0]?.solveRate.toFixed(0)}% of the field — securing it alone would have placed you around #${fmtN(rootCauses.find((r) => r.questionIndex === 0)?.rankIfFixed ?? me.rank)}.`,
    });
    return out;
  }

  const top = rootCauses[0];
  if (top && top.ranksLost > 0) {
    const what =
      top.kind === "penalty"
        ? `Your ${top.label} cost the most`
        : top.kind === "unsolved"
          ? `Leaving Q${top.questionIndex! + 1} unsolved cost the most`
          : `Q${top.questionIndex! + 1} pacing cost the most`;
    out.push({
      tone: "loss",
      text: `${what}: fixing it alone moves you from #${fmtN(me.rank)} to #${fmtN(top.rankIfFixed)} (${fmtN(top.ranksLost)} places).`,
    });
  }

  const best = results
    .filter((r) => r.solved && r.fasterThanPct !== null)
    .sort((x, y) => y.fasterThanPct! - x.fasterThanPct!)[0];
  if (best && best.fasterThanPct! >= 50) {
    out.push({
      tone: "win",
      text: `Strongest problem: Q${best.index + 1}. Your ${fmtMinutes(best.effectiveTime!)} beat ${Math.floor(best.fasterThanPct!)}% of the ${fmtN(stats.problems[best.index].solvers)} people who solved it.`,
    });
  }

  if (cohort.size > 1 && me.score > 0) {
    const fast = cohort.fasterThanPct >= 50;
    out.push({
      tone: fast ? "win" : "loss",
      text: fast
        ? `Among the ${fmtN(cohort.size)} contestants who also scored ${cohort.score}, you finished faster than ${Math.floor(cohort.fasterThanPct)}%.${me.solved < results.length ? " Execution was not the bottleneck — the next problem is." : ""}`
        : `You were in the slower ${(100 - cohort.fasterThanPct).toFixed(0)}% of the ${fmtN(cohort.size)}-person score-${cohort.score} cohort. Same problems, faster execution would have been worth up to ${fmtN(me.rank - cohort.bestRank)} places.`,
    });
  }

  const sep = stats.problems.find((p) => p.isRankSeparator);
  if (sep && !results[sep.index].solved) {
    out.push({
      tone: "neutral",
      text: `Q${sep.index + 1} was this contest's rank separator: only ${sep.solveRate.toFixed(1)}% solved it. That's the problem type to drill next.`,
    });
  }

  if (me.fails > 0 && !(top?.kind === "penalty")) {
    out.push({
      tone: "neutral",
      text: `${me.fails} wrong attempt${me.fails > 1 ? "s" : ""} added ${me.fails * 5} minutes. Running edge cases (empty input, max constraints, duplicates) before submitting is the cheapest rank you'll ever gain.`,
    });
  }

  if (me.solved === results.length) {
    out.push({
      tone: "win",
      text: `Full solve — one of ${fmtN(stats.akCount)} contestants (${((stats.akCount / stats.totalParticipants) * 100).toFixed(2)}%) to clear every problem.`,
    });
  }

  return out.slice(0, 5);
}

export type { ProblemTags };
