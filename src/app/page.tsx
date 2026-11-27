import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { getBattleStandingsServer, getPublishedBattles } from "@/lib/battle-queries";
import { getContrastInk, splitEditorialVsTitle } from "@/lib/color-contrast";
import { formatScoreAverage } from "@/lib/standings-math";

async function HomeSpotlight() {
  const { configured, battles } = await getPublishedBattles();

  if (!configured) {
    return (
      <section className="card-editorial p-6 text-sm">
        <span className="inline-block border border-[#141414] bg-[#FEF3C7] px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-[#92400E]">
          Setup Required
        </span>
        <h2 className="font-editorial mt-3 text-xl font-bold text-[#141414]">
          Environment Configuration Required
        </h2>
        <p className="mt-1.5 text-[#3F3A31]">
          Set <code className="font-mono font-semibold">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono font-semibold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
          <code className="font-mono font-semibold">.env.local</code> and apply database
          migrations to load live battles.
        </p>
      </section>
    );
  }

  const featured = battles[0];

  if (!featured) {
    return (
      <section className="card-editorial p-7 text-center">
        <h2 className="font-editorial text-2xl font-bold text-[#141414]">
          No Active Battle Published Yet
        </h2>
        <p className="mt-2 text-sm text-[#575045]">
          An administrator must approve 40+ questions per side and publish the launch
          battle in the admin console.
        </p>
        <Link
          href="/admin"
          className="btn-editorial-sm mt-5 inline-flex min-h-[44px] items-center bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
        >
          Open Admin Console
        </Link>
      </section>
    );
  }

  const standings = await getBattleStandingsServer(featured.id);
  const parts = splitEditorialVsTitle(featured.title);

  return (
    <div className="space-y-8">
      {/* Magazine Issue Rule Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-y-2 border-[#141414] py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#141414]">
        <span>{featured.category} Edition • Launch Clash</span>
        <span className="hidden sm:inline">Equal-Weight Verified Ledger</span>
        <span className="text-[#B45309]">★ 50 PTS MAX</span>
      </div>

      {/* Asymmetric Collector Broadsheet Spread */}
      <section className="grid gap-6 md:grid-cols-12 md:items-start">
        <div className="space-y-5 md:col-span-7">
          <div className="space-y-3">
            <span className="inline-block border border-[#141414] bg-[#FFFDF8] px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0369A1]">
              Featured Rivalry • 01
            </span>
            <h2 className="font-editorial text-4xl font-black leading-[1.03] tracking-tight text-[#141414] sm:text-5xl">
              {parts.hasVs ? (
                <>
                  {parts.left}{" "}
                  <span className="font-normal italic text-[#575045]">vs.</span>{" "}
                  {parts.right}
                </>
              ) : (
                featured.title
              )}
            </h2>
            <p className="text-sm leading-relaxed text-[#3F3A31] sm:text-base">
              {featured.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-4 border-y border-[#141414]/20 py-3 font-mono text-xs font-medium text-[#3F3A31]">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#0369A1]" aria-hidden="true" />
              5 questions • 10 pts each
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
              Server-verified scores
            </span>
          </div>

          <Link
            href={`/b/${featured.slug}`}
            className="btn-editorial inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 bg-[#141414] px-6 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1] sm:w-auto"
          >
            <span>Open Match Ledger &amp; Pick Side</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Collector Tale-of-the-Tape Card */}
        <div className="card-editorial p-5 md:col-span-5">
          <div className="flex items-center justify-between border-b-2 border-[#141414] pb-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#141414]">
              Live Tale of the Tape
            </span>
            <span
              className={`border border-[#141414] px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                standings.isOfficial
                  ? "bg-[#DCFCE7] text-[#15803D]"
                  : "bg-[#FEF3C7] text-[#92400E]"
              }`}
            >
              {standings.isOfficial ? "Official" : "Provisional"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {standings.sides.map((side) => (
              <div
                key={side.sideId}
                className="flex items-center justify-between border border-[#141414]/20 bg-[#F4EFE4]/60 px-3.5 py-3"
                style={{ borderLeftWidth: "5px", borderLeftColor: side.accentHex }}
              >
                <div className="min-w-0 pr-2">
                  <span
                    className="inline-block border border-[#141414] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: side.accentHex,
                      color: getContrastInk(side.accentHex),
                    }}
                  >
                    {side.badgeLabel}
                  </span>
                  <p className="mt-1 truncate text-sm font-extrabold text-[#141414]">
                    {side.name}
                  </p>
                  <p className="font-mono text-[11px] text-[#575045]">
                    {side.eligiblePlayers} / {standings.minEligiblePerSide} eligible
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-mono text-2xl font-bold leading-none text-[#141414] tabular-ledger">
                    {formatScoreAverage(side.sideAverage)}
                  </p>
                  <p className="mt-1 font-mono text-[10px] uppercase text-[#575045]">
                    Avg / 50
                  </p>
                </div>
              </div>
            ))}
          </div>

          <p className="mt-4 border-t border-[#141414]/20 pt-3 font-mono text-[11px] leading-relaxed text-[#575045]">
            Official winner unlocks at {standings.minEligiblePerSide}+ eligible fans per camp.
          </p>
        </div>
      </section>

      {battles.length > 1 && (
        <section className="space-y-4 border-t-2 border-[#141414] pt-6">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-xl font-bold text-[#141414]">
              More Active Issues
            </h3>
            <span className="font-mono text-xs uppercase text-[#575045]">
              {battles.length} Published
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {battles.slice(1).map((b, idx) => (
              <Link
                key={b.id}
                href={`/b/${b.slug}`}
                className="card-editorial-sm group block p-4 transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase text-[#575045]">
                  <span>{b.category}</span>
                  <span>NO. 0{idx + 2}</span>
                </div>
                <p className="font-editorial mt-1.5 text-lg font-bold text-[#141414] group-hover:text-[#0369A1]">
                  {b.title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2 pt-1">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#575045]">
          Sports • Music • Pop Culture Trivia
        </p>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-4xl">
          Pick a side. Prove your knowledge.
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#3F3A31] sm:text-base">
          {brandConfig.appName} turns cultural rivalries into transparent 5-question
          competitions with server-verified scoring and equal-weight community averages.
        </p>
      </header>

      <Suspense
        fallback={
          <div className="card-editorial h-80 w-full animate-pulse bg-[#EBE4D5]" />
        }
      >
        <HomeSpotlight />
      </Suspense>
    </div>
  );
}
