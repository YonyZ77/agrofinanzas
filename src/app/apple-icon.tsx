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
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0f172a",
          color: "#10b981",
          borderRadius: "96px",
          fontWeight: 800,
          fontSize: 220,
          fontFamily: "sans-serif",
        }}
      >
        <span>F$</span>
      </div>
    ),
    { ...size }
  );
}