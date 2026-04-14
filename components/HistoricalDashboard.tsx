// components/HistoricalDashboard.tsx
// Feature 4.9 — Historical Contest Dashboard
"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import {
  HistoryPayload,
  ContestHistoryEntry,
} from "@/app/api/user/[username]/history/route";
import Link from "next/link";

interface Props {
  payload: HistoryPayload;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const entry: ContestHistoryEntry = payload[0]?.payload;
  if (!entry) return null;

  const delta = entry.delta;
  const deltaColor = !delta
    ? "var(--text-3)"
    : delta > 0
      ? "var(--green)"
      : "var(--red)";

  return (
    <div
      className="font-mono text-xs p-3 rounded-lg"
      style={{
        background: "var(--surface-2)",
        border: "1px solid var(--border-2)",
        maxWidth: 220,
      }}
    >
      <p className="mb-2 font-semibold" style={{ color: "var(--amber)" }}>
        {entry.contestTitle}
      </p>
      <p style={{ color: "var(--text-2)" }}>
        Rating: {entry.rating.toFixed(2)}
      </p>
      {delta !== null && (
        <p style={{ color: deltaColor }}>
          {delta > 0 ? "+" : ""}
          {delta.toFixed(2)} change
        </p>
      )}
      <p style={{ color: "var(--text-3)" }}>
        Rank #{entry.rank.toLocaleString()}
      </p>
      <p style={{ color: "var(--text-3)" }}>
        {entry.problemsSolved}/{entry.totalProblems} solved
      </p>
    </div>
  );
};

