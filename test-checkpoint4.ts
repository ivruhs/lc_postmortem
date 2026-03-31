// test-checkpoint4.ts  (v2 — verifies ratio fixes)
//
// Verifies Phase 4 computation engine with the 3 ratio patches applied:
//   1. computeProblemFunnel  → solveRate uses participants.length not totalParticipants
//   2. computeRankTrajectory → scaled to estimated global rank for sampled data
//   3. computeCohortStats    → cohortSize scaled to global estimate for sampled data
//
// Run:  npx tsx --env-file=.env.local test-checkpoint4.ts

import { redis } from "./lib/redis";
import { computeContestAnalysis } from "./lib/compute";
import { ContestDataset } from "./types";

function pass(msg: string) {
  console.log(`  [PASS] ${msg}`);
}
function fail(msg: string) {
  console.error(`  [FAIL] ${msg}`);
  process.exitCode = 1;
}
function check(cond: boolean, ok: string, bad: string) {
  cond ? pass(ok) : fail(bad);
}

async function loadDataset(
  slug: string,
  key: "sampled" | "full",
): Promise<ContestDataset> {
  const raw = await redis.get(`contest:${slug}:${key}`);
  if (!raw) throw new Error(`contest:${slug}:${key} not found in Redis`);
  return typeof raw === "string" ? JSON.parse(raw) : (raw as ContestDataset);
}

