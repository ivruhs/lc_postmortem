import type { ContestAnalysis } from "@/lib/compute";
import { fmtInt } from "@/lib/format";
import Stamp from "@/components/ui/Stamp";

const KIND = { unsolved: "Unsolved problem", penalty: "Wrong-answer penalty", slow: "Slow solve" } as const;

/** Contributing injuries, ranked by the exact number of places each one cost. */
export default function RootCauses({ a }: { a: ContestAnalysis }) {
  const causes = a.rootCauses.filter((c) => c.ranksLost > 0);
  if (causes.length === 0) {
    return (
      <div className="panel flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center">
        <Stamp rotate={-6} className="text-2xl">No injuries<br />found</Stamp>
        <p className="max-w-lg text-ink-2">
          {a.me.rank === 1
            ? "Cause of death: natural causes. This subject won the contest — there was nothing left on the table."
            : "Every solve was at or faster than the field's 75th percentile and there's no wrong-answer penalty to recover. The only way up is a faster overall pace."}
        </p>
      </div>
    );
  }
  const max = Math.max(...causes.map((c) => c.ranksLost));
  return (
    <div className="flex flex-col gap-3">
      <ol className="panel divide-y-2 divide-dashed divide-line">
        {causes.map((c, i) => (
          <li key={c.label} className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[1fr_minmax(0,1.15fr)] sm:items-center sm:gap-8 sm:p-5">
            <div className="flex min-w-0 gap-4">
              <span className="display mt-0.5 text-3xl text-signal">{i + 1}</span>
              <div className="min-w-0">
                <p className="eyebrow">{KIND[c.kind]}</p>
                <p className="mt-0.5 text-lg font-bold leading-snug text-ink">{c.label}</p>
                <p className="text-sm text-ink-3">{c.detail}</p>
              </div>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-3 font-mono text-sm">
                <span className="text-ink-2">
                  survivable → <b className="text-ink tnum">#{fmtInt(c.rankIfFixed)}</b>
                </span>
                <b className="text-bad tnum">−{fmtInt(c.ranksLost)} places</b>
              </div>
              <div className="mt-2 h-3 rounded-sm border-2 border-ink bg-surface">
                <div
                  className="h-full bg-you"
                  style={{
                    width: `${Math.max(2, (c.ranksLost / max) * 100)}%`,
                    backgroundImage: "repeating-linear-gradient(-45deg, transparent 0 4px, rgba(255,255,255,.22) 4px 7px)",
                  }}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm text-ink-3">
        Each injury is an independent counterfactual against the real leaderboard. Unsolved problems assume a solve at the
        field&apos;s median time; slow solves assume the median on that problem, capped at the time you actually spent on it.
      </p>
    </div>
  );
}
