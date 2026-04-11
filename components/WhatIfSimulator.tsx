// components/WhatIfSimulator.tsx

"use client";

import { useMemo, useState } from "react";
import { WhatIfData, TimeBreakdownItem } from "@/lib/compute";

interface Props {
  whatIfData: WhatIfData;
  timeBreakdown: TimeBreakdownItem[];
}

export default function WhatIfSimulator({ whatIfData, timeBreakdown }: Props) {
  const unsolvedProblems = timeBreakdown.filter((t) => t.myTime === null);

  // Map: questionId → hypothetical minute
  const [hypotheticalMinutes, setHypotheticalMinutes] = useState<
    Record<string, number>
  >({});

  const [enabled, setEnabled] = useState<Record<string, boolean>>({});

  const hypotheticalRank = useMemo(() => {
    let newScore = whatIfData.myScore;

    // ── 1. Reconstruct True AC Times & Penalties ────────────────────────
    let maxAcTimestamp = whatIfData.contestStartTime;
    let totalPenaltySeconds = 0;

    // Extract your actual base solve times by stripping the WA penalties
    timeBreakdown.forEach((item) => {
      if (item.myTime !== null) {
        const penaltyForThisQ = item.myWAs * 300; // 5 mins = 300s
        totalPenaltySeconds += penaltyForThisQ;

        // item.myTime is relative seconds. Strip penalty to get pure AC time.
        const pureAcRelativeSeconds = item.myTime - penaltyForThisQ;
        const actualAcTimestamp =
          whatIfData.contestStartTime + pureAcRelativeSeconds;

        maxAcTimestamp = Math.max(maxAcTimestamp, actualAcTimestamp);
      }
    });

    // ── 2. Apply Hypothetical Solves ────────────────────────────────────
    for (const [questionId, minute] of Object.entries(hypotheticalMinutes)) {
      if (!enabled[questionId]) continue;

      const q = whatIfData.questions.find((q) => q.questionId === questionId);
      if (!q) continue;

      newScore += q.credit;

      // Update the max AC timestamp with our hypothetical solve
      const hypotheticalAcTimestamp = whatIfData.contestStartTime + minute * 60;
      maxAcTimestamp = Math.max(maxAcTimestamp, hypotheticalAcTimestamp);

      // Note: We assume 0 WAs for hypothetical solves to keep it optimistic!
    }

    // ── 3. Calculate flawless LeetCode finish time ──────────────────────
    const newFinish = maxAcTimestamp + totalPenaltySeconds;

    // ── 4. Tier-aware estimation (Your brilliant logic) ─────────────────
    if (
      !whatIfData.isExact &&
      whatIfData.scoreTiers &&
      whatIfData.scoreTiers.length > 0
    ) {
      let rank = 1;
      const { scoreTiers, precomputedScores } = whatIfData;

      for (const tier of scoreTiers) {
        const tierSampleUsers = precomputedScores.filter(
          (p) => p.score === tier.score,
        );
        const tierSampleCount = tierSampleUsers.length;

        if (tier.score > newScore) {
          rank += tier.totalUsers; // Everyone here beats me
        } else if (tier.score === newScore) {
          // Tie-break using our flawlessly reconstructed finish time
          const fasterInTier = tierSampleUsers.filter(
            (p) => p.finishTime < newFinish,
          ).length;

          if (tierSampleCount > 0) {
            rank += Math.round(
              (fasterInTier / tierSampleCount) * tier.totalUsers,
            );
          }
        }
      }
      return Math.min(whatIfData.totalParticipants, rank);
    }

    // ── 5. Exact / Fallback logic (Fixed scaling math) ──────────────────
    let peopleBeatingMe = 0;

    for (const p of whatIfData.precomputedScores) {
      if (
        p.score > newScore ||
        (p.score === newScore && p.finishTime < newFinish)
      ) {
        peopleBeatingMe++;
      }
    }

    if (!whatIfData.isExact) {
      const sampleSize = whatIfData.precomputedScores.length;
      // Scale only the people beating you, then add 1 for yourself
      const scaledRank =
        1 +
        Math.round(
          (peopleBeatingMe / sampleSize) * whatIfData.totalParticipants,
        );
      return Math.min(whatIfData.totalParticipants, scaledRank);
    }

    return Math.min(whatIfData.totalParticipants, 1 + peopleBeatingMe);
  }, [hypotheticalMinutes, enabled, whatIfData, timeBreakdown]);

  const anyEnabled = Object.values(enabled).some(Boolean);

  if (unsolvedProblems.length === 0) {
    return (
      <div
        className="flex items-center gap-3 p-4 rounded-lg"
        style={{
          background: "var(--green-dim)",
          border: "1px solid rgba(52, 211, 153, 0.15)",
        }}
      >
        <span className="text-lg">🎉</span>
        <div>
          <p
            className="font-semibold text-sm"
            style={{ color: "var(--green)" }}
          >
            Perfect solve!
          </p>
          <p className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
            You solved all problems — nothing to simulate.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm" style={{ color: "var(--text-2)" }}>
        Toggle unsolved problems and set hypothetical solve times to see how
        your rank would change.
      </p>
      <p className="font-mono text-[10px]" style={{ color: "var(--text-3)" }}>
        Note: After turning a toggle on, move the slider once to apply that
        problem into the hypothetical rank calculation.
      </p>

      {unsolvedProblems.map((item) => {
        const qId = item.question.questionId;
        const qIdx = timeBreakdown.indexOf(item) + 1;
        const minute = hypotheticalMinutes[qId] ?? 60;
        const isOn = enabled[qId] ?? false;

        return (
          <div
            key={qId}
            className="card-inner transition-all"
            style={
              isOn
                ? {
                    borderColor: "rgba(229, 160, 13, 0.25)",
                    background: "var(--surface-3)",
                  }
                : {}
            }
          >
            <div className="flex items-start justify-between gap-4 mb-3 flex-wrap">
              <div>
                <p
                  className="font-mono text-xs font-semibold"
                  style={{
                    color: isOn ? "var(--amber)" : "var(--text-2)",
                  }}
                >
                  Q{qIdx} — {item.question.title}
                </p>
                <p
                  className="font-mono text-[10px] mt-0.5"
                  style={{ color: "var(--text-3)" }}
                >
                  +{item.question.credit} pts if solved
                </p>
              </div>

              {/* Custom toggle */}
              <div
                className="toggle-track"
                data-on={String(isOn)}
                onClick={() =>
                  setEnabled((prev) => ({
                    ...prev,
                    [qId]: !prev[qId],
                  }))
                }
              >
                <div className="toggle-thumb" />
              </div>
            </div>

            {isOn && (
              <div className="flex flex-col gap-2 mt-2">
                <div className="flex justify-between">
                  <span
                    className="font-mono text-xs"
                    style={{ color: "var(--text-3)" }}
                  >
                    Hypothetical solve at:
                  </span>

                  <span
                    className="font-mono text-xs font-bold"
                    style={{ color: "var(--amber)" }}
                  >
                    {minute}m
                  </span>
                </div>

                <input
                  type="range"
                  min={1}
                  max={89}
                  value={minute}
                  onChange={(e) =>
                    setHypotheticalMinutes((prev) => ({
                      ...prev,
                      [qId]: Number(e.target.value),
                    }))
                  }
                />

                <div
                  className="flex justify-between font-mono text-[10px]"
                  style={{ color: "var(--text-3)" }}
                >
                  <span>1 min</span>
                  <span>89 min</span>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {anyEnabled && (
        <div
          className="card-inner text-center py-5"
          style={{
            borderColor: "rgba(229, 160, 13, 0.3)",
            background: "var(--amber-glow)",
          }}
        >
          <p
            className="font-mono text-[10px] uppercase tracking-widest mb-1.5"
            style={{ color: "var(--text-3)" }}
          >
            Hypothetical Rank
          </p>

          <p
            className="font-mono text-3xl font-bold num-enter"
            style={{ color: "var(--amber)" }}
          >
            #{hypotheticalRank.toLocaleString()}
          </p>

          {!whatIfData.isExact && (
            <p
              className="font-mono text-[10px] mt-1.5"
              style={{ color: "var(--text-3)" }}
            >
              ◇ Estimated — tier-based interpolation
            </p>
          )}
        </div>
      )}
    </div>
  );
}