async function run() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("  Checkpoint 4 v2 — Computation Engine + Ratio Fixes");
  console.log("═══════════════════════════════════════════════════════════\n");

  // ──────────────────────────────────────────────────────────────────────────
  // Section A: sampled dataset — weekly-contest-492 / ivruhs1809
  // ──────────────────────────────────────────────────────────────────────────
  console.log(
    "─── A. weekly-contest-492  (sampled, isExact=false) ─────────\n",
  );

  let ds492: ContestDataset;
  try {
    ds492 = await loadDataset("weekly-contest-492", "sampled");
    pass(
      `Loaded sampled dataset  participants=${ds492.participants.length}  total=${ds492.totalParticipants}`,
    );
  } catch (e: any) {
    fail(`Cannot load: ${e.message}`);
    process.exit(1);
  }

  const sampleSize = ds492.participants.length;
  const total = ds492.totalParticipants;
  const startTime = ds492.contestInfo.startTime;
  check(ds492.isExact === false, "isExact=false", `got ${ds492.isExact}`);

  let a492: ReturnType<typeof computeContestAnalysis>;
  try {
    a492 = computeContestAnalysis(ds492, "ivruhs1809");
    pass("computeContestAnalysis succeeded");
  } catch (e: any) {
    fail(`threw: ${e.message}`);
    process.exit(1);
  }

  // ── Hardcoded exact values from raw JSON ─────────────────────────────────
  console.log("\n  [Exact values from raw JSON]");
  check(a492.me.rank === 3107, "me.rank=3107", `got ${a492.me.rank}`);
  check(a492.me.score === 12, "me.score=12", `got ${a492.me.score}`);

  const tb = a492.timeBreakdown;
  const tbQ1 = tb.find((t) => t.question.questionId === "4247")!;
  const tbQ2 = tb.find((t) => t.question.questionId === "4240")!;
  const tbQ3 = tb.find((t) => t.question.questionId === "4220")!;
  const tbQ4 = tb.find((t) => t.question.questionId === "4192")!;

  check(tbQ1.myTime === 253, "Q1 myTime=253s", `got ${tbQ1.myTime}`);
  check(tbQ2.myTime === 1126, "Q2 myTime=1126s", `got ${tbQ2.myTime}`);
  check(tbQ3.myTime === 2453, "Q3 myTime=2453s", `got ${tbQ3.myTime}`);
  check(tbQ4.myTime === null, "Q4 myTime=null (DNF)", `got ${tbQ4.myTime}`);
  check(tbQ1.myWAs === 0, "Q1 myWAs=0", `got ${tbQ1.myWAs}`);
  check(tbQ3.myWAs === 1, "Q3 myWAs=1", `got ${tbQ3.myWAs}`);
  check(
    tbQ4.myWAs === 0,
    "Q4 myWAs=0 (no submission record)",
    `got ${tbQ4.myWAs}`,
  );
  check(
    tbQ1.rankPositionsLost === 0,
    "Q1 rankPositionsLost=0 (beat median)",
    `got ${tbQ1.rankPositionsLost}`,
  );

  // ── RATIO FIX #1: problemFunnel solveRate ────────────────────────────────
  console.log(
    "\n  [Ratio Fix #1 — problemFunnel: denominator=participants.length]",
  );

  const pf = a492.problemFunnel;
  const pfQ1 = pf.find((f) => f.question.questionId === "4247")!;

  // Before fix: (sampleAC / 42306)*100 ≈ 0.9% for Q1 — obviously wrong
  // After fix:  (sampleAC / 1375) *100 ≈ 80%  for Q1 — correct
  check(
    pfQ1.solveRate > 20,
    `Q1 solveRate=${pfQ1.solveRate.toFixed(1)}% >20% (correct denominator applied)`,
    `Q1 solveRate=${pfQ1.solveRate.toFixed(1)}% ≤ 20% — RATIO FIX #1 NOT applied`,
  );
  check(
    pf.every((f) => f.solveRate >= 0 && f.solveRate <= 100),
    "all solveRates in [0,100]",
    `out-of-range: ${pf.map((f) => f.solveRate.toFixed(1)).join(", ")}`,
  );
  check(
    pf.filter((f) => f.isRankSeparator).length === 1,
    "exactly 1 rank separator",
    `got ${pf.filter((f) => f.isRankSeparator).length}`,
  );
  console.log(
    "  Funnel:",
    pf.map((f, i) => `Q${i + 1}=${f.solveRate.toFixed(1)}%`).join("  "),
  );

  // ── RATIO FIX #2: rankTrajectory global scaling ──────────────────────────
  console.log("\n  [Ratio Fix #2 — rankTrajectory: scaled to global rank]");

  const traj = a492.rankTrajectory;
  check(traj.length === 91, "length=91", `got ${traj.length}`);

  // Before fix: raw sample rank at minute 90 ≈ 150–400 (≤ sampleSize)
  // After fix:  estimated global rank ≈ (rawRank/1375)*42306 → 4600 ballpark
  const finalRank = traj[90];
  check(
    finalRank > 1000,
    `trajectory[90]=${finalRank.toLocaleString()} >1000 (globally scaled)`,
    `trajectory[90]=${finalRank} ≤ 1000 — looks like raw sample rank, RATIO FIX #2 NOT applied`,
  );
  check(
    finalRank < 20000,
    `trajectory[90]=${finalRank.toLocaleString()} <20000 (sane upper bound)`,
    `${finalRank} seems too high`,
  );

  // rank at minute 0 must be near 1
  check(
    traj[0] <= 100,
    `trajectory[0]=${traj[0]} ≤ 100 (near rank 1 at start)`,
    `trajectory[0]=${traj[0]}`,
  );

  // rank only drops (improves) AT solve events, not before
  check(
    traj[4] >= traj[5],
    `min4(${traj[4]}) ≥ min5(${traj[5]}) — rank improves at Q1 solve (253s)`,
    "rank improved before Q1 AC",
  );
  check(
    traj[18] >= traj[19],
    `min18(${traj[18]}) ≥ min19(${traj[19]}) — rank improves at Q2 solve (1126s)`,
    "rank improved before Q2 AC",
  );
  check(
    traj[40] >= traj[41],
    `min40(${traj[40]}) ≥ min41(${traj[41]}) — rank improves at Q3 solve (2453s)`,
    "rank improved before Q3 AC",
  );

  // After last solve (min 41) the rank should only worsen as others finish
  // It must not be better at minute 90 than at minute 42 (others keep solving)
  check(
    traj[90] >= traj[42],
    `trajectory[90](${traj[90]}) ≥ trajectory[42](${traj[42]}) — rank worsens after last solve`,
    `rank improved after last solve — unexpected`,
  );

  console.log("  Snapshots:");
  for (const m of [0, 4, 5, 18, 19, 40, 41, 60, 90]) {
    console.log(
      `    min ${String(m).padStart(2)} → rank ${traj[m].toLocaleString()}`,
    );
  }

  // ── RATIO FIX #3: cohortStats global cohortSize ──────────────────────────
  console.log(
    "\n  [Ratio Fix #3 — cohortStats: cohortSize globally estimated]",
  );

  const cs = a492.cohortStats;
  check(cs.score === 12, "cohortStats.score=12", `got ${cs.score}`);

  // Before fix: cohortSize ≈ 15–30 (raw sample count)
  // After fix:  cohortSize ≈ (sampleCohort/1375)*42306 → hundreds to thousands
  check(
    cs.cohortSize > 100,
    `cohortSize=${cs.cohortSize.toLocaleString()} >100 (globally estimated)`,
    `cohortSize=${cs.cohortSize} ≤ 100 — RATIO FIX #3 NOT applied`,
  );
  check(
    cs.cohortSize < total,
    `cohortSize(${cs.cohortSize.toLocaleString()}) < total(${total.toLocaleString()})`,
    "impossible",
  );
  check(
    cs.myPercentileInCohort >= 0 && cs.myPercentileInCohort <= 100,
    `myPercentileInCohort=${cs.myPercentileInCohort.toFixed(1)}% in [0,100]`,
    `out of range: ${cs.myPercentileInCohort}`,
  );
  console.log(
    `  Estimated global cohortSize: ${cs.cohortSize.toLocaleString()}`,
  );
  console.log(`  myPercentileInCohort: ${cs.myPercentileInCohort.toFixed(1)}%`);

  // ── Remaining invariants ─────────────────────────────────────────────────
  console.log("\n  [Remaining invariants]");

  // coachInsights
  check(
    a492.coachInsights.length >= 3 && a492.coachInsights.length <= 5,
    `coachInsights.length=${a492.coachInsights.length} in [3,5]`,
    `got ${a492.coachInsights.length}`,
  );
  check(
    a492.coachInsights.some(
      (s) => s.includes("Q4") || s.includes("didn't solve"),
    ),
    "insight about Q4 DNF exists",
    "no Q4 DNF insight",
  );

  // weaknessTags
  check(
    a492.weaknessTags.some((t) => t.tag === "String" && t.severity === "dnf"),
    `weaknessTags: String(dnf) from Q4 DNF`,
    `String(dnf) tag missing`,
  );
  check(
    a492.weaknessTags.every(
      (t) => t.severity === "slow" || t.severity === "dnf",
    ),
    "all severity values valid",
    "invalid severity found",
  );

  // whatIfData
  const wi = a492.whatIfData;
  check(wi.myScore === 12, "whatIfData.myScore=12", `got ${wi.myScore}`);
  check(
    wi.contestStartTime === startTime,
    "contestStartTime correct",
    `got ${wi.contestStartTime}`,
  );
  check(
    wi.myFinishTime === a492.me.finishTime,
    "myFinishTime=absolute timestamp",
    `got ${wi.myFinishTime}`,
  );
  check(
    wi.precomputedScores.length === sampleSize,
    `precomputedScores.length=${sampleSize}`,
    `got ${wi.precomputedScores.length}`,
  );
  check(
    wi.precomputedScores[0].score >= wi.precomputedScores[sampleSize - 1].score,
    "precomputedScores sorted descending by score",
    "not sorted",
  );

  // What-if slider: solving Q4 at min 50 should improve rank
  const q4q = wi.questions.find((q) => q.questionId === "4192")!;
  const hypScore = wi.myScore + q4q.credit;
  const hypFinish = wi.contestStartTime + 50 * 60;
  let hypRank = 1;
  for (const p of wi.precomputedScores) {
    if (
      p.score > hypScore ||
      (p.score === hypScore && p.finishTime < hypFinish)
    )
      hypRank++;
  }
  const scaledHyp = Math.round((hypRank / sampleSize) * wi.totalParticipants);
  check(
    scaledHyp < a492.me.rank,
    `what-if rank ${scaledHyp.toLocaleString()} < actual ${a492.me.rank} (solving Q4 helps)`,
    `what-if rank ${scaledHyp} ≥ actual ${a492.me.rank}`,
  );
  console.log(
    `  What-if (Q4 @ min 50): rank ${scaledHyp.toLocaleString()} vs actual ${a492.me.rank}`,
  );

  // Print coach insights
  console.log("\n  Coach insights:");
  a492.coachInsights.forEach((ins, i) => console.log(`    ${i + 1}. ${ins}`));

  // ──────────────────────────────────────────────────────────────────────────
  // Section B: exact dataset — weekly-contest-491
  // ──────────────────────────────────────────────────────────────────────────
  console.log(
    "\n─── B. weekly-contest-491  (exact, isExact=true) ─────────────\n",
  );

  let ds491: ContestDataset;
  try {
    ds491 = await loadDataset("weekly-contest-491", "full");
    pass(
      `Loaded exact dataset  participants=${ds491.participants.length}  total=${ds491.totalParticipants}`,
    );
  } catch (e: any) {
    console.log(`  [SKIP] ${e.message}`);
    printSummary();
    process.exit(process.exitCode ?? 0);
  }

  check(ds491.isExact === true, "isExact=true", `got ${ds491.isExact}`);
  check(
    ds491.participants.length === ds491.totalParticipants,
    `participants.length === totalParticipants (full index)`,
    `mismatch ${ds491.participants.length} vs ${ds491.totalParticipants}`,
  );

  const anyUser = ds491.participants.find((p) => p.score > 0)!;
  let a491: ReturnType<typeof computeContestAnalysis>;
  try {
    a491 = computeContestAnalysis(ds491, anyUser.username);
    pass(`computeContestAnalysis("${anyUser.username}") succeeded`);
  } catch (e: any) {
    fail(`threw: ${e.message}`);
    process.exit(1);
  }

  // Trajectory in exact mode: final rank within 2% of actual rank
  const finalExact = a491.rankTrajectory[90];
  const tol = Math.ceil(ds491.totalParticipants * 0.02);
  check(
    Math.abs(finalExact - anyUser.rank) <= tol,
    `trajectory[90]=${finalExact} within 2% of actual rank ${anyUser.rank}`,
    `trajectory[90]=${finalExact} too far from actual ${anyUser.rank} (tolerance=${tol})`,
  );

  // Fix #1 in exact mode: solveRate still sensible
  check(
    a491.problemFunnel[0].solveRate > 15,
    `Q1 solveRate=${a491.problemFunnel[0].solveRate.toFixed(1)}% >15% in exact mode`,
    `Q1 solveRate too low in exact mode`,
  );

  // Fix #3 in exact mode: cohortSize === raw sample count (ratio = 1:1)
  const rawCohort491 = ds491.participants.filter(
    (p) => p.score === anyUser.score,
  ).length;
  check(
    a491.cohortStats.cohortSize === rawCohort491,
    `exact cohortSize=${a491.cohortStats.cohortSize} === raw cohort ${rawCohort491} (no scaling in exact mode)`,
    `exact cohortSize=${a491.cohortStats.cohortSize} !== ${rawCohort491}`,
  );

  // Fix #2 in exact mode: no scaling applied (isExact=true path returns rank directly)
  // Confirmed by the 2% tolerance check above — scaled would give wildly wrong values

  printSummary();
  process.exit(process.exitCode ?? 0);
}

function printSummary() {
  console.log("\n═══════════════════════════════════════════════════════════");
  if (process.exitCode === 1) {
    console.error("  ✗  Checkpoint 4 FAILED — see [FAIL] lines above");
  } else {
    console.log("  ✓  Checkpoint 4 PASSED — all ratio fixes verified");
  }
  console.log("═══════════════════════════════════════════════════════════\n");
}

run().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
