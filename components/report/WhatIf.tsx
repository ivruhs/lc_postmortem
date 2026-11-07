"use client";

import { useMemo, useState } from "react";
import { whatIfRank, type ContestAnalysis } from "@/lib/compute";
import { fmtClock, fmtInt, fmtPct } from "@/lib/format";

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full border-2 border-ink transition-colors ${on ? "bg-you" : "bg-surface-3"}`}
    >
      <span className={`absolute top-0.5 h-[18px] w-[18px] rounded-full border-2 border-ink bg-surface transition-[left] ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

/**
 * Resuscitation attempts: exact counterfactual ranks, computed in the browser
 * with binary search over the real leaderboard's finish times.
 */
export default function WhatIf({ a }: { a: ContestAnalysis }) {
  const unsolved = useMemo(() => a.results.filter((r) => !r.solved), [a]);
  const durMin = Math.floor(a.whatIf.duration / 60);
  const [minutes, setMinutes] = useState<Record<number, number>>(() =>
    Object.fromEntries(
      unsolved.map((r) => {
        const med = a.stats.problems[r.index].median;
        return [r.index, Math.min(durMin, Math.max(1, Math.round((med ?? a.whatIf.duration / 2) / 60)))];
      }),
    ),
  );
  const [enabled, setEnabled] = useState<Record<number, boolean>>({});
  const [clean, setClean] = useState(false);

  const result = useMemo(
    () =>
      whatIfRank(a.whatIf, {
        removePenalty: clean,
        addSolves: unsolved
          .filter((r) => enabled[r.index])
          .map((r) => ({ credit: a.stats.problems[r.index].credit, rawSeconds: minutes[r.index] * 60 })),
      }),
    [a, clean, enabled, minutes, unsolved],
  );

  const changed = clean || Object.values(enabled).some(Boolean);
  // Counterfactual ranks break exact-second ties in the subject's favour (LeetCode's
  // own tie order is internal), so with nothing changed show the official rank.
  const shownRank = changed ? result.rank : a.me.rank;
  const gain = a.me.rank - shownRank;
  const total = a.stats.totalParticipants;
  const track = (r: number) => 100 - (Math.log(r) / Math.log(total)) * 100;

  if (unsolved.length === 0 && a.me.fails === 0) {
    return (
      <div className="panel p-6">
        <p className="display text-xl">Nothing to resuscitate.</p>
        <p className="mt-2 text-ink-2">Every problem solved with zero wrong attempts. Only raw speed separates this run from a better one.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:items-start">
      <div className="panel min-w-0">
        <p className="eyebrow border-b-2 border-dashed border-line px-5 py-3">Treatment options — flip any combination</p>
        <div className="divide-y-2 divide-dashed divide-line">
          {unsolved.map((r) => {
            const p = a.stats.problems[r.index];
            const on = !!enabled[r.index];
            const m = minutes[r.index];
            return (
              <div key={r.index} className="p-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">
                      <span className="mr-1.5 font-mono text-signal">Q{r.index + 1}</span>
                      Solve {p.title}
                    </p>
                    <p className="font-mono text-xs text-ink-3">+{p.credit} pts · field median {fmtClock(p.median)}</p>
                  </div>
                  <Switch on={on} onChange={(v) => setEnabled((s) => ({ ...s, [r.index]: v }))} label={`Solve Q${r.index + 1}`} />
                </div>
                <div className={`mt-3 transition-opacity ${on ? "" : "pointer-events-none opacity-35"}`}>
                  <div className="flex justify-between font-mono text-xs font-bold">
                    <span className="text-ink-3">accepted at minute</span>
                    <span className="text-you tnum">{m}:00</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={durMin}
                    value={m}
                    disabled={!on}
                    aria-label={`Minute Q${r.index + 1} is accepted`}
                    style={{ "--fill": `${((m - 1) / (durMin - 1)) * 100}%` } as React.CSSProperties}
                    onChange={(e) => setMinutes((s) => ({ ...s, [r.index]: Number(e.target.value) }))}
                  />
                </div>
              </div>
            );
          })}
          {a.me.fails > 0 && (
            <div className="flex items-center justify-between gap-4 p-5">
              <div>
                <p className="font-bold text-ink">Never submit a wrong answer</p>
                <p className="font-mono text-xs text-ink-3">
                  removes {a.me.fails} WA = {a.me.fails * 5} min of penalty
                </p>
              </div>
              <Switch on={clean} onChange={setClean} label="Remove wrong-attempt penalty" />
            </div>
          )}
        </div>
      </div>

      <div className="panel taped relative min-w-0 p-6" aria-live="polite">
        <p className="eyebrow">{changed ? "Revised prognosis" : "Current prognosis"}</p>
        <p className={`mt-2 text-6xl font-black tracking-tight tnum ${changed && gain > 0 ? "text-you" : "text-ink"}`}>
          #{fmtInt(shownRank)}
        </p>
        <p className="mt-2 min-h-[3rem] text-[15px] text-ink-2">
          {changed ? (
            gain > 0 ? (
              <>
                <b className="text-good">▲ {fmtInt(gain)} places</b> · top {fmtPct((shownRank / total) * 100)}% · {result.score} pts
                at {fmtClock(result.finish)}
              </>
            ) : gain < 0 ? (
              <b className="text-bad">▼ {fmtInt(-gain)} places — that solve lands after your actual finish.</b>
            ) : (
              "No change. Flatline persists."
            )
          ) : (
            <span className="hand text-2xl">← flip a switch and watch the rank move</span>
          )}
        </p>
        {changed && gain > 0 && (
          <span
            key={result.rank}
            className="stamp thud pointer-events-none absolute right-5 top-6 text-sm"
            style={{ "--r": "8deg", "--d": "0ms" } as React.CSSProperties}
          >
            Revived
          </span>
        )}
        <div className="mt-7">
          <div className="relative h-8">
            <div className="absolute inset-x-0 top-1/2 h-[2px] bg-ink" />
            {[0, 25, 50, 75, 100].map((t) => (
              <div key={t} className="absolute top-1/2 h-2.5 w-[2px] -translate-y-1/2 bg-ink" style={{ left: `${t}%` }} />
            ))}
            <div
              className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-surface"
              style={{ left: `${track(a.me.rank)}%` }}
              title="Actual"
            />
            {changed && (
              <div
                className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-you transition-[left] duration-500"
                style={{ left: `${track(shownRank)}%` }}
                title="What-if"
              />
            )}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[11px] font-bold text-ink-3 tnum">
            <span>#{fmtInt(total)} (last)</span>
            <span>log scale</span>
            <span>#1</span>
          </div>
          <div className="mt-3 flex gap-4 font-mono text-xs text-ink-2">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-ink bg-surface" />actual</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-ink bg-you" />revived</span>
          </div>
        </div>
      </div>
    </div>
  );
}
