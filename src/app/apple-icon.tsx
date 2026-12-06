import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon for iPhones, which don't accept SVG icons. */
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
          background: "#ffe600",
        }}
      >
        <div
          style={{
            width: 128,
            height: 116,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#ff5c00",
            border: "8px solid #000",
            borderRadius: "64px 64px 64px 14px",
            boxShadow: "8px 8px 0 #000",
            color: "#000",
            fontSize: 60,
            fontWeight: 900,
          }}
        >
          60
        </div>
      </div>
    ),
    size,
  );
}
