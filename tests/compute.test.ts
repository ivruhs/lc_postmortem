import { describe, expect, it } from "vitest";
import {
  computeContestAnalysis,
  computeContestStats,
  getRankIndex,
  lowerBound,
  PENALTY_SECONDS,
  UserNotFoundError,
  whatIfRank,
} from "@/lib/compute";
import { makeDataset, START } from "./fixtures";

const ds = makeDataset(3000);

/** Brute-force rank of a hypothetical standing, excluding `self`. */
function bruteRank(score: number, finish: number, selfName?: string) {
  let r = 1;
  for (const p of ds.participants) {
    if (p.username === selfName) continue;
    const pf = p.score > 0 ? p.finishTime - START : Number.MAX_SAFE_INTEGER;
    if (p.score > score || (p.score === score && pf < finish)) r++;
  }
  return r;
}

describe("lowerBound", () => {
  it("finds the first index ≥ x", () => {
    expect(lowerBound([1, 3, 3, 5], 3)).toBe(1);
    expect(lowerBound([1, 3, 3, 5], 4)).toBe(3);
    expect(lowerBound([1, 3, 3, 5], 9)).toBe(4);
    expect(lowerBound([], 1)).toBe(0);
  });
});

describe("RankIndex", () => {
  const idx = getRankIndex(ds);

  it("reproduces every official rank (up to exact-second ties)", () => {
    for (const p of ds.participants.filter((x) => x.score > 0)) {
      const f = p.finishTime - START;
      const tiedAhead = ds.participants.filter(
        (o) => o.score === p.score && o.finishTime === p.finishTime && o.rank < p.rank,
      ).length;
      expect(idx.rankOf(p.score, f, { score: p.score, finish: f })).toBe(p.rank - tiedAhead);
    }
  });

  it("matches brute force for hypothetical standings", () => {
    for (const score of [0, 3, 7, 12, 18]) {
      for (const finish of [100, 1800, 4000, 5400]) {
        expect(idx.rankOf(score, finish)).toBe(bruteRank(score, finish));
      }
    }
  });
});

describe("computeContestStats", () => {
  const stats = computeContestStats("weekly-contest-999", ds);

  it("counts solvers and orders quantiles", () => {
    for (const p of stats.problems) {
      const solvers = ds.participants.filter((x) =>
        x.submissions.some((s) => s.problemSlug === p.questionId),
      ).length;
      expect(p.solvers).toBe(solvers);
      expect(p.histogram.reduce((a, b) => a + b, 0)).toBe(solvers);
      expect(p.p25!).toBeLessThanOrEqual(p.median!);
      expect(p.median!).toBeLessThanOrEqual(p.p75!);
    }
  });

  it("score distribution sums to the field", () => {
    expect(stats.scoreDistribution.reduce((a, b) => a + b.count, 0)).toBe(ds.participants.length);
  });

  it("marks exactly one rank separator", () => {
    expect(stats.problems.filter((p) => p.isRankSeparator)).toHaveLength(1);
  });
});

