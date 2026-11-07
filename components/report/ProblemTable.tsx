import type { ContestAnalysis } from "@/lib/compute";
import { fmtClock, fmtDeltaMin, fmtInt } from "@/lib/format";

export default function ProblemTable({ a }: { a: ContestAnalysis }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="border-b-2 border-ink text-left">
          <tr className="eyebrow">
            <th className="px-4 py-3 font-normal">Problem</th>
            <th className="px-4 py-3 text-right font-normal" title="Accepted time + 5 min per wrong attempt">Your time*</th>
            <th className="px-4 py-3 text-right font-normal">Field median</th>
            <th className="px-4 py-3 text-right font-normal">vs median</th>
            <th className="px-4 py-3 font-normal">Faster than</th>
          </tr>
        </thead>
        <tbody className="tnum">
          {a.results.map((r) => {
            const p = a.stats.problems[r.index];
            return (
              <tr key={r.index} className="border-t-2 border-dashed border-line">
                <td className="px-4 py-3">
                  <a
                    href={`https://leetcode.com/problems/${p.titleSlug}/`}
                    target="_blank"
                    rel="noreferrer"
                    className="group"
                  >
                    <span className="mr-2 inline-block -rotate-3 rounded-sm border-2 border-ink bg-sticky px-1.5 font-mono text-[11px] font-bold text-ink">
                      EXHIBIT {String.fromCharCode(65 + r.index)}
                    </span>
                    <span className="font-bold text-ink group-hover:underline">Q{r.index + 1}. {p.title}</span>
                  </a>
                  <p className="mt-0.5 text-xs text-ink-3">
                    {[p.difficulty, ...p.tags.slice(0, 3)].join(" · ")}
                  </p>
                </td>
                <td className="px-4 py-3 text-right font-mono">
                  {r.solved ? (
                    <>
                      <span className="text-ink">{fmtClock(r.effectiveTime)}</span>
                      {r.fails > 0 && <span className="block text-[11px] text-warn">{r.fails} WA</span>}
                    </>
                  ) : (
                    <span className="font-bold text-bad">✗ unsolved</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono text-ink-2">{fmtClock(p.median)}</td>
                <td className={`px-4 py-3 text-right font-mono ${r.vsMedian === null ? "text-ink-3" : r.vsMedian <= 0 ? "text-good" : "text-warn"}`}>
                  {r.vsMedian === null ? "—" : fmtDeltaMin(r.vsMedian)}
                </td>
                <td className="px-4 py-3">
                  {r.fasterThanPct !== null ? (
                    <div className="flex items-center gap-2.5">
                      <span className="h-2.5 w-24 shrink-0 overflow-hidden rounded-full border-[1.5px] border-ink bg-surface">
                        <span className="block h-full rounded-full bg-you" style={{ width: `${r.fasterThanPct}%` }} />
                      </span>
                      <span className="font-mono text-xs text-ink-2">
                        {Math.floor(r.fasterThanPct)}% <span className="text-ink-3">of {fmtInt(p.solvers)}</span>
                      </span>
                    </div>
                  ) : (
                    <span className="font-mono text-xs text-ink-3">{fmtInt(p.solvers)} solved it</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
