import { ImageResponse } from "next/og";
import { ogFonts } from "@/lib/ogFonts";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Post-Mortem — every LeetCode rank has a cause of death";

export default async function Image() {
  const fonts = await ogFonts("EVERY RANK HAS A CAUSE OF DEATH. POST-MORTEM", "flatlined, then this.");
  const pts = [140, 140, 140, 140, 140, 138, 118, 120, 84, 86, 50, 52, 22];
  const W = 1072;
  const d = pts.map((y, i) => `${i ? "L" : "M"}${(i / (pts.length - 1)) * W},${y}`).join("");
  const grid: string[] = [];
  for (let x = 0; x <= W; x += 16) grid.push(`M${x},0V160`);
  for (let y = 0; y <= 160; y += 16) grid.push(`M0,${y}H${W}`);
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#f2ece0", color: "#1c1a24", padding: "56px 64px" }}>
        <div style={{ display: "flex", fontFamily: "Display", fontSize: 28 }}>POST-MORTEM</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, fontFamily: "Display", fontSize: 86, lineHeight: 0.95, letterSpacing: -2 }}>
          <span>EVERY RANK HAS A</span>
          <span style={{ color: "#d0352b" }}>CAUSE OF DEATH.</span>
        </div>
        <div style={{ display: "flex", marginTop: "auto", border: "2px solid #1c1a24", background: "#fff6f3", width: W + 4, height: 164 }}>
          <svg width={W} height={160} viewBox={`0 0 ${W} 160`}>
            <path d={grid.join("")} stroke="#f2c9c3" strokeWidth={1} fill="none" />
            <path d={d} fill="none" stroke="#2f4bd0" strokeWidth={5} strokeLinejoin="round" />
          </svg>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