describe("computeContestAnalysis", () => {
  const withWAs = ds.participants.find(
    (p) => p.score > 0 && p.score < 18 && p.submissions.some((s) => s.failCount > 0),
  )!;
  const a = computeContestAnalysis("weekly-contest-999", ds, withWAs.username.toUpperCase());

  it("looks users up case-insensitively", () => {
    expect(a.me.username).toBe(withWAs.username);
  });

  it("throws a typed error for unknown users", () => {
    expect(() => computeContestAnalysis("x", ds, "nobody_here")).toThrow(UserNotFoundError);
  });

  it("ends the trajectory at the official rank", () => {
    expect(a.trajectory[a.trajectory.length - 1]).toBe(withWAs.rank);
  });

  it("trajectory matches brute force mid-contest", () => {
    const minute = 45;
    const t = minute * 60;
    const standing = (subs: typeof withWAs.submissions) => {
      let score = 0, last = 0, fails = 0;
      for (const s of subs) {
        const raw = s.timestamp - START;
        if (raw > t) continue;
        score += ds.contestInfo.questions.find((q) => q.questionId === s.problemSlug)!.credit;
        last = Math.max(last, raw);
        fails += s.failCount;
      }
      return { score, finish: last + fails * 300 };
    };
    const mine = standing(withWAs.submissions);
    if (mine.score === 0) {
      expect(a.trajectory[minute]).toBeNull();
      return;
    }
    let rank = 1;
    for (const p of ds.participants) {
      if (p.username === withWAs.username) continue;
      const o = standing(p.submissions);
      if (o.score > mine.score || (o.score === mine.score && o.finish < mine.finish)) rank++;
    }
    expect(a.trajectory[minute]).toBe(rank);
  });

  it("trajectory matches brute force at every minute, for many users", () => {
    const credit = new Map(ds.contestInfo.questions.map((q) => [q.questionId, q.credit]));
    const standing = (p: (typeof ds.participants)[number], t: number) => {
      let score = 0, last = 0, fails = 0;
      for (const s of p.submissions) {
        const raw = s.timestamp - START;
        if (raw > t) continue;
        score += credit.get(s.problemSlug)!;
        last = Math.max(last, raw);
        fails += s.failCount;
      }
      return { score, finish: last + fails * PENALTY_SECONDS };
    };
    const subjects = ds.participants.filter((_, i) => i % 75 === 0); // 40 users across the board
    for (const u of subjects) {
      const traj = computeContestAnalysis("weekly-contest-999", ds, u.username).trajectory;
      const last = traj.length - 1;
      for (let m = 0; m < last; m++) {
        const mine = standing(u, m * 60);
        if (mine.score === 0) {
          expect(traj[m]).toBeNull();
          continue;
        }
        let rank = 1;
        for (const p of ds.participants) {
          if (p.username === u.username) continue;
          const o = standing(p, m * 60);
          if (o.score > mine.score || (o.score === mine.score && o.finish < mine.finish)) rank++;
        }
        expect(traj[m]).toBe(rank);
      }
    }
  });

  it("what-if with no changes reproduces the actual rank", () => {
    expect(whatIfRank(a.whatIf, { addSolves: [], removePenalty: false }).rank).toBe(withWAs.rank);
  });

  it("what-if penalty removal agrees with the root-cause analysis and brute force", () => {
    const penalty = a.rootCauses.find((r) => r.kind === "penalty")!;
    const wi = whatIfRank(a.whatIf, { addSolves: [], removePenalty: true });
    expect(wi.rank).toBe(penalty.rankIfFixed);
    expect(wi.rank).toBe(bruteRank(withWAs.score, a.me.rawFinishSeconds!, withWAs.username));
    expect(penalty.ranksLost).toBe(withWAs.rank - wi.rank);
  });

  it("what-if extra solves match brute force", () => {
    const unsolved = a.results.filter((r) => !r.solved);
    for (const r of unsolved) {
      const credit = a.stats.problems[r.index].credit;
      for (const minute of [10, 50, 89]) {
        const wi = whatIfRank(a.whatIf, {
          addSolves: [{ credit, rawSeconds: minute * 60 }],
          removePenalty: false,
        });
        const finish = Math.max(a.me.rawFinishSeconds ?? 0, minute * 60) + a.me.fails * PENALTY_SECONDS;
        expect(wi.rank).toBe(bruteRank(withWAs.score + credit, finish, withWAs.username));
      }
    }
  });

  it("cohort brackets the user's rank", () => {
    expect(a.cohort.bestRank).toBeLessThanOrEqual(withWAs.rank);
    expect(a.cohort.worstRank).toBeGreaterThanOrEqual(withWAs.rank);
    expect(a.cohort.size).toBe(ds.participants.filter((p) => p.score === withWAs.score).length);
  });

  it("root causes are sorted by impact", () => {
    for (let i = 1; i < a.rootCauses.length; i++) {
      expect(a.rootCauses[i - 1].ranksLost).toBeGreaterThanOrEqual(a.rootCauses[i].ranksLost);
    }
  });

  it("slow-solve fixes never claim more time than was spent on that problem", () => {
    const idx = getRankIndex(ds);
    let checked = 0;
    for (const p of ds.participants.filter((x) => x.submissions.length >= 2).slice(0, 600)) {
      const an = computeContestAnalysis("x", ds, p.username);
      const acs = [...p.submissions].sort((x, y) => x.timestamp - y.timestamp);
      for (const c of an.rootCauses.filter((rc) => rc.kind === "slow")) {
        const qid = an.stats.problems[c.questionIndex!].questionId;
        const i = acs.findIndex((s) => s.problemSlug === qid);
        const prev = i > 0 ? acs[i - 1].timestamp : START;
        const spent = acs[i].timestamp - prev + acs[i].failCount * PENALTY_SECONDS;
        // Best case allowed: this problem took zero time.
        const floor = idx.rankOf(p.score, an.me.finishSeconds! - spent, { score: p.score, finish: an.me.finishSeconds! });
        expect(c.rankIfFixed).toBeGreaterThanOrEqual(floor);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("neighbors surround the user", () => {
    expect(a.neighbors.some((n) => n.username === withWAs.username)).toBe(true);
  });

  it("handles a zero-score participant", () => {
    const zero = ds.participants.find((p) => p.score === 0)!;
    const z = computeContestAnalysis("x", ds, zero.username);
    expect(z.me.finishSeconds).toBeNull();
    expect(z.trajectory.every((r) => r === null)).toBe(true);
    expect(z.insights.length).toBeGreaterThan(0);
  });
});
