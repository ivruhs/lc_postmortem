// components/RankTrajectoryChart.tsx
"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceDot,
} from "recharts";
import { TimeBreakdownItem } from "@/lib/compute";

interface Props {
  trajectory: number[]; // 91-point array, index = minute
  timeBreakdown: TimeBreakdownItem[];
  contestStartTime: number; // absolute Unix timestamp
  isExact: boolean;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const rank = payload[0].value;

  // Check if this minute is a solve event
  const solveLabel = payload[0]?.payload?.solveLabel;

  return (
    <div
      className="font-mono text-xs p-3 rounded-lg"
      style={{
        background: "var(--surface-2)",
        border: "1px solid var(--border-2)",
      }}
    >
      <p style={{ color: "var(--text-3)" }}>Minute {label}</p>
      <p className="font-semibold text-sm" style={{ color: "var(--amber)" }}>
        #{rank?.toLocaleString()}
      </p>
      {solveLabel && (
        <p className="mt-1" style={{ color: "#34d399" }}>
          ✓ {solveLabel} solved here
        </p>
      )}
    </div>
  );
};

// Custom dot renderer — renders green circles at solve minutes
const SolveEventDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (!payload?.isSolveEvent || cx == null || cy == null) return null;

  return (
    <g>
      {/* Outer glow ring */}
      <circle
        cx={cx}
        cy={cy}
        r={10}
        fill="rgba(52, 211, 153, 0.15)"
        stroke="none"
      />
      {/* Inner dot */}
      <circle
        cx={cx}
        cy={cy}
        r={5}
        fill="#34d399"
        stroke="#0a0a0c"
        strokeWidth={2}
      />
      {/* Label above */}
      <text
        x={cx}
        y={cy - 14}
        textAnchor="middle"
        fill="#34d399"
        fontSize={10}
        fontFamily="var(--font-mono)"
        fontWeight={600}
      >
        {payload.solveLabel}
      </text>
    </g>
  );
};

export default function RankTrajectoryChart({
  trajectory,
  timeBreakdown,
  contestStartTime,
  isExact,
}: Props) {
  // Solve events: which minute each problem was solved
  // Solve events: calculate RAW minute (excluding 5-min penalties)
  const solveEventMap = new Map<number, string>();
  timeBreakdown.forEach((item, idx) => {
    if (item.myTime !== null) {
      // Use your exact interface property: myWAs
      const penaltyMinutes = item.myWAs * 5;

      const effectiveMinute = Math.ceil(item.myTime / 60);
      const rawMinute = effectiveMinute - penaltyMinutes;

      const clamped = Math.max(0, Math.min(rawMinute, 90));
      solveEventMap.set(clamped, `Q${idx + 1}`);
    }
  });

  const data = trajectory.map((rank, min) => ({
    min,
    rank,
    isSolveEvent: solveEventMap.has(min),
    solveLabel: solveEventMap.get(min) || null,
  }));

  // Y-axis: invert (lower rank = better), so we flip the domain
  const maxRank = Math.max(...trajectory);
  const minRank = Math.min(...trajectory);
  const padding = (maxRank - minRank) * 0.15;

  const finalRank = trajectory[trajectory.length - 1];

  // Solve events for legend
  // Solve events for legend
  const solveEvents = timeBreakdown
    .filter((item) => item.myTime !== null)
    .map((item, _i) => {
      const idx = timeBreakdown.indexOf(item);

      // Use your exact interface property: myWAs
      const penaltyMinutes = item.myWAs * 5;
      const effectiveMinute = Math.ceil(item.myTime! / 60);
      const rawMinute = effectiveMinute - penaltyMinutes;
      const clamped = Math.max(0, Math.min(rawMinute, 90));

      return {
        label: `Q${idx + 1}`,
        minute: rawMinute, // This will correctly say "at 49m" instead of "at 74m"
        rank: trajectory[clamped],
      };
    });

  return (
    <div>
      {/* Final rank callout */}
      <div className="flex items-baseline gap-3 mb-5">
        <span
          className="font-mono text-2xl font-bold num-enter"
          style={{ color: "var(--amber)" }}
        >
          #{finalRank.toLocaleString()}
        </span>
        <span className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
          final rank at 90 minutes
        </span>
      </div>

      <ResponsiveContainer width="100%" height={280} minWidth={0}>
        <AreaChart
          data={data}
          margin={{ top: 24, right: 12, bottom: 0, left: 8 }}
        >
          <defs>
            <linearGradient id="rankGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--amber)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--amber)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border)"
            vertical={false}
          />
          <XAxis
            dataKey="min"
            tickFormatter={(v) => `${v}m`}
            tick={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              fill: "var(--text-3)",
            }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
            interval={14}
          />
          <YAxis
            reversed // Lower rank (better) appears higher on chart
            tickFormatter={(v) =>
              `#${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`
            }
            tick={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              fill: "var(--text-3)",
            }}
            axisLine={false}
            tickLine={false}
            width={52}
            domain={[Math.max(1, minRank - padding), maxRank + padding]}
          />
          <Tooltip content={<CustomTooltip />} />

          <Area
            type="monotone"
            dataKey="rank"
            stroke="var(--amber)"
            strokeWidth={2}
            fill="url(#rankGradient)"
            dot={<SolveEventDot />}
            activeDot={{ r: 4, fill: "var(--amber)", strokeWidth: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>

      {/* Solve events legend row */}
      {solveEvents.length > 0 && (
        <div className="flex items-center gap-5 mt-4 flex-wrap">
          {solveEvents.map((ev) => (
            <div key={ev.label} className="flex items-center gap-2">
              <div
                className="w-2.5 h-2.5 rounded-full"
                style={{ background: "#34d399" }}
              />
              <span
                className="font-mono text-[10px]"
                style={{ color: "var(--text-2)" }}
              >
                <span style={{ color: "#34d399", fontWeight: 600 }}>
                  {ev.label}
                </span>{" "}
                at {ev.minute}m → #{ev.rank.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Notes */}
      <div className="flex items-center gap-4 mt-2 flex-wrap">
        <span
          className="font-mono text-[10px]"
          style={{ color: "var(--text-3)" }}
        >
          Y-axis: lower = better rank
        </span>
        <span
          className="font-mono text-[10px]"
          style={{ color: "var(--text-3)" }}
        >
          Graph plots raw submission time (excluding penalties)
        </span>
        {!isExact && (
          <span
            className="font-mono text-[10px]"
            style={{ color: "var(--amber)" }}
          >
            ◇ Sampled — ranks ±300 margin
          </span>
        )}
      </div>
    </div>
  );
}
