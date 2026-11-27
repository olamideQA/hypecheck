import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  displayNameSchema,
  reportSubmissionSchema,
  sanitizeNextPath,
} from "@/lib/validation";

describe("Validation and rate limiting", () => {
  it("validates display names strictly", () => {
    expect(displayNameSchema.safeParse("A").success).toBe(false);
    expect(displayNameSchema.safeParse("Striker_10").success).toBe(true);
    expect(displayNameSchema.safeParse("<script>").success).toBe(false);
  });

  it("blocks open-redirect paths in next parameter", () => {
    expect(sanitizeNextPath("/b/messi-vs-ronaldo")).toBe("/b/messi-vs-ronaldo");
    expect(sanitizeNextPath("//evil.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.com")).toBe("/");
    expect(sanitizeNextPath(undefined)).toBe("/");
  });

  it("validates report payloads", () => {
    expect(
      reportSubmissionSchema.safeParse({
        reason: "Incorrect trivia question",
        details: "Question #12 lists the wrong year for the Champions League final.",
        contactEmail: "fan@example.com",
      }).success
    ).toBe(true);
    expect(
      reportSubmissionSchema.safeParse({
        reason: "x",
        details: "short",
      }).success
    ).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-limit-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});
