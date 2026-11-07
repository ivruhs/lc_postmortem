import Link from "next/link";
import type { ShowcasePick } from "@/lib/showcase";
import { fmtInt, userPath } from "@/lib/format";

const STAMP: Record<ShowcasePick["key"], string> = {
  winner: "Survived",
  top1: "Top 1%",
  clutch: "Revived",
  penalty: "Cause: WA",
  median: "Typical",
};

/** A manila case folder. Slight, deterministic tilt so a row looks hand-placed. */
export default function CaseFileCard({ pick, slug, index }: { pick: ShowcasePick; slug: string; index: number }) {
  const tilt = [-1.2, 0.8, -0.6, 1.1, -0.9][index % 5];
  return (
    <Link
      href={userPath(slug, pick.username)}
      className="folder group mt-4 flex rotate-(--tilt) flex-col p-4 pt-5 transition-[translate,rotate] duration-200 hover:-translate-y-1.5 hover:rotate-0"
      style={{ "--tilt": `${tilt}deg` } as React.CSSProperties}
    >
      <span className="absolute -top-[13px] left-3 z-10 font-mono text-[11px] font-bold tracking-wider text-ink-2">
        CASE {String(index + 1).padStart(3, "0")}
      </span>
      <div className="flex items-start justify-between gap-2">
        <p className="display text-[1.35rem] leading-[0.95]">{pick.title}</p>
      </div>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-ink-2">{pick.hook}</p>
      <div className="relative mt-5">
        <div className="rounded-sm border border-ink/20 bg-surface px-3 py-2 font-mono text-xs shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ink-3">Subject</p>
          <p className="truncate font-bold text-ink">{pick.username}</p>
          <p className="text-ink-3 tnum">rank #{fmtInt(pick.rank)} · {pick.score} pts</p>
        </div>
        <span
          className="stamp absolute -right-1 -top-4 rotate-[-9deg] bg-transparent text-[10px] opacity-90 transition-transform group-hover:scale-110"
          aria-hidden
        >
          {STAMP[pick.key]}
        </span>
      </div>
      <span className="mt-3 font-mono text-xs font-bold text-ink-2 group-hover:text-you">open the file →</span>
    </Link>
  );
}
