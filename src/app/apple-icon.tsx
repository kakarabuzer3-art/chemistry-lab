import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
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
          color: "#fbbf24",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              width: "76px",
              height: "84px",
              border: "6px solid #80cfac",
              borderTop: "none",
              borderBottomLeftRadius: "16px",
              borderBottomRightRadius: "16px",
              display: "flex",
              alignItems: "flex-end",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "44px",
                background: "#0284c7",
              }}
            />
          </div>
          <div
            style={{
              marginTop: "10px",
              fontSize: "18px",
              fontWeight: 800,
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
