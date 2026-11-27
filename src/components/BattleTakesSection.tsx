"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Flame, Lock, MessageSquareQuote, ThumbsUp } from "lucide-react";
import { getContrastInk } from "@/lib/color-contrast";
import { formatScoreAverage } from "@/lib/standings-math";
import type { BattleTake } from "@/types/domain";

interface BattleTakesSectionProps {
  battleId: string;
  battleSlug: string;
  initialTakes: BattleTake[];
  isAuthenticated: boolean;
  canSpeak: boolean;
  currentUserId: string | null;
  lockedSideName: string | null;
  personalAvgScore: number | null;
}

export function BattleTakesSection({
  battleId,
  battleSlug,
  initialTakes,
  isAuthenticated,
  canSpeak,
  currentUserId,
  lockedSideName,
  personalAvgScore,
}: BattleTakesSectionProps) {
  const existingUserTake = currentUserId
    ? initialTakes.find((t) => t.userId === currentUserId)
    : undefined;

  const [takes, setTakes] = useState<BattleTake[]>(initialTakes);
  const [draft, setDraft] = useState<string>(existingUserTake?.body ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [pendingEndorseId, setPendingEndorseId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmitTake(e: FormEvent) {
    e.preventDefault();
    if (submitting || !canSpeak) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/battles/${battleSlug}/takes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          battleId,
          body: draft,
        }),
      });
      const json = (await res.json()) as { takes?: BattleTake[]; error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to post your take.");
        return;
      }
      if (Array.isArray(json.takes)) {
        setTakes(json.takes);
      }
      setNotice("Your score-stamped take is live on the wall.");
    } catch {
      setError("Network error posting take. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleEndorse(takeId: string) {
    if (!isAuthenticated || pendingEndorseId) return;
    setPendingEndorseId(takeId);
    setError(null);

    try {
      const res = await fetch(`/api/takes/${takeId}/endorse`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        result?: { takeId: string; endorsed: boolean; endorsementsCount: number };
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Could not update endorsement.");
        return;
      }
      const { endorsed, endorsementsCount } = json.result;
      setTakes((prev) =>
        prev.map((t) =>
          t.takeId === takeId
            ? { ...t, viewerEndorsed: endorsed, endorsementsCount }
            : t
        )
      );
    } catch {
      setError("Network error while updating endorsement.");
    } finally {
      setPendingEndorseId(null);
    }
  }

  return (
    <section
      aria-labelledby="takes-heading"
      className="card-editorial space-y-5 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#141414] pb-4">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0369A1]">
            <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
            Earn Your Mic • Score-Stamped Banter
          </p>
          <h2 id="takes-heading" className="font-editorial text-2xl font-black text-[#141414]">
            Proven Fan Takes
          </h2>
          <p className="text-xs leading-relaxed text-[#575045]">
            Only fans who finished a round can post a take — and everyone sees your
            verified score next to your claim.
          </p>
        </div>
        <span className="border border-[#141414] bg-[#F4EFE4] px-3 py-1 font-mono text-xs font-bold text-[#141414]">
          {takes.length} verified take{takes.length === 1 ? "" : "s"}
        </span>
      </div>

      {canSpeak ? (
        <form onSubmit={handleSubmitTake} className="space-y-3 border-2 border-[#141414] bg-[#F4EFE4]/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-bold uppercase text-[#141414]">
              Mic Unlocked • {lockedSideName ?? "Locked Camp"} (
              {personalAvgScore !== null ? `${formatScoreAverage(personalAvgScore)}/50 avg` : "Active"})
            </span>
            <span className="font-mono text-[11px] text-[#575045]">
              {draft.trim().length}/180 chars
            </span>
          </div>
          <textarea
            rows={2}
            required
            minLength={3}
            maxLength={180}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Drop your best 1-sentence receipt-backed take defending your camp..."
            className="w-full border-2 border-[#141414] bg-[#FFFDF8] p-3 text-sm text-[#141414] focus:outline-2 focus:outline-offset-1 focus:outline-[#0369A1]"
          />
          {error && (
            <p className="border border-[#B91C1C] bg-[#FEE2E2] px-3 py-1.5 text-xs font-medium text-[#7F1D1D]">
              {error}
            </p>
          )}
          {notice && (
            <p className="border border-[#15803D] bg-[#DCFCE7] px-3 py-1.5 text-xs font-medium text-[#14532D]">
              {notice}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[10px] text-[#575045]">
              1 pinned take per fan per battle (edits update your existing take).
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="btn-editorial-sm bg-[#141414] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1] disabled:opacity-60"
            >
              {submitting
                ? "Publishing..."
                : existingUserTake
                  ? "Update Proven Take"
                  : "Pin Proven Take"}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#141414]/30 bg-[#EBE4D5]/75 p-4 text-xs">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-[#141414]">
              <Lock className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              Mic Locked Until You Play 1 Round
            </p>
            <p className="text-[#3F3A31]">
              {isAuthenticated
                ? "Complete one 5-question round above (60s) to unlock posting your take with your live score stamped."
                : "Sign in and complete 1 round above to prove your knowledge and post on this wall."}
            </p>
          </div>
          {!isAuthenticated && (
            <Link
              href={`/auth?next=${encodeURIComponent(`/b/${battleSlug}`)}`}
              className="btn-editorial-sm bg-[#141414] px-4 py-2 font-mono text-[11px] font-bold uppercase text-[#F4EFE4] hover:bg-[#0369A1]"
            >
              Sign in to Unlock
            </Link>
          )}
        </div>
      )}

      {takes.length === 0 ? (
        <p className="border-2 border-[#141414]/20 bg-[#F4EFE4]/50 p-4 text-xs text-[#575045]">
          No verified takes pinned yet. Finish a round and drop the opening argument.
        </p>
      ) : (
        <ul className="space-y-3">
          {takes.map((take) => {
            const isOwn = currentUserId !== null && take.userId === currentUserId;
            return (
              <li
                key={take.takeId}
                className="border-2 border-[#141414] bg-[#FFFDF8] p-4"
                style={{
                  borderLeftWidth: "6px",
                  borderLeftColor: take.sideAccentHex,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-black text-[#141414]">
                      {take.displayName}
                    </span>
                    <span
                      className="border border-[#141414] px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                      style={{
                        backgroundColor: take.sideAccentHex,
                        color: getContrastInk(take.sideAccentHex),
                      }}
                    >
                      {take.sideBadge}
                    </span>
                    <span
                      className={`border border-[#141414] px-2 py-0.5 font-mono text-[10px] font-black tabular-ledger ${
                        take.avgScore >= 40
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : take.avgScore >= 25
                            ? "bg-[#FEF3C7] text-[#92400E]"
                            : "bg-[#FEE2E2] text-[#7F1D1D]"
                      }`}
                    >
                      {formatScoreAverage(take.avgScore)}/50 AVG
                    </span>
                    {take.currentStreakDays >= 2 && (
                      <span className="inline-flex items-center gap-0.5 border border-[#141414] bg-[#F4EFE4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#92400E]">
                        <Flame className="h-3 w-3" aria-hidden="true" />
                        {take.currentStreakDays}d
                      </span>
                    )}
                  </div>

                  {isAuthenticated && !isOwn ? (
                    <button
                      type="button"
                      disabled={pendingEndorseId === take.takeId}
                      onClick={() => handleToggleEndorse(take.takeId)}
                      className={`inline-flex items-center gap-1.5 border-2 border-[#141414] px-2.5 py-1 font-mono text-[11px] font-bold uppercase transition ${
                        take.viewerEndorsed
                          ? "bg-[#141414] text-[#F4EFE4]"
                          : "bg-[#F4EFE4] text-[#141414] hover:bg-[#EBE4D5]"
                      }`}
                    >
                      <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                      <span>Co-sign ({take.endorsementsCount})</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 border border-[#141414]/30 bg-[#F4EFE4] px-2.5 py-1 font-mono text-[11px] font-bold text-[#575045]">
                      <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                      {take.endorsementsCount}
                    </span>
                  )}
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-[#141414]">
                  &ldquo;{take.body}&rdquo;
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
