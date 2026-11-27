import { describe, expect, it } from "vitest";
import {
  computeParticipationPercent,
  formatScoreAverage,
  getStandingsStatusSummary,
} from "@/lib/standings-math";
import type { BattleStandings } from "@/types/domain";

function makeStandings(overrides: Partial<BattleStandings>): BattleStandings {
  return {
    battleId: "00000000-0000-4000-8000-000000000001",
    minEligiblePerSide: 30,
    isOfficial: false,
    winnerStatus: "insufficient_participation",
    winnerSideId: null,
    sides: [
      {
        sideId: "side-1",
        slot: 1,
        name: "Team Messi",
        slug: "team-messi",
        accentHex: "#0EA5E9",
        badgeLabel: "LM10",
        eligiblePlayers: 29,
        sideAverage: 41.25,
      },
      {
        sideId: "side-2",
        slot: 2,
        name: "Team Ronaldo",
        slug: "team-ronaldo",
        accentHex: "#F43F5E",
        badgeLabel: "CR7",
        eligiblePlayers: 30,
        sideAverage: 39.5,
      },
    ],
    leaderboard: [],
    ...overrides,
  };
}

describe("Standings presentation & threshold logic", () => {
  it("shows live leader and insufficient participation notice before both sides hit 30", () => {
    const summary = getStandingsStatusSummary(makeStandings({}));
    expect(summary.badgeText).toContain("Insufficient participation");
    expect(summary.headline).toContain("Team Messi leads live standings");
  });

  it("invites players to open standings when zero attempts exist", () => {
    const summary = getStandingsStatusSummary(
      makeStandings({
        sides: [
          {
            sideId: "side-1",
            slot: 1,
            name: "Team Messi",
            slug: "team-messi",
            accentHex: "#0EA5E9",
            badgeLabel: "LM10",
            eligiblePlayers: 0,
            sideAverage: 0,
          },
          {
            sideId: "side-2",
            slot: 2,
            name: "Team Ronaldo",
            slug: "team-ronaldo",
            accentHex: "#F43F5E",
            badgeLabel: "CR7",
            eligiblePlayers: 0,
            sideAverage: 0,
          },
        ],
      })
    );
    expect(summary.headline).toContain("post the first score");
  });

  it("announces draw cleanly when both sides meet threshold with equal averages", () => {
    const summary = getStandingsStatusSummary(
      makeStandings({
        isOfficial: true,
        winnerStatus: "draw",
        winnerSideId: null,
      })
    );
    expect(summary.badgeText).toContain("Draw");
  });

  it("identifies winning side when threshold is met and averages differ", () => {
    const summary = getStandingsStatusSummary(
      makeStandings({
        isOfficial: true,
        winnerStatus: "official_winner",
        winnerSideId: "side-1",
      })
    );
    expect(summary.headline).toContain("Team Messi");
    expect(formatScoreAverage(41.25)).toBe("41.25");
    expect(computeParticipationPercent(15, 30)).toBe(50);
  });
});
