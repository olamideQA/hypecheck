import type { CapacitorConfig } from "@capacitor/cli";

const appId = process.env.NEXT_PUBLIC_ANDROID_PACKAGE_ID?.trim() || "com.hypecheck.app";
const appName = process.env.NEXT_PUBLIC_APP_NAME?.trim() || "HypeCheck";
const appUrl = process.env.CAPACITOR_APP_URL?.trim() || "";
const isRelease = process.env.CAPACITOR_RELEASE === "1";

if (isRelease) {
  if (!appUrl.startsWith("https://")) {
    throw new Error(
      "CAPACITOR_RELEASE=1 requires CAPACITOR_APP_URL starting with https://"
    );
  }
  const lower = appUrl.toLowerCase();
  if (lower.includes("localhost") || lower.includes("127.0.0.1") || lower.includes("10.0.2.2")) {
    throw new Error(
      "CAPACITOR_RELEASE=1 cannot target localhost or emulator loopback URLs."
    );
  }
}

const allowedHosts: string[] = [];
if (appUrl) {
  try {
    allowedHosts.push(new URL(appUrl).hostname);
  } catch {
    throw new Error(`Invalid CAPACITOR_APP_URL: ${appUrl}`);
  }
}
if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
  try {
    allowedHosts.push(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname);
  } catch {
    // Ignore invalid optional build env
  }
}

const config: CapacitorConfig = {
  appId,
  appName,
  webDir: "android-shell",
  server: {
    ...(appUrl ? { url: appUrl } : {}),
    errorPath: "offline.html",
    cleartext: !isRelease && appUrl.startsWith("http://"),
    allowNavigation: allowedHosts,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#F4EFE4",
  },
  plugins: {
    StatusBar: {
      style: "LIGHT",
      backgroundColor: "#F4EFE4",
    },
  },
};

export default config;
