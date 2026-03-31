// components/ShareCard.tsx
"use client";

import { useRef, useState } from "react";
import { ContestAnalysis } from "@/lib/compute";

interface Props {
  analysis: ContestAnalysis;
  slug: string;
  username: string;
}

export default function ShareCard({ analysis, slug, username }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const { me, totalParticipants, isExact, timeBreakdown, whatIfData } =
    analysis;
  const percentile = ((me.rank / totalParticipants) * 100).toFixed(1);
  const solved = me.submissions.filter((s) => s.status === 10).length;
  const totalQ = timeBreakdown.length;
  const relFinish = me.finishTime - whatIfData.contestStartTime;
  const finMin = Math.floor(relFinish / 60);
  const finSec = relFinish % 60;
  const totalWAs = timeBreakdown.reduce((sum, t) => sum + t.myWAs, 0);

  async function download() {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: "#0a0a0c",
        useCORS: true,
        logging: false,
      });
      const link = document.createElement("a");
      link.download = `lc-postmortem-${slug}-${username}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (err) {
      console.error("Share card export failed:", err);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Downloadable card (1200×630 OG standard) */}
      <div
        ref={cardRef}
        style={{
          width: 600, // rendered at 600px, html2canvas scale:2 → 1200px PNG
          height: 315, // rendered at 315px, exported at 630px
          background: "#0a0a0c",
          borderRadius: 12,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          fontFamily: "'JetBrains Mono', monospace",
          overflow: "hidden",
          position: "relative",
          border: "1px solid #1e1e24",
        }}
      >
        {/* Background dot grid texture */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "radial-gradient(circle, #1e1e24 1px, transparent 1px)",
            backgroundSize: "20px 20px",
            opacity: 0.5,
          }}
        />

        {/* Top gradient accent bar */}
        <div
          style={{
            height: 4,
            background: "linear-gradient(90deg, #e5a00d, #f87171, #7dd3fc)",
            position: "relative",
            zIndex: 1,
          }}
        />

        {/* Content area */}
        <div
          style={{
            flex: 1,
            padding: "24px 28px 20px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
            zIndex: 1,
          }}
        >
          {/* Top section */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}
          >
            {/* Left: Brand + User */}
            <div>
              <p
                style={{
                  fontSize: 9,
                  letterSpacing: "0.15em",
                  textTransform: "uppercase",
                  color: "#6b6760",
                  marginBottom: 6,
                }}
              >
                LC Post-Mortem
              </p>
              <p
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  color: "#e8e6e3",
                  letterSpacing: "-0.02em",
                  lineHeight: 1.2,
                }}
              >
                {username}
              </p>
              <p style={{ fontSize: 11, color: "#6b6760", marginTop: 4 }}>
                {slug
                  .replace(/-/g, " ")
                  .replace(/\b\w/g, (c) => c.toUpperCase())}
              </p>
            </div>

            {/* Right: Rank */}
            <div style={{ textAlign: "right" }}>
              <p
                style={{
                  fontSize: 9,
                  letterSpacing: "0.15em",
                  textTransform: "uppercase",
                  color: "#6b6760",
                  marginBottom: 4,
                }}
              >
                Global Rank
              </p>
              <p
                style={{
                  fontSize: 32,
                  fontWeight: 700,
                  color: "#e5a00d",
                  lineHeight: 1,
                }}
              >
                #{me.rank.toLocaleString()}
              </p>
              <p style={{ fontSize: 10, color: "#6b6760", marginTop: 4 }}>
                of {totalParticipants.toLocaleString()} · Top {percentile}%
              </p>
            </div>
          </div>

          {/* Stats row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 8,
            }}
          >
            {[
              { label: "Score", value: `${me.score}` },
              { label: "Solved", value: `${solved}/${totalQ}` },
              {
                label: "Finish",
                value: `${finMin}m ${String(finSec).padStart(2, "0")}s`,
              },
              {
                label: "Penalty",
                value: totalWAs > 0 ? `${totalWAs} WA` : "Clean",
              },
            ].map(({ label, value }) => (
              <div
                key={label}
                style={{
                  background: "#101014",
                  border: "1px solid #1e1e24",
                  borderRadius: 6,
                  padding: "8px 10px",
                }}
              >
                <p
                  style={{
                    fontSize: 8,
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    color: "#6b6760",
                    marginBottom: 3,
                  }}
                >
                  {label}
                </p>
                <p
                  style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: "#e8e6e3",
                  }}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>

          {/* Problem timeline bars */}
          <div>
            <div style={{ display: "flex", gap: 6 }}>
              {timeBreakdown.map((item, i) => {
                const solved = item.myTime !== null;
                const isSlow =
                  item.p75 !== null &&
                  item.myTime !== null &&
                  item.myTime > item.p75;
                const timeStr = solved
                  ? `${(item.myTime! / 60).toFixed(1)}m`
                  : "DNF";

                // Bar height proportional to time (max 90min)
                const barHeight = solved
                  ? Math.max(12, Math.min(48, (item.myTime! / 5400) * 48))
                  : 48;

                return (
                  <div
                    key={item.question.questionId}
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    {/* Time bar */}
                    <div
                      style={{
                        width: "100%",
                        height: barHeight,
                        background: solved
                          ? isSlow
                            ? "rgba(229, 160, 13, 0.25)"
                            : "rgba(52, 211, 153, 0.2)"
                          : "rgba(248, 113, 113, 0.15)",
                        borderRadius: 4,
                        border: `1px solid ${
                          solved
                            ? isSlow
                              ? "rgba(229, 160, 13, 0.3)"
                              : "rgba(52, 211, 153, 0.2)"
                            : "rgba(248, 113, 113, 0.2)"
                        }`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <p
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: solved
                            ? isSlow
                              ? "#e5a00d"
                              : "#34d399"
                            : "#f87171",
                        }}
                      >
                        {timeStr}
                      </p>
                    </div>
                    <p style={{ fontSize: 9, color: "#6b6760" }}>Q{i + 1}</p>
                  </div>
                );
              })}
            </div>

            {/* Watermark */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginTop: 8,
              }}
            >
              <p
                style={{
                  fontSize: 8,
                  color: "#36363e",
                  letterSpacing: "0.08em",
                }}
              >
                {isExact ? "EXACT DATA" : "SAMPLED"} · lc-postmortem
              </p>
              <p style={{ fontSize: 8, color: "#36363e" }}>
                {new Date().toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          className="btn-primary"
          onClick={download}
          disabled={downloading}
        >
          {downloading ? "Exporting…" : "Download PNG →"}
        </button>
        <p className="font-mono text-[10px]" style={{ color: "var(--text-3)" }}>
          1200×630px · standard social share dimensions
        </p>
      </div>
    </div>
  );
}
