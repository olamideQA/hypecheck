"use client";

import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { getContrastInk } from "@/lib/color-contrast";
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
      className="card-editorial space-y-5 p-5 sm:p-6"
      style={{ borderTopWidth: "8px", borderTopColor: card.sideAccentHex }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141414] pb-3">
        <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Server-Verified Result Card
        </span>
        <span
          className={`border border-[#141414] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
            card.isOfficial
              ? "bg-[#DCFCE7] text-[#15803D]"
              : "bg-[#FEF3C7] text-[#92400E]"
          }`}
        >
          {card.isOfficial ? "Official Standings" : "Provisional Standings"}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#575045]">
            {card.battleTitle}
          </p>
          <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-4xl">
            {card.playerDisplayName}
          </h1>
          <span
            className="inline-block border border-[#141414] px-2.5 py-0.5 font-mono text-xs font-bold uppercase"
            style={{
              backgroundColor: card.sideAccentHex,
              color: getContrastInk(card.sideAccentHex),
            }}
          >
            {card.sideName} ({card.sideBadge})
          </span>
        </div>

        <div className="card-editorial-sm bg-[#F4EFE4] px-6 py-4 text-center">
          <p className="font-mono text-4xl font-black text-[#141414] tabular-ledger">
            {card.score}
            <span className="text-lg font-medium text-[#575045]">
              /{card.maxScore}
            </span>
          </p>
          <p className="mt-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#575045]">
            Verified Score
          </p>
        </div>
      </div>

      {!card.isOfficial && (
        <div className="border-2 border-[#B45309] bg-[#FEF3C7] px-4 py-3 text-xs leading-relaxed text-[#78350F]">
          <p className="font-bold text-[#141414]">
            Your score is live now for {card.sideName}.
          </p>
          <p className="mt-0.5">
            {copy.statusTag} — share your card below to recruit allies and unlock
            Official Winner status.
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={handleNativeOrWebShare}
          className="btn-editorial-sm inline-flex min-h-[48px] items-center justify-center gap-2 bg-[#141414] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          <span>Share Result Card</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="btn-editorial-sm inline-flex min-h-[48px] items-center justify-center gap-2 bg-[#FFFDF8] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#141414] hover:bg-[#EBE4D5]"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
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
