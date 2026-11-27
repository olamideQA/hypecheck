import type { VerifiedResultCard } from "@/types/domain";

export function buildVerifiedShareCopy(card: VerifiedResultCard, appName: string): {
  title: string;
  text: string;
  statusTag: string;
} {
  const threshold = card.standingsSnapshot?.minEligiblePerSide ?? 30;
  const statusTag = card.isOfficial
    ? "Official Verdict Active"
    : `Provisional Ledger (${threshold}+ players/side unlocks official verdict)`;

  return {
    title: `${card.battleTitle} — ${card.score}/${card.maxScore} for ${card.sideName}`,
    text: `Receipt check on ${appName}: I scored ${card.score}/${card.maxScore} for ${card.sideName} in ${card.battleTitle}. Prove your side or stop arguing!`,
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

export function buildCalloutUrl(
  baseUrl: string,
  battleSlug: string,
  attemptId: string,
  referralCode?: string
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const url = new URL(`${cleanBase}/b/${battleSlug}`);
  url.searchParams.set("vs", attemptId);
  if (referralCode && referralCode.trim().length > 0) {
    url.searchParams.set("ref", referralCode.trim().slice(0, 64));
  }
  return url.toString();
}

export function buildBanterReceiptText(
  card: VerifiedResultCard,
  appName: string,
  calloutUrl: string
): string {
  if (card.challenger && card.challenger.outcome === "won") {
    return `1v1 Receipt Claimed on ${appName}: I scored ${card.score}/${card.maxScore} for ${card.sideName} and topped ${card.challenger.playerDisplayName} (${card.challenger.score}/${card.maxScore}) in ${card.battleTitle}. Your turn — beat ${card.score}/${card.maxScore} or hold the L: ${calloutUrl}`;
  }

  const sides = card.standingsSnapshot?.sides ?? [];
  const mySide = sides.find((s) => s.sideId === card.sideId);
  const rivalSide = sides.find((s) => s.sideId !== card.sideId);

  if (mySide && rivalSide && mySide.eligiblePlayers + rivalSide.eligiblePlayers > 0) {
    const myAvg = mySide.sideAverage.toFixed(2);
    const rivalAvg = rivalSide.sideAverage.toFixed(2);

    if (mySide.sideAverage > rivalSide.sideAverage) {
      return `Receipt check on ${appName} — ${card.battleTitle}: ${mySide.name} leads ${myAvg} vs ${rivalAvg}. I just posted ${card.score}/${card.maxScore}. Stop typing and come beat my score: ${calloutUrl}`;
    }
    if (mySide.sideAverage < rivalSide.sideAverage) {
      return `I did my part (${card.score}/${card.maxScore}) for ${mySide.name} in ${card.battleTitle} on ${appName}. ${rivalSide.name} is leading ${rivalAvg} to ${myAvg} — need allies now: ${calloutUrl}`;
    }
  }

  return `Debate check on ${appName} (${card.battleTitle}): I backed ${card.sideName} with ${card.score}/${card.maxScore}. Until you prove your score, the claim isn't valid — beat ${card.score}/${card.maxScore} in 60s: ${calloutUrl}`;
}
