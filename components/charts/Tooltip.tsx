"use client";

/** Positioned inside a `relative` chart container; flips to stay on-screen. */
export default function Tooltip({
  x,
  y,
  width,
  children,
}: {
  x: number;
  y: number;
  width: number;
  children: React.ReactNode;
}) {
  const flip = x > width * 0.62;
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 min-w-40 rounded-sm border-2 border-ink bg-surface px-3 py-2 text-xs shadow-[3px_3px_0_var(--ink)]"
      style={{
        left: x,
        top: y,
        transform: `translate(${flip ? "calc(-100% - 12px)" : "12px"}, -50%)`,
      }}
    >
      {children}
    </div>
  );
}

export function TipRow({ swatch, label, value }: { swatch?: string; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-0.5">
      <span className="flex items-center gap-1.5 text-ink-2">
        {swatch && <span className="inline-block h-2 w-2 rounded-full" style={{ background: swatch }} />}
        {label}
      </span>
      <span className="font-mono font-bold tnum text-ink">{value}</span>
    </div>
  );
}
