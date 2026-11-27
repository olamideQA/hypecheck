import { NextResponse } from "next/server";
import { brandConfig } from "@/config/brand";

export function GET() {
  const fingerprint = process.env.ANDROID_SHA256_CERT_FINGERPRINT?.trim();

  if (!fingerprint) {
    return NextResponse.json([], {
      headers: { "Content-Type": "application/json" },
    });
  }

  return NextResponse.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: brandConfig.androidPackageId,
          sha256_cert_fingerprints: [fingerprint],
        },
      },
    ],
    { headers: { "Content-Type": "application/json" } }
  );
}
