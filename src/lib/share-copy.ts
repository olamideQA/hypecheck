import type { VerifiedResultCard } from "@/types/domain";

export function buildVerifiedShareCopy(card: VerifiedResultCard, appName: string): {
  title: string;
  text: string;
  statusTag: string;
} {
  const statusTag = card.isOfficial
    ? "Official Standings Active"
    : "Provisional Standings (30+ players/side needed for official winner)";

  return {
    title: `${card.battleTitle} — ${card.score}/${card.maxScore} for ${card.sideName}`,
    text: `I scored ${card.score}/${card.maxScore} for ${card.sideName} in ${card.battleTitle} on ${appName}. Pick your side and beat my score!`,
    statusTag,
  };
}

export function buildReferralUrl(
  baseUrl: string,
  battleSlug: string,
  attemptId?: string,
  referralCode?: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const path = attemptId
    ? `/b/${battleSlug}/result/${attemptId}`
    : `/b/${battleSlug}`;
  const url = new URL(`${cleanBase}${path}`);
  if (referralCode && referralCode.trim().length > 0) {
    url.searchParams.set("ref", referralCode.trim().slice(0, 64));
  }
  return url.toString();
}
