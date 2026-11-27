import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { QuizRunner } from "@/components/QuizRunner";
import { getCurrentAuthUser } from "@/lib/auth";
import {
  getActiveAttemptForBattle,
  getPublishedBattleBySlug,
} from "@/lib/battle-queries";

export const metadata: Metadata = {
  title: "Play Challenge",
  description: "Answer five multiple-choice trivia questions for your locked side.",
};

async function PlayGate({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ctx = await getCurrentAuthUser();
  if (!ctx) {
    redirect(`/auth?next=${encodeURIComponent(`/b/${slug}`)}`);
  }

  const battle = await getPublishedBattleBySlug(slug);
  if (!battle) {
    notFound();
  }

  const activeAttempt = await getActiveAttemptForBattle(battle.id, ctx.userId);
  if (!activeAttempt) {
    redirect(`/b/${slug}`);
  }

  return <QuizRunner initialAttempt={activeAttempt} />;
}

export default function PlayBattlePage(props: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="card-editorial h-96 w-full animate-pulse bg-[#EBE4D5]" />}
    >
      <PlayGate params={props.params} />
    </Suspense>
  );
}
