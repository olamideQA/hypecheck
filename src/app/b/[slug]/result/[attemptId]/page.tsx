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
        <section className="card-editorial space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141414] pb-3">
            <h2 className="font-editorial text-xl font-bold text-[#141414]">
              Your Answer Breakdown
            </h2>
            <span className="border border-[#141414] bg-[#F4EFE4] px-2.5 py-0.5 font-mono text-xs font-bold text-[#141414]">
              REMAINING TODAY: {Math.max(0, ownerAttempt.dailyLimit - ownerAttempt.attemptsCompletedToday)} / {ownerAttempt.dailyLimit}
            </span>
          </div>
          <ul className="space-y-3">
            {ownerAttempt.questions.map((q) => (
              <li
                key={q.order}
                className="space-y-1.5 border-2 border-[#141414]/25 bg-[#F4EFE4]/60 p-4 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-[#141414]">
                    {q.order}. {q.prompt}
                  </p>
                  {q.isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" aria-label="Correct" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" aria-label="Incorrect" />
                  )}
                </div>
                {q.correctOption !== null && (
                  <p className="font-mono text-xs font-semibold text-[#15803D]">
                    Correct answer: {q.options[q.correctOption]}
                  </p>
                )}
                {q.explanation && (
                  <p className="text-xs leading-relaxed text-[#575045]">{q.explanation}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href={`/b/${card.battleSlug}?ref=${encodeURIComponent(referralCode)}`}
          className="btn-editorial-sm inline-flex min-h-[50px] items-center justify-center gap-2 bg-[#FFFDF8] px-5 font-mono text-xs font-bold uppercase tracking-widest text-[#141414] hover:bg-[#EBE4D5]"
        >
          <span>
            {ownerAttempt ? "Standings & Earn Your Mic" : "Join Battle & Pick Side"}
          </span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>

        {!ownerAttempt && (
          <Link
            href={`/b/${card.battleSlug}?vs=${encodeURIComponent(card.attemptId)}&ref=${encodeURIComponent(referralCode)}`}
            className="btn-editorial-sm inline-flex min-h-[50px] items-center justify-center gap-2 bg-[#FEF3C7] px-5 font-mono text-xs font-bold uppercase tracking-widest text-[#92400E] hover:bg-[#FDE68A]"
          >
            <span>Beat {card.playerDisplayName}&apos;s {card.score}/{card.maxScore}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}

export default function ResultPage(props: {
  params: Promise<{ slug: string; attemptId: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="card-editorial h-80 w-full animate-pulse bg-[#EBE4D5]" />}
    >
      <ResultContent params={props.params} />
    </Suspense>
  );
}
