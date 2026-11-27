import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BattleArenaClient, type CalloutTarget } from "@/components/BattleArenaClient";
import { BattleTakesSection } from "@/components/BattleTakesSection";
import { StandingsSection } from "@/components/StandingsSection";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";
import { splitEditorialVsTitle } from "@/lib/color-contrast";
import {
  getBattleStandingsServer,
  getBattleTakesServer,
  getPublishedBattleBySlug,
  getUserBattleContext,
  getVerifiedResultCardServer,
} from "@/lib/battle-queries";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const battle = await getPublishedBattleBySlug(slug);
  if (!battle) {
    return { title: "Battle Not Found" };
  }

  const ogTitle = `${battle.title} — ${brandConfig.appName}`;
  const description = battle.description;
  const ogImageUrl = `${brandConfig.appUrl}/api/og/battle/${battle.slug}`;

  return {
    title: battle.title,
    description,
    openGraph: {
      title: ogTitle,
      description,
      url: `${brandConfig.appUrl}/b/${battle.slug}`,
      type: "website",
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: battle.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description,
      images: [ogImageUrl],
    },
  };
}

async function BattleContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string; vs?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const battle = await getPublishedBattleBySlug(slug);
  if (!battle) {
    notFound();
  }

  const vsUuid =
    typeof query.vs === "string" && z.string().uuid().safeParse(query.vs).success
      ? query.vs
      : null;

  const [standings, takes, authCtx, challengerCard] = await Promise.all([
    getBattleStandingsServer(battle.id),
    getBattleTakesServer(battle.id),
    getCurrentAuthUser().catch(() => null),
    vsUuid ? getVerifiedResultCardServer(vsUuid) : Promise.resolve(null),
  ]);

  const userCtx = authCtx
    ? await getUserBattleContext(battle.id, authCtx.userId, battle.limitTimezone)
    : {
        lockedSideId: null,
        activeAttemptId: null,
        attemptsCompletedToday: 0,
        dailyLimit: 3,
        totalCompletedAttempts: 0,
        personalAvgScore: null,
      };

  const referralCode =
    typeof query.ref === "string" && query.ref.trim().length > 0
      ? query.ref.trim().slice(0, 64)
      : null;

  const calloutTarget: CalloutTarget | null =
    challengerCard && challengerCard.battleId === battle.id
      ? {
          attemptId: challengerCard.attemptId,
          playerDisplayName: challengerCard.playerDisplayName,
          sideId: challengerCard.sideId,
          sideName: challengerCard.sideName,
          sideBadge: challengerCard.sideBadge,
          sideAccentHex: challengerCard.sideAccentHex,
          score: challengerCard.score,
          maxScore: challengerCard.maxScore,
        }
      : null;

  const lockedSideName =
    userCtx.lockedSideId
      ? battle.sides.find((s) => s.id === userCtx.lockedSideId)?.name ?? null
      : null;

  const parts = splitEditorialVsTitle(battle.title);

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b-2 border-[#141414] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="border border-[#141414] bg-[#FFFDF8] px-2 py-0.5 text-[#0369A1]">
              {battle.category} Debate
            </span>
            {battle.battleTier === "community" ? (
              <span className="border border-[#141414] bg-[#E0F2FE] px-2 py-0.5 text-[#0369A1]">
                Community Debate
              </span>
            ) : (
              <span className="border border-[#141414] bg-[#141414] px-2 py-0.5 text-[#F4EFE4]">
                Official Verified
              </span>
            )}
          </div>
          <span>5 Questions • 50 Pts Max • 60s</span>
        </div>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-5xl">
          {parts.hasVs ? (
            <>
              {parts.left}{" "}
              <span className="font-normal italic text-[#575045]">vs.</span>{" "}
              {parts.right}
            </>
          ) : (
            battle.title
          )}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#3F3A31] sm:text-base">
          {battle.description}
        </p>
      </header>

      <BattleArenaClient
        battle={battle}
        isAuthenticated={Boolean(authCtx)}
        isBanned={authCtx?.profile.status === "banned"}
        lockedSideId={userCtx.lockedSideId}
        activeAttemptId={userCtx.activeAttemptId}
        attemptsCompletedToday={userCtx.attemptsCompletedToday}
        dailyLimit={userCtx.dailyLimit}
        referralCode={referralCode}
        calloutTarget={calloutTarget}
      />

      <StandingsSection
        standings={standings}
        currentUserId={authCtx?.userId ?? null}
        userPersonalAvg={userCtx.personalAvgScore}
        userCompletedCount={userCtx.totalCompletedAttempts}
      />

      <BattleTakesSection
        battleId={battle.id}
        battleSlug={battle.slug}
        initialTakes={takes}
        isAuthenticated={Boolean(authCtx)}
        canSpeak={Boolean(authCtx && userCtx.totalCompletedAttempts >= 1)}
        currentUserId={authCtx?.userId ?? null}
        lockedSideName={lockedSideName}
        personalAvgScore={userCtx.personalAvgScore}
      />
    </div>
  );
}

export default function BattlePage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string; vs?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="card-editorial h-28 animate-pulse bg-[#EBE4D5]" />
          <div className="card-editorial h-64 animate-pulse bg-[#EBE4D5]" />
        </div>
      }
    >
      <BattleContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
