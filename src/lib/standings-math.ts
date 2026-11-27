import type { BattleStandings, SideStanding } from "@/types/domain";

export function formatScoreAverage(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : "0.00";
}

export function getStandingsStatusSummary(standings: BattleStandings): {
  badgeText: string;
  headline: string;
  detail: string;
} {
  if (!standings.isOfficial || standings.winnerStatus === "insufficient_participation") {
    return {
      badgeText: "Provisional • Insufficient participation",
      headline: "No official winner declared yet",
      detail: `Each side needs at least ${standings.minEligiblePerSide} eligible players before an official winner is declared.`,
    };
  }

  if (standings.winnerStatus === "draw") {
    return {
      badgeText: "Official Result • Draw",
      headline: "Level on points",
      detail: `Both sides met the ${standings.minEligiblePerSide}-player minimum with identical 2-decimal averages.`,
    };
  }

  const winningSide: SideStanding | undefined = standings.sides.find(
    (s) => s.sideId === standings.winnerSideId
  );

  return {
    badgeText: "Official Result",
    headline: winningSide ? `${winningSide.name} leads officially` : "Official leader",
    detail: `All sides met the ${standings.minEligiblePerSide}-player minimum; ranked by equal-weight player average.`,
  };
}

export function computeParticipationPercent(
  eligiblePlayers: number,
  minRequired: number
): number {
  if (minRequired <= 0) return 100;
  return Math.min(100, Math.round((eligiblePlayers / minRequired) * 100));
}
