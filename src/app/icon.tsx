import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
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
          borderRadius: "107px",
          border: "16px solid #f59e0b",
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
              width: "224px",
              height: "245px",
              border: "19px solid #80cfac",
              borderTop: "none",
              borderBottomLeftRadius: "48px",
              borderBottomRightRadius: "48px",
              display: "flex",
              alignItems: "flex-end",
              overflow: "hidden",
              background: "rgba(128, 207, 172, 0.08)",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "128px",
                background: "linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)",
              }}
            />
          </div>
          <div
            style={{
              marginTop: "27px",
              fontSize: "53px",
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
