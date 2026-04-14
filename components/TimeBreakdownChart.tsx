// components/TimeBreakdownChart.tsx
"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import { TimeBreakdownItem } from "@/lib/compute";

interface Props {
  timeBreakdown: TimeBreakdownItem[];
  contestDuration: number; // relative seconds
}

const CONTEST_DURATION = 5400; // 90 min in seconds

function secToMin(s: number | null) {
  if (s === null) return null;
  return +(s / 60).toFixed(2);
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const entry = payload[0]?.payload;
  return (
    <div
      className="font-mono text-xs p-3 rounded-lg"
      style={{
        background: "var(--surface-2)",
        border: "1px solid var(--border-2)",
        color: "var(--text)",
        maxWidth: 240,
      }}
    >
      <p className="font-semibold mb-2" style={{ color: "var(--amber)" }}>
        {entry?.fullName || label}
      </p>
      {payload.map((p: any) => (
        <p
          key={p.name}
          className="flex justify-between gap-4"
          style={{ color: p.color }}
        >
          <span>{p.name}</span>
          <span className="font-semibold">
            {p.value !== null ? `${p.value}m` : "DNF"}
          </span>
        </p>
      ))}
      {entry?.myWAs > 0 && (
        <p
          className="mt-1.5 pt-1.5"
          style={{ color: "var(--red)", borderTop: "1px solid var(--border)" }}
        >
          {entry.myWAs} wrong attempt{entry.myWAs > 1 ? "s" : ""} (−
          {entry.myWAs * 5}m penalty)
        </p>
      )}
      {entry?.rankPositionsLost > 0 && (
        <p style={{ color: "var(--text-3)" }}>
          ~{entry.rankPositionsLost} rank positions lost
        </p>
      )}
    </div>
  );
};

