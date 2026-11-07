// lib/format.ts — client-safe formatting helpers.

export const fmtInt = (n: number) => n.toLocaleString("en-US");

export const fmtCompact = (n: number) =>
  n >= 10_000 || (n >= 1000 && n % 1000 === 0)
    ? `${Math.round(n / 1000)}K`
    : n >= 1000
      ? `${(n / 1000).toFixed(1)}K`
      : String(n);

/** 754 → "12:34" */
export function fmtClock(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "—";
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${m}:${String(sec).padStart(2, "0")}`;
}

/** Signed minutes, e.g. "+4.5 min" / "−2.0 min" */
export function fmtDeltaMin(seconds: number): string {
  const m = Math.abs(seconds) / 60;
  return `${seconds < 0 ? "−" : "+"}${m.toFixed(1)} min`;
}

export function fmtPct(p: number): string {
  if (p < 0.1) return p.toFixed(2);
  if (p < 10) return p.toFixed(1);
  return p.toFixed(0);
}

export function contestLabel(slug: string): string {
  const m = slug.match(/^(weekly|biweekly)-contest-(\d+)$/);
  if (!m) return slug;
  return `${m[1] === "weekly" ? "Weekly" : "Biweekly"} Contest ${m[2]}`;
}

export function shortContest(slug: string): string {
  const m = slug.match(/^(weekly|biweekly)-contest-(\d+)$/);
  if (!m) return slug;
  return `${m[1] === "weekly" ? "W" : "BW"}${m[2]}`;
}

export function fmtDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Report grade from percentile — shared by the report header and the share image. */
export function gradeFor(topPercent: number): { letter: string; label: string } {
  if (topPercent <= 1) return { letter: "S", label: "Top 1%" };
  if (topPercent <= 5) return { letter: "A+", label: "Top 5%" };
  if (topPercent <= 15) return { letter: "A", label: "Top 15%" };
  if (topPercent <= 30) return { letter: "B", label: "Top 30%" };
  if (topPercent <= 55) return { letter: "C", label: "Top 55%" };
  return { letter: "D", label: "Bottom 45%" };
}

export const userPath = (slug: string, username: string) =>
  `/contest/${slug}/u/${encodeURIComponent(username)}`;

/** decodeURIComponent that never throws on malformed input. */
export function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** The report's headline: what "killed" the rank, phrased for a coroner. */
export function causeOfDeath(a: {
  me: { rank: number; score: number; solved: number };
  rootCauses: { kind: "unsolved" | "penalty" | "slow"; questionIndex: number | null; ranksLost: number; label: string }[];
  results: { solved: boolean }[];
}): string {
  if (a.me.rank === 1) return "None. They won.";
  if (a.me.score === 0) return "Never found a pulse.";
  const top = a.rootCauses.find((c) => c.ranksLost > 0);
  if (!top) return a.me.solved === a.results.length ? "Old age. Just ran out of clock." : "The next problem.";
  if (top.kind === "unsolved") return `Q${top.questionIndex! + 1}, unsolved.`;
  if (top.kind === "penalty") return `${top.label}.`;
  return `A slow Q${top.questionIndex! + 1}.`;
}
