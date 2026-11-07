import Link from "next/link";
import Logo from "./Logo";

export default function SiteFooter() {
  return (
    <footer className="mt-28 border-t-2 border-ink bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <Logo size={36} />
          <div>
            <p className="display text-lg">Post-Mortem</p>
            <p className="mt-1 max-w-sm text-sm text-ink-2">
              No contestants were harmed in the making of this site. Their ranks, however…
            </p>
            <p className="mt-3 font-mono text-xs text-ink-3">
              Built by Subham Prasad · Independent project, not affiliated with LeetCode.
            </p>
          </div>
        </div>
        <div className="flex gap-5 font-mono text-sm font-bold">
          <Link href="/how-it-works" className="link">Methodology</Link>
          <a href="https://github.com/ivruhs/lc_postmortem" className="link" target="_blank" rel="noreferrer">Source</a>
        </div>
      </div>
    </footer>
  );
}
