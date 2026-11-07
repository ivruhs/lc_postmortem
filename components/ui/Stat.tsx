export default function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: "good" | "bad" | "you";
}) {
  const color = tone === "good" ? "text-good" : tone === "bad" ? "text-bad" : tone === "you" ? "text-you" : "text-ink";
  return (
    <div className="min-w-0 bg-surface px-4 py-3.5">
      <p className="eyebrow">{label}</p>
      <p className={`mt-1.5 truncate text-[1.65rem] font-extrabold tracking-tight ${color}`}>{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-ink-3">{sub}</p>}
    </div>
  );
}

/** A form-like grid of fields separated by ruled lines. */
export function StatGrid({ children, cols = 4 }: { children: React.ReactNode; cols?: 2 | 3 | 4 | 5 | 6 }) {
  const c = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4", 5: "sm:grid-cols-5", 6: "sm:grid-cols-3 lg:grid-cols-6" }[cols];
  return (
    <div className={`grid grid-cols-2 gap-[2px] overflow-hidden rounded border-2 border-ink bg-ink ${c}`}>
      {children}
    </div>
  );
}
