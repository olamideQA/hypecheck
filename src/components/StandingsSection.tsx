import { AlertCircle, Award, Crown, Scale, Users } from "lucide-react";
import { getContrastInk } from "@/lib/color-contrast";
import {
  computeParticipationPercent,
  formatScoreAverage,
  getStandingsStatusSummary,
} from "@/lib/standings-math";
import type { BattleStandings } from "@/types/domain";

interface StandingsSectionProps {
  standings: BattleStandings;
  currentUserId?: string | null;
  userPersonalAvg?: number | null;
  userCompletedCount?: number;
}

export function StandingsSection({
  standings,
  currentUserId = null,
  userPersonalAvg = null,
  userCompletedCount = 0,
}: StandingsSectionProps) {
  const status = getStandingsStatusSummary(standings);
  const rankIdx = currentUserId
    ? standings.leaderboard.findIndex((row) => row.userId === currentUserId)
    : -1;

  return (
    <section
      aria-labelledby="standings-heading"
      className="card-editorial space-y-5 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#141414] pb-4">
        <div className="space-y-1.5">
          <p
            className={`inline-flex items-center gap-1.5 border border-[#141414] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider ${
              standings.isOfficial
                ? "bg-[#DCFCE7] text-[#15803D]"
                : "bg-[#FEF3C7] text-[#92400E]"
            }`}
          >
            {standings.isOfficial ? (
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{status.badgeText}</span>
          </p>
          <h2
            id="standings-heading"
            className="font-editorial text-2xl font-black text-[#141414]"
          >
            {status.headline}
          </h2>
          <p className="text-xs leading-relaxed text-[#575045]">{status.detail}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {standings.sides.map((side) => {
          const pct = computeParticipationPercent(
            side.eligiblePlayers,
            standings.minEligiblePerSide
          );
          const isWinner =
            standings.isOfficial && standings.winnerSideId === side.sideId;

          return (
            <div
              key={side.sideId}
              className="space-y-3 border-2 border-[#141414] bg-[#F4EFE4]/60 p-4"
              style={{ borderTopWidth: "6px", borderTopColor: side.accentHex }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="inline-block border border-[#141414] px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: side.accentHex,
                      color: getContrastInk(side.accentHex),
                    }}
                  >
                    {side.badgeLabel}
                  </span>
                  <h3 className="font-editorial mt-1.5 text-xl font-black text-[#141414]">
                    {side.name}
                  </h3>
                </div>
                {isWinner && (
                  <span className="border border-[#141414] bg-[#DCFCE7] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-[#15803D]">
                    Winner
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between border-t border-[#141414]/20 pt-3">
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#575045]">
                    Side Average
                  </p>
                  <p className="font-mono text-2xl font-black text-[#141414] tabular-ledger">
                    {formatScoreAverage(side.sideAverage)}
                    <span className="text-sm font-medium text-[#575045]"> / 50</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="inline-flex items-center gap-1 font-mono text-xs text-[#141414]">
                    <Users className="h-3.5 w-3.5 text-[#575045]" aria-hidden="true" />
                    <span className="font-bold">{side.eligiblePlayers}</span>
                    <span className="text-[#575045]">
                      / {standings.minEligiblePerSide}
                    </span>
                  </p>
                  <p className="font-mono text-[10px] uppercase text-[#575045]">
                    eligible fans
                  </p>
                </div>
              </div>

              <div>
                <div className="h-2.5 w-full overflow-hidden border border-[#141414] bg-[#FFFDF8]">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: side.accentHex,
                    }}
                  />
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-[#575045]">
                  {side.eligiblePlayers >= standings.minEligiblePerSide
                    ? "Official 30-fan threshold met ✓"
                    : `${side.eligiblePlayers}/${standings.minEligiblePerSide} active • ${standings.minEligiblePerSide - side.eligiblePlayers} more to unlock official crown`}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <p className="flex items-start gap-2.5 border-2 border-[#141414]/25 bg-[#F4EFE4]/80 px-4 py-3 text-xs leading-relaxed text-[#3F3A31]">
        <Scale className="mt-0.5 h-4 w-4 shrink-0 text-[#0369A1]" aria-hidden="true" />
        <span>
          <strong className="text-[#141414]">Equal-weight rule:</strong> each eligible
          player contributes their personal mean score equally to their side&apos;s
          average, regardless of how many attempts they play.
        </span>
      </p>

      {standings.campCaptains && standings.campCaptains.length > 0 && (
        <div className="space-y-2 border-2 border-[#141414] bg-[#F4EFE4]/70 p-4">
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#141414]">
            <Crown className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            Current Camp Captains (#1 Per Side)
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {standings.campCaptains.map((captain) => (
              <div
                key={captain.sideId}
                className="flex items-center justify-between border border-[#141414] bg-[#FFFDF8] px-3 py-2 text-xs"
                style={{
                  borderLeftWidth: "5px",
                  borderLeftColor: captain.sideAccentHex,
                }}
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase text-[#575045]">
                    {captain.sideName} Captain
                  </p>
                  <p className="truncate font-bold text-[#141414]">
                    {captain.displayName}
                  </p>
                </div>
                <span className="font-mono text-sm font-black text-[#141414] tabular-ledger">
                  {formatScoreAverage(captain.avgScore)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {currentUserId && userCompletedCount > 0 && userPersonalAvg !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[#141414] bg-[#FEF3C7] px-4 py-3 text-xs text-[#141414]">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#92400E]">
              Your Recorded Standing
            </p>
            <p className="mt-0.5 font-bold">
              {rankIdx >= 0
                ? `Currently ranked #${rankIdx + 1} on this leaderboard`
                : "Ranked outside top 50 (included in side average if active)"}
            </p>
          </div>
          <div className="flex items-center gap-4 font-mono">
            <span className="font-semibold text-[#575045]">
              {userCompletedCount} run{userCompletedCount === 1 ? "" : "s"}
            </span>
            <span className="border border-[#141414] bg-[#FFFDF8] px-2.5 py-1 text-sm font-black tabular-ledger">
              {formatScoreAverage(userPersonalAvg)} avg
            </span>
          </div>
        </div>
      )}

      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between border-b-2 border-[#141414] pb-2">
          <h3 className="font-editorial text-lg font-bold text-[#141414]">
            Individual Leaderboard
          </h3>
          <span className="font-mono text-[11px] uppercase text-[#575045]">
            Top 50 Performers
          </span>
        </div>

        {standings.leaderboard.length === 0 ? (
          <p className="border-2 border-[#141414]/20 bg-[#F4EFE4]/60 p-4 text-xs text-[#575045]">
            No completed competitive attempts yet. Complete a 5-question challenge to
            claim the top spot.
          </p>
        ) : (
          <div className="overflow-x-auto border-2 border-[#141414] bg-[#FFFDF8]">
            <table className="w-full text-left text-xs">
              <thead className="border-b-2 border-[#141414] bg-[#EBE4D5] font-mono text-[11px] font-bold uppercase tracking-wider text-[#141414]">
                <tr>
                  <th className="px-3.5 py-2.5">#</th>
                  <th className="px-3.5 py-2.5">Player</th>
                  <th className="px-3.5 py-2.5">Camp</th>
                  <th className="px-3.5 py-2.5 text-right">Runs</th>
                  <th className="px-3.5 py-2.5 text-right">Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#141414]/15">
                {standings.leaderboard.map((row, idx) => {
                  const isYou = currentUserId !== null && row.userId === currentUserId;
                  return (
                    <tr
                      key={row.userId}
                      className={
                        isYou
                          ? "bg-[#FEF3C7]/65 font-semibold text-[#141414]"
                          : "text-[#141414]"
                      }
                    >
                      <td className="px-3.5 py-2.5 font-mono font-bold text-[#575045]">
                        {String(idx + 1).padStart(2, "0")}
                      </td>
                      <td className="max-w-[180px] truncate px-3.5 py-2.5 font-bold">
                        <span>{row.displayName}</span>
                        {isYou && (
                          <span className="ml-2 border border-[#141414] bg-[#141414] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#F4EFE4]">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className="inline-flex items-center border border-[#141414] px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                          style={{
                            backgroundColor: row.sideAccentHex,
                            color: getContrastInk(row.sideAccentHex),
                          }}
                        >
                          {row.sideBadge}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-[#575045]">
                        {row.attemptsCompleted}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono text-sm font-black tabular-ledger">
                        {formatScoreAverage(row.avgScore)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
