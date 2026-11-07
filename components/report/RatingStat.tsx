"use client";

import { useEffect, useState } from "react";

type Rating =
  | { status: "final"; rating: number; delta: number | null; previous: number }
  | { status: "pending" }
  | { status: "unrated" }
  | { status: "unavailable" };

/** Official rating change, read from the user's LeetCode history. */
export default function RatingStat({ slug, username }: { slug: string; username: string }) {
  const [r, setR] = useState<Rating | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    fetch(`/api/contest/${slug}/rating?user=${encodeURIComponent(username)}`, { signal: ctl.signal })
      .then((res) => res.json())
      .then(setR)
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setR({ status: "unavailable" });
      });
    return () => ctl.abort();
  }, [slug, username]);

  let value: React.ReactNode = <span className="blink text-ink-3">···</span>;
  let sub: React.ReactNode = "fetching from LeetCode";
  let tone = "text-ink";
  if (r?.status === "final" && r.delta !== null) {
    value = `${r.delta >= 0 ? "+" : ""}${r.delta.toFixed(1)}`;
    tone = r.delta >= 0 ? "text-good" : "text-bad";
    sub = `${Math.round(r.previous)} → ${Math.round(r.rating)}`;
  } else if (r?.status === "pending") {
    value = "Pending";
    tone = "text-ink-2";
    sub = "LeetCode posts ratings a few days later";
  } else if (r?.status === "unrated") {
    value = "Unrated";
    tone = "text-ink-3";
    sub = "not in LeetCode's rating history";
  } else if (r) {
    value = "—";
    tone = "text-ink-3";
    sub = "unrated or unavailable";
  }
  return (
    <div className="min-w-0 bg-surface px-4 py-3.5">
      <p className="eyebrow">Rating Δ</p>
      <p className={`mt-1.5 truncate text-2xl font-medium tracking-tight ${tone}`}>{value}</p>
      <p className="mt-0.5 truncate text-xs text-ink-3">{sub}</p>
    </div>
  );
}
