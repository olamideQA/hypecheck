import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Award, Flame, ShieldCheck, Swords, Trophy } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";
import {
  getGlobalLeaderboardServer,
  getUserProofProfileServer,
} from "@/lib/battle-queries";
import { getProofBadges, getProofTier } from "@/lib/proof-tiers";

export const metadata: Metadata = {
  title: "Proof Rankings",
  description: `Global competitor standings, verified accuracy ratings, 1v1 callout wins, and active streaks on ${brandConfig.appName}.`,
};

async function RankingsContent() {
  const [leaderboard, authCtx] = await Promise.all([
    getGlobalLeaderboardServer(50),
    getCurrentAuthUser().catch(() => null),
  ]);

  const myProfile = authCtx
    ? await getUserProofProfileServer(authCtx.userId).catch(() => null)
    : null;

  return (
    <div className="space-y-7">
      <header className="space-y-3 border-b-2 border-[#141414] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          <span className="border border-[#141414] bg-[#FFFDF8] px-2.5 py-0.5 text-[#0369A1]">
            Global Proof Ledger
          </span>
          <span>{leaderboard.totalCompetitors} Verified Competitors</span>
        </div>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-5xl">
          Top Proven Fans
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#3F3A31]">
          Ranked by Proof Score — accuracy counts most, boosted by winning 1v1
          callouts, scoring Perfect 50s, competing across arenas, and protecting your
          daily streak.
        </p>
      </header>

      {authCtx && myProfile?.stats && (
        <section className="card-editorial space-y-4 bg-[#FFFDF8] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#141414] pb-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0369A1]">
                Your Global Standing
              </p>
              <h2 className="font-editorial text-2xl font-black text-[#141414]">
                #{myProfile.rank} — {myProfile.stats.displayName}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="border border-[#141414] px-2.5 py-1 font-mono text-xs font-bold uppercase"
                style={{
                  backgroundColor: getProofTier(myProfile.stats.proofScore).bgHex,
                  color: getProofTier(myProfile.stats.proofScore).textHex,
                }}
              >
                {getProofTier(myProfile.stats.proofScore).label}
              </span>
              <span className="inline-flex items-center gap-1 border border-[#141414] bg-[#FEF3C7] px-2.5 py-1 font-mono text-xs font-bold text-[#92400E]">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                {myProfile.stats.currentStreakDays}d streak
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="border border-[#141414] bg-[#F4EFE4] p-2.5">
              <p className="font-mono text-[10px] uppercase text-[#575045]">Proof Score</p>
              <p className="font-mono text-xl font-black text-[#141414]">
                {myProfile.stats.proofScore}
              </p>
            </div>
            <div className="border border-[#141414] bg-[#F4EFE4] p-2.5">
              <p className="font-mono text-[10px] uppercase text-[#575045]">Accuracy</p>
              <p className="font-mono text-xl font-black text-[#141414]">
                {myProfile.stats.accuracyPct}%
              </p>
            </div>
            <div className="border border-[#141414] bg-[#F4EFE4] p-2.5">
              <p className="font-mono text-[10px] uppercase text-[#575045]">Duels Won</p>
              <p className="font-mono text-xl font-black text-[#141414]">
                {myProfile.stats.duelWins}
              </p>
            </div>
            <div className="border border-[#141414] bg-[#F4EFE4] p-2.5">
              <p className="font-mono text-[10px] uppercase text-[#575045]">Perfect 50s</p>
              <p className="font-mono text-xl font-black text-[#141414]">
                {myProfile.stats.perfectScores}
              </p>
            </div>
            <div className="border border-[#141414] bg-[#F4EFE4] p-2.5">
              <p className="font-mono text-[10px] uppercase text-[#575045]">Arenas</p>
              <p className="font-mono text-xl font-black text-[#141414]">
                {myProfile.stats.battlesPlayed}
              </p>
            </div>
          </div>

          {!myProfile.stats.activeToday && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#B45309] bg-[#FEF3C7] px-3.5 py-2.5 text-xs">
              <span className="font-bold text-[#78350F]">
                {myProfile.stats.currentStreakDays > 0
                  ? `Play 1 round today to keep your ${myProfile.stats.currentStreakDays}-day streak alive!`
                  : "Complete 1 round today to start a daily streak."}
              </span>
              <Link
                href="/"
                className="font-mono font-bold uppercase text-[#141414] underline"
              >
                Pick a Battle →
              </Link>
            </div>
          )}
        </section>
      )}

      <section className="card-editorial overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#141414] bg-[#EBE4D5] px-5 py-3.5">
          <h2 className="inline-flex items-center gap-2 font-editorial text-xl font-black text-[#141414]">
            <Trophy className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
            Top 50 Verified Competitors
          </h2>
          <Link
            href="/account"
            className="font-mono text-xs font-bold uppercase text-[#0369A1] underline"
          >
            View My Dossier →
          </Link>
        </div>

        {leaderboard.entries.length === 0 ? (
          <div className="p-6 text-sm text-[#575045]">
            No verified competitors logged yet. Complete your first 5-question round to
            claim the #1 spot on the global ledger.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b-2 border-[#141414] bg-[#F4EFE4] font-mono text-[11px] font-bold uppercase tracking-wider text-[#141414]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Competitor &amp; Tier</th>
                  <th className="px-4 py-3 text-right">Accuracy</th>
                  <th className="px-4 py-3 text-right">Arenas</th>
                  <th className="px-4 py-3 text-right">1v1 Wins</th>
                  <th className="px-4 py-3 text-right">Streak</th>
                  <th className="px-4 py-3 text-right">Proof Pts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#141414]/15 bg-[#FFFDF8]">
                {leaderboard.entries.map((row) => {
                  const tier = getProofTier(row.proofScore);
                  const badges = getProofBadges(row);
                  const isYou = authCtx?.userId === row.userId;

                  return (
                    <tr
                      key={row.userId}
                      className={isYou ? "bg-[#FEF3C7]/65 font-semibold" : undefined}
                    >
                      <td className="px-4 py-3 font-mono font-black text-[#575045]">
                        {String(row.rank).padStart(2, "0")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-[#141414]">
                            {row.displayName}
                          </span>
                          {isYou && (
                            <span className="border border-[#141414] bg-[#141414] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#F4EFE4]">
                              You
                            </span>
                          )}
                          <span
                            className="border border-[#141414] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                            style={{ backgroundColor: tier.bgHex, color: tier.textHex }}
                          >
                            {tier.label}
                          </span>
                        </div>
                        {badges.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {badges.slice(0, 3).map((b) => (
                              <span
                                key={b.id}
                                className="border border-[#141414]/25 bg-[#F4EFE4] px-1.5 py-0.5 font-mono text-[9px] text-[#3F3A31]"
                              >
                                {b.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#141414] tabular-ledger">
                        {row.accuracyPct}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#575045]">
                        {row.battlesPlayed}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#141414]">
                        <span className="inline-flex items-center gap-1">
                          <Swords className="h-3 w-3 text-[#0369A1]" aria-hidden="true" />
                          {row.duelWins}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">
                        {row.currentStreakDays > 0 ? (
                          <span className="inline-flex items-center gap-0.5 border border-[#141414] bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold text-[#92400E]">
                            <Flame className="h-3 w-3" aria-hidden="true" />
                            {row.currentStreakDays}d
                          </span>
                        ) : (
                          <span className="text-[#575045]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-black text-[#141414] tabular-ledger">
                        {row.proofScore}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="card-editorial-sm space-y-1.5 p-4 text-xs">
          <p className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-[#141414]">
            <ShieldCheck className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
            Accuracy Dominates
          </p>
          <p className="text-[#3F3A31]">
            Low-accuracy volume spamming cannot climb the ledger — your mean score
            scales every bonus you earn.
          </p>
        </div>
        <div className="card-editorial-sm space-y-1.5 p-4 text-xs">
          <p className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-[#141414]">
            <Swords className="h-4 w-4 text-[#0369A1]" aria-hidden="true" />
            1v1 Callout Bonus
          </p>
          <p className="text-[#3F3A31]">
            Beat distinct opponents via 1v1 callout links to rack up Callout Wins and
            unlock the Callout Winner badge.
          </p>
        </div>
        <div className="card-editorial-sm space-y-1.5 p-4 text-xs">
          <p className="inline-flex items-center gap-1.5 font-mono font-bold uppercase text-[#141414]">
            <Award className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            Daily Defense Streaks
          </p>
          <p className="text-[#3F3A31]">
            Play at least 1 round per day across any debate to build up to a 14-day
            streak bonus on your Proof Score.
          </p>
        </div>
      </section>
    </div>
  );
}

export default function RankingsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="card-editorial h-32 animate-pulse bg-[#EBE4D5]" />
          <div className="card-editorial h-80 animate-pulse bg-[#EBE4D5]" />
        </div>
      }
    >
      <RankingsContent />
    </Suspense>
  );
}
