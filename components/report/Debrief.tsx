import type { Insight, WeaknessTag } from "@/lib/compute";

const MARK: Record<Insight["tone"], { sym: string; cls: string }> = {
  loss: { sym: "✗", cls: "text-bad" },
  win: { sym: "✓", cls: "text-good" },
  neutral: { sym: "→", cls: "text-you" },
};

export default function Debrief({ insights, weaknessTags }: { insights: Insight[]; weaknessTags: WeaknessTag[] }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:items-start">
      {/* Findings, on a sticky note pinned to the file */}
      <div className="postit relative min-w-0 -rotate-[0.6deg] p-6 pt-8">
        <span className="absolute -top-3 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full border-2 border-ink bg-signal shadow-[0_2px_0_rgba(0,0,0,.25)]" aria-hidden />
        <p className="hand !text-ink text-3xl">Coroner&apos;s findings</p>
        <ul className="mt-4 flex flex-col gap-3.5">
          {insights.map((i) => (
            <li key={i.text} className="flex gap-3 text-[15.5px] leading-relaxed text-ink">
              <span className={`mt-0.5 font-mono font-bold ${MARK[i.tone].cls}`} aria-hidden>
                {MARK[i.tone].sym}
              </span>
              <span>{i.text}</span>
            </li>
          ))}
        </ul>

      </div>

      {/* Evidence tags */}
      <div className="panel min-w-0 p-6">
        <p className="eyebrow">Prescribed practice</p>
        {weaknessTags.length === 0 ? (
          <p className="mt-3 text-ink-2">
            Nothing to prescribe: no unsolved problems and nothing slower than the 75th percentile. (LeetCode also hasn&apos;t
            tagged every new problem yet.)
          </p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-3">
            {weaknessTags.map((t, i) => (
              <li
                key={t.tag}
                className="relative flex items-center gap-2 rounded-sm border-2 border-ink bg-manila py-1.5 pl-5 pr-3 text-sm font-bold"
                style={{ rotate: `${[-2, 1.5, -1, 2, -1.5][i % 5]}deg` }}
                title={t.severity === "dnf" ? "From an unsolved problem" : "From a slow solve"}
              >
                <span className="absolute left-1.5 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full border-[1.5px] border-ink bg-surface" />
                {t.tag}
                <span className={`font-mono text-[11px] ${t.severity === "dnf" ? "text-bad" : "text-warn"}`}>
                  {t.problems.map((p) => `Q${p + 1}`).join(" ")}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex gap-4 font-mono text-xs text-ink-3">
          <span><b className="text-bad">red</b> = unsolved</span>
          <span><b className="text-warn">amber</b> = slower than p75</span>
        </div>
      </div>
    </div>
  );
}
