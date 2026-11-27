import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Android APK & Capacitor security invariants", () => {
  it("disables cleartext traffic and backup in AndroidManifest.xml", () => {
    const manifest = fs.readFileSync(
      path.join(process.cwd(), "android", "app", "src", "main", "AndroidManifest.xml"),
      "utf8"
    );
    expect(manifest).toContain('android:usesCleartextTraffic="false"');
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:autoVerify="true"');
  });

  it("provides bundled offline fallback HTML for APK network outages", () => {
    const offlineHtml = fs.readFileSync(
      path.join(process.cwd(), "android-shell", "offline.html"),
      "utf8"
    );
    expect(offlineHtml).toContain("Offline");
    expect(offlineHtml).toContain("Retry Connection");
  });
});
