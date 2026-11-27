"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Lock, Play, ShieldAlert } from "lucide-react";
import type { Battle } from "@/types/domain";

interface BattleArenaClientProps {
  battle: Battle;
  isAuthenticated: boolean;
  isBanned: boolean;
  lockedSideId: string | null;
  activeAttemptId: string | null;
  attemptsCompletedToday: number;
  dailyLimit: number;
  referralCode: string | null;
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
}: BattleArenaClientProps) {
  const router = useRouter();
  const [selectedSideId, setSelectedSideId] = useState<string>(
    lockedSideId ?? battle.sides[0].id
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Log battle visit / referred visit cleanly once per mount.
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
      router.push(`/auth?next=${encodeURIComponent(`/b/${battle.slug}`)}`);
      return;
    }
    if (activeAttemptId || lockedSideId) {
      void beginOrResume();
      return;
    }
    setConfirmOpen(true);
  }

  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#121722] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">
          {lockedSideId ? "Your Locked Side" : "Choose Your Side"}
        </h2>
        {isAuthenticated && (
          <span className="rounded-full border border-white/15 bg-[#090c12] px-3 py-1 font-mono text-xs text-slate-300">
            Attempts today: {attemptsCompletedToday}/{dailyLimit}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Select battle side">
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
              className={`relative flex min-h-[84px] flex-col justify-between rounded-xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                isSelected
                  ? "border-white bg-white/10 shadow-sm"
                  : "border-white/10 bg-[#090c12] hover:border-white/25"
              } ${isDisabled ? "cursor-not-allowed opacity-45" : ""}`}
              style={{
                borderLeftWidth: "5px",
                borderLeftColor: side.accentHex,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold uppercase text-slate-400">
                  {side.badgeLabel}
                </span>
                {isLockedThisSide ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Locked
                  </span>
                ) : isSelected ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Selected
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">Tap to pick</span>
                )}
              </div>
              <span className="mt-2 text-lg font-bold text-white">{side.name}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-white/10 bg-[#090c12] p-4 text-xs leading-relaxed text-slate-300">
        <p className="font-semibold text-white">Rules before you play</p>
        <p className="mt-1">{battle.rulesSummary}</p>
        <p className="mt-2 text-slate-400">
          Daily limit resets at midnight in{" "}
          <code className="rounded bg-white/10 px-1 py-0.5 text-[11px]">
            {battle.limitTimezone}
          </code>
          .{" "}
          <Link href="/rules" className="text-sky-400 underline">
            Full scoring rules
          </Link>
        </p>
      </div>

      {isBanned && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/10 p-3.5 text-sm text-red-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Your account is suspended from competitive attempts.</span>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200">
          {error}
        </p>
      )}

      {isAuthenticated && !activeAttemptId && remainingToday === 0 ? (
        <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          You have completed all {dailyLimit} competitive attempts for today. Come back
          after midnight ({battle.limitTimezone}) or check the live standings below.
        </div>
      ) : (
        <button
          type="button"
          disabled={starting || isBanned}
          onClick={handlePrimaryClick}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-base font-bold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>
            {starting
              ? "Preparing challenge..."
              : !isAuthenticated
                ? "Sign in to Pick a Side & Compete"
                : activeAttemptId
                  ? "Resume Active Challenge"
                  : lockedSideId
                    ? `Start Challenge (${remainingToday} left today)`
                    : `Lock ${chosenSide.name} & Start Challenge`}
          </span>
        </button>
      )}

      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="side-lock-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 sm:items-center"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-[#121722] p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-300">
              <Lock className="h-5 w-5" aria-hidden="true" />
              <h3 id="side-lock-title" className="text-lg font-bold text-white">
                Confirm Side Lock: {chosenSide.name}
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              Once your first competitive attempt starts, your side is{" "}
              <strong className="text-white">locked to {chosenSide.name}</strong>{" "}
              for this entire battle. You will answer 5 questions worth 10 points each.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row-reverse">
              <button
                type="button"
                disabled={starting}
                onClick={beginOrResume}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-sky-500 px-4 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
              >
                {starting ? "Starting..." : `Lock ${chosenSide.name} & Play`}
              </button>
              <button
                type="button"
                disabled={starting}
                onClick={() => setConfirmOpen(false)}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-white/15 px-4 text-sm font-semibold text-slate-200 hover:bg-white/10"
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
