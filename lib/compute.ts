// lib/compute.ts

import { ContestDataset, ContestInfo, Participant, ScoreTier } from "../types";

// ─── Output Interfaces ───────────────────────────────────────────────────────

export interface TimeBreakdownItem {
  question: ContestInfo["questions"][0];
  myTime: number | null; // EFFECTIVE relative seconds (includes WA penalty)
  median: number | null;
  p75: number | null;
  rankPositionsLost: number | null;
  myWAs: number;
}

export interface CohortStats {
  score: number;
  cohortSize: number;
  medianFinish: number;
  myPercentileInCohort: number;
}

export interface ProblemFunnelItem {
  question: ContestInfo["questions"][0];
  acCount: number;
  solveRate: number;
  medianTime: number | null;
  isRankSeparator: boolean;
}

export interface WeaknessTag {
  tag: string;
  problemsAffected: string[];
  severity: "slow" | "dnf";
}

export interface WhatIfData {
  precomputedScores: { score: number; finishTime: number }[];
  myScore: number;
  myFinishTime: number;
  contestStartTime: number;
  questions: ContestInfo["questions"];
  isExact: boolean;
  totalParticipants: number;
  scoreTiers?: ScoreTier[]; // enables tier-aware rank estimation in browser
}

export interface ContestAnalysis {
  me: Participant;
  isExact: boolean;
  totalParticipants: number;
  timeBreakdown: TimeBreakdownItem[];
  rankTrajectory: number[];
  cohortStats: CohortStats;
  problemFunnel: ProblemFunnelItem[];
  weaknessTags: WeaknessTag[];
  coachInsights: string[];
  whatIfData: WhatIfData;
  fetchedAt: number; // Unix ms timestamp of when contest data was indexed
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * FIX: LeetCode's tiebreaker is lastACTimestamp + Σ(failCount) × 5 min.
 * The `finishTime` field on Participant already bakes this in (confirmed against data).
 * For mid-contest trajectory we compute it from the AC subset at time t.
 */
function effectiveFinishRelative(
  acsByT: Participant["submissions"],
  startTime: number,
): number {
  if (acsByT.length === 0) return Infinity;
  const lastAcTs = Math.max(...acsByT.map((s) => s.timestamp));
  const totalWAs = acsByT.reduce((sum, s) => sum + s.failCount, 0);
  return lastAcTs - startTime + totalWAs * 300; // 300s = 5 min per WA
}

// ─── Main Entry Point ─────────────────────────────────────────────────────────

export function computeContestAnalysis(
  dataset: ContestDataset,
  username: string,
): ContestAnalysis {
  const {
    contestInfo,
    participants,
    totalParticipants,
    isExact,
    problemTags,
    scoreTiers,
  } = dataset;

  const me = participants.find(
    (p) => p.username.toLowerCase() === username.toLowerCase(),
  );
  if (!me) throw new Error(`Username "${username}" not found in dataset`);

  const timeBreakdown = computeTimeBreakdown(contestInfo, participants, me);
  const rankTrajectory = computeRankTrajectory(
    contestInfo,
    participants,
    me,
    isExact,
    totalParticipants,
  );
  const cohortStats = computeCohortStats(
    participants,
    me,
    totalParticipants,
    isExact,
    scoreTiers,
  );
  const problemFunnel = computeProblemFunnel(
    contestInfo,
    participants,
    totalParticipants,
  );
  const weaknessTags = computeWeaknessTags(
    timeBreakdown,
    problemFunnel,
    problemTags,
  );
  const coachInsights = generateCoachInsights(
    timeBreakdown,
    cohortStats,
    problemFunnel,
    me,
    totalParticipants,
    isExact,
  );

  const precomputedScores = participants
    .map((p) => ({ score: p.score, finishTime: p.finishTime }))
    .sort((a, b) => b.score - a.score || a.finishTime - b.finishTime);

  const whatIfData: WhatIfData = {
    precomputedScores,
    myScore: me.score,
    myFinishTime: me.finishTime,
    contestStartTime: contestInfo.startTime,
    questions: contestInfo.questions,
    isExact,
    totalParticipants,
    scoreTiers, // pass through for tier-aware what-if in browser
  };

  return {
    me,
    isExact,
    totalParticipants,
    timeBreakdown,
    rankTrajectory,
    cohortStats,
    problemFunnel,
    weaknessTags,
    coachInsights,
    whatIfData,
    fetchedAt: dataset.fetchedAt,
  };
}

// ─── Feature 4.1: Time Loss Breakdown ────────────────────────────────────────

function computeTimeBreakdown(
  contestInfo: ContestInfo,
  participants: Participant[],
  me: Participant,
): TimeBreakdownItem[] {
  const myAccepted = me.submissions.filter((s) => s.status === 10);
  const myAcByQuestion = new Map(myAccepted.map((s) => [s.problemSlug, s]));
  const totalMyWAs = myAccepted.reduce((sum, s) => sum + s.failCount, 0);

  return contestInfo.questions.map((q) => {
    // FIX: use effective time (includes WA penalty) for all solve time arrays
    const solveTimes: number[] = [];
    for (const p of participants) {
      const ac = p.submissions.find(
        (s) => s.problemSlug === q.questionId && s.status === 10,
      );
      if (ac) {
        const waPenalty = ac.failCount * 300;
        solveTimes.push(ac.timestamp - contestInfo.startTime + waPenalty);
      }
    }
    solveTimes.sort((a, b) => a - b);

    const myAc = myAcByQuestion.get(q.questionId);
    const myWAs = myAc?.failCount ?? 0;
    const myTime = myAc
      ? myAc.timestamp - contestInfo.startTime + myWAs * 300
      : null;

    const median =
      solveTimes.length > 0
        ? solveTimes[Math.floor(solveTimes.length / 2)]
        : null;
    const p75 =
      solveTimes.length > 0
        ? solveTimes[Math.floor(solveTimes.length * 0.75)]
        : null;

    let rankPositionsLost: number | null = null;
    if (myTime === null || median === null) {
      rankPositionsLost = null;
    } else if (myTime <= median) {
      rankPositionsLost = 0;
    } else {
      // Counterfactual: Assume sequential solving. Saving time on this problem shifts
      // the entire timeline earlier. Thus, your final finish time drops by exactly
      // the amount of time you wasted compared to the median.
      const timeSaved = myTime - median;
      const counterfactualFinishTime = me.finishTime - timeSaved;

      let counterfactualRank = 1;
      for (const p of participants) {
        if (p.username === me.username) continue;
        if (p.score > me.score) {
          counterfactualRank++;
        } else if (
          p.score === me.score &&
          p.finishTime < counterfactualFinishTime
        ) {
          counterfactualRank++;
        }
      }

      rankPositionsLost = Math.max(0, me.rank - counterfactualRank);
    }

    return { question: q, myTime, median, p75, rankPositionsLost, myWAs };
  });
}

// ─── Feature 4.2: Rank Trajectory ────────────────────────────────────────────
//
// FIX summary:
//  1. WA penalty included in all finish time comparisons.
//  2. For sampled data: compute anchor correction factor using me.rank (the TRUE
//     rank from the REST API) divided by the sample rank at t=90. This forces
//     the trajectory to end exactly at me.rank, and proportionally corrects all
//     earlier points. Without this, sample over-representation of high-score tiers
//     inflates the rank by ~2×.

function computeRankTrajectory(
  contestInfo: ContestInfo,
  participants: Participant[],
  me: Participant,
  isExact: boolean,
  totalParticipants: number,
): number[] {
  const { startTime, questions } = contestInfo;
  const sampleRanks: number[] = [];

  for (let minuteOffset = 0; minuteOffset <= 90; minuteOffset++) {
    const t = startTime + minuteOffset * 60;

    const myAcsByT = me.submissions.filter(
      (s) => s.status === 10 && s.timestamp <= t,
    );
    const myScoreAtT = myAcsByT.reduce((sum, s) => {
      const q = questions.find((q) => q.questionId === s.problemSlug);
      return sum + (q?.credit ?? 0);
    }, 0);
    const myFinishAtT = effectiveFinishRelative(myAcsByT, startTime);

    let rank = 1;
    for (const p of participants) {
      if (p.username === me.username) continue;
      const pAcsByT = p.submissions.filter(
        (s) => s.status === 10 && s.timestamp <= t,
      );
      const pScore = pAcsByT.reduce((sum, s) => {
        const q = questions.find((q) => q.questionId === s.problemSlug);
        return sum + (q?.credit ?? 0);
      }, 0);
      const pFinish = effectiveFinishRelative(pAcsByT, startTime);

      if (pScore > myScoreAtT) {
        rank++;
      } else if (pScore === myScoreAtT && pScore > 0 && pFinish < myFinishAtT) {
        rank++;
      }
    }
    sampleRanks.push(rank);
  }

  if (isExact) return sampleRanks;

  // ── Anchor correction for sampled data ──────────────────────────────────────
  // me.rank is the TRUE rank from the REST API (fetched as a neighborhood page).
  // sampleRanks[90] is the rank within the ~5,000-person sample at contest end.
  // We scale all 91 trajectory points by the same ratio so the final point
  // equals the known ground truth. The proportional correction is a good
  // approximation for mid-contest minutes since the same representational
  // biases exist throughout (score-18 users are ~1.4× over-represented
  // regardless of t).
  const sampleRankAtEnd = sampleRanks[90];
  if (sampleRankAtEnd <= 0) {
    return sampleRanks.map(() => totalParticipants);
  }

  const correctionFactor = me.rank / sampleRankAtEnd;

  return sampleRanks.map((r, i) => {
    if (i === 0) return totalParticipants; // t=0: contest hasn't started
    const corrected = Math.round(r * correctionFactor);
    return Math.min(totalParticipants, Math.max(1, corrected));
  });
}

// ─── Feature 4.4: Cohort Stats ───────────────────────────────────────────────
//
// FIX: Use scoreTiers (if available) to get a tier-accurate cohort size.
// Without this, cohortSize = sample fraction × totalParticipants, which
// is off because score tiers are unevenly distributed.

function computeCohortStats(
  participants: Participant[],
  me: Participant,
  totalParticipants: number,
  isExact: boolean,
  scoreTiers?: ScoreTier[],
): CohortStats {
  const cohort = participants.filter((p) => p.score === me.score);

  let cohortSize: number;
  if (isExact) {
    cohortSize = cohort.length;
  } else if (scoreTiers) {
    // FIX: Use the actual tier population count rather than scaling the sample
    const tier = scoreTiers.find((t) => t.score === me.score);
    cohortSize = tier
      ? tier.totalUsers
      : Math.round(
          (cohort.length / Math.max(1, participants.length)) *
            totalParticipants,
        );
  } else {
    cohortSize = Math.round(
      (cohort.length / Math.max(1, participants.length)) * totalParticipants,
    );
  }

  if (cohort.length === 0) {
    return {
      score: me.score,
      cohortSize: 0,
      medianFinish: me.finishTime,
      myPercentileInCohort: 50,
    };
  }

  const finishTimes = cohort.map((p) => p.finishTime).sort((a, b) => a - b);
  const medianFinish = finishTimes[Math.floor(finishTimes.length / 2)];

  const othersInCohort = cohort.filter((p) => p.username !== me.username);
  const slowerThanMe = othersInCohort.filter(
    (p) => p.finishTime > me.finishTime,
  ).length;
  const myPercentileInCohort =
    othersInCohort.length > 0
      ? (slowerThanMe / othersInCohort.length) * 100
      : 50;

  return { score: me.score, cohortSize, medianFinish, myPercentileInCohort };
}

// ─── Feature 4.5: Problem Funnel ──────────────────────────────────────────────
// (unchanged — already correctly divides by sample size)

function computeProblemFunnel(
  contestInfo: ContestInfo,
  participants: Participant[],
  totalParticipants: number,
): ProblemFunnelItem[] {
  const populationSize = participants.length > 0 ? participants.length : 1;

  const funnel: ProblemFunnelItem[] = contestInfo.questions.map((q) => {
    const solvers = participants.filter((p) =>
      p.submissions.some(
        (s) => s.problemSlug === q.questionId && s.status === 10,
      ),
    );
    const acCount = solvers.length;
    const solveRate = (acCount / populationSize) * 100;

    const solveTimes = solvers
      .map((p) => {
        const ac = p.submissions.find(
          (s) => s.problemSlug === q.questionId && s.status === 10,
        )!;
        // FIX: include WA penalty in median solve time too
        return ac.timestamp - contestInfo.startTime + ac.failCount * 300;
      })
      .sort((a, b) => a - b);

    const medianTime =
      solveTimes.length > 0
        ? solveTimes[Math.floor(solveTimes.length / 2)]
        : null;

    return {
      question: q,
      acCount,
      solveRate,
      medianTime,
      isRankSeparator: false,
    };
  });

  const candidates = funnel.filter((f) => f.solveRate > 15);
  if (candidates.length > 0) {
    const separator = candidates.reduce((a, b) =>
      a.solveRate < b.solveRate ? a : b,
    );
    separator.isRankSeparator = true;
  }

  return funnel;
}

// ─── Features 4.6 and 4.8 remain unchanged ───────────────────────────────────
// computeWeaknessTags and generateCoachInsights stay exactly the same as before.

// ─── Feature 4.6: Topic Weakness Tags ───────────────────────────────────────

function computeWeaknessTags(
  timeBreakdown: TimeBreakdownItem[],
  problemFunnel: ProblemFunnelItem[],
  problemTags: ContestDataset["problemTags"],
): WeaknessTag[] {
  const tagMap = new Map<
    string,
    { problems: string[]; severity: "slow" | "dnf" }
  >();

  for (const item of timeBreakdown) {
    const tags = problemTags[item.question.questionId]?.topicTags ?? [];
    let severity: "slow" | "dnf" | null = null;

    if (item.myTime === null) {
      severity = "dnf";
    } else if (item.p75 !== null && item.myTime > item.p75) {
      severity = "slow";
    }

    if (severity === null) continue;

    for (const tag of tags) {
      const existing = tagMap.get(tag.name);
      if (existing) {
        if (!existing.problems.includes(item.question.title)) {
          existing.problems.push(item.question.title);
        }
        if (severity === "dnf") existing.severity = "dnf";
      } else {
        tagMap.set(tag.name, { problems: [item.question.title], severity });
      }
    }
  }

  return Array.from(tagMap.entries()).map(([tag, data]) => ({
    tag,
    problemsAffected: data.problems,
    severity: data.severity,
  }));
}

// ─── Feature 4.8: Coach Insights ────────────────────────────────────────────

function generateCoachInsights(
  timeBreakdown: TimeBreakdownItem[],
  cohortStats: CohortStats,
  problemFunnel: ProblemFunnelItem[],
  me: Participant,
  totalParticipants: number,
  isExact: boolean,
): string[] {
  const insights: string[] = [];
  const fmtMin = (secs: number) => (secs / 60).toFixed(1);
  const qNum = (qId: string) =>
    problemFunnel.findIndex((f) => f.question.questionId === qId) + 1 || "?";

  const dnfItems = timeBreakdown.filter((i) => i.myTime === null);
  const slowItems = timeBreakdown.filter(
    (i) => i.myTime !== null && i.p75 !== null && i.myTime > i.p75,
  );
  const fastItems = timeBreakdown.filter(
    (i) => i.myTime !== null && i.median !== null && i.myTime <= i.median,
  );

  for (const item of dnfItems) {
    const funnel = problemFunnel.find(
      (f) => f.question.questionId === item.question.questionId,
    );
    const rate = funnel ? funnel.solveRate.toFixed(1) : "?";
    insights.push(
      `You didn't solve Q${qNum(item.question.questionId)} (${
        item.question.title
      }). ${rate}% of contestants did — this was the primary source of rank loss.`,
    );
  }

  for (const item of slowItems) {
    const lostStr =
      item.rankPositionsLost !== null && item.rankPositionsLost > 0
        ? ` This cost you ~${item.rankPositionsLost} rank positions in-sample.`
        : "";
    const waStr =
      item.myWAs > 0
        ? ` (${item.myWAs} WA${item.myWAs > 1 ? "s" : ""} = effective ${
            item.myWAs * 5
          }-min penalty)`
        : "";
    insights.push(
      `Q${qNum(item.question.questionId)} took ${fmtMin(item.myTime!)} min — ` +
        `above the 75th-pct (${fmtMin(item.p75!)} min).${lostStr}${waStr}`,
    );
  }

  for (const item of fastItems) {
    if (insights.length >= 3) break;
    insights.push(
      `Q${qNum(item.question.questionId)} solved in ${fmtMin(
        item.myTime!,
      )} min — faster than the median (${fmtMin(item.median!)} min). Strong.`,
    );
  }

  const cohortPct = cohortStats.myPercentileInCohort;
  if (cohortPct >= 60) {
    insights.push(
      `Among ~${cohortStats.cohortSize.toLocaleString()} contestants who also scored ${
        cohortStats.score
      }, you finished faster than ${cohortPct.toFixed(
        0,
      )}% — strong execution for your score tier.`,
    );
  } else if (cohortPct < 40) {
    insights.push(
      `Among ~${cohortStats.cohortSize.toLocaleString()} contestants with your score (${
        cohortStats.score
      }), you were in the slower ${(100 - cohortPct).toFixed(
        0,
      )}%. Faster execution on solved problems alone would improve your rank without needing to solve more.`,
    );
  }

  const separator = problemFunnel.find((f) => f.isRankSeparator);
  if (separator) {
    const meSolved = me.submissions.some(
      (s) => s.problemSlug === separator.question.questionId && s.status === 10,
    );
    if (!meSolved) {
      insights.push(
        `Q${qNum(separator.question.questionId)} was the rank separator (${separator.solveRate.toFixed(
          1,
        )}% solve rate). Cracking it moves you into the top ${separator.solveRate.toFixed(
          0,
        )}% of contestants immediately.`,
      );
    }
  }

  const totalWAs = timeBreakdown.reduce((sum, i) => sum + i.myWAs, 0);
  if (totalWAs > 0 && insights.length < 5) {
    insights.push(
      `${totalWAs} wrong attempt${
        totalWAs > 1 ? "s" : ""
      } accumulated. Each WA adds a 5-min effective penalty — testing with edge cases before submitting directly saves rank.`,
    );
  }

  if (insights.length < 3) {
    const pct = ((me.rank / totalParticipants) * 100).toFixed(1);
    const note = isExact ? "" : " (±300 rank margin from sampled data)";
    insights.push(
      `Final rank ${me.rank.toLocaleString()} / ${totalParticipants.toLocaleString()} — top ${pct}%.${note}`,
    );
  }

  return insights.slice(0, 5);
}
