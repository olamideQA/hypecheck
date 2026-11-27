"use client";

import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { useState } from "react";
import { Check, Copy, ReceiptText, Share2, Swords } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { getContrastInk } from "@/lib/color-contrast";
import {
  buildBanterReceiptText,
  buildCalloutUrl,
  buildReferralUrl,
  buildVerifiedShareCopy,
} from "@/lib/share-copy";
import { formatScoreAverage } from "@/lib/standings-math";
import type { VerifiedResultCard } from "@/types/domain";

export function ShareResultCard({
  card,
  referralCode,
}: {
  card: VerifiedResultCard;
  referralCode: string;
}) {
  const [copiedMode, setCopiedMode] = useState<"receipt" | "link" | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : brandConfig.appUrl;
  const cardUrl = buildReferralUrl(
    origin,
    card.battleSlug,
    card.attemptId,
    referralCode
  );
  const calloutUrl = buildCalloutUrl(
    origin,
    card.battleSlug,
    card.attemptId,
    referralCode
  );
  const copy = buildVerifiedShareCopy(card, brandConfig.appName);
  const banterReceiptText = buildBanterReceiptText(
    card,
    brandConfig.appName,
    calloutUrl
  );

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

  async function handleCopyText(text: string, mode: "receipt" | "link") {
    await logShareClick();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode(null), 2500);
    }
  }

  async function handleNativeOrWebShare() {
    await logShareClick();

    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: copy.title,
          text: banterReceiptText,
          url: calloutUrl,
          dialogTitle: "Drop your verified receipt",
        });
        return;
      } catch {
        // Fallback to web share / clipboard
      }
    }

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: copy.title,
          text: banterReceiptText,
          url: calloutUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    await handleCopyText(banterReceiptText, "receipt");
  }

  const sides = card.standingsSnapshot?.sides ?? [];

  return (
    <div
      className="card-editorial space-y-5 p-5 sm:p-6"
      style={{ borderTopWidth: "8px", borderTopColor: card.sideAccentHex }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141414] pb-3">
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          <ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
          Official Proof Receipt
        </span>
        <span
          className={`border border-[#141414] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
            card.isOfficial
              ? "bg-[#DCFCE7] text-[#15803D]"
              : "bg-[#FEF3C7] text-[#92400E]"
          }`}
        >
          {card.isOfficial ? "Official Verdict" : "Provisional Ledger"}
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

      {card.challenger && (
        <div
          className={`border-2 border-[#141414] p-4 ${
            card.challenger.outcome === "won"
              ? "bg-[#DCFCE7]"
              : card.challenger.outcome === "lost"
                ? "bg-[#FEE2E2]"
                : "bg-[#FEF3C7]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-[#141414]">
              <Swords className="h-4 w-4" aria-hidden="true" />
              1v1 Callout Result
            </span>
            <span className="border border-[#141414] bg-[#141414] px-2.5 py-0.5 font-mono text-[11px] font-black uppercase text-[#F4EFE4]">
              {card.challenger.outcome === "won"
                ? "Callout Won • Receipt Claimed"
                : card.challenger.outcome === "tied"
                  ? "Deadlocked Tie • Rematch"
                  : "Challenger Held Lead"}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
            <div className="border border-[#141414] bg-[#FFFDF8] p-2.5">
              <p className="font-mono text-[10px] uppercase text-[#575045]">
                {card.playerDisplayName} ({card.sideBadge})
              </p>
              <p className="font-mono text-xl font-black text-[#141414]">
                {card.score}/{card.maxScore}
              </p>
            </div>
            <div className="border border-[#141414] bg-[#FFFDF8] p-2.5">
              <p className="font-mono text-[10px] uppercase text-[#575045]">
                {card.challenger.playerDisplayName} ({card.challenger.sideBadge})
              </p>
              <p className="font-mono text-xl font-black text-[#141414]">
                {card.challenger.score}/{card.maxScore}
              </p>
            </div>
          </div>
        </div>
      )}

      {sides.length === 2 && (
        <div className="grid grid-cols-2 gap-2.5 border-2 border-[#141414]/25 bg-[#F4EFE4]/70 p-3">
          {sides.map((s) => (
            <div
              key={s.sideId}
              className="border border-[#141414]/30 bg-[#FFFDF8] px-3 py-2"
              style={{ borderLeftWidth: "4px", borderLeftColor: s.accentHex }}
            >
              <p className="truncate font-mono text-[10px] font-bold uppercase text-[#575045]">
                {s.name} ({s.eligiblePlayers})
              </p>
              <p className="font-mono text-lg font-black text-[#141414] tabular-ledger">
                {formatScoreAverage(s.sideAverage)}
                <span className="text-[10px] font-normal text-[#575045]"> avg</span>
              </p>
            </div>
          ))}
        </div>
      )}

      {!card.isOfficial && (
        <div className="border-2 border-[#B45309] bg-[#FEF3C7] px-4 py-3 text-xs leading-relaxed text-[#78350F]">
          <p className="font-bold text-[#141414]">
            Your score is live on the ledger for {card.sideName}.
          </p>
          <p className="mt-0.5">
            {copy.statusTag} — drop your 1v1 callout link in X or WhatsApp so rivals put
            their knowledge on the line.
          </p>
        </div>
      )}

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => handleCopyText(banterReceiptText, "receipt")}
          className="btn-editorial inline-flex min-h-[50px] w-full items-center justify-center gap-2 bg-[#141414] px-4 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1]"
        >
          {copiedMode === "receipt" ? (
            <Check className="h-4 w-4 text-[#86EFAC]" aria-hidden="true" />
          ) : (
            <Swords className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {copiedMode === "receipt"
              ? "Copied Receipt + 1v1 Callout Link!"
              : "Copy Banter Receipt for X / WhatsApp"}
          </span>
        </button>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleNativeOrWebShare}
            className="btn-editorial-sm inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#FFFDF8] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#141414] hover:bg-[#EBE4D5]"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share 1v1 Callout</span>
          </button>
          <button
            type="button"
            onClick={() => handleCopyText(`${copy.text} ${cardUrl}`, "link")}
            className="btn-editorial-sm inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#FFFDF8] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#141414] hover:bg-[#EBE4D5]"
          >
            {copiedMode === "link" ? (
              <Check className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copiedMode === "link" ? "Receipt URL Copied!" : "Copy Receipt URL"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
