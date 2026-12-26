import { ImageResponse } from "next/og";

export const alt =
  "Chemistry 3D Virtual Lab · Interactive Beakers, Flasks, Flame Tests & Thermal Physics";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "radial-gradient(circle at 78% 36%, rgba(2, 132, 199, 0.28), transparent 46%), radial-gradient(circle at 22% 78%, rgba(245, 158, 11, 0.20), transparent 44%), linear-gradient(135deg, #060709 0%, #0d1118 55%, #121824 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div
            style={{
              padding: "8px 16px",
              borderRadius: "999px",
              border: "1.5px solid rgba(245, 158, 11, 0.55)",
              background: "rgba(245, 158, 11, 0.14)",
              color: "#fbbf24",
              fontSize: "18px",
              fontWeight: 700,
              letterSpacing: "0.1em",
            }}
          >
            WEBGL 3D · BOROSILICATE 3.3 · ITS-90
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "880px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Chemistry 3D Virtual Lab
          </div>
          <div
            style={{
              fontSize: "28px",
              lineHeight: 1.4,
              color: "#cbd5e1",
            }}
          >
            DIN/ISO Beakers, Conical Flasks &amp; Test Tubes · Graduated Pipette · 118-Element Flame Burner · Real-Time Thermal Physics
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "18px",
            fontSize: "20px",
            fontWeight: 600,
            color: "#80cfac",
          }}
        >
          <span>0.5 mL – 15 L Glassware</span>
          <span>•</span>
          <span>ΔT 160 °C Thermal Shock</span>
          <span>•</span>
          <span>Zero install · runs in Chrome</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
