// components/ApproximateBanner.tsx
"use client";

interface Props {
  className?: string;
}

export default function ApproximateBanner({ className = "" }: Props) {
  return (
    <div
      className={`flex items-start gap-3 p-4 rounded-lg text-sm ${className}`}
      style={{
        background: "var(--amber-dim)",
        border: "1px solid rgba(229, 160, 13, 0.15)",
        color: "var(--text-2)",
      }}
    >
      <span
        className="shrink-0 text-base leading-none mt-0.5"
        style={{ color: "var(--amber)" }}
      >
        ◇
      </span>
      <div>
        <p className="mb-1">
          <span className="font-semibold" style={{ color: "var(--amber)" }}>
            Sampled data.
          </span>{" "}
          Stats are based on a proportionally sampled dataset (~12% of all pages).
        </p>
        <p
          className="font-mono text-xs"
          style={{ color: "var(--text-3)" }}
        >
          Medians and percentiles have a margin of error of approximately ±300
          ranks. What-If results are tier-interpolated estimates.
        </p>
      </div>
    </div>
  );
}
