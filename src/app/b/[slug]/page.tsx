import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BattleArenaClient } from "@/components/BattleArenaClient";
import { StandingsSection } from "@/components/StandingsSection";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";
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

  const title = `${battle.title} — ${brandConfig.appName}`;
  const description = battle.description;
  const ogImageUrl = `${brandConfig.appUrl}/api/og/battle/${battle.slug}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${brandConfig.appUrl}/b/${battle.slug}`,
      type: "website",
      images: [{ url: ogImageUrl, width: 1200, height: 630, alt: battle.title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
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
      };

  const referralCode =
    typeof query.ref === "string" && query.ref.trim().length > 0
      ? query.ref.trim().slice(0, 64)
      : null;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
          {battle.category} Rivalry
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          {battle.title}
        </h1>
        <p className="text-sm leading-relaxed text-slate-300">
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

      <StandingsSection standings={standings} />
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
          <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
          <div className="h-64 animate-pulse rounded-2xl bg-white/5" />
        </div>
      }
    >
      <BattleContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
