// components/ContestHeader.tsx
"use client";

import { ContestAnalysis } from "@/lib/compute";
import { RatingData } from "@/app/api/contest/[slug]/rating/route";
import { useEffect, useState } from "react";

interface Props {
  analysis: ContestAnalysis;
  slug: string;
  className?: string;
}

export default function ContestHeader({
  analysis,
  slug,
  className = "",
}: Props) {
  const { me, totalParticipants, isExact, timeBreakdown, whatIfData, fetchedAt } =
    analysis;

  const percentile = ((me.rank / totalParticipants) * 100).toFixed(1);

  const relativeFinish = me.finishTime - whatIfData.contestStartTime;
  const finMin = Math.floor(relativeFinish / 60);
  const finSec = relativeFinish % 60;

  const solved = me.submissions.filter((s) => s.status === 10).length;
  const totalQ = timeBreakdown.length;
  const totalWAs = timeBreakdown.reduce((sum, t) => sum + t.myWAs, 0);

  // Fetch rating data client-side (non-blocking, supplementary)
  const [rating, setRating] = useState<RatingData | null>(null);
  const [ratingLoading, setRatingLoading] = useState(false);

  // ✅ Option 1 — goes Browser → EntrantHub directly (no Vercel hop)

  // ContestHeader.tsx — revert useEffect back to original
  useEffect(() => {
    setRatingLoading(true); // now this only runs on the client
    fetch(`/api/contest/${slug}/rating?user=${encodeURIComponent(me.username)}`)
      .then((r) => r.json())
      .then((data: RatingData) => setRating(data))
      .catch(() => { })
      .finally(() => setRatingLoading(false));
  }, [slug, me.username]);

  const deltaColor = !rating?.delta
    ? "var(--text)"
    : rating.delta > 0
      ? "var(--green)"
      : "var(--red)";

  const deltaStr =
    rating?.delta != null
      ? `${rating.delta > 0 ? "+" : ""}${rating.delta.toFixed(2)}`
      : ratingLoading
        ? "…"
        : "—";

  return (
    <div className={`card ${className}`}>
      {/* Title row */}
      <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1
            className="font-serif text-2xl font-bold mb-1"
            style={{ letterSpacing: "-0.01em" }}
          >
            {me.username}
          </h1>
          <div className="flex items-center gap-3 flex-wrap">
            <span
              className="font-mono text-xs"
              style={{ color: "var(--text-2)" }}
            >
              {slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
            </span>
            <span style={{ color: "var(--border-3)" }}>·</span>
            <span
              className="font-mono text-xs"
              style={{ color: "var(--text-3)" }}
            >
              Score {me.score} · {solved}/{totalQ} solved
            </span>
          </div>
        </div>
        {!isExact && <span className="badge badge-amber">◇ Sampled</span>}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Stat
          emoji="🏆"
          label="Global Rank"
          value={`#${me.rank.toLocaleString()}`}
          sub={`of ${totalParticipants.toLocaleString()}`}
          color="var(--amber)"
        />
        <Stat
          emoji="📊"
          label="Percentile"
          value={`Top ${percentile}%`}
          sub={isExact ? "exact" : "±0.5%"}
        />
        <Stat
          emoji="⏱"
          label="Finish Time"
          value={`${finMin}m ${String(finSec).padStart(2, "0")}s`}
          sub={totalWAs > 0 ? "effective (incl. WA penalty)" : "from start"}
        />
        <Stat
          emoji="❌"
          label="Wrong Attempts"
          value={String(totalWAs)}
          sub="×5m penalty each"
          warn={totalWAs > 0}
        />
        <Stat
          emoji="📈"
          label="Rating Δ"
          value={deltaStr}
          sub={
            rating?.oldRating != null && rating?.newRating != null
              ? `${rating.oldRating.toFixed(0)} → ${rating.newRating.toFixed(0)}`
              : ratingLoading
                ? "fetching…"
                : "n/a"
          }
          color={ratingLoading ? "var(--text-3)" : deltaColor}
        />
        {rating?.expectedRating != null && (
          <Stat
            emoji="🎯"
            label="Expected"
            value={rating.expectedRating.toFixed(2)}
            sub="via entranthub"
            color="var(--text-3)"
          />
        )}
      </div>
      <p
        className="font-mono text-[10px] mt-3"
        style={{ color: "var(--text-3)" }}
      >
        Rating change and expected rating are probable values. Final rating can
        vary by approximately ±10.
      </p>
      {fetchedAt && (
        <p
          className="font-mono text-[10px] mt-1"
          style={{ color: "var(--text-3)" }}
        >
          Data indexed on{" "}
          {new Date(fetchedAt).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZoneName: "short",
          })}
        </p>
      )}
    </div>
  );
}

function Stat({
  emoji,
  label,
  value,
  sub,
  color,
  warn,
}: {
  emoji: string;
  label: string;
  value: string;
  sub?: string;
  color?: string;
  warn?: boolean;
}) {
  return (
    <div className="card-inner">
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className="text-sm leading-none">{emoji}</span>
        <p
          className="font-mono text-[10px] uppercase tracking-widest"
          style={{ color: "var(--text-3)" }}
        >
          {label}
        </p>
      </div>
      <p
        className="font-mono text-lg font-semibold leading-tight num-enter"
        style={{
          color: color ?? (warn ? "var(--red)" : "var(--text)"),
        }}
      >
        {value}
      </p>
      {sub && (
        <p
          className="font-mono text-[10px] mt-1"
          style={{ color: "var(--text-3)" }}
        >
          {sub}
        </p>
      )}
    </div>
  );
}
