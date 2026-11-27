import { ImageResponse } from "next/og";
import { brandConfig } from "@/config/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

function getBrandMark(name: string): string {
  const caps = name.replace(/[^A-Z]/g, "");
  if (caps.length >= 2) return caps.slice(0, 2);
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "FC";
}

export default function AppleIcon() {
  const mark = getBrandMark(brandConfig.appName);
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
          background: "#F4EFE4",
          border: "14px solid #141414",
          color: "#141414",
          fontFamily: "serif",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 82,
            fontWeight: 900,
            lineHeight: 1,
          }}
        >
          {mark}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 8,
            background: "#141414",
            color: "#F4EFE4",
            padding: "4px 14px",
            fontSize: 20,
            fontFamily: "monospace",
            fontWeight: 700,
          }}
        >
          NO.01
        </div>
      </div>
    ),
    { ...size }
  );
}
