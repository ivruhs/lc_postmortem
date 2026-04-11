// app/contest/[slug]/compare/ComparePageClient.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { ContestAnalysis } from "@/lib/compute";
import { RatingData } from "@/app/api/contest/[slug]/rating/route";
import { ContestInfo } from "@/types";
import ApproximateBanner from "@/components/ApproximateBanner";

interface Props {
  slug: string;
  user1: string;
  user2: string;
  analysis1: ContestAnalysis | null;
  analysis2: ContestAnalysis | null;
  rating1: RatingData | null;
  rating2: RatingData | null;
  isExact: boolean;
  totalParticipants: number;
  contestInfo: ContestInfo;
}

export default function ComparePageClient({
  slug,
  user1,
  user2,
  analysis1,
  analysis2,
  rating1: initRating1,
  rating2: initRating2,
  isExact,
  totalParticipants,
  contestInfo,
}: Props) {
  const [rating1, setRating1] = useState<RatingData | null>(initRating1);
  const [rating2, setRating2] = useState<RatingData | null>(initRating2);

  // Client-side fetch for any missing rating data
  useEffect(() => {
    if (!rating1) {
      fetch(`/api/contest/${slug}/rating?user=${encodeURIComponent(user1)}`)
        .then((r) => r.json())
        .then(setRating1)
        .catch(() => { });
    }
    if (!rating2) {
      fetch(`/api/contest/${slug}/rating?user=${encodeURIComponent(user2)}`)
        .then((r) => r.json())
        .then(setRating2)
        .catch(() => { });
    }
  }, []);

  return (
    <div className="relative z-10 min-h-screen">
      {/* Sticky nav */}
      <nav
        className="sticky top-0 z-20 px-6 py-3 flex items-center justify-between"
        style={{
          background: "rgba(10, 10, 12, 0.85)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <Link
          href={`/contest/${slug}?username=${encodeURIComponent(user1)}`}
          className="font-mono text-xs hover:underline"
          style={{ color: "var(--text-3)" }}
        >
          ← Back to {user1}
        </Link>
        <span className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
          {slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} ·
          Comparison
        </span>
      </nav>

      <main className="max-w-5xl mx-auto px-6 py-10">
        {!isExact && <ApproximateBanner className="mb-6" />}

        {/* Header */}
        <div className="card mb-6 fade-up">
          <p
            className="font-mono text-xs uppercase tracking-widest mb-4"
            style={{ color: "var(--text-3)" }}
          >
            Head-to-Head
          </p>
          <div className="grid grid-cols-3 gap-4 items-center">
            <UserSummary
              username={user1}
              analysis={analysis1}
              rating={rating1}
              totalParticipants={totalParticipants}
              align="left"
            />
            <div className="text-center">
              <span
                className="font-mono text-2xl font-semibold"
                style={{ color: "var(--border-2)" }}
              >
                vs
              </span>
            </div>
            <UserSummary
              username={user2}
              analysis={analysis2}
              rating={rating2}
              totalParticipants={totalParticipants}
              align="right"
            />
          </div>
        </div>

        {/* Rating delta row */}
        {(rating1 || rating2) && (
          <div className="card mb-6 fade-up" style={{ animationDelay: "60ms" }}>
            <h2 className="section-title mb-4">Rating Change</h2>
            <div className="grid grid-cols-2 gap-6">
              <RatingCard username={user1} rating={rating1} />
              <RatingCard username={user2} rating={rating2} />
            </div>
          </div>
        )}

        {/* Rivalry Stats: First Blood & Penalties */}
        {analysis1 && analysis2 && (
          <div
            className="mb-6 fade-up flex flex-col gap-4"
            style={{ animationDelay: "70ms" }}
          >
            <FirstBlood
              analysis1={analysis1}
              analysis2={analysis2}
              user1={user1}
              user2={user2}
            />
            <PenaltyShootout
              analysis1={analysis1}
              analysis2={analysis2}
              user1={user1}
              user2={user2}
            />
          </div>
        )}

        {/* Trajectory Duel Chart */}
        {analysis1 && analysis2 && (
          <div className="card mb-6 fade-up" style={{ animationDelay: "80ms" }}>
            <h2 className="section-title mb-2">Trajectory Duel</h2>
            <DualTrajectoryChart
              analysis1={analysis1}
              analysis2={analysis2}
              user1={user1}
              user2={user2}
            />
          </div>
        )}

        {/* Per-problem breakdown */}
        {analysis1 && analysis2 && (
          <div className="card mb-6 fade-up" style={{ animationDelay: "90ms" }}>
            <h2 className="section-title mb-5">Per-Problem Breakdown</h2>
            <PerProblemTable
              analysis1={analysis1}
              analysis2={analysis2}
              user1={user1}
              user2={user2}
              contestInfo={contestInfo}
            />
          </div>
        )}

        {/* Rank gap explanation */}
        {analysis1 && analysis2 && (
          <div
            className="card mb-6 fade-up"
            style={{ animationDelay: "100ms" }}
          >
            <h2 className="section-title mb-5">Rank Gap Explained</h2>
            <RankGapExplanation
              analysis1={analysis1}
              analysis2={analysis2}
              user1={user1}
              user2={user2}
            />
          </div>
        )}
      </main>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function UserSummary({
  username,
  analysis,
  rating,
  totalParticipants,
  align,
}: {
  username: string;
  analysis: ContestAnalysis | null;
  rating: RatingData | null;
  totalParticipants: number;
  align: "left" | "right";
}) {
  const isRight = align === "right";

  if (!analysis) {
    return (
      <div
        className={`flex flex-col gap-1 ${isRight ? "items-end text-right" : ""}`}
      >
        <p
          className="font-mono text-sm font-semibold"
          style={{ color: "var(--text)" }}
        >
          {username}
        </p>
        <p className="font-mono text-xs" style={{ color: "var(--red)" }}>
          Not in dataset
        </p>
      </div>
    );
  }

  const pct = ((analysis.me.rank / totalParticipants) * 100).toFixed(1);

  return (
    <div
      className={`flex flex-col gap-2 ${isRight ? "items-end text-right" : ""}`}
    >
      <p
        className="font-mono text-sm font-semibold"
        style={{ color: "var(--text)" }}
      >
        {username}
      </p>
      <p
        className="font-mono text-2xl font-bold"
        style={{ color: "var(--amber)" }}
      >
        #{analysis.me.rank.toLocaleString()}
      </p>
      <p className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
        Top {pct}% · Score {analysis.me.score}
      </p>
    </div>
  );
}

function RatingCard({
  username,
  rating,
}: {
  username: string;
  rating: RatingData | null;
}) {
  if (!rating) {
    return (
      <div className="card-inner">
        <p
          className="font-mono text-xs mb-1"
          style={{ color: "var(--text-3)" }}
        >
          {username}
        </p>
        <p className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
          Loading…
        </p>
      </div>
    );
  }

  const deltaColor = !rating.delta
    ? "var(--text-3)"
    : rating.delta > 0
      ? "var(--green)"
      : "var(--red)";
  const deltaStr =
    rating.delta !== null
      ? `${rating.delta > 0 ? "+" : ""}${rating.delta.toFixed(2)}`
      : "—";

  return (
    <div className="card-inner">
      <p
        className="font-mono text-xs uppercase tracking-widest mb-3"
        style={{ color: "var(--text-3)" }}
      >
        {username}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p
            className="font-mono text-xs mb-0.5"
            style={{ color: "var(--text-3)" }}
          >
            Old Rating
          </p>
          <p className="font-mono text-lg" style={{ color: "var(--text-2)" }}>
            {rating.oldRating?.toFixed(2) ?? "—"}
          </p>
        </div>
        <div>
          <p
            className="font-mono text-xs mb-0.5"
            style={{ color: "var(--text-3)" }}
          >
            New Rating
          </p>
          <p className="font-mono text-lg" style={{ color: "var(--blue)" }}>
            {rating.newRating?.toFixed(2) ?? "—"}
          </p>
        </div>
        <div>
          <p
            className="font-mono text-xs mb-0.5"
            style={{ color: "var(--text-3)" }}
          >
            Change
          </p>
          <p
            className="font-mono text-xl font-bold"
            style={{ color: deltaColor }}
          >
            {deltaStr}
          </p>
        </div>
        {rating.expectedRating !== null && (
          <div>
            <p
              className="font-mono text-xs mb-0.5"
              style={{ color: "var(--text-3)" }}
            >
              Expected
            </p>
            <p className="font-mono text-lg" style={{ color: "var(--text-3)" }}>
              {rating.expectedRating.toFixed(2)}
            </p>
          </div>
        )}
      </div>
      <p
        className="font-mono text-[10px] mt-3"
        style={{ color: "var(--text-3)" }}
      >
        Probable values. Final rating can vary by approximately ±10.
      </p>
    </div>
  );
}

function PerProblemTable({
  analysis1,
  analysis2,
  user1,
  user2,
  contestInfo,
}: {
  analysis1: ContestAnalysis;
  analysis2: ContestAnalysis;
  user1: string;
  user2: string;
  contestInfo: ContestInfo;
}) {
  const fmtTime = (secs: number | null) =>
    secs === null ? "DNF" : `${(secs / 60).toFixed(1)}m`;

  return (
    <div className="overflow-x-auto">
      <table className="w-full font-mono text-xs">
        <thead>
          <tr style={{ borderBottom: "1px solid var(--border)" }}>
            <th
              className="text-left py-2 pr-4"
              style={{ color: "var(--text-3)" }}
            >
              Problem
            </th>
            <th
              className="text-right py-2 px-3"
              style={{ color: "var(--amber)" }}
            >
              {user1}
            </th>
            <th
              className="text-right py-2 px-3"
              style={{ color: "var(--blue)" }}
            >
              {user2}
            </th>
            <th
              className="text-right py-2 pl-3"
              style={{ color: "var(--text-3)" }}
            >
              Δ (min)
            </th>
          </tr>
        </thead>
        <tbody>
          {contestInfo.questions.map((q, i) => {
            const t1 = analysis1.timeBreakdown.find(
              (t) => t.question.questionId === q.questionId,
            );
            const t2 = analysis2.timeBreakdown.find(
              (t) => t.question.questionId === q.questionId,
            );

            const time1 = t1?.myTime ?? null;
            const time2 = t2?.myTime ?? null;
            const diff =
              time1 !== null && time2 !== null
                ? +((time1 - time2) / 60).toFixed(1)
                : null;

            const winner =
              diff === null
                ? null
                : diff < 0
                  ? "user1"
                  : diff > 0
                    ? "user2"
                    : "tie";

            return (
              <tr
                key={q.questionId}
                style={{ borderBottom: "1px solid var(--border)" }}
              >
                <td className="py-2 pr-4" style={{ color: "var(--text-2)" }}>
                  Q{i + 1} · {q.title}
                </td>
                <td
                  className="py-2 px-3 text-right"
                  style={{
                    color:
                      time1 === null
                        ? "var(--red)"
                        : winner === "user1"
                          ? "var(--green)"
                          : "var(--amber)",
                  }}
                >
                  {fmtTime(time1)}
                  {t1?.myWAs ? ` (${t1.myWAs}WA)` : ""}
                </td>
                <td
                  className="py-2 px-3 text-right"
                  style={{
                    color:
                      time2 === null
                        ? "var(--red)"
                        : winner === "user2"
                          ? "var(--green)"
                          : "var(--blue)",
                  }}
                >
                  {fmtTime(time2)}
                  {t2?.myWAs ? ` (${t2.myWAs}WA)` : ""}
                </td>
                <td
                  className="py-2 pl-3 text-right"
                  style={{
                    color:
                      diff === null
                        ? "var(--text-3)"
                        : diff > 0
                          ? "var(--blue)" // user2 was faster
                          : diff < 0
                            ? "var(--amber)" // user1 was faster
                            : "var(--text-3)",
                  }}
                >
                  {diff === null
                    ? "—"
                    : diff === 0
                      ? "tie"
                      : `${Math.abs(diff).toFixed(1)}m`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RankGapExplanation({
  analysis1,
  analysis2,
  user1,
  user2,
}: {
  analysis1: ContestAnalysis;
  analysis2: ContestAnalysis;
  user1: string;
  user2: string;
}) {
  const rankGap = analysis1.me.rank - analysis2.me.rank;
  const leader = rankGap > 0 ? user2 : user1;
  const trailer = rankGap > 0 ? user1 : user2;
  const absGap = Math.abs(rankGap);

  const scoreDiff = analysis1.me.score - analysis2.me.score;
  const finishDiff =
    analysis1.me.finishTime -
    analysis1.whatIfData.contestStartTime -
    (analysis2.me.finishTime - analysis2.whatIfData.contestStartTime);

  // Per-problem time differences
  const problemDeltas = analysis1.timeBreakdown
    .map((t1) => {
      const t2 = analysis2.timeBreakdown.find(
        (t) => t.question.questionId === t1.question.questionId,
      );
      if (!t2) return null;

      const diff1solved = t1.myTime !== null;
      const diff2solved = t2.myTime !== null;

      if (diff1solved && !diff2solved) {
        return {
          label: t1.question.title,
          explanation: `${user1} solved it; ${user2} didn't — this single difference carries a large rank gap`,
          impact: "high" as const,
        };
      }
      if (!diff1solved && diff2solved) {
        return {
          label: t1.question.title,
          explanation: `${user2} solved it; ${user1} didn't`,
          impact: "high" as const,
        };
      }
      if (diff1solved && diff2solved) {
        const timeDiff = (t1.myTime! - t2.myTime!) / 60;
        if (Math.abs(timeDiff) > 5) {
          return {
            label: t1.question.title,
            explanation: `${timeDiff > 0 ? user1 : user2} was ${Math.abs(timeDiff).toFixed(1)} min slower`,
            impact: "medium" as const,
          };
        }
      }
      return null;
    })
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-4">
      <div className="card-inner">
        <p
          className="font-mono text-xs mb-2"
          style={{ color: "var(--text-3)" }}
        >
          Overall gap
        </p>
        <p
          className="font-mono text-lg font-semibold"
          style={{ color: "var(--text)" }}
        >
          {leader} is ahead by {absGap.toLocaleString()} ranks
        </p>
        <div
          className="flex gap-4 mt-2 font-mono text-xs"
          style={{ color: "var(--text-3)" }}
        >
          {scoreDiff !== 0 && (
            <span>
              Score: {user1} {scoreDiff > 0 ? "+" : ""}
              {scoreDiff} pts vs {user2}
            </span>
          )}
          {scoreDiff === 0 && (
            <span>
              Same score — gap is entirely from finish time (
              {Math.abs(finishDiff / 60).toFixed(1)} min difference)
            </span>
          )}
        </div>
      </div>

      {problemDeltas.length > 0 && (
        <div className="flex flex-col gap-2">
          <p
            className="font-mono text-xs uppercase tracking-widest"
            style={{ color: "var(--text-3)" }}
          >
            Key Differentiators
          </p>
          {problemDeltas.map((d, i) => (
            <div
              key={i}
              className="card-inner"
              style={{
                borderColor:
                  d!.impact === "high" ? "var(--amber)" : "var(--border)",
              }}
            >
              <p
                className="font-mono text-xs font-semibold mb-1"
                style={{ color: "var(--text-2)" }}
              >
                {d!.label}
              </p>
              <p
                className="font-mono text-xs"
                style={{ color: "var(--text-3)" }}
              >
                {d!.explanation}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DualTrajectoryChart({
  analysis1,
  analysis2,
  user1,
  user2,
}: {
  analysis1: ContestAnalysis;
  analysis2: ContestAnalysis;
  user1: string;
  user2: string;
}) {
  const chartData = analysis1.rankTrajectory.map((rank1, minute) => ({
    minute,
    [user1]: rank1,
    [user2]: analysis2.rankTrajectory[minute] || null,
  }));

  return (
    <div className="w-full mt-4">
      <ResponsiveContainer width="100%" height={260} minWidth={0}>
        <LineChart data={chartData}>
          <XAxis
            dataKey="minute"
            stroke="var(--text-3)"
            fontSize={10}
            tickFormatter={(v) => `${v}m`}
          />
          <YAxis reversed stroke="var(--text-3)" fontSize={10} />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--surface-2)",
              borderColor: "var(--border-2)",
              borderRadius: "8px",
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
            }}
            itemStyle={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}
          />
          <Line
            type="stepAfter"
            dataKey={user1}
            stroke="var(--amber)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="stepAfter"
            dataKey={user2}
            stroke="var(--blue)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function PenaltyShootout({
  analysis1,
  analysis2,
  user1,
  user2,
}: {
  analysis1: ContestAnalysis;
  analysis2: ContestAnalysis;
  user1: string;
  user2: string;
}) {
  const getWAs = (analysis: ContestAnalysis) =>
    analysis.timeBreakdown.reduce((sum, item) => sum + (item.myWAs || 0), 0);

  const was1 = getWAs(analysis1);
  const was2 = getWAs(analysis2);

  return (
    <div className="grid grid-cols-2 gap-4 mt-4">
      <div
        className="card-inner text-center"
        style={{ borderColor: was1 === 0 ? "var(--green)" : "var(--border)" }}
      >
        <p
          className="font-mono text-xs uppercase mb-1"
          style={{ color: "var(--text-3)" }}
        >
          {user1} Penalties
        </p>
        <p
          className="font-mono text-xl font-semibold"
          style={{ color: was1 === 0 ? "var(--green)" : "var(--amber)" }}
        >
          {was1 === 0 ? "Clean Sheet 🛡️" : `${was1} WAs (${was1 * 5} min)`}
        </p>
      </div>
      <div
        className="card-inner text-center"
        style={{ borderColor: was2 === 0 ? "var(--green)" : "var(--border)" }}
      >
        <p
          className="font-mono text-xs uppercase mb-1"
          style={{ color: "var(--text-3)" }}
        >
          {user2} Penalties
        </p>
        <p
          className="font-mono text-xl font-semibold"
          style={{ color: was2 === 0 ? "var(--green)" : "var(--blue)" }}
        >
          {was2 === 0 ? "Clean Sheet 🛡️" : `${was2} WAs (${was2 * 5} min)`}
        </p>
      </div>
    </div>
  );
}

function FirstBlood({
  analysis1,
  analysis2,
  user1,
  user2,
}: {
  analysis1: ContestAnalysis;
  analysis2: ContestAnalysis;
  user1: string;
  user2: string;
}) {
  const acs1 = analysis1.me.submissions
    .filter((s) => s.status === 10)
    .map((s) => s.timestamp);
  const acs2 = analysis2.me.submissions
    .filter((s) => s.status === 10)
    .map((s) => s.timestamp);

  const min1 = acs1.length > 0 ? Math.min(...acs1) : Infinity;
  const min2 = acs2.length > 0 ? Math.min(...acs2) : Infinity;

  let text = "No one scored.";
  let color = "var(--text-3)";

  if (min1 < min2) {
    text = `${user1} drew First Blood 🩸`;
    color = "var(--amber)";
  } else if (min2 < min1) {
    text = `${user2} drew First Blood 🩸`;
    color = "var(--blue)";
  } else if (min1 !== Infinity && min1 === min2) {
    text = "Simultaneous First Blood ⚔️";
    color = "var(--green)";
  }

  return (
    <div className="card-inner text-center mt-4" style={{ borderColor: color }}>
      <p className="font-mono text-sm font-semibold" style={{ color }}>
        {text}
      </p>
      <p
        className="font-mono text-[10px] mt-1"
        style={{ color: "var(--text-3)" }}
      >
        (First Blood means who got the first accepted submission earlier.)
      </p>
    </div>
  );
}
