/**
 * A chapter of the autopsy report: big expanded heading, a stamped section
 * number, and an optional handwritten aside.
 */
export default function Section({
  n,
  title,
  kicker,
  aside,
  children,
  className = "",
  id,
}: {
  n?: string;
  title: string;
  kicker?: React.ReactNode;
  aside?: string;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`scroll-mt-24 ${className}`}>
      <header className="mb-6">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          {n && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-signal font-mono text-sm font-bold text-signal" aria-hidden>
              {n}
            </span>
          )}
          <h2 className="display min-w-0 text-[1.5rem] [overflow-wrap:anywhere] sm:text-[2.4rem]">{title}</h2>
          {aside && <span className="hand -mb-1 -rotate-2 text-2xl">{aside}</span>}
        </div>
        {kicker && <p className="mt-3 max-w-2xl text-[15px] text-ink-2">{kicker}</p>}
      </header>
      {children}
    </section>
  );
}
