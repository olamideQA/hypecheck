"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Lock, Play, ShieldAlert, Swords } from "lucide-react";
import { getContrastInk } from "@/lib/color-contrast";
import type { Battle } from "@/types/domain";

export interface CalloutTarget {
  attemptId: string;
  playerDisplayName: string;
  sideId: string;
  sideName: string;
  sideBadge: string;
  sideAccentHex: string;
  score: number;
  maxScore: number;
}

interface BattleArenaClientProps {
  battle: Battle;
  isAuthenticated: boolean;
  isBanned: boolean;
  lockedSideId: string | null;
  activeAttemptId: string | null;
  attemptsCompletedToday: number;
  dailyLimit: number;
  referralCode: string | null;
  calloutTarget?: CalloutTarget | null;
}

export function BattleArenaClient({
  battle,
  isAuthenticated,
  isBanned,
  lockedSideId,
  activeAttemptId,
  attemptsCompletedToday,
  dailyLimit,
  referralCode,
  calloutTarget = null,
}: BattleArenaClientProps) {
  const router = useRouter();
  const rivalSideDefault = calloutTarget
    ? battle.sides.find((s) => s.id !== calloutTarget.sideId)?.id ?? battle.sides[0].id
    : battle.sides[0].id;

  const [selectedSideId, setSelectedSideId] = useState<string>(
    lockedSideId ?? rivalSideDefault
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        battleId: battle.id,
        referralCode: referralCode ?? undefined,
      }),
    }).catch(() => undefined);
  }, [battle.id, referralCode]);

  const effectiveSideId = lockedSideId ?? selectedSideId;
  const chosenSide =
    battle.sides.find((s) => s.id === effectiveSideId) ?? battle.sides[0];
  const remainingToday = Math.max(0, dailyLimit - attemptsCompletedToday);

  async function beginOrResume() {
    if (starting) return;
    setStarting(true);
    setError(null);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      const res = await fetch("/api/attempts/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          battleId: battle.id,
          sideId: chosenSide.id,
          idempotencyKey,
          referralCode: referralCode ?? undefined,
          challengedAttemptId: calloutTarget?.attemptId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not start attempt.");
        setConfirmOpen(false);
        return;
      }
      router.push(`/b/${battle.slug}/play`);
      router.refresh();
    } catch {
      setError("Network error while starting attempt. Please try again.");
      setConfirmOpen(false);
    } finally {
      setStarting(false);
    }
  }

  function handlePrimaryClick() {
    if (!isAuthenticated) {
      const nextParams = new URLSearchParams();
      if (calloutTarget) nextParams.set("vs", calloutTarget.attemptId);
      if (referralCode) nextParams.set("ref", referralCode);
      const q = nextParams.toString();
      const targetPath = `/b/${battle.slug}${q ? `?${q}` : ""}`;
      router.push(`/auth?next=${encodeURIComponent(targetPath)}`);
      return;
    }
    if (activeAttemptId || lockedSideId) {
      void beginOrResume();
      return;
    }
    setConfirmOpen(true);
  }

  return (
    <section className="card-editorial space-y-5 p-5 sm:p-6">
      {calloutTarget && (
        <div
          className="border-2 border-[#141414] bg-[#FEF3C7] p-4 shadow-[4px_4px_0_#141414]"
          style={{
            borderLeftWidth: "8px",
            borderLeftColor: calloutTarget.sideAccentHex,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-black uppercase tracking-wider text-[#92400E]">
              <Swords className="h-4 w-4" aria-hidden="true" />
              1v1 Callout Active • Beat This Score
            </span>
            <span className="border border-[#141414] bg-[#141414] px-2.5 py-0.5 font-mono text-xs font-black text-[#F4EFE4] tabular-ledger">
              TARGET: {calloutTarget.score}/{calloutTarget.maxScore}
            </span>
          </div>
          <p className="mt-2 text-sm font-bold text-[#141414]">
            {calloutTarget.playerDisplayName} ({calloutTarget.sideName}) posted{" "}
            {calloutTarget.score}/{calloutTarget.maxScore} and called your camp out.
          </p>
          <p className="mt-0.5 text-xs text-[#3F3A31]">
            Complete this 5-question round to settle the 1v1 receipt — your score also
            adds to the live camp war below.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141414] pb-3">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#575045]">
            {lockedSideId ? "Active Allegiance" : "Step 01 • Side Commitment"}
          </p>
          <h2 className="font-editorial text-xl font-bold text-[#141414]">
            {lockedSideId ? "Your Locked Camp" : "Choose Your Side"}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {battle.questionScope === "shared" && (
            <span className="border border-[#141414] bg-[#DCFCE7] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#15803D]">
              Shared Fair Quiz Pool
            </span>
          )}
          {isAuthenticated && (
            <span className="border border-[#141414] bg-[#F4EFE4] px-3 py-1 font-mono text-xs font-bold text-[#141414]">
              RUNS TODAY: {attemptsCompletedToday}/{dailyLimit}
            </span>
          )}
        </div>
      </div>

      <div
        className="grid gap-4 sm:grid-cols-2"
        role="radiogroup"
        aria-label="Select battle side"
      >
        {battle.sides.map((side) => {
          const isSelected = chosenSide.id === side.id;
          const isLockedThisSide = lockedSideId === side.id;
          const isDisabled = lockedSideId !== null && !isLockedThisSide;

          return (
            <button
              key={side.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={isDisabled}
              onClick={() => {
                if (!lockedSideId) setSelectedSideId(side.id);
              }}
              className={`relative flex min-h-[108px] flex-col justify-between border-2 border-[#141414] p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414] ${
                isSelected
                  ? "bg-[#FFFDF8] shadow-[4px_4px_0_#141414]"
                  : "bg-[#EBE4D5]/75 hover:bg-[#FFFDF8]"
              } ${isDisabled ? "cursor-not-allowed opacity-45" : ""}`}
              style={{
                borderTopWidth: "7px",
                borderTopColor: side.accentHex,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-block border border-[#141414] px-2 py-0.5 font-mono text-[11px] font-bold uppercase"
                  style={{
                    backgroundColor: side.accentHex,
                    color: getContrastInk(side.accentHex),
                  }}
                >
                  {side.badgeLabel}
                </span>
                {isLockedThisSide ? (
                  <span className="inline-flex items-center gap-1 border border-[#141414] bg-[#FEF3C7] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#92400E]">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Locked
                  </span>
                ) : isSelected ? (
                  <span className="inline-flex items-center gap-1 border border-[#141414] bg-[#141414] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#F4EFE4]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Selected
                  </span>
                ) : (
                  <span className="font-mono text-[11px] uppercase text-[#575045]">
                    Tap to pick
                  </span>
                )}
              </div>
              <span className="font-editorial mt-3 text-2xl font-black text-[#141414]">
                {side.name}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border-2 border-[#141414]/25 bg-[#F4EFE4]/80 p-4 text-xs leading-relaxed text-[#3F3A31]">
        <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#141414]">
          Rules Before You Play
        </p>
        <p className="mt-1.5">{battle.rulesSummary}</p>
        <p className="mt-2 text-[#575045]">
          Daily limit resets at midnight in{" "}
          <code className="border border-[#141414]/25 bg-[#FFFDF8] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#141414]">
            {battle.limitTimezone}
          </code>
          .{" "}
          <Link href="/rules" className="font-semibold text-[#0369A1] underline">
            Full scoring rules
          </Link>
        </p>
      </div>

      {isBanned && (
        <div
          role="alert"
          className="flex items-start gap-2 border-2 border-[#B91C1C] bg-[#FEE2E2] p-3.5 text-sm font-medium text-[#7F1D1D]"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Your account is suspended from competitive attempts.</span>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="border-2 border-[#B91C1C] bg-[#FEE2E2] px-3.5 py-2.5 text-sm font-medium text-[#7F1D1D]"
        >
          {error}
        </p>
      )}

      {isAuthenticated && !activeAttemptId && remainingToday === 0 ? (
        <div className="border-2 border-[#B45309] bg-[#FEF3C7] p-4 text-sm font-medium text-[#78350F]">
          You have completed all {dailyLimit} competitive attempts for today. Come back
          after midnight ({battle.limitTimezone}) or drop your receipt below.
        </div>
      ) : (
        <button
          type="button"
          disabled={starting || isBanned}
          onClick={handlePrimaryClick}
          className="btn-editorial inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 px-6 font-mono text-xs font-bold uppercase tracking-widest disabled:cursor-not-allowed disabled:opacity-60"
          style={
            isAuthenticated
              ? {
                  backgroundColor: chosenSide.accentHex,
                  color: getContrastInk(chosenSide.accentHex),
                }
              : {
                  backgroundColor: "#141414",
                  color: "#F4EFE4",
                }
          }
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>
            {starting
              ? "Preparing challenge..."
              : !isAuthenticated
                ? calloutTarget
                  ? "Sign in to Answer This Callout"
                  : "Sign in to Pick a Side & Prove It"
                : activeAttemptId
                  ? "Resume Active Challenge"
                  : calloutTarget
                    ? `Accept ${calloutTarget.score}/50 Callout (${chosenSide.badgeLabel})`
                    : lockedSideId
                      ? `Start 60s Proof Round (${remainingToday} left today)`
                      : `Lock ${chosenSide.name} & Prove It`}
          </span>
        </button>
      )}

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="side-lock-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141414]/70 p-4 backdrop-blur-[1px] sm:items-center"
        >
          <div className="card-editorial w-full max-w-md space-y-4 p-6">
            <div className="flex items-center gap-2 border-b-2 border-[#141414] pb-3 text-[#141414]">
              <Lock className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
              <h3 id="side-lock-title" className="font-editorial text-xl font-black">
                Confirm Side Lock: {chosenSide.name}
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-[#3F3A31]">
              Once your first competitive attempt starts, your allegiance is{" "}
              <strong className="text-[#141414]">locked to {chosenSide.name}</strong>{" "}
              for this entire battle. You will answer 5 questions worth 10 points each.
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row-reverse">
              <button
                type="button"
                disabled={starting}
                onClick={beginOrResume}
                className="btn-editorial-sm inline-flex min-h-[48px] flex-1 items-center justify-center px-4 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-60"
                style={{
                  backgroundColor: chosenSide.accentHex,
                  color: getContrastInk(chosenSide.accentHex),
                }}
              >
                {starting ? "Starting..." : `Lock ${chosenSide.name} & Play`}
              </button>
              <button
                type="button"
                disabled={starting}
                onClick={() => setConfirmOpen(false)}
                className="btn-editorial-sm inline-flex min-h-[48px] items-center justify-center bg-[#F4EFE4] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#141414] hover:bg-[#EBE4D5]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
