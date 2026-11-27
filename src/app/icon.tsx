import { ImageResponse } from "next/og";
import { brandConfig } from "@/config/brand";

export const size = { width: 32, height: 32 };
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

export default function Icon() {
  const mark = getBrandMark(brandConfig.appName);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#141414",
          color: "#F4EFE4",
          fontSize: 16,
          fontWeight: 900,
          fontFamily: "serif",
          border: "2px solid #F4EFE4",
        }}
      >
        {mark}
      </div>
    ),
    { ...size }
  );
}
