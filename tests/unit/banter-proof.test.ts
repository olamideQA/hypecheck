import { describe, expect, it } from "vitest";
import {
  deriveSideBadge,
  parseBulkQuestionsInput,
  slugifyDebateText,
} from "@/lib/debate-parser";
import { getProofBadges, getProofTier } from "@/lib/proof-tiers";

describe("Proof tiers, badges, and debate parser", () => {
  it("computes proof tiers and earned badges accurately", () => {
    expect(getProofTier(120).label).toBe("Verified Fan");
    expect(getProofTier(390).label).toBe("Certified Contender");
    expect(getProofTier(600).label).toBe("Master Debater");
    expect(getProofTier(810).label).toBe("Hall of Proof");

    const badges = getProofBadges(
      {
        perfectScores: 2,
        duelWins: 3,
        currentStreakDays: 7,
        battlesPlayed: 4,
      },
      1
    );
    const ids = badges.map((b) => b.id);
    expect(ids).toContain("perfect_50");
    expect(ids).toContain("streak_7");
    expect(ids).toContain("duel_winner");
    expect(ids).toContain("debate_starter");
    expect(ids).toContain("multi_arena");
  });

  it("slugifies debate titles and derives compact side badges", () => {
    expect(slugifyDebateText("Kendrick Lamar vs. Drake!!")).toBe("kendrick-lamar-vs-drake");
    expect(deriveSideBadge("Team Kendrick", "TK")).toBe("KEND");
    expect(deriveSideBadge("Wizkid FC", "WFC")).toBe("WF");
    expect(deriveSideBadge("Team Lionel Messi", "LM")).toBe("LM");
  });

  it("parses bulk Q/A/B/C/D text blocks and JSON arrays cleanly", () => {
    const textInput = `
1. Which studio released Avengers: Endgame?
A) Warner Bros
B) Marvel Studios *
C) Sony Pictures
D) Paramount
Source: Box Office Mojo

Q: Who scored Arsenal's 49th unbeaten match winner?
A) Thierry Henry
B) Robert Pires
C) Dennis Bergkamp
D) Freddie Ljungberg
Answer: C
    `;
    const parsed = parseBulkQuestionsInput(textInput);
    expect(parsed.error).toBeUndefined();
    expect(parsed.questions).toHaveLength(2);
    expect(parsed.questions[0]?.correctOption).toBe(1);
    expect(parsed.questions[0]?.sourceReference).toBe("Box Office Mojo");
    expect(parsed.questions[1]?.correctOption).toBe(2);

    const jsonParsed = parseBulkQuestionsInput(
      JSON.stringify([
        {
          prompt: "Which city hosted the 2022 World Cup Final?",
          options: ["Doha", "Lusail", "Al Khor", "Riyadh"],
          correctOption: 1,
          sourceReference: "FIFA",
        },
      ])
    );
    expect(jsonParsed.questions).toHaveLength(1);
    expect(jsonParsed.questions[0]?.options[1]).toBe("Lusail");
  });
});
