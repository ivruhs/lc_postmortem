// components/CohortSection.tsx
"use client";

import { CohortStats } from "@/lib/compute";
import { Participant } from "@/types";

interface Props {
  cohortStats: CohortStats;
  me: Participant;
  contestStartTime: number;
}

export default function CohortSection({
  cohortStats,
  me,
  contestStartTime,
}: Props) {
  const { score, cohortSize, medianFinish, myPercentileInCohort } = cohortStats;

  // 1. Calculate the Median Time Difference
  const myRelFinish = me.finishTime - contestStartTime;
  const medRelFinish = medianFinish - contestStartTime;
  const diffSec = myRelFinish - medRelFinish;
  const diffMin = Math.abs(diffSec / 60).toFixed(1);
  const isFaster = diffSec < 0;

  // myPercentileInCohort = the % of score-matched peers you finished faster than.
  const beatPercent = myPercentileInCohort;
  const topPercent = 100 - beatPercent;

  // Percentile bar width (capped 0-100) based on how many people you BEAT
  const pctWidth = Math.min(100, Math.max(0, beatPercent));

  return (
    <div className="flex flex-col gap-4">
      {/* Score Tier */}
      <div className="card-inner">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-sm">🎯</span>
          <p
            className="font-mono text-[10px] uppercase tracking-widest"
            style={{ color: "var(--text-3)" }}
          >
            Score Tier
          </p>
        </div>
        <p
          className="font-mono text-2xl font-bold"
          style={{ color: "var(--amber)" }}
        >
          {score} pts
        </p>
        <p
          className="font-mono text-[10px] mt-1"
          style={{ color: "var(--text-3)" }}
        >
          ~{cohortSize.toLocaleString()} contestants scored the same
        </p>
      </div>

      {/* Cohort Percentile — with visual bar */}
      <div className="card-inner">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-sm">📊</span>
          <p
            className="font-mono text-[10px] uppercase tracking-widest"
            style={{ color: "var(--text-3)" }}
          >
            Within Your Cohort
          </p>
        </div>
        <p
          className="font-mono text-2xl font-bold"
          style={{
            // If you beat more than 50% of people, you get green!
            color: beatPercent >= 50 ? "var(--green)" : "var(--red)",
          }}
        >
          Top {topPercent.toFixed(0)}%
        </p>

        {/* Visual percentile bar */}
        <div className="mt-3 mb-1.5">
          <div
            className="h-2 rounded-full overflow-hidden"
            style={{ background: "var(--border-2)" }}
          >
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${pctWidth}%`,
                background:
                  beatPercent >= 50
                    ? "var(--green)"
                    : beatPercent >= 25
                      ? "var(--amber)"
                      : "var(--red)",
                opacity: 0.8,
              }}
            />
          </div>
          <div className="flex justify-between mt-1">
            <span
              className="font-mono text-[9px]"
              style={{ color: "var(--text-3)" }}
            >
              Slowest
            </span>
            <span
              className="font-mono text-[9px]"
              style={{ color: "var(--text-3)" }}
            >
              Fastest
            </span>
          </div>
        </div>

        <p className="font-mono text-[10px]" style={{ color: "var(--text-3)" }}>
          Faster than {beatPercent.toFixed(0)}% of score-{score} peers
        </p>
      </div>

      {/* vs Cohort Median */}
      <div className="card-inner">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-sm">{isFaster ? "⚡" : "🐌"}</span>
          <p
            className="font-mono text-[10px] uppercase tracking-widest"
            style={{ color: "var(--text-3)" }}
          >
            vs. Cohort Median
          </p>
        </div>
        <p
          className="font-mono text-lg font-bold"
          style={{ color: isFaster ? "var(--green)" : "var(--amber)" }}
        >
          {isFaster ? "−" : "+"}
          {diffMin}m
        </p>
        <p
          className="font-mono text-[10px] mt-1"
          style={{ color: "var(--text-3)" }}
        >
          {isFaster
            ? `You finished ${diffMin} minutes faster than the median in your tier`
            : `You were ${diffMin} minutes slower than the median in your tier`}
        </p>
      </div>
    </div>
  );
}
