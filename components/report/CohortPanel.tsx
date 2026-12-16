import Link from "next/link";
import type { ContestAnalysis } from "@/lib/compute";
import { fmtClock, fmtInt } from "@/lib/format";

/** Witnesses: the people who scored exactly the same, and the ones ranked either side. */
export default function CohortPanel({ a, slug }: { a: ContestAnalysis; slug: string }) {
  const c = a.cohort;
  const span = Math.max(1, c.worstRank - c.bestRank);
  const pos = ((a.me.rank - c.bestRank) / span) * 100;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="panel p-5">
        <p className="eyebrow">Same-score lineup · {c.score} points</p>
        <p className="mt-2 text-[15px] text-ink-2">
          <b className="text-ink">{fmtInt(c.size)}</b> people finished on exactly {c.score} points, filling ranks{" "}
          <b className="font-mono text-ink tnum">#{fmtInt(c.bestRank)}–#{fmtInt(c.worstRank)}</b>. Inside a lineup, only the clock matters.
        </p>
        {c.score === 0 && (
          <p className="mt-3 text-sm text-ink-2">
            With zero points there&apos;s no finish time, so LeetCode orders this lineup arbitrarily — position inside it means nothing.
          </p>
        )}
        {c.size > 1 && c.score > 0 && (
          <div className="mt-6">
            <div className="relative h-3 rounded-full border-2 border-ink bg-surface">
              <div className="absolute inset-y-0 left-0 rounded-full bg-you/20" style={{ width: `${Math.min(100, Math.max(0, pos))}%` }} />
              <div
                className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-you"
                style={{ left: `${Math.min(100, Math.max(0, pos))}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between font-mono text-[11px] font-bold text-ink-3 tnum">
              <span>#{fmtInt(c.bestRank)} fastest</span>
              <span>slowest #{fmtInt(c.worstRank)}</span>
            </div>
            <p className="mt-3 text-sm text-ink-2">
              Faster than <b className="text-ink">{Math.floor(c.fasterThanPct)}%</b> of the lineup. Median finish{" "}
              <b className="font-mono text-ink">{fmtClock(c.medianFinish)}</b>, yours{" "}
              <b className="font-mono text-you">{fmtClock(a.me.finishSeconds)}</b>.
            </p>
          </div>
        )}
      </div>

      <div className="panel overflow-hidden">
        <p className="eyebrow px-5 pt-4">Witnesses — ranked either side of you</p>
        <ul className="mt-2">
          {a.neighbors.map((n) => {
            const me = n.username === a.me.username;
            return (
              <li key={n.username} className={`grid grid-cols-[70px_1fr_auto] items-center gap-3 border-t-2 border-dashed border-line px-5 py-2 font-mono text-sm ${me ? "bg-highlight/60" : ""}`}>
                <span className="font-bold text-ink-3 tnum">#{fmtInt(n.rank)}</span>
                {me ? (
                  <span className="truncate font-bold text-ink">
                    {n.username} <span className="hand ml-1 text-xl">← you</span>
                  </span>
                ) : (
                  <Link
                    href={`/contest/${slug}/compare?user1=${encodeURIComponent(a.me.username)}&user2=${encodeURIComponent(n.username)}`}
                    rel="nofollow"
                    prefetch={false}
                    className="group truncate text-ink-2 hover:text-you"
                    title={`Compare with ${n.username}`}
                  >
                    {n.username} <span className="opacity-0 transition-opacity group-hover:opacity-100">⚔ vs</span>
                  </Link>
                )}
                <span className="text-xs text-ink-3 tnum">
                  {n.score} pts · {fmtClock(n.finishSeconds)}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="border-t-2 border-dashed border-line px-5 py-2.5 text-xs text-ink-3">Click a witness for a side-by-side autopsy.</p>
      </div>
    </div>
  );
}
