import { ImageResponse } from "next/og";

export const dynamic = "force-static";
export function GET() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", padding: 80, background: "#fff8ea", color: "#1f2742" }}>
      <div style={{ display: "flex", flexDirection: "column", width: 670 }}>
        <div style={{ fontSize: 46, fontWeight: 700 }}>BlinkBox</div>
        <div style={{ fontSize: 86, fontWeight: 700, lineHeight: 1.05, marginTop: 54 }}>A little surprise, chosen for you.</div>
        <div style={{ fontSize: 33, marginTop: 42 }}>AI gifting within your budget</div>
      </div>
      <svg width="350" height="380" viewBox="0 0 350 380">
        <g stroke="#1f2742" strokeWidth="10" strokeLinejoin="round">
          <path fill="#ff5e95" d="M175 136C20 134 45 0 108 40Q152 63 175 136C188 42 277 0 277 72Q277 132 175 136Z"/>
          <rect x="48" y="160" width="260" height="185" rx="18" fill="#ffd95a"/>
          <rect x="28" y="126" width="300" height="66" rx="14" fill="#ffd95a"/>
          <path fill="#ff5e95" d="M150 126H206V345H150Z"/>
        </g>
      </svg>
    </div>, { width: 1200, height: 630 }
  );
}
