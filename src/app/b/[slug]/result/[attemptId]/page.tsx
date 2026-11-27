import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { z } from "zod";
import { ShareResultCard } from "@/components/ShareResultCard";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";
import { buildVerifiedShareCopy } from "@/lib/share-copy";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AttemptState, VerifiedResultCard } from "@/types/domain";

async function loadVerifiedCard(
  slug: string,
  attemptId: string
): Promise<VerifiedResultCard | null> {
  if (!z.string().uuid().safeParse(attemptId).success) {
    return null;
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("get_verified_result_card", {
    p_attempt_id: attemptId,
  });

  const card = data as VerifiedResultCard | null;
  if (!card || card.battleSlug !== slug) {
    return null;
  }
  return card;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; attemptId: string }>;
}): Promise<Metadata> {
  const { slug, attemptId } = await params;
  const card = await loadVerifiedCard(slug, attemptId);
  if (!card) {
    return { title: "Verified Result" };
  }

  const copy = buildVerifiedShareCopy(card, brandConfig.appName);
  const ogImage = `${brandConfig.appUrl}/api/og/result/${card.attemptId}`;

  return {
    title: copy.title,
    description: copy.text,
    openGraph: {
      title: copy.title,
      description: copy.text,
      url: `${brandConfig.appUrl}/b/${card.battleSlug}/result/${card.attemptId}`,
      images: [{ url: ogImage, width: 1200, height: 630, alt: copy.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.text,
      images: [ogImage],
    },
  };
}

async function ResultContent({
  params,
}: {
  params: Promise<{ slug: string; attemptId: string }>;
}) {
  const { slug, attemptId } = await params;
  const card = await loadVerifiedCard(slug, attemptId);
  if (!card) {
    notFound();
  }

  const authCtx = await getCurrentAuthUser().catch(() => null);
  let ownerAttempt: AttemptState | null = null;

  if (authCtx) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.rpc("get_attempt_state", {
      p_attempt_id: attemptId,
    });
    if (data) {
      ownerAttempt = data as AttemptState;
    }
  }

  const referralCode = ownerAttempt
    ? `u-${authCtx?.userId.slice(0, 8) ?? "fan"}`
    : `r-${card.attemptId.slice(0, 8)}`;

  return (
    <div className="space-y-6">
      <ShareResultCard card={card} referralCode={referralCode} />

      {ownerAttempt && (
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#121722] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">Your Answer Breakdown</h2>
            <span className="font-mono text-xs text-slate-300">
              Remaining today: {Math.max(0, ownerAttempt.dailyLimit - ownerAttempt.attemptsCompletedToday)} / {ownerAttempt.dailyLimit}
            </span>
          </div>
          <ul className="space-y-3">
            {ownerAttempt.questions.map((q) => (
              <li
                key={q.order}
                className="space-y-1.5 rounded-xl border border-white/10 bg-[#090c12] p-4 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-white">
                    {q.order}. {q.prompt}
                  </p>
                  {q.isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Correct" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-rose-400" aria-label="Incorrect" />
                  )}
                </div>
                {q.correctOption !== null && (
                  <p className="text-xs text-emerald-300">
                    Correct answer: {q.options[q.correctOption]}
                  </p>
                )}
                {q.explanation && (
                  <p className="text-xs text-slate-400">{q.explanation}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link
        href={`/b/${card.battleSlug}?ref=${encodeURIComponent(referralCode)}`}
        className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-bold text-white transition hover:bg-white/10"
      >
        <span>
          {ownerAttempt ? "Back to Battle & Standings" : "Join This Battle & Pick a Side"}
        </span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

export default function ResultPage(props: {
  params: Promise<{ slug: string; attemptId: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="h-80 w-full animate-pulse rounded-2xl bg-white/5" />}
    >
      <ResultContent params={props.params} />
    </Suspense>
  );
}
