// lib/showcase.ts
//
// Curated "case files" for a contest: real participants whose reports tell an
// interesting story. They let someone explore the product without knowing any
// LeetCode username.

import { ContestDataset } from "@/types";
import { getRankIndex, PENALTY_SECONDS, relFinish } from "@/lib/compute";

export interface ShowcasePick {
  key: "winner" | "top1" | "clutch" | "penalty" | "median";
  title: string;
  hook: string;
  username: string;
  displayName?: string;
  rank: number;
  score: number;
}

const memo = new WeakMap<ContestDataset, ShowcasePick[]>();

export function computeShowcase(ds: ContestDataset): ShowcasePick[] {
  const hit = memo.get(ds);
  if (hit) return hit;

  const { contestInfo, participants, totalParticipants } = ds;
  const start = contestInfo.startTime;
  const duration = contestInfo.duration || 5400;
  const credit = new Map(contestInfo.questions.map((q) => [q.questionId, q.credit]));
  const byRank = [...participants].sort((a, b) => a.rank - b.rank);
  const fmt = (n: number) => n.toLocaleString("en-US");
  const picks: ShowcasePick[] = [];
  const used = new Set<string>();
  const add = (p: ShowcasePick) => {
    if (used.has(p.username)) return;
    used.add(p.username);
    picks.push(p);
  };
  const base = (p: (typeof participants)[number]) => ({
    username: p.username,
    ...(p.displayName ? { displayName: p.displayName } : {}),
    rank: p.rank,
    score: p.score,
  });

  const winner = byRank[0];
  if (winner && winner.score > 0) {
    const f = relFinish(winner, start)!;
    add({
      key: "winner",
      title: "The sole survivor",
      hook:
        winner.submissions.length === contestInfo.questions.length
          ? `First place. All ${contestInfo.questions.length} problems cleared in ${Math.floor(f / 60)}m ${f % 60}s — before most people finished reading Q1.`
          : `First place with ${winner.score} points, done in ${Math.floor(f / 60)}m ${f % 60}s.`,
      ...base(winner),
    });
  }

  // Penalty victim: the most places lost purely to wrong attempts.
  const idx = getRankIndex(ds);
  let worst: { p: (typeof participants)[number]; lost: number; fails: number } | null = null;
  for (const p of participants) {
    if (p.score === 0) continue;
    const fails = p.submissions.reduce((s, x) => s + x.failCount, 0);
    if (fails === 0) continue;
    const f = relFinish(p, start)!;
    const clean = f - fails * PENALTY_SECONDS;
    const lost = p.rank - idx.rankOf(p.score, clean, { score: p.score, finish: f });
    if (!worst || lost > worst.lost) worst = { p, lost, fails };
  }

  // Clutch: biggest climb in the final 15 minutes (among those already scoring).
  const cutoff = duration - 15 * 60;
  const standings = participants.map((p) => {
    let score = 0;
    let last = 0;
    let fails = 0;
    for (const s of p.submissions) {
      const raw = s.timestamp - start;
      if (raw > cutoff) continue;
      score += credit.get(s.problemSlug) ?? 0;
      last = Math.max(last, raw);
      fails += s.failCount;
    }
    return { p, score, finish: last + fails * PENALTY_SECONDS };
  });
  const ordered = standings
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.finish - b.finish);
  let clutch: { p: (typeof participants)[number]; from: number; climb: number } | null = null;
  ordered.forEach((s, i) => {
    const climb = i + 1 - s.p.rank;
    if (!clutch || climb > clutch.climb) clutch = { p: s.p, from: i + 1, climb };
  });

  const top1 = byRank[Math.max(0, Math.ceil(totalParticipants * 0.01) - 1)];
  if (top1 && top1.score > 0) {
    const f = relFinish(top1, start)!;
    add({
      key: "top1",
      title: "The 1% line",
      hook: `The very last person inside the top 1%: ${top1.score} points by ${Math.floor(f / 60)}m ${f % 60}s. One second slower and they're out.`,
      ...base(top1),
    });
  }

  const c = clutch as { p: (typeof participants)[number]; from: number; climb: number } | null;
  if (c && c.climb > 0) {
    add({
      key: "clutch",
      title: "The Lazarus case",
      hook: `Pronounced dead at #${fmt(c.from)} with 15 minutes left. Climbed ${fmt(c.climb)} places to finish #${fmt(c.p.rank)}.`,
      ...base(c.p),
    });
  }

  if (worst && worst.lost > 0) {
    add({
      key: "penalty",
      title: "Death by wrong answer",
      hook: `${worst.fails} wrong attempts, ${worst.fails * 5} minutes of penalty, ${fmt(worst.lost)} places lost. A clean run finishes #${fmt(worst.p.rank - worst.lost)}.`,
      ...base(worst.p),
    });
  }

  const median = byRank[Math.floor(byRank.length / 2)];
  if (median) {
    add({
      key: "median",
      title: "Textbook average",
      hook: `Exactly halfway down a ${fmt(totalParticipants)}-person leaderboard with ${median.score} points. Statistically, this is you.`,
      ...base(median),
    });
  }

  memo.set(ds, picks);
  return picks;
}

/** Usernames matching a prefix/substring, best rank first. */
export function searchParticipants(ds: ContestDataset, q: string, limit = 8) {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const starts: typeof ds.participants = [];
  const contains: typeof ds.participants = [];
  for (const p of ds.participants) {
    const u = p.username.toLowerCase();
    const d = p.displayName?.toLowerCase() ?? "";
    if (u.startsWith(needle) || d.startsWith(needle)) starts.push(p);
    else if (u.includes(needle) || d.includes(needle)) contains.push(p);
  }
  return [...starts.sort((a, b) => a.rank - b.rank), ...contains.sort((a, b) => a.rank - b.rank)]
    .slice(0, limit)
    .map((p) => ({ username: p.username, displayName: p.displayName ?? null, rank: p.rank, score: p.score }));
}
