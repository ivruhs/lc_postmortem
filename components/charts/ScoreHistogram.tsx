"use client";

import { useState } from "react";
import { useMeasure } from "./useMeasure";
import Tooltip, { TipRow } from "./Tooltip";
import { fmtCompact, fmtInt } from "@/lib/format";

const M = { top: 40, right: 8, bottom: 26, left: 44 };

/** How the field split by final score; the subject's score column is highlighted. */
export default function ScoreHistogram({
  data,
  total,
  highlight,
  height = 220,
}: {
  data: { score: number; count: number }[];
  total: number;
  highlight?: number;
  height?: number;
}) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const maxC = Math.max(1, ...data.map((d) => d.count));
  const step = maxC > 8000 ? 5000 : maxC > 4000 ? 2000 : maxC > 1500 ? 1000 : maxC > 600 ? 250 : 100;
  const top = Math.ceil(maxC / step) * step;
  const ih = height - M.top - M.bottom;
  const iw = Math.max(0, width - M.left - M.right);
  const slot = data.length ? iw / data.length : 0;
  const bar = Math.min(24, slot * 0.62);
  const yOf = (c: number) => M.top + ih - (c / top) * ih;
  let cumulativeAbove = 0;
  const above = new Map<number, number>();
  for (const d of [...data].sort((a, b) => b.score - a.score)) {
    above.set(d.score, cumulativeAbove);
    cumulativeAbove += d.count;
  }

  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Distribution of final scores" className="block">
          {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={yOf(t)} y2={yOf(t)} stroke="var(--line)" />
              <text x={M.left - 8} y={yOf(t)} dy="0.32em" textAnchor="end" className="fill-ink-2 font-mono text-[11px] font-bold tnum">
                {fmtCompact(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = M.left + slot * (i + 0.5);
            const h = Math.max(1, (d.count / top) * ih);
            const y = M.top + ih - h;
            const r = Math.min(4, h, bar / 2);
            const isMe = d.score === highlight;
            const x0 = cx - bar / 2;
            const x1 = cx + bar / 2;
            const base = M.top + ih;
            const path = `M${x0},${base}V${y + r}Q${x0},${y} ${x0 + r},${y}H${x1 - r}Q${x1},${y} ${x1},${y + r}V${base}Z`;
            return (
              <g key={d.score}>
                <path d={path} fill={isMe ? "var(--you)" : "var(--field)"} opacity={hover === null || hover === i ? 1 : 0.5} />
                <text x={cx} y={height - 9} textAnchor="middle" className={`font-mono text-[11px] font-bold tnum ${isMe ? "fill-you" : "fill-ink-2"}`}>
                  {d.score}
                </text>
                {isMe && (() => {
                  // Annotate on whichever side has room.
                  const dir = cx > width * 0.6 ? -1 : 1;
                  const ex = cx + dir * (bar / 2 + 20);
                  return (
                    <g className="fade" style={{ animationDelay: "600ms" }}>
                      <text x={ex + dir * 2} y={y - 24} textAnchor={dir > 0 ? "start" : "end"} className="font-hand text-[20px] font-bold" fill="var(--you)">
                        you&apos;re here
                      </text>
                      <path
                        d={`M${ex},${y - 28} C${cx + dir * (bar / 2 + 4)},${y - 30} ${cx + dir * 4},${y - 22} ${cx + dir},${y - 6}`}
                        fill="none"
                        stroke="var(--you)"
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                      <path d={`M${cx - 4},${y - 12} L${cx + 1},${y - 5} L${cx + 6},${y - 11}`} fill="none" stroke="var(--you)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  );
                })()}
                <rect
                  x={cx - slot / 2}
                  y={M.top}
                  width={slot}
                  height={ih}
                  fill="transparent"
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                />
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && width > 0 && data[hover] && (
        <Tooltip x={M.left + slot * (hover + 0.5)} y={height / 2} width={width}>
          <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-ink-3">Score {data[hover].score}</p>
          <TipRow label="Contestants" value={fmtInt(data[hover].count)} />
          <TipRow label="Share" value={`${((data[hover].count / total) * 100).toFixed(1)}%`} />
          <TipRow label="Rank range" value={`#${fmtInt((above.get(data[hover].score) ?? 0) + 1)}–${fmtInt((above.get(data[hover].score) ?? 0) + data[hover].count)}`} />
        </Tooltip>
      )}
    </div>
  );
}
