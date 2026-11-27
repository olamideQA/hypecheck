import { describe, expect, it } from "vitest";
import {
  buildBanterReceiptText,
  buildCalloutUrl,
  buildReferralUrl,
  buildVerifiedShareCopy,
} from "@/lib/share-copy";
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

describe("Verified share copy, 1v1 callout URLs, and banter receipts", () => {
  it("never implies a provisional result is official", () => {
    const provisional = buildVerifiedShareCopy(baseCard, "TestBrand");
    expect(provisional.statusTag).toContain("Provisional");
    expect(provisional.text).toContain("40/50");
    expect(provisional.text).not.toContain("Official Winner");

    const official = buildVerifiedShareCopy({ ...baseCard, isOfficial: true }, "TestBrand");
    expect(official.statusTag).toContain("Official");
  });

  it("constructs clean referral and 1v1 callout share URLs", () => {
    const url = buildReferralUrl(
      "https://example.com/",
      "messi-vs-ronaldo",
      baseCard.attemptId,
      "u-1234"
    );
    expect(url).toBe(
      "https://example.com/b/messi-vs-ronaldo/result/11111111-1111-4111-8111-111111111111?ref=u-1234"
    );

    const callout = buildCalloutUrl(
      "https://example.com/",
      "messi-vs-ronaldo",
      baseCard.attemptId,
      "u-1234"
    );
    expect(callout).toBe(
      "https://example.com/b/messi-vs-ronaldo?vs=11111111-1111-4111-8111-111111111111&ref=u-1234"
    );
  });

  it("generates crisp situation-aware banter receipts", () => {
    const callout = "https://example.com/b/messi-vs-ronaldo?vs=123";
    const duelWonReceipt = buildBanterReceiptText(
      {
        ...baseCard,
        score: 50,
        challenger: {
          attemptId: "44444444-4444-4444-8444-444444444444",
          playerDisplayName: "RivalCR7",
          sideName: "Team Ronaldo",
          sideBadge: "CR7",
          sideAccentHex: "#F43F5E",
          score: 30,
          outcome: "won",
        },
      },
      "TestBrand",
      callout
    );
    expect(duelWonReceipt).toContain("50/50");
    expect(duelWonReceipt).toContain("RivalCR7");
    expect(duelWonReceipt).toContain(callout);
  });
});
