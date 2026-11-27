import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BattleArenaClient } from "@/components/BattleArenaClient";
import { StandingsSection } from "@/components/StandingsSection";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";
import { splitEditorialVsTitle } from "@/lib/color-contrast";
import {
  getBattleStandingsServer,
  getPublishedBattleBySlug,
  getUserBattleContext,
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
  searchParams: Promise<{ ref?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const battle = await getPublishedBattleBySlug(slug);
  if (!battle) {
    notFound();
  }

  const [standings, authCtx] = await Promise.all([
    getBattleStandingsServer(battle.id),
    getCurrentAuthUser().catch(() => null),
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

  const parts = splitEditorialVsTitle(battle.title);

  return (
    <div className="space-y-8">
      <header className="space-y-3 border-b-2 border-[#141414] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          <span className="border border-[#141414] bg-[#FFFDF8] px-2 py-0.5 text-[#0369A1]">
            {battle.category} Rivalry
          </span>
          <span>5 Questions • 50 Pts Max</span>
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
      />

      <StandingsSection
        standings={standings}
        currentUserId={authCtx?.userId ?? null}
        userPersonalAvg={userCtx.personalAvgScore}
        userCompletedCount={userCtx.totalCompletedAttempts}
      />
    </div>
  );
}

export default function BattlePage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string }>;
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
