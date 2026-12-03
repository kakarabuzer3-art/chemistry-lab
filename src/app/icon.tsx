import { ImageResponse } from "next/og";

export const size = {
  width: 192,
  height: 192,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #090c0d 0%, #141923 100%)",
          borderRadius: "40px",
          border: "6px solid #f59e0b",
          color: "#fbbf24",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              width: "84px",
              height: "92px",
              border: "7px solid #80cfac",
              borderTop: "none",
              borderBottomLeftRadius: "18px",
              borderBottomRightRadius: "18px",
              display: "flex",
              alignItems: "flex-end",
              overflow: "hidden",
              background: "rgba(128, 207, 172, 0.08)",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "48px",
                background: "linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)",
              }}
            />
          </div>
          <div
            style={{
              marginTop: "10px",
              fontSize: "20px",
              fontWeight: 800,
              letterSpacing: "0.08em",
              color: "#f8fafc",
            }}
          >
            CHEM 3D
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
