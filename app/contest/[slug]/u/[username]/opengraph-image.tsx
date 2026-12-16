import { ImageResponse } from "next/og";
import { loadAnalysis } from "@/lib/data";
import { causeOfDeath, fmtClock, fmtInt, fmtPct, gradeFor, safeDecode, shortContest } from "@/lib/format";
import { ogFonts } from "@/lib/ogFonts";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Post-Mortem autopsy report";

// Drawing a card is the most expensive thing the site does, and unfurl bots
// re-fetch the same card every time a link is posted: render once, then cache.
export const revalidate = 86400;
export async function generateStaticParams(): Promise<{ slug: string; username: string }[]> {
  return [];
}

const C = { bg: "#f2ece0", paper: "#fffdf8", ink: "#1c1a24", ink2: "#4b4655", ink3: "#736c7c", red: "#d0352b", blue: "#2f4bd0", manila: "#f0dcab", tagLine: "#b79a5c", ecg: "#fff6f3", grid: "#f2c9c3" };

export default async function Image({ params }: { params: Promise<{ slug: string; username: string }> }) {
  const { slug, username } = await params;
  const a = await loadAnalysis(slug, safeDecode(username));

  if (!a || a === "no_user") {
    return new ImageResponse(
      <div style={{ display: "flex", width: "100%", height: "100%", background: C.bg, color: C.ink, alignItems: "center", justifyContent: "center", fontSize: 64 }}>
        POST-MORTEM
      </div>,
      size,
    );
  }

  const { me, stats } = a;
  const grade = gradeFor(me.topPercent);
  const cause = causeOfDeath(a);
  const fonts = await ogFonts(`POST-MORTEM CAUSE OF DEATH ${cause} ${grade.letter}`, "flatline");

  // ECG trace (log scale, rank 1 at top)
  const W = 640;
  const H = 150;
  const vals = a.trajectory.filter((v): v is number => v !== null);
  const lo = Math.max(1, Math.min(...vals, 1e9) / 1.5);
  const hi = Math.max(...vals, 10) * 1.2;
  const n = a.trajectory.length - 1;
  const first = a.trajectory.findIndex((v) => v !== null);
  let d = first > 0 ? `M0,${H - 8}H${((first / n) * W).toFixed(1)}` : "";
  a.trajectory.forEach((r, m) => {
    if (r === null) return;
    const x = (m / n) * W;
    const y = 8 + ((Math.log10(r) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (H - 16);
    d += `${d ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const grid: string[] = [];
  for (let x = 0; x <= W; x += 16) grid.push(`M${x},0V${H}`);
  for (let y = 0; y <= H; y += 16) grid.push(`M0,${y}H${W}`);

  const rows: [string, string][] = [
    ["NAME", me.username.slice(0, 18)],
    ["CONTEST", shortContest(slug)],
    ["RANK", `#${fmtInt(me.rank)}`],
    ["T.O.D.", fmtClock(me.finishSeconds)],
    ["SCORE", `${me.score} / ${me.maxScore}`],
  ];

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: C.bg, color: C.ink, padding: "48px 64px", fontFamily: "Sans" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 660 }}>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 26, letterSpacing: -0.5 }}>POST-MORTEM</div>
          <div style={{ display: "flex", fontFamily: "Mono", fontSize: 20, color: C.red, marginTop: 34 }}>CAUSE OF DEATH:</div>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: cause.length > 16 ? 62 : 80, lineHeight: 0.95, marginTop: 8, letterSpacing: -1 }}>
            {cause.toUpperCase()}
          </div>
          <div style={{ display: "flex", fontSize: 26, color: C.ink2, marginTop: 18 }}>
            {`${stats.info.title} · #${fmtInt(me.rank)} of ${fmtInt(stats.totalParticipants)} · top ${fmtPct(me.topPercent)}%`}
          </div>
          <div style={{ display: "flex", marginTop: "auto", border: `2px solid ${C.ink}`, background: C.ecg, width: W + 4, height: H + 4 }}>
            <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
              <path d={grid.join("")} stroke={C.grid} strokeWidth={1} fill="none" />
              <path d={d} fill="none" stroke={C.blue} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          </div>
        </div>

        {/* Toe tag */}
        <div style={{ display: "flex", position: "relative", marginLeft: 40, marginTop: 70, width: 380, height: 360, transform: "rotate(5deg)" }}>
          <div style={{ display: "flex", flexDirection: "column", width: 380, height: 330, background: C.manila, padding: "28px 30px 28px 78px", position: "relative" }}>
            <div style={{ position: "absolute", left: 22, top: 148, width: 30, height: 30, borderRadius: 15, background: C.bg, border: `3px solid ${C.tagLine}` }} />
            <div style={{ display: "flex", fontFamily: "Mono", fontSize: 18, color: C.ink2, letterSpacing: 3 }}>— POST-MORTEM —</div>
            {rows.map(([k, v]) => (
              <div key={k} style={{ display: "flex", alignItems: "baseline", marginTop: 14, paddingBottom: 6, borderBottom: `2px dashed ${C.tagLine}` }}>
                <span style={{ fontFamily: "Mono", fontSize: 15, color: C.ink3, width: 92 }}>{k}</span>
                <span style={{ fontFamily: "Mono", fontSize: 24, color: C.ink }}>{v}</span>
              </div>
            ))}
          </div>
          <div style={{ position: "absolute", right: -26, bottom: -4, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 150, height: 120, border: `6px solid ${C.red}`, borderRadius: 12, color: C.red, transform: "rotate(-16deg)", background: "rgba(255,253,248,0.35)" }}>
            <span style={{ fontFamily: "Display", fontSize: 58, lineHeight: 1 }}>{grade.letter}</span>
            <span style={{ fontFamily: "Mono", fontSize: 15, marginTop: 4, letterSpacing: 2 }}>{grade.label.toUpperCase()}</span>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
