// components/CoachSection.tsx
"use client";

interface Props {
  insights: string[];
  className?: string;
  style?: React.CSSProperties;
}

function getInsightEmoji(insight: string): string {
  const lower = insight.toLowerCase();
  if (lower.includes("penalty") || lower.includes("wrong"))
    return "⚡";
  if (lower.includes("fast") || lower.includes("speed") || lower.includes("quick"))
    return "🏃";
  if (lower.includes("slow") || lower.includes("time"))
    return "🐌";
  if (lower.includes("rank") || lower.includes("position"))
    return "📉";
  if (lower.includes("solved") || lower.includes("all problems") || lower.includes("strong"))
    return "✅";
  if (lower.includes("unsolved") || lower.includes("dnf") || lower.includes("didn't solve"))
    return "🚫";
  if (lower.includes("practice") || lower.includes("focus") || lower.includes("improve"))
    return "🎯";
  if (lower.includes("score"))
    return "🔢";
  return "💡";
}

export default function CoachSection({
  insights,
  className = "",
  style,
}: Props) {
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
      <p
        className="text-sm mb-5"
        style={{ color: "var(--text-2)" }}
      >
        A debrief based on your performance data — what worked, what didn&apos;t, and where to focus next.
      </p>
      <ul className="flex flex-col gap-3">
        {insights.map((insight, i) => {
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
        })}
      </ul>
    </div>
  );
}
