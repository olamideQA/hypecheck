const DEFAULT_APP_NAME = "HypeCheck";
const DEFAULT_APP_URL = "http://localhost:3000";
const DEFAULT_SUPPORT_EMAIL = "support@example.com";

function readPublicEnv(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

export const brandConfig = {
  appName: readPublicEnv(process.env.NEXT_PUBLIC_APP_NAME, DEFAULT_APP_NAME),
  appUrl: readPublicEnv(process.env.NEXT_PUBLIC_APP_URL, DEFAULT_APP_URL).replace(/\/+$/, ""),
  supportEmail: readPublicEnv(process.env.NEXT_PUBLIC_SUPPORT_EMAIL, DEFAULT_SUPPORT_EMAIL),
  androidPackageId: readPublicEnv(process.env.NEXT_PUBLIC_ANDROID_PACKAGE_ID, "com.hypecheck.app"),
  defaultLimitTimezone: readPublicEnv(
    process.env.NEXT_PUBLIC_DEFAULT_TIMEZONE,
    "Africa/Lagos"
  ),
  independentDisclaimer:
    "Independent fan trivia competition. Quiz scores reflect performance within published trivia rules only and do not imply official affiliation or prove universal superiority.",
} as const;
