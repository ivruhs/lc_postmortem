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

  const { me, totalParticipants, isExact, timeBreakdown, whatIfData, cohortStats } =
    analysis;
  const percentile = ((me.rank / totalParticipants) * 100).toFixed(1);
  const solved = me.submissions.filter((s) => s.status === 10).length;
  const totalQ = timeBreakdown.length;
  const relFinish = me.finishTime - whatIfData.contestStartTime;
  const finMin = Math.floor(relFinish / 60);
  const finSec = relFinish % 60;
  const totalWAs = timeBreakdown.reduce((sum, t) => sum + t.myWAs, 0);

  // Derive performance grade
  const pctNum = parseFloat(percentile);
  const grade =
    pctNum <= 1
      ? { letter: "S", color: "#EF4743", bg: "rgba(239,71,67,0.12)" }
      : pctNum <= 5
        ? { letter: "A+", color: "#FFA116", bg: "rgba(255,161,22,0.12)" }
        : pctNum <= 15
          ? { letter: "A", color: "#FFA116", bg: "rgba(255,161,22,0.10)" }
          : pctNum <= 30
            ? { letter: "B+", color: "#43A047", bg: "rgba(67,160,71,0.10)" }
            : pctNum <= 50
              ? { letter: "B", color: "#43A047", bg: "rgba(67,160,71,0.08)" }
              : { letter: "C", color: "#8f7651", bg: "rgba(143,118,81,0.10)" };

  // Per-problem fastest/slowest classification
  const fastCount = timeBreakdown.filter(
    (t) => t.myTime !== null && t.median !== null && t.myTime <= t.median,
  ).length;
  const slowCount = timeBreakdown.filter(
    (t) => t.myTime !== null && t.p75 !== null && t.myTime > t.p75,
  ).length;

  const contestTitle = slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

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
    <div className="flex flex-col gap-4 min-w-0">
      {/* Downloadable card — dark premium design (1200×630 OG standard) */}
      <div className="overflow-x-auto w-full pb-2">
        <div
          ref={cardRef}
          style={{
            width: 600,
            height: 315,
          background: "linear-gradient(135deg, #0a0a0c 0%, #14141a 50%, #0d0d11 100%)",
          borderRadius: 14,
          padding: 0,
          display: "flex",
          flexDirection: "column",
          fontFamily: "'Space Mono', 'SF Mono', monospace",
          overflow: "hidden",
          position: "relative",
          border: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        {/* Ambient glow spots */}
        <div
          style={{
            position: "absolute",
            top: -40,
            right: -40,
            width: 180,
            height: 180,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,161,22,0.08) 0%, transparent 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -30,
            left: -30,
            width: 140,
            height: 140,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(47,126,151,0.06) 0%, transparent 70%)",
          }}
        />

        {/* Top accent bar */}
        <div
          style={{
            height: 3,
            background: "linear-gradient(90deg, #FFA116, #EF4743, #2f7e97, #FFA116)",
            position: "relative",
            zIndex: 1,
          }}
        />

        {/* Content */}
        <div
          style={{
            flex: 1,
            padding: "20px 24px 16px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
            zIndex: 1,
          }}
        >
          {/* Row 1: Brand + Contest + Grade */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}
          >
            <div>
              <p
                style={{
                  fontSize: 8,
                  letterSpacing: "0.2em",
                  textTransform: "uppercase",
                  color: "rgba(255,255,255,0.3)",
                  marginBottom: 4,
                }}
              >
                LeetCode Contest · Post-Mortem
              </p>
              <p
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: "#ffffff",
                  letterSpacing: "-0.02em",
                  lineHeight: 1.2,
                }}
              >
                {username}
              </p>
              <p
                style={{
                  fontSize: 10,
                  color: "rgba(255,255,255,0.4)",
                  marginTop: 3,
                }}
              >
                {contestTitle}
              </p>
            </div>

            {/* Grade badge */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 3,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 10,
                  background: grade.bg,
                  border: `1px solid ${grade.color}33`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    color: grade.color,
                    lineHeight: 1,
                  }}
                >
                  {grade.letter}
                </span>
              </div>
              <span
                style={{
                  fontSize: 7,
                  color: "rgba(255,255,255,0.3)",
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                }}
              >
                Grade
              </span>
            </div>
          </div>

          {/* Row 2: Rank + Percentile highlight */}
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 12,
              margin: "2px 0",
            }}
          >
            <span
              style={{
                fontSize: 36,
                fontWeight: 800,
                color: "#FFA116",
                lineHeight: 1,
                letterSpacing: "-0.03em",
              }}
            >
              #{me.rank.toLocaleString()}
            </span>
            <span
              style={{
                fontSize: 12,
                color: "rgba(255,255,255,0.35)",
              }}
            >
              / {totalParticipants.toLocaleString()} — Top {percentile}%
            </span>
          </div>

          {/* Row 3: Stats grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(6, 1fr)",
              gap: 6,
            }}
          >
            {[
              { label: "Score", value: `${me.score}`, color: "#fff" },
              { label: "Solved", value: `${solved}/${totalQ}`, color: solved === totalQ ? "#43A047" : "#fff" },
              {
                label: totalWAs > 0 ? "Effective" : "Finish",
                value: `${finMin}:${String(finSec).padStart(2, "0")}`,
                color: "#fff",
              },
              {
                label: "Penalty",
                value: totalWAs > 0 ? `${totalWAs} WA` : "Clean",
                color: totalWAs > 0 ? "#EF4743" : "#43A047",
              },
              {
                label: "Fast",
                value: `${fastCount}Q`,
                color: fastCount > 0 ? "#43A047" : "rgba(255,255,255,0.4)",
              },
              {
                label: "Slow",
                value: `${slowCount}Q`,
                color: slowCount > 0 ? "#FFA116" : "rgba(255,255,255,0.4)",
              },
            ].map(({ label, value, color }) => (
              <div
                key={label}
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: 6,
                  padding: "6px 8px",
                }}
              >
                <p
                  style={{
                    fontSize: 7,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: "rgba(255,255,255,0.3)",
                    marginBottom: 2,
                  }}
                >
                  {label}
                </p>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color,
                  }}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>

          {/* Row 4: Problem bars + watermark */}
          <div>
            <div style={{ display: "flex", gap: 4, marginBottom: 6 }}>
              {timeBreakdown.map((item, i) => {
                const isSolved = item.myTime !== null;
                const isSlow =
                  item.p75 !== null &&
                  item.myTime !== null &&
                  item.myTime > item.p75;
                const timeStr = isSolved
                  ? `${(item.myTime! / 60).toFixed(0)}m`
                  : "DNF";

                const barHeight = isSolved
                  ? Math.max(14, Math.min(36, (item.myTime! / 5400) * 36))
                  : 36;

                const barColor = isSolved
                  ? isSlow
                    ? "#FFA116"
                    : "#43A047"
                  : "#EF4743";

                return (
                  <div
                    key={item.question.questionId}
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 3,
                    }}
                  >
                    <div
                      style={{
                        width: "100%",
                        height: barHeight,
                        background: `${barColor}18`,
                        borderRadius: 4,
                        border: `1px solid ${barColor}30`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <p
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          color: barColor,
                        }}
                      >
                        {timeStr}
                      </p>
                    </div>
                    <p
                      style={{
                        fontSize: 8,
                        color: "rgba(255,255,255,0.3)",
                        fontWeight: 600,
                      }}
                    >
                      Q{i + 1}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Footer watermark */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <p
                style={{
                  fontSize: 7,
                  color: "rgba(255,255,255,0.2)",
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                }}
              >
                {isExact ? "Exact data" : "Sampled"} · lc-postmortem
              </p>
              <p
                style={{
                  fontSize: 7,
                  color: "rgba(255,255,255,0.2)",
                }}
              >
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
    </div>

      <div className="flex items-center gap-4 flex-wrap">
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
