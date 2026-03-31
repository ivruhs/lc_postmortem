// components/WeaknessSummary.tsx
"use client";

import { WeaknessTag } from "@/lib/compute";

interface Props {
  tags: WeaknessTag[];
}

export default function WeaknessSummary({ tags }: Props) {
  if (tags.length === 0) {
    return (
      <div
        className="flex items-center gap-3 p-4 rounded-lg"
        style={{
          background: "var(--green-dim)",
          border: "1px solid rgba(52, 211, 153, 0.15)",
        }}
      >
        <span className="text-lg">✨</span>
        <div>
          <p className="font-semibold text-sm" style={{ color: "var(--green)" }}>
            No weaknesses detected
          </p>
          <p className="font-mono text-xs" style={{ color: "var(--text-3)" }}>
            No significant topic weaknesses surfaced in this contest. Keep it up!
          </p>
        </div>
      </div>
    );
  }

  const dnfTags = tags.filter((t) => t.severity === "dnf");
  const slowTags = tags.filter((t) => t.severity === "slow");

  return (
    <div className="flex flex-col gap-5">
      {dnfTags.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm">🚫</span>
            <p
              className="font-mono text-[10px] uppercase tracking-widest font-semibold"
              style={{ color: "var(--red)" }}
            >
              Topics You Didn&apos;t Solve
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {dnfTags.map((tag) => (
              <TagChip key={tag.tag} tag={tag} />
            ))}
          </div>
        </div>
      )}

      {slowTags.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-sm">🐌</span>
            <p
              className="font-mono text-[10px] uppercase tracking-widest font-semibold"
              style={{ color: "var(--amber)" }}
            >
              Topics Where You Were Slow
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {slowTags.map((tag) => (
              <TagChip key={tag.tag} tag={tag} />
            ))}
          </div>
        </div>
      )}

      <p
        className="text-xs leading-relaxed"
        style={{ color: "var(--text-3)" }}
      >
        💡 These tags are directional — LeetCode topic labels aren&apos;t always precise.
        Use them as starting points for targeted practice.
      </p>
    </div>
  );
}

function TagChip({ tag }: { tag: WeaknessTag }) {
  const isDnf = tag.severity === "dnf";
  return (
    <div
      className="flex flex-col gap-1 px-3 py-2 rounded-lg transition-colors"
      style={{
        background: isDnf ? "var(--red-dim)" : "var(--amber-dim)",
        border: `1px solid ${isDnf ? "rgba(248, 113, 113, 0.2)" : "rgba(229, 160, 13, 0.2)"}`,
      }}
    >
      <span
        className="font-mono text-xs font-bold"
        style={{ color: isDnf ? "var(--red)" : "var(--amber)" }}
      >
        {tag.tag}
      </span>
      <span className="font-mono text-[10px]" style={{ color: "var(--text-3)" }}>
        {tag.problemsAffected.join(", ")}
      </span>
    </div>
  );
}
