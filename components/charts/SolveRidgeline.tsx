"use client";

import { useState } from "react";
import { useMeasure } from "./useMeasure";
import Tooltip, { TipRow } from "./Tooltip";
import { fmtClock, fmtInt } from "@/lib/format";
import type { ProblemStat } from "@/lib/compute";

export interface RidgeMark {
  questionIndex: number;
  seconds: number; // raw AC time
  color: string;
  label: string;
}

const ROW = 58;
const PAD_X = 6;

/**
 * When did the field get each problem accepted? One distribution per problem
 * (2-minute bins), each normalized to its own peak so shapes are comparable,
 * with the subject's own AC moment marked on top.
 */
export default function SolveRidgeline({
  problems,
  binSeconds,
  duration,
  marks = [],
}: {
  problems: ProblemStat[];
  binSeconds: number;
  duration: number;
  marks?: RidgeMark[];
}) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<{ q: number; bin: number } | null>(null);
  const iw = Math.max(0, width - PAD_X * 2);
  const xOf = (sec: number) => PAD_X + (sec / duration) * iw;

  return (
    <div className="flex flex-col">
      {problems.map((p) => {
        const peak = Math.max(1, ...p.histogram);
        const bw = binSeconds;
        let d = `M${xOf(0)},${ROW}`;
        p.histogram.forEach((c, i) => {
          const y = ROW - 4 - (c / peak) * (ROW - 14);
          d += `L${xOf(i * bw).toFixed(1)},${y.toFixed(1)}L${xOf(Math.min(duration, (i + 1) * bw)).toFixed(1)},${y.toFixed(1)}`;
        });
        d += `L${xOf(duration)},${ROW}Z`;
        const rowMarks = marks.filter((m) => m.questionIndex === p.index);
        const hv = hover?.q === p.index ? hover.bin : null;

        return (
          <div key={p.questionId} className="grid grid-cols-1 gap-x-5 border-t border-line py-2 first:border-t-0 sm:grid-cols-[240px_1fr]">
            <div className="flex min-w-0 items-baseline justify-between gap-3 sm:flex-col sm:items-start sm:justify-center sm:gap-0.5">
              <p className="min-w-0 max-w-full truncate text-sm text-ink" title={p.title}>
                <span className="mr-1.5 font-mono text-ink-3">Q{p.index + 1}</span>
                {p.title}
              </p>
              <p className="shrink-0 font-mono text-[11px] text-ink-3 tnum">
                {p.solveRate.toFixed(1)}% solved · {p.credit} pts
              </p>
            </div>
            <div ref={p.index === 0 ? ref : undefined} className="relative min-w-0" style={{ height: ROW }}>
              {width > 0 && (
                <svg width={width} height={ROW} className="block overflow-visible" role="img" aria-label={`Q${p.index + 1} accepted-time distribution`}>
                  <line x1={PAD_X} x2={width - PAD_X} y1={ROW - 0.5} y2={ROW - 0.5} stroke="var(--line-2)" />
                  <path d={d} fill="var(--field)" opacity={0.5} className="fade" />
                  {hv !== null && (
                    <rect
                      x={xOf(hv * bw)}
                      y={0}
                      width={Math.max(1, xOf((hv + 1) * bw) - xOf(hv * bw))}
                      height={ROW}
                      fill="var(--ink)"
                      opacity={0.08}
                    />
                  )}
                  {rowMarks.map((m) => (
                    <g key={m.label + m.color} className="fade" style={{ animationDelay: "400ms" }}>
                      <line x1={xOf(m.seconds)} x2={xOf(m.seconds)} y1={10} y2={ROW} stroke={m.color} strokeWidth={2} />
                      <circle cx={xOf(m.seconds)} cy={10} r={4.5} fill={m.color} stroke="var(--color-surface)" strokeWidth={2} />
                    </g>
                  ))}
                  <rect
                    x={PAD_X}
                    y={0}
                    width={iw}
                    height={ROW}
                    fill="transparent"
                    onPointerMove={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      const sec = ((e.clientX - r.left) / r.width) * duration;
                      setHover({ q: p.index, bin: Math.min(p.histogram.length - 1, Math.max(0, Math.floor(sec / bw))) });
                    }}
                    onPointerLeave={() => setHover(null)}
                  />
                </svg>
              )}
              {hv !== null && width > 0 && (
                <Tooltip x={xOf((hv + 0.5) * bw)} y={ROW / 2} width={width}>
                  <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-ink-3">
                    Q{p.index + 1} · {fmtClock(hv * bw)}–{fmtClock((hv + 1) * bw)}
                  </p>
                  <TipRow label="Accepted in this window" value={fmtInt(p.histogram[hv])} />
                  {rowMarks.map((m) => (
                    <TipRow key={m.label} swatch={m.color} label={m.label} value={fmtClock(m.seconds)} />
                  ))}
                </Tooltip>
              )}
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-1 gap-x-5 sm:grid-cols-[240px_1fr]">
        <span className="hidden sm:block" />
        <div className="flex justify-between pt-1.5 font-mono text-[11px] font-bold text-ink-2 tnum">
          {[0, 15, 30, 45, 60, 75, 90].filter((m) => m * 60 <= duration).map((m) => (
            <span key={m}>{m}m</span>
          ))}
        </div>
      </div>
    </div>
  );
}
