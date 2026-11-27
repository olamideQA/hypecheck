import { AlertCircle, Award, Scale, Users } from "lucide-react";
import {
  computeParticipationPercent,
  formatScoreAverage,
  getStandingsStatusSummary,
} from "@/lib/standings-math";
import type { BattleStandings } from "@/types/domain";

export function StandingsSection({ standings }: { standings: BattleStandings }) {
  const status = getStandingsStatusSummary(standings);

  return (
    <section
      aria-labelledby="standings-heading"
      className="space-y-4 rounded-2xl border border-white/10 bg-[#121722] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
            {standings.isOfficial ? (
              <Award className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            )}
            <span>{status.badgeText}</span>
          </p>
          <h2 id="standings-heading" className="mt-2 text-lg font-bold text-white">
            {status.headline}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {status.detail}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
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
              className="space-y-3 rounded-xl border border-white/10 bg-[#090c12] p-4"
              style={{ borderTopWidth: "3px", borderTopColor: side.accentHex }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-semibold text-slate-400">
                    {side.badgeLabel}
                  </span>
                  <h3 className="text-base font-bold text-white">{side.name}</h3>
                </div>
                {isWinner && (
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40">
                    Winner
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Side Average
                  </p>
                  <p className="font-mono text-2xl font-bold text-white">
                    {formatScoreAverage(side.sideAverage)}
                    <span className="text-sm font-normal text-slate-400"> / 50</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="inline-flex items-center gap-1 text-xs text-slate-300">
                    <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-mono font-semibold">
                      {side.eligiblePlayers}
                    </span>
                    <span className="text-slate-500">
                      / {standings.minEligiblePerSide}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500">eligible players</p>
                </div>
              </div>

              <div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: side.accentHex,
                    }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {side.eligiblePlayers >= standings.minEligiblePerSide
                    ? "Minimum participation met"
                    : `${standings.minEligiblePerSide - side.eligiblePlayers} more eligible player(s) needed for official status`}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#090c12] px-3.5 py-2.5 text-xs text-slate-400">
        <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
        <span>
          Equal-weight rule: each eligible player contributes their personal mean score
          equally to their side&apos;s average, regardless of how many attempts they play.
        </span>
      </p>

      <div className="space-y-2 pt-2">
        <h3 className="text-sm font-semibold text-white">Individual Leaderboard</h3>
        {standings.leaderboard.length === 0 ? (
          <p className="rounded-xl border border-white/10 bg-[#090c12] p-4 text-xs text-slate-400">
            No completed competitive attempts yet. Complete a 5-question challenge to
            claim the top spot.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#090c12]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-3 py-2.5 font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">Player</th>
                  <th className="px-3 py-2.5 font-medium">Side</th>
                  <th className="px-3 py-2.5 text-right font-medium">Attempts</th>
                  <th className="px-3 py-2.5 text-right font-medium">Avg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {standings.leaderboard.map((row, idx) => (
                  <tr key={row.userId} className="text-slate-200">
                    <td className="px-3 py-2.5 font-mono text-slate-400">{idx + 1}</td>
                    <td className="max-w-[140px] truncate px-3 py-2.5 font-medium text-white">
                      {row.displayName}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className="inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold"
                        style={{
                          borderColor: `${row.sideAccentHex}55`,
                          color: row.sideAccentHex,
                        }}
                      >
                        {row.sideBadge}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-400">
                      {row.attemptsCompleted}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-white">
                      {formatScoreAverage(row.avgScore)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
