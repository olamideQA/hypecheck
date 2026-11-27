import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Award, Flame, PlusCircle, Swords, Trophy } from "lucide-react";
import { AccountPanel } from "@/components/AccountPanel";
import { getCurrentAuthUser } from "@/lib/auth";
import { getUserProofProfileServer } from "@/lib/battle-queries";
import { getProofBadges, getProofTier } from "@/lib/proof-tiers";
import { formatScoreAverage } from "@/lib/standings-math";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Account & Competitor Dossier",
  description: "Manage your display name, daily streak, earned badges, and verified score history.",
};

interface AttemptHistoryRow {
  id: string;
  score: number;
  status: string;
  day_bucket: string;
  completed_at: string | null;
  battle_id: string;
  battles: { slug: string; title: string } | null;
  battle_sides: { name: string; accent_hex: string } | null;
}

async function AccountContent() {
  const ctx = await getCurrentAuthUser();
  if (!ctx) {
    redirect("/auth?next=/account");
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: attempts }, proofProfile] = await Promise.all([
    supabase
      .from("attempts")
      .select(
        "id, score, status, day_bucket, completed_at, battle_id, battles(slug, title), battle_sides(name, accent_hex)"
      )
      .eq("user_id", ctx.userId)
      .order("started_at", { ascending: false })
      .limit(20)
      .returns<AttemptHistoryRow[]>(),
    getUserProofProfileServer(ctx.userId).catch(() => null),
  ]);

  const rows = attempts ?? [];
  const stats = proofProfile?.stats ?? null;
  const tier = stats ? getProofTier(stats.proofScore) : null;
  const badges = stats
    ? getProofBadges(stats, proofProfile?.debatesCreated ?? 0)
    : [];
  const campAlerts = proofProfile?.campAlerts ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#141414] pb-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
            Competitor Dossier
          </p>
          <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
            {ctx.profile.displayName}
          </h1>
          <p className="text-sm text-[#3F3A31]">
            Track your global Proof Rating, streak status, badges, and battle history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/rankings"
            className="btn-editorial-sm inline-flex items-center gap-1.5 bg-[#FFFDF8] px-3.5 py-2 font-mono text-xs font-bold uppercase text-[#141414] hover:bg-[#EBE4D5]"
          >
            <Trophy className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            <span>Global Rankings</span>
          </Link>
          <Link
            href="/create"
            className="btn-editorial-sm inline-flex items-center gap-1.5 bg-[#141414] px-3.5 py-2 font-mono text-xs font-bold uppercase text-[#F4EFE4] hover:bg-[#0369A1]"
          >
            <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Start a Debate</span>
          </Link>
        </div>
      </header>

      <section className="card-editorial space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141414] pb-3">
          <h2 className="font-editorial text-xl font-black text-[#141414]">
            Proof Status &amp; Streak
          </h2>
          {tier ? (
            <span
              className="border border-[#141414] px-2.5 py-0.5 font-mono text-xs font-bold uppercase"
              style={{ backgroundColor: tier.bgHex, color: tier.textHex }}
            >
              Rank #{proofProfile?.rank} • {tier.label}
            </span>
          ) : (
            <span className="border border-[#141414] bg-[#EBE4D5] px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-[#575045]">
              Complete 1 Round to Rank
            </span>
          )}
        </div>

        {stats ? (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <div className="border-2 border-[#141414] bg-[#F4EFE4] p-3">
                <p className="font-mono text-[10px] uppercase text-[#575045]">Proof Pts</p>
                <p className="font-mono text-2xl font-black text-[#141414]">
                  {stats.proofScore}
                </p>
              </div>
              <div className="border-2 border-[#141414] bg-[#F4EFE4] p-3">
                <p className="font-mono text-[10px] uppercase text-[#575045]">Accuracy</p>
                <p className="font-mono text-2xl font-black text-[#141414]">
                  {stats.accuracyPct}%
                </p>
              </div>
              <div className="border-2 border-[#141414] bg-[#FEF3C7] p-3">
                <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#92400E]">
                  <Flame className="h-3 w-3" aria-hidden="true" />
                  Streak
                </p>
                <p className="font-mono text-2xl font-black text-[#141414]">
                  {stats.currentStreakDays}d
                </p>
              </div>
              <div className="border-2 border-[#141414] bg-[#F4EFE4] p-3">
                <p className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#575045]">
                  <Swords className="h-3 w-3" aria-hidden="true" />
                  1v1 Wins
                </p>
                <p className="font-mono text-2xl font-black text-[#141414]">
                  {stats.duelWins}
                </p>
              </div>
              <div className="border-2 border-[#141414] bg-[#F4EFE4] p-3">
                <p className="font-mono text-[10px] uppercase text-[#575045]">Perfect 50s</p>
                <p className="font-mono text-2xl font-black text-[#141414]">
                  {stats.perfectScores}
                </p>
              </div>
              <div className="border-2 border-[#141414] bg-[#F4EFE4] p-3">
                <p className="font-mono text-[10px] uppercase text-[#575045]">Best Streak</p>
                <p className="font-mono text-2xl font-black text-[#141414]">
                  {stats.longestStreakDays}d
                </p>
              </div>
            </div>

            {!stats.activeToday && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#B45309] bg-[#FEF3C7] px-4 py-2.5 text-xs">
                <span className="font-bold text-[#78350F]">
                  {stats.currentStreakDays > 0
                    ? `Your ${stats.currentStreakDays}-day streak ends at midnight unless you finish 1 round today.`
                    : "Complete 1 round today to start building a daily Proof Streak."}
                </span>
                <Link
                  href="/"
                  className="font-mono font-bold uppercase text-[#141414] underline"
                >
                  Play 60s Round →
                </Link>
              </div>
            )}

            {badges.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#575045]">
                  <Award className="h-3.5 w-3.5 text-[#0369A1]" aria-hidden="true" />
                  Earned Proof Badges
                </p>
                <div className="flex flex-wrap gap-2">
                  {badges.map((badge) => (
                    <span
                      key={badge.id}
                      title={badge.detail}
                      className="border border-[#141414] bg-[#FFFDF8] px-2.5 py-1 font-mono text-xs font-bold text-[#141414]"
                    >
                      {badge.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-[#575045]">
            Complete your first 5-question round in any debate to unlock your Proof
            Rating, streak tracker, and global ranking.
          </p>
        )}
      </section>

      {campAlerts.length > 0 && (
        <section className="card-editorial space-y-3 p-5 sm:p-6">
          <div className="flex items-center justify-between border-b-2 border-[#141414] pb-3">
            <h2 className="font-editorial text-xl font-bold text-[#141414]">
              Defend Your Camps
            </h2>
            <span className="font-mono text-xs text-[#575045]">
              Daily runs available
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {campAlerts.map((alert) => {
              const trailing = alert.mySideAvg < alert.rivalSideAvg;
              return (
                <div
                  key={alert.battleId}
                  className="flex flex-col justify-between gap-3 border-2 border-[#141414] bg-[#F4EFE4]/70 p-4"
                  style={{
                    borderLeftWidth: "6px",
                    borderLeftColor: alert.mySideAccentHex,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase">
                      <span
                        className={`border border-[#141414] px-2 py-0.5 ${
                          trailing
                            ? "bg-[#FEE2E2] text-[#7F1D1D]"
                            : "bg-[#DCFCE7] text-[#15803D]"
                        }`}
                      >
                        {trailing ? "Trailing — Needs Backup" : "Leading"}
                      </span>
                      <span className="text-[#575045]">
                        {alert.runsLeftToday}/3 runs left today
                      </span>
                    </div>
                    <p className="font-editorial mt-2 text-lg font-black text-[#141414]">
                      {alert.battleTitle}
                    </p>
                    <p className="mt-1 font-mono text-xs text-[#3F3A31]">
                      {alert.mySideName}:{" "}
                      <strong>{formatScoreAverage(alert.mySideAvg)}</strong> vs{" "}
                      {alert.rivalSideName}:{" "}
                      <strong>{formatScoreAverage(alert.rivalSideAvg)}</strong>
                    </p>
                  </div>
                  <Link
                    href={`/b/${alert.battleSlug}`}
                    className="btn-editorial-sm inline-flex items-center justify-center bg-[#141414] px-3 py-2 font-mono text-[11px] font-bold uppercase text-[#F4EFE4] hover:bg-[#0369A1]"
                  >
                    {alert.runsLeftToday > 0 ? "Defend Camp Now →" : "View Standings →"}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <AccountPanel profile={ctx.profile} email={ctx.email} />

      <section className="card-editorial space-y-4 p-5 sm:p-6">
        <div className="flex items-center justify-between border-b-2 border-[#141414] pb-3">
          <h2 className="font-editorial text-xl font-bold text-[#141414]">
            Recent Competitive Attempts
          </h2>
          <span className="font-mono text-xs text-[#575045]">{rows.length} logged</span>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-[#575045]">
            No competitive attempts recorded yet. Join a published battle to post
            your first score.
          </p>
        ) : (
          <ul className="divide-y divide-[#141414]/20">
            {rows.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
              >
                <div>
                  <p className="font-bold text-[#141414]">
                    {item.battles?.title ?? "Battle"}
                  </p>
                  <p className="font-mono text-xs text-[#575045]">
                    Side: {item.battle_sides?.name ?? "Locked"} • {item.day_bucket} •{" "}
                    <span className="uppercase">{item.status.replace("_", " ")}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-base font-black text-[#141414] tabular-ledger">
                    {item.score}/50
                  </span>
                  {item.status === "completed" && item.battles?.slug && (
                    <Link
                      href={`/b/${item.battles.slug}/result/${item.id}`}
                      className="btn-editorial-sm bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold uppercase text-[#141414] hover:bg-[#EBE4D5]"
                    >
                      Receipt
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="card-editorial h-64 w-full animate-pulse bg-[#EBE4D5]" />
      }
    >
      <AccountContent />
    </Suspense>
  );
}
