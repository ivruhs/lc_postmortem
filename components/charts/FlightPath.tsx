"use client";

import { useMemo, useState } from "react";
import { useMeasure } from "./useMeasure";
import Tooltip, { TipRow } from "./Tooltip";
import { fmtInt } from "@/lib/format";

export interface FlightSeries {
  key: string;
  label: string;
  color: string;
  data: (number | null)[]; // rank per minute, null = no points yet
  events?: { minute: number; label: string }[];
}

const M = { top: 22, right: 18, bottom: 28, left: 52 };

/**
 * Minute-by-minute rank on a log scale (rank 1 at the top). A log axis keeps
 * both "#40,000 → #20,000" and "#200 → #100" readable on one chart.
 */
export default function FlightPath({
  series,
  height = 320,
  ariaLabel,
}: {
  series: FlightSeries[];
  height?: number;
  ariaLabel: string;
}) {
  const [ref, width] = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const minutes = Math.max(...series.map((s) => s.data.length)) - 1;

  const { yOf, ticks, minR, maxR } = useMemo(() => {
    const vals = series.flatMap((s) => s.data.filter((v): v is number => v !== null));
    const lo = Math.max(1, Math.min(...vals, Infinity) / 1.6);
    const hi = Math.max(...vals, 10) * 1.25;
    const minR = Number.isFinite(lo) ? lo : 1;
    const maxR = hi;
    const h = height - M.top - M.bottom;
    const span = Math.log10(maxR) - Math.log10(minR) || 1;
    const yOf = (r: number) => M.top + ((Math.log10(r) - Math.log10(minR)) / span) * h;
    const ticks: number[] = [];
    for (let e = 0; e <= 6; e++) {
      for (const m of [1, 3]) {
        const t = m * 10 ** e;
        if (t >= minR && t <= maxR) ticks.push(t);
      }
    }
    return { yOf, ticks, minR, maxR };
  }, [series, height]);

  const iw = Math.max(0, width - M.left - M.right);
  const xOf = (m: number) => M.left + (m / minutes) * iw;

  const paths = series.map((s) => {
    let d = "";
    let pen = false;
    s.data.forEach((r, m) => {
      if (r === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${xOf(m).toFixed(1)},${yOf(r).toFixed(1)}`;
      pen = true;
    });
    return d;
  });

  const single = series.length === 1 ? series[0] : null;
  const area =
    single && paths[0]
      ? (() => {
          const first = single.data.findIndex((v) => v !== null);
          return `${paths[0]}L${xOf(minutes)},${height - M.bottom}L${xOf(first)},${height - M.bottom}Z`;
        })()
      : null;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const m = Math.round(((e.clientX - rect.left) / rect.width) * minutes);
    setHover(Math.max(0, Math.min(minutes, m)));
  }

  return (
    <div ref={ref} className="ecg relative w-full select-none rounded-sm" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} className="block overflow-visible">
          {/* y grid (log) */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={yOf(t)} y2={yOf(t)} stroke="rgba(208,53,43,0.28)" strokeDasharray="2 4" />
              <text x={M.left - 10} y={yOf(t)} dy="0.32em" textAnchor="end" className="fill-ink-2 font-mono text-[11px] font-bold tnum">
                #{t >= 1000 ? `${t / 1000}K` : t}
              </text>
            </g>
          ))}
          {/* x axis */}
          {Array.from({ length: Math.floor(minutes / 15) + 1 }, (_, i) => i * 15).map((m) => (
            <g key={m}>
              <line x1={xOf(m)} x2={xOf(m)} y1={height - M.bottom} y2={height - M.bottom + 4} stroke="var(--ink)" />
              <text x={xOf(m)} y={height - 8} textAnchor="middle" className="fill-ink-2 font-mono text-[11px] font-bold tnum">
                {m === 0 ? "T+0" : `${m}m`}
              </text>
            </g>
          ))}
          <line x1={M.left} x2={width - M.right} y1={height - M.bottom} y2={height - M.bottom} stroke="var(--ink)" strokeWidth={1.5} />

          {area && <path d={area} fill={single!.color} opacity={0.07} className="fade" />}
          {single && (() => {
            const first = single.data.findIndex((v) => v !== null);
            const end = first < 0 ? minutes : first;
            if (end < 1) return null;
            const y = height - M.bottom - 10;
            const label = first < 0 ? "FLATLINE · NO ACCEPTED SUBMISSIONS" : `FLATLINE · ${end - 1} MIN`;
            const room = xOf(end) - xOf(0) > label.length * 7.5 + 16;
            return (
              <g className="fade">
                <path d={`M${xOf(0)},${y}H${xOf(end)}`} stroke={single.color} strokeWidth={2} fill="none" />
                {room && (
                  <text x={(xOf(0) + xOf(end)) / 2} y={y - 10} textAnchor="middle" className="fill-signal font-mono text-[11px] font-bold tracking-wider">
                    {label}
                  </text>
                )}
              </g>
            );
          })()}
          {paths.map((d, i) => (
            <path
              key={series[i].key}
              d={d}
              pathLength={1}
              fill="none"
              stroke={series[i].color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              className="draw"
            />
          ))}

          {/* solve events */}
          {series.map((s) =>
            (s.events ?? []).map((ev, i) => {
              const r = s.data[ev.minute];
              if (r === null || r === undefined) return null;
              const above = series.length === 1 || s === series[0];
              return (
                <g key={`${s.key}-${i}`} className="fade" style={{ animationDelay: "1.2s" }}>
                  <circle cx={xOf(ev.minute)} cy={yOf(r)} r={5} fill={s.color} stroke="#fff6f3" strokeWidth={2} />
                  <text
                    x={xOf(ev.minute)}
                    y={yOf(r) + (above ? -12 : 22)}
                    textAnchor="middle"
                    className="font-hand text-[19px] font-bold"
                    fill={s.color}
                  >
                    {ev.label}!
                  </text>
                </g>
              );
            }),
          )}

          {hover !== null && (
            <g pointerEvents="none">
              <line x1={xOf(hover)} x2={xOf(hover)} y1={M.top} y2={height - M.bottom} stroke="var(--ink)" strokeWidth={1} />
              {series.map((s) => {
                const r = s.data[hover];
                return r !== null && r !== undefined ? (
                  <circle key={s.key} cx={xOf(hover)} cy={yOf(r)} r={4.5} fill={s.color} stroke="#fff6f3" strokeWidth={2} />
                ) : null;
              })}
            </g>
          )}

          <rect
            x={M.left}
            y={M.top}
            width={iw}
            height={height - M.top - M.bottom}
            fill="transparent"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      )}
      {hover !== null && width > 0 && (
        <Tooltip x={xOf(hover)} y={height / 2} width={width}>
          <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-ink-3">T+{hover} min</p>
          {series.map((s) => (
            <TipRow
              key={s.key}
              swatch={s.color}
              label={s.label}
              value={s.data[hover] != null ? `#${fmtInt(s.data[hover]!)}` : "no points yet"}
            />
          ))}
          {series.flatMap((s) => (s.events ?? []).filter((e) => e.minute === hover).map((e) => (
            <p key={s.key + e.label} className="mt-1 font-bold text-good">✓ {series.length > 1 ? `${s.label}: ` : ""}{e.label} accepted</p>
          )))}
        </Tooltip>
      )}
      <span className="sr-only">
        Rank axis from #{Math.round(minR)} to #{Math.round(maxR)} on a logarithmic scale.
      </span>
    </div>
  );
}
