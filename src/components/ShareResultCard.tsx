"use client";

import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { buildReferralUrl, buildVerifiedShareCopy } from "@/lib/share-copy";
import type { VerifiedResultCard } from "@/types/domain";

export function ShareResultCard({
  card,
  referralCode,
}: {
  card: VerifiedResultCard;
  referralCode: string;
}) {
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined" ? window.location.origin : brandConfig.appUrl;
  const shareUrl = buildReferralUrl(
    origin,
    card.battleSlug,
    card.attemptId,
    referralCode
  );
  const copy = buildVerifiedShareCopy(card, brandConfig.appName);

  async function logShareClick() {
    void fetch("/api/analytics/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        battleId: card.battleId,
        attemptId: card.attemptId,
        referralCode,
      }),
    }).catch(() => undefined);
  }

  async function handleNativeOrWebShare() {
    await logShareClick();

    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: copy.title,
          text: copy.text,
          url: shareUrl,
          dialogTitle: "Share your verified score",
        });
        return;
      } catch {
        // Fallback to web share / clipboard if cancelled or unavailable
      }
    }

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: copy.title,
          text: copy.text,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }

    await handleCopy();
  }

  async function handleCopy() {
    await logShareClick();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(`${copy.text} ${shareUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <div
      className="space-y-4 rounded-2xl border border-white/15 bg-[#121722] p-5"
      style={{ borderTopWidth: "5px", borderTopColor: card.sideAccentHex }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
          Server-Verified Result Card
        </span>
        <span className="rounded-full border border-white/15 bg-[#090c12] px-3 py-1 text-[11px] font-medium text-slate-300">
          {card.isOfficial ? "Official Standings" : "Provisional Standings"}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">{card.battleTitle}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-white">
            {card.playerDisplayName}
          </h1>
          <p
            className="mt-1 text-sm font-bold"
            style={{ color: card.sideAccentHex }}
          >
            {card.sideName} ({card.sideBadge})
          </p>
        </div>

        <div className="rounded-2xl border border-white/15 bg-[#090c12] px-5 py-3 text-center">
          <p className="font-mono text-4xl font-black text-white">
            {card.score}
            <span className="text-base font-normal text-slate-400">
              /{card.maxScore}
            </span>
          </p>
          <p className="text-[11px] uppercase tracking-wider text-slate-400">
            Verified Score
          </p>
        </div>
      </div>

      {!card.isOfficial && (
        <p className="rounded-xl border border-amber-400/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
          {copy.statusTag}
        </p>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleNativeOrWebShare}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 text-sm font-bold text-slate-950 transition hover:bg-sky-400"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span>Share Result Card</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#090c12] px-4 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Copied Invite Link</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy Battle Link</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
