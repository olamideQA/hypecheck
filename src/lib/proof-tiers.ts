import type { GlobalLeaderboardEntry } from "@/types/domain";

export interface ProofTier {
  label: string;
  bgHex: string;
  textHex: string;
}

export interface ProofBadge {
  id: string;
  label: string;
  detail: string;
}

export function getProofTier(proofScore: number): ProofTier {
  if (proofScore >= 750) {
    return { label: "Hall of Proof", bgHex: "#141414", textHex: "#F4EFE4" };
  }
  if (proofScore >= 550) {
    return { label: "Master Debater", bgHex: "#DCFCE7", textHex: "#15803D" };
  }
  if (proofScore >= 350) {
    return { label: "Certified Contender", bgHex: "#E0F2FE", textHex: "#0369A1" };
  }
  return { label: "Verified Fan", bgHex: "#FEF3C7", textHex: "#92400E" };
}

export function getProofBadges(
  stats: Pick<
    GlobalLeaderboardEntry,
    "perfectScores" | "duelWins" | "currentStreakDays" | "battlesPlayed"
  >,
  debatesCreated = 0
): ProofBadge[] {
  const badges: ProofBadge[] = [];

  if (stats.perfectScores >= 1) {
    badges.push({
      id: "perfect_50",
      label: `Perfect 50 (${stats.perfectScores}x)`,
      detail: "Scored a flawless 50/50 verified round",
    });
  }
  if (stats.currentStreakDays >= 7) {
    badges.push({
      id: "streak_7",
      label: `${stats.currentStreakDays}d Hot Streak`,
      detail: "7+ consecutive days posting verified rounds",
    });
  } else if (stats.currentStreakDays >= 3) {
    badges.push({
      id: "streak_3",
      label: `${stats.currentStreakDays}d Streak`,
      detail: "3+ consecutive days active",
    });
  }
  if (stats.duelWins >= 1) {
    badges.push({
      id: "duel_winner",
      label: `Callout Winner (${stats.duelWins})`,
      detail: "Defeated rival fans in 1v1 head-to-head callouts",
    });
  }
  if (debatesCreated >= 1) {
    badges.push({
      id: "debate_starter",
      label: "Debate Starter",
      detail: "Launched a community debate topic",
    });
  }
  if (stats.battlesPlayed >= 3) {
    badges.push({
      id: "multi_arena",
      label: `${stats.battlesPlayed} Arenas`,
      detail: "Backed claims across multiple rivalries",
    });
  }

  return badges;
}
