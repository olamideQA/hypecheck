import { describe, expect, it } from "vitest";
import { buildReferralUrl, buildVerifiedShareCopy } from "@/lib/share-copy";
import type { VerifiedResultCard } from "@/types/domain";

const baseCard: VerifiedResultCard = {
  attemptId: "11111111-1111-4111-8111-111111111111",
  battleId: "22222222-2222-4222-8222-222222222222",
  battleSlug: "messi-vs-ronaldo",
  battleTitle: "Messi vs Ronaldo",
  sideId: "33333333-3333-4333-8333-333333333333",
  sideName: "Team Messi",
  sideBadge: "LM10",
  sideAccentHex: "#0EA5E9",
  playerDisplayName: "Striker10",
  score: 40,
  maxScore: 50,
  completedAt: "2026-11-27T00:00:00Z",
  isOfficial: false,
  winnerStatus: "insufficient_participation",
};

describe("Verified share copy and referral links", () => {
  it("never implies a provisional result is official", () => {
    const provisional = buildVerifiedShareCopy(baseCard, "TestBrand");
    expect(provisional.statusTag).toContain("Provisional");
    expect(provisional.text).toContain("40/50");
    expect(provisional.text).not.toContain("Official Winner");

    const official = buildVerifiedShareCopy({ ...baseCard, isOfficial: true }, "TestBrand");
    expect(official.statusTag).toContain("Official");
  });

  it("constructs clean referral share URLs", () => {
    const url = buildReferralUrl(
      "https://example.com/",
      "messi-vs-ronaldo",
      baseCard.attemptId,
      "u-1234"
    );
    expect(url).toBe(
      "https://example.com/b/messi-vs-ronaldo/result/11111111-1111-4111-8111-111111111111?ref=u-1234"
    );
  });
});