export default function TimeBreakdownChart({ timeBreakdown }: Props) {
  const data = timeBreakdown.map((item, i) => {
    const myMin = secToMin(item.myTime);
    const medMin = secToMin(item.median);
    const p75Min = secToMin(item.p75);

    return {
      name: `Q${i + 1}`,
      fullName: item.question.title,
      mine: myMin ?? secToMin(CONTEST_DURATION), // DNF shown as full duration
      median: medMin,
      p75: p75Min,
      isDNF: item.myTime === null,
      myWAs: item.myWAs,
      rankPositionsLost: item.rankPositionsLost,
    };
  });

  return (
    <div>
      {/* Legend row */}
      <div className="flex gap-5 mb-5 flex-wrap">
        {[
          { color: "var(--amber)", label: "Your time" },
          { color: "var(--text-3)", label: "Median solver" },
          { color: "var(--blue)", label: "75th percentile" },
        ].map((l) => (
          <div key={l.label} className="flex items-center gap-2">
            <div
              className="w-3 h-2 rounded-sm"
              style={{ background: l.color }}
            />
            <span
              className="font-mono text-[10px] uppercase tracking-wide"
              style={{ color: "var(--text-3)" }}
            >
              {l.label}
            </span>
          </div>
        ))}
      </div>

      <ResponsiveContainer width="100%" height={240} minWidth={0}>
        <BarChart data={data} barCategoryGap="20%" barGap={2}>
          <CartesianGrid
            vertical={false}
            strokeDasharray="3 3"
            stroke="var(--border)"
          />
          <XAxis
            dataKey="name"
            tick={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              fill: "var(--text-3)",
            }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => `${v}m`}
            tick={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              fill: "var(--text-3)",
            }}
            axisLine={false}
            tickLine={false}
            width={40}
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={{ fill: "rgba(255,255,255,0.02)" }}
          />

          {/* 90-min reference line */}
          <ReferenceLine
            y={90}
            stroke="var(--border-2)"
            strokeDasharray="4 4"
            label={{
              value: "90m limit",
              position: "right",
              fontFamily: "var(--font-mono)",
              fontSize: 9,
              fill: "var(--text-3)",
            }}
          />

          <Bar dataKey="mine" name="You" radius={[3, 3, 0, 0]}>
            {data.map((entry, i) => (
              <Cell
                key={i}
                fill={entry.isDNF ? "var(--red)" : "var(--amber)"}
                fillOpacity={entry.isDNF ? 0.4 : 0.85}
              />
            ))}
          </Bar>
          <Bar
            dataKey="median"
            name="Median solver"
            fill="var(--text-3)"
            fillOpacity={0.5}
            radius={[3, 3, 0, 0]}
          />
          <Bar
            dataKey="p75"
            name="75th percentile"
            fill="var(--blue)"
            fillOpacity={0.5}
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>

      {/* Per-problem stats table */}
      <div
        className="mt-6 rounded-lg overflow-x-auto mobile-scroll"
        style={{ border: "1px solid var(--border)" }}
      >
        <table className="w-full font-mono text-xs">
          <thead>
            <tr style={{ background: "var(--surface-2)" }}>
              {[
                "Problem",
                "Your Time",
                "Median",
                "p75",
                "WAs",
                "Rank Lost",
              ].map((h) => (
                <th
                  key={h}
                  className={`text-left px-3 py-2.5 uppercase tracking-widest ${
                    h === "Your Time" ? "relative group cursor-help" : ""
                  }`}
                  style={{
                    color: "var(--text-3)",
                    fontWeight: 500,
                    fontSize: "10px",
                  }}
                >
                  <span
                    className={
                      h === "Your Time"
                        ? "border-b border-dashed border-[var(--text-3)] pb-0.5"
                        : ""
                    }
                  >
                    {h}
                  </span>

                  {/* Tooltip that only appears for 'Your Time' */}
                  {h === "Your Time" && (
                    <div
                      // 👇 CHANGED: top-full mt-2 z-50
                      className="absolute top-full left-3 mt-2 hidden group-hover:block w-48 p-2 rounded-md shadow-lg z-50 text-[10px] normal-case tracking-normal font-normal"
                      style={{
                        background: "var(--surface-2)",
                        color: "var(--text-2)",
                        border: "1px solid var(--border-2)",
                      }}
                    >
                      Effective leaderboard time. Includes +5 minute penalty for
                      every Wrong Answer.
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {timeBreakdown.map((item, i) => {
              const isSlow =
                item.myTime !== null &&
                item.p75 !== null &&
                item.myTime > item.p75;
              return (
                <tr
                  key={i}
                  className="transition-colors"
                  style={{
                    borderTop: "1px solid var(--border)",
                    background:
                      i % 2 === 0 ? "transparent" : "var(--surface-2)",
                  }}
                >
                  <td
                    className="px-3 py-2.5"
                    style={{ color: "var(--text-2)" }}
                  >
                    Q{i + 1} · {item.question.title}
                  </td>
                  <td
                    className="px-3 py-2.5 font-semibold"
                    style={{
                      color:
                        item.myTime === null
                          ? "var(--red)"
                          : isSlow
                            ? "var(--amber)"
                            : "var(--green)",
                    }}
                  >
                    {item.myTime === null
                      ? "DNF"
                      : `${(item.myTime / 60).toFixed(1)}m`}
                  </td>
                  <td
                    className="px-3 py-2.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    {item.median !== null
                      ? `${(item.median / 60).toFixed(1)}m`
                      : "—"}
                  </td>
                  <td
                    className="px-3 py-2.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    {item.p75 !== null ? `${(item.p75 / 60).toFixed(1)}m` : "—"}
                  </td>
                  <td
                    className="px-3 py-2.5"
                    style={{
                      color: item.myWAs > 0 ? "var(--red)" : "var(--text-3)",
                    }}
                  >
                    {item.myWAs > 0 ? `${item.myWAs} WA` : "—"}
                  </td>
                  <td
                    className="px-3 py-2.5"
                    style={{ color: "var(--text-3)" }}
                  >
                    {item.rankPositionsLost !== null &&
                    item.rankPositionsLost > 0
                      ? `~${item.rankPositionsLost}`
                      : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
