// components/CoachSection.tsx
"use client";

import { useEffect, useMemo, useState } from "react";

interface Props {
  insights: string[];
  aiContext?: {
    username: string;
    slug: string;
    isExact: boolean;
    rank: number;
    totalParticipants: number;
    percentile: number;
    solved: number;
    totalQuestions: number;
    wrongAttempts: number;
    weaknesses: string[];
  };
  className?: string;
  style?: React.CSSProperties;
}

function getInsightEmoji(insight: string): string {
  const lower = insight.toLowerCase();
  if (lower.includes("penalty") || lower.includes("wrong")) return "⚡";
  if (
    lower.includes("fast") ||
    lower.includes("speed") ||
    lower.includes("quick")
  )
    return "🏃";
  if (lower.includes("slow") || lower.includes("time")) return "🐌";
  if (lower.includes("rank") || lower.includes("position")) return "📉";
  if (
    lower.includes("solved") ||
    lower.includes("all problems") ||
    lower.includes("strong")
  )
    return "✅";
  if (
    lower.includes("unsolved") ||
    lower.includes("dnf") ||
    lower.includes("didn't solve")
  )
    return "🚫";
  if (
    lower.includes("practice") ||
    lower.includes("focus") ||
    lower.includes("improve")
  )
    return "🎯";
  if (lower.includes("score")) return "🔢";
  return "💡";
}

export default function CoachSection({
  insights,
  aiContext,
  className = "",
  style,
}: Props) {
  const [aiHeadline, setAiHeadline] = useState<string | null>(null);
  const [aiBullets, setAiBullets] = useState<string[] | null>(null);

  const fallbackInsights = useMemo(() => insights, [insights]);

  useEffect(() => {
    let cancelled = false;

    if (!aiContext || fallbackInsights.length === 0) return;

    fetch("/api/contest/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: aiContext.username,
        slug: aiContext.slug,
        isExact: aiContext.isExact,
        facts: {
          rank: aiContext.rank,
          totalParticipants: aiContext.totalParticipants,
          percentile: aiContext.percentile,
          solved: aiContext.solved,
          totalQuestions: aiContext.totalQuestions,
          wrongAttempts: aiContext.wrongAttempts,
          weaknesses: aiContext.weaknesses,
          fallbackInsights,
        },
      }),
    })
      .then((r) => {
        if (!r.ok) throw new Error("ai_failed");
        return r.json();
      })
      .then((data) => {
        const summary = data?.summary;
        if (!summary?.headline || !Array.isArray(summary?.bullets)) {
          throw new Error("invalid_summary");
        }
        if (cancelled) return;
        setAiHeadline(summary.headline);
        setAiBullets(
          summary.bullets.filter((b: unknown) => typeof b === "string"),
        );
      })
      .catch(() => {
        // Silent fallback to deterministic insights.
      });

    return () => {
      cancelled = true;
    };
  }, [aiContext, fallbackInsights]);

  if (!insights || insights.length === 0) {
    return (
      <div className={`card ${className}`} style={style}>
        <h2 className="section-title mb-4">What Happened</h2>
        <p className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
          No specific insights to surface for this contest.
        </p>
      </div>
    );
  }

  return (
    <div className={`card ${className}`} style={style}>
      <h2 className="section-title mb-5">What Happened</h2>
      {aiHeadline && (
        <p
          className="font-serif text-base mb-3"
          style={{ color: "var(--text)" }}
        >
          {aiHeadline}
        </p>
      )}
      <p className="text-sm mb-5" style={{ color: "var(--text-2)" }}>
        A debrief based on your performance data — what worked, what
        didn&apos;t, and where to focus next.
      </p>
      <ul className="flex flex-col gap-3">
        {(aiBullets && aiBullets.length > 0 ? aiBullets : insights).map(
          (insight, i) => {
            const emoji = getInsightEmoji(insight);
            return (
              <li
                key={i}
                className="flex items-start gap-3 p-3 rounded-lg transition-colors"
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                }}
              >
                <span className="text-base shrink-0 mt-0.5 leading-none">
                  {emoji}
                </span>
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: "var(--text-2)" }}
                >
                  {insight}
                </p>
              </li>
            );
          },
        )}
      </ul>
    </div>
  );
}
