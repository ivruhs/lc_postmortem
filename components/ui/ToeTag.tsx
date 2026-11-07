/** A manila toe tag on a string — the report's identity card. */
export default function ToeTag({
  rows,
  children,
  className = "",
}: {
  rows: [string, React.ReactNode][];
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`relative w-[272px] max-w-full rotate-[4deg] sm:w-[330px] ${className}`}>
      {/* string */}
      <svg className="absolute -left-10 -top-14 h-24 w-28" viewBox="0 0 110 90" aria-hidden>
        <path d="M4 4 C 30 10, 22 60, 62 64 S 92 74, 96 80" fill="none" stroke="#8a7a5c" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div
        className="relative bg-manila py-5 pl-14 pr-5 shadow-[0_18px_24px_-16px_rgba(90,60,10,.6)]"
        style={{ clipPath: "polygon(36px 0, 100% 0, 100% 100%, 36px 100%, 0 50%)" }}
      >
        <span className="absolute left-[22px] top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-[#b79a5c] bg-bg" aria-hidden />
        <p className="font-mono text-[11px] font-bold tracking-[0.16em] text-ink-2">— POST-MORTEM —</p>
        <dl className="mt-2 flex flex-col gap-1 font-mono text-[13px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-2 border-b border-dashed border-[#b79a5c] pb-1">
              <dt className="w-16 shrink-0 text-[10px] font-bold uppercase tracking-wider text-ink-3">{k}</dt>
              <dd className="min-w-0 truncate font-bold text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {children}
    </div>
  );
}
