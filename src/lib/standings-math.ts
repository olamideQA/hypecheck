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
    const [s1, s2] = standings.sides;
    const totalPlayers = (s1?.eligiblePlayers ?? 0) + (s2?.eligiblePlayers ?? 0);

    let headline = "Competition open — post the first score";
    if (totalPlayers > 0 && s1 && s2) {
      if (s1.sideAverage > s2.sideAverage) {
        headline = `${s1.name} leads live standings`;
      } else if (s2.sideAverage > s1.sideAverage) {
        headline = `${s2.name} leads live standings`;
      } else {
        headline = "Deadlocked in live standings";
      }
    }

    return {
      badgeText: "Live Provisional • Insufficient participation",
      headline,
      detail: `Scores count immediately on the live leaderboard. Official Winner status unlocks once each camp reaches ${standings.minEligiblePerSide} eligible players.`,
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
