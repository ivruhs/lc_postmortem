"use client";

import { useMemo, useState } from "react";
import { useMeasure } from "./useMeasure";
import Tooltip, { TipRow } from "./Tooltip";
import type { ContestHistoryEntry } from "@/lib/history";
import { fmtDate, fmtInt } from "@/lib/format";

const M = { top: 16, right: 16, bottom: 28, left: 48 };

export default function RatingChart({ entries, height = 300 }: { entries: ContestHistoryEntry[]; height?: number }) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const { yOf, ticks } = useMemo(() => {
    const rs = entries.map((e) => e.rating);
    const step = 100;
    const lo = Math.floor((Math.min(...rs) - 30) / step) * step;
    const hi = Math.ceil((Math.max(...rs) + 30) / step) * step;
    const ih = height - M.top - M.bottom;
    const yOf = (r: number) => M.top + ih - ((r - lo) / (hi - lo || 1)) * ih;
    const every = (hi - lo) / step > 8 ? 200 : 100;
    const ticks: number[] = [];
    for (let t = lo; t <= hi; t += every) ticks.push(t);
    return { yOf, ticks };
  }, [entries, height]);

  const iw = Math.max(0, width - M.left - M.right);
  const n = entries.length;
  const xOf = (i: number) => M.left + (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
  const d = entries.map((e, i) => `${i ? "L" : "M"}${xOf(i).toFixed(1)},${yOf(e.rating).toFixed(1)}`).join("");
  const peak = entries.reduce((b, e, i) => (e.rating > entries[b].rating ? i : b), 0);
  const years = entries
    .map((e, i) => ({ i, y: new Date(e.startTime * 1000).getUTCFullYear() }))
    .filter((v, k, arr) => k === 0 || arr[k - 1].y !== v.y);

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Contest rating over time" className="block overflow-visible">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={yOf(t)} y2={yOf(t)} stroke="var(--line)" />
              <text x={M.left - 10} y={yOf(t)} dy="0.32em" textAnchor="end" className="fill-ink-2 font-mono text-[11px] font-bold tnum">{t}</text>
            </g>
          ))}
          {years.map(({ i, y }) => (
            <text key={y} x={xOf(i)} y={height - 8} textAnchor={i === 0 ? "start" : "middle"} className="fill-ink-2 font-mono text-[11px] font-bold">{y}</text>
          ))}
          <path d={`${d}L${xOf(n - 1)},${height - M.bottom}L${xOf(0)},${height - M.bottom}Z`} fill="var(--you)" opacity={0.08} className="fade" />
          <path d={d} pathLength={1} fill="none" stroke="var(--you)" strokeWidth={2} strokeLinejoin="round" className="draw" />
          <circle cx={xOf(peak)} cy={yOf(entries[peak].rating)} r={5} fill="var(--you)" stroke="var(--color-surface)" strokeWidth={2} />
          <text x={xOf(peak)} y={yOf(entries[peak].rating) - 12} textAnchor="middle" className="fill-ink-2 font-mono text-[10px]">
            peak {Math.round(entries[peak].rating)}
          </text>
          <circle cx={xOf(n - 1)} cy={yOf(entries[n - 1].rating)} r={5} fill="var(--you)" stroke="var(--color-surface)" strokeWidth={2} />
          {hover !== null && (
            <g pointerEvents="none">
              <line x1={xOf(hover)} x2={xOf(hover)} y1={M.top} y2={height - M.bottom} stroke="var(--ink-3)" opacity={0.6} />
              <circle cx={xOf(hover)} cy={yOf(entries[hover].rating)} r={4.5} fill="var(--you)" stroke="var(--color-surface)" strokeWidth={2} />
            </g>
          )}
          <rect
            x={M.left}
            y={M.top}
            width={iw}
            height={height - M.top - M.bottom}
            fill="transparent"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
            }}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {hover !== null && width > 0 && (
        <Tooltip x={xOf(hover)} y={yOf(entries[hover].rating)} width={width}>
          <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-ink-3">{entries[hover].contestTitle} · {fmtDate(entries[hover].startTime)}</p>
          <TipRow label="Rating" value={Math.round(entries[hover].rating)} />
          {entries[hover].delta !== null && (
            <TipRow label="Change" value={<span className={entries[hover].delta! >= 0 ? "text-good" : "text-bad"}>{entries[hover].delta! >= 0 ? "+" : ""}{entries[hover].delta!.toFixed(1)}</span>} />
          )}
          <TipRow label="Rank" value={`#${fmtInt(entries[hover].rank)}`} />
          <TipRow label="Solved" value={`${entries[hover].problemsSolved}/${entries[hover].totalProblems}`} />
        </Tooltip>
      )}
    </div>
  );
}