export default function HistoricalDashboard({ payload }: Props) {
  const {
    username,
    entries,
    currentRating,
    peakRating,
    totalContests,
    biggestJump = null,
    totalSolved = 0,
    averageRank = null,
  } = payload;

  // Chart data — keep all points for the chart, label every Nth for X axis
  const chartData = entries.map((e) => ({
    ...e,
    // Short label for X axis
    shortTitle: e.contestTitle
      .replace("Weekly Contest ", "W")
      .replace("Biweekly Contest ", "BW"),
  }));

  const minRating = Math.min(...entries.map((e) => e.rating)) - 50;
  const maxRating = Math.max(...entries.map((e) => e.rating)) + 50;

  // Rating bands — LeetCode's official badge system
  // Knight: top 25% of rated users (≈1600–1999)
  // Guardian: top 5% of rated users (≈2000+)
  // Thresholds are approximate and shift with the global pool.
  const ratingBands = [
    { min: 0, max: 1849, label: "No Badge", color: "var(--text-primary)" },
    { min: 1850, max: 2249, label: "Knight ⚔️", color: "#FFA116" }, // LeetCode's official Orange
    { min: 2250, max: 9999, label: "Guardian 🛡️", color: "#EF4743" }  // LeetCode's official Red
  ];
  const currentBand = ratingBands.findLast(
    (b) => (currentRating ?? 0) >= b.min,
  );

  // Calculate streaks
  const recentEntries = [...entries].reverse().slice(0, 10);
  let currentStreak = 0;
  let streakType: "gain" | "loss" | null = null;
  for (const e of recentEntries) {
    if (e.delta === null) break;
    if (streakType === null) {
      streakType = e.delta >= 0 ? "gain" : "loss";
      currentStreak = 1;
    } else if (
      (streakType === "gain" && e.delta >= 0) ||
      (streakType === "loss" && e.delta < 0)
    ) {
      currentStreak++;
    } else {
      break;
    }
  }

  return (
    <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      {/* Header */}
      <div className="mb-8 fade-up">
        <button
          onClick={() => window.history.back()}
          className="font-mono text-xs mb-4 inline-block hover:underline cursor-pointer"
          style={{ color: "var(--text-3)", background: "none", border: "none", padding: 0 }}
        >
          ← Back
        </button>
        <h1 className="font-serif text-3xl font-bold mb-2">
          {username}
        </h1>
        <p className="text-sm" style={{ color: "var(--text-2)" }}>
          Rating history and contest performance over time
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-8 fade-up">
        <StatCard
          emoji="📈"
          label="Current Rating"
          value={currentRating?.toFixed(2) ?? "—"}
          sub={currentBand?.label}
          color={currentBand?.color ?? "var(--text)"}
        />
        <StatCard
          emoji="🏔"
          label="Peak Rating"
          value={peakRating?.toFixed(2) ?? "—"}
          sub="all time"
        />
        <StatCard
          emoji="🏁"
          label="Contests"
          value={String(totalContests)}
          sub="attended"
        />
        <StatCard
          emoji="📊"
          label="Avg Rank"
          value={averageRank !== null ? `#${averageRank.toLocaleString()}` : "—"}
          sub="last 10 contests"
        />
        <StatCard
          emoji="🚀"
          label="Biggest Jump"
          value={
            biggestJump !== null
              ? `+${biggestJump.toFixed(0)}`
              : "—"
          }
          sub="best rating Δ"
          color="var(--green)"
        />
        <StatCard
          emoji="🧩"
          label="Total Solved"
          value={String(totalSolved)}
          sub="all-time"
        />
        {currentStreak > 1 && (
          <StatCard
            emoji={streakType === "gain" ? "🔥" : "🥶"}
            label="Streak"
            value={`${currentStreak}`}
            sub={`consecutive ${streakType === "gain" ? "gains" : "drops"}`}
            color={streakType === "gain" ? "var(--green)" : "var(--red)"}
          />
        )}
      </div>

      {/* Rating chart */}
      <section className="card mb-8 fade-up" style={{ animationDelay: "60ms" }}>
        <h2 className="section-title mb-5">Rating History</h2>

        <ResponsiveContainer width="100%" height={300} minWidth={0}>
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 8, bottom: 0, left: 8 }}
          >
            <defs>
              <linearGradient id="ratingGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--amber)" stopOpacity={0.15} />
                <stop offset="100%" stopColor="var(--amber)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              vertical={false}
            />
            <XAxis
              dataKey="shortTitle"
              tick={{
                fontFamily: "var(--font-mono)",
                fontSize: 10,
                fill: "var(--text-3)",
              }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
              interval={Math.max(0, Math.floor(entries.length / 10) - 1)}
              angle={-30}
              textAnchor="end"
              height={40}
            />
            <YAxis
              domain={[minRating, maxRating]}
              tickFormatter={(v) => String(Math.round(v))}
              tick={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                fill: "var(--text-3)",
              }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip content={<CustomTooltip />} />

            {/* Rating band reference lines */}
            {[1400, 1600, 1800, 2000, 2200, 2400].map((level) =>
              level > minRating && level < maxRating ? (
                <ReferenceLine
                  key={level}
                  y={level}
                  stroke="var(--border-2)"
                  strokeDasharray="3 3"
                  label={{
                    value: String(level),
                    position: "right",
                    fontFamily: "var(--font-mono)",
                    fontSize: 9,
                    fill: "var(--text-3)",
                  }}
                />
              ) : null,
            )}

            <Area
              type="monotone"
              dataKey="rating"
              stroke="var(--amber)"
              strokeWidth={2}
              fill="url(#ratingGradient)"
              dot={{ r: 2.5, fill: "var(--amber)", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "var(--amber)", strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </section>

      {/* Contest table */}
      <section className="card fade-up" style={{ animationDelay: "100ms" }}>
        <h2 className="section-title mb-5">All Contests</h2>

        <div
          className="rounded-lg overflow-x-auto mobile-scroll"
          style={{ border: "1px solid var(--border)" }}
        >
          <table className="w-full font-mono text-xs">
            <thead>
              <tr style={{ background: "var(--surface-2)" }}>
                {["Contest", "Rank", "Rating", "Change", "Solved"].map((h) => (
                  <th
                    key={h}
                    className="text-left px-3 py-2.5 uppercase tracking-widest"
                    style={{ color: "var(--text-3)", fontWeight: 500, fontSize: "10px" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...entries].reverse().map((entry, i) => {
                const deltaColor =
                  entry.delta === null
                    ? "var(--text-3)"
                    : entry.delta > 0
                      ? "var(--green)"
                      : "var(--red)";

                return (
                  <tr
                    key={i}
                    className="transition-colors"
                    style={{
                      borderTop: "1px solid var(--border)",
                      background: i % 2 === 0 ? "transparent" : "var(--surface-2)",
                    }}
                  >
                    <td className="px-3 py-2.5">
                      <Link
                        href={`/contest/${entry.contestSlug}?username=${encodeURIComponent(username)}`}
                        className="hover:underline"
                        style={{ color: "var(--text-2)" }}
                      >
                        {entry.contestTitle}
                      </Link>
                    </td>
                    <td
                      className="px-3 py-2.5"
                      style={{ color: "var(--text-2)" }}
                    >
                      #{entry.rank.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5" style={{ color: "var(--blue)" }}>
                      {entry.rating.toFixed(2)}
                    </td>
                    <td
                      className="px-3 py-2.5 font-semibold"
                      style={{ color: deltaColor }}
                    >
                      {entry.delta !== null
                        ? `${entry.delta > 0 ? "+" : ""}${entry.delta.toFixed(2)}`
                        : "—"}
                    </td>
                    <td
                      className="px-3 py-2.5"
                      style={{ color: "var(--text-3)" }}
                    >
                      {entry.problemsSolved}/{entry.totalProblems}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({
  emoji,
  label,
  value,
  sub,
  color,
  warn,
}: {
  emoji: string;
  label: string;
  value: string;
  sub?: string;
  color?: string;
  warn?: boolean;
}) {
  return (
    <div className="card-inner">
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className="text-sm">{emoji}</span>
        <p
          className="font-mono text-[10px] uppercase tracking-widest"
          style={{ color: "var(--text-3)" }}
        >
          {label}
        </p>
      </div>
      <p
        className="font-mono text-lg font-bold"
        style={{ color: color ?? (warn ? "var(--red)" : "var(--text)") }}
      >
        {value}
      </p>
      {sub && (
        <p
          className="font-mono text-[10px] mt-1"
          style={{ color: "var(--text-3)" }}
        >
          {sub}
        </p>
      )}
    </div>
  );
}
