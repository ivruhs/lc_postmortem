// components/ProblemFunnelChart.tsx
"use client";

import { ProblemFunnelItem } from "@/lib/compute";
import { Participant } from "@/types";

interface Props {
  funnel: ProblemFunnelItem[];
  me: Participant;
}

export default function ProblemFunnelChart({ funnel, me }: Props) {
  // Find max solve rate for width normalization
  const maxRate = Math.max(...funnel.map((f) => f.solveRate), 1);

  return (
    <div className="flex flex-col gap-3">
      {funnel.map((item, i) => {
        const meSolved = me.submissions.some(
          (s) => s.problemSlug === item.question.questionId && s.status === 10,
        );
        const isSep = item.isRankSeparator;

        // Funnel narrowing: width proportional to solve rate
        const barWidth = Math.max(20, (item.solveRate / maxRate) * 100);

        return (
          <div
            key={item.question.questionId}
            className="relative overflow-hidden rounded-lg transition-all"
            style={{
              background: isSep ? "var(--amber-glow)" : "var(--surface-2)",
              border: `1px solid ${
                isSep
                  ? "rgba(229, 160, 13, 0.35)"
                  : meSolved
                    ? "rgba(31, 139, 91, 0.45)"
                    : "rgba(199, 74, 60, 0.45)"
              }`,
              padding: "0.875rem 1.25rem",
            }}
          >
            {/* Solve rate fill bar behind */}
            <div
              className="absolute inset-y-0 left-0 rounded-lg"
              style={{
                width: `${barWidth}%`,
                background: meSolved
                  ? "rgba(31, 139, 91, 0.24)"
                  : "rgba(199, 74, 60, 0.2)",
                transition: "width 800ms cubic-bezier(0.16, 1, 0.3, 1)",
              }}
            />

            {/* Strong left accent rail so solved/unsolved stands out clearly */}
            <div
              className="absolute inset-y-0 left-0"
              style={{
                width: "4px",
                background: meSolved ? "var(--green)" : "var(--red)",
              }}
            />

            <div className="relative flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="font-mono text-xs font-bold"
                    style={{
                      color: meSolved ? "var(--green)" : "var(--red)",
                      background: meSolved
                        ? "rgba(31, 139, 91, 0.16)"
                        : "rgba(199, 74, 60, 0.14)",
                      border: `1px solid ${
                        meSolved
                          ? "rgba(31, 139, 91, 0.35)"
                          : "rgba(199, 74, 60, 0.35)"
                      }`,
                      borderRadius: "999px",
                      padding: "2px 8px",
                    }}
                  >
                    {meSolved ? "✓" : "✕"} Q{i + 1}
                  </span>
                  <span className="text-sm" style={{ color: "var(--text-2)" }}>
                    {item.question.title}
                  </span>
                  {isSep && (
                    <span className="badge badge-amber">★ Rank Separator</span>
                  )}
                </div>
                <span
                  className="font-mono text-sm font-bold shrink-0"
                  style={{
                    color:
                      item.solveRate > 50
                        ? "var(--green)"
                        : item.solveRate > 20
                          ? "var(--amber)"
                          : "var(--red)",
                  }}
                >
                  {item.solveRate.toFixed(1)}%
                </span>
              </div>

              <div
                className="flex gap-4 font-mono text-[10px]"
                style={{ color: "var(--text-3)" }}
              >
                <span>{item.acCount.toLocaleString()} solved</span>
                {item.medianTime !== null && (
                  <span>median {(item.medianTime / 60).toFixed(1)}m</span>
                )}
                {!meSolved && (
                  <span
                    className="font-semibold"
                    style={{ color: "var(--red)" }}
                  >
                    Not solved
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
