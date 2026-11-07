import Link from "next/link";
import Logo from "./Logo";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-ink bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Post-Mortem home">
          <span className="transition-transform group-hover:-rotate-12"><Logo /></span>
          <span className="flex flex-col leading-none">
            <span className="display text-[17px] tracking-tight">Post-Mortem</span>
            <span className="mt-1 hidden font-mono text-[10px] uppercase tracking-[0.12em] text-ink-3 sm:block">
              LeetCode contest coroner
            </span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 font-mono text-sm font-bold">
          <Link href="/#cases" className="hidden rounded px-3 py-2 hover:bg-highlight sm:block">Cases</Link>
          <Link href="/how-it-works" className="rounded px-3 py-2 hover:bg-highlight">Method</Link>
          <a
            href="https://github.com/ivruhs/lc_postmortem"
            className="ml-1 rounded p-2 hover:bg-highlight"
            aria-label="Source code on GitHub"
            target="_blank"
            rel="noreferrer"
          >
            <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
          </a>
        </nav>
      </div>
    </header>
  );
}
