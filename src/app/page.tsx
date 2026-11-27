import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, CheckCircle2, Flame, ShieldCheck } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { getBattleStandingsServer, getPublishedBattles } from "@/lib/battle-queries";
import { formatScoreAverage } from "@/lib/standings-math";

async function HomeSpotlight() {
  const { configured, battles } = await getPublishedBattles();

  if (!configured) {
    return (
      <section className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        <h2 className="text-base font-bold">Environment Configuration Required</h2>
        <p className="mt-1 text-amber-100/80">
          Set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
          <code className="font-mono">.env.local</code> and apply database migrations
          to load live battles.
        </p>
      </section>
    );
  }

  const featured = battles[0];

  if (!featured) {
    return (
      <section className="rounded-2xl border border-white/10 bg-[#121722] p-6 text-center">
        <h2 className="text-lg font-bold text-white">No Active Battle Published Yet</h2>
        <p className="mt-2 text-sm text-slate-400">
          An administrator must approve 40+ questions per side and publish the launch
          battle in the admin console.
        </p>
        <Link
          href="/admin"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-xl border border-white/15 px-4 text-sm font-semibold text-white hover:bg-white/10"
        >
          Open Admin Console
        </Link>
      </section>
    );
  }

  const standings = await getBattleStandingsServer(featured.id);

  return (
    <div className="space-y-6">
      <section className="space-y-5 rounded-2xl border border-white/10 bg-[#121722] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-300 ring-1 ring-sky-400/30">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{featured.category} Launch Battle</span>
          </span>
          <span className="text-xs text-slate-400">
            {standings.isOfficial ? "Official Standings" : "Provisional Standings"}
          </span>
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {featured.title}
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            {featured.description}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {standings.sides.map((side) => (
            <div
              key={side.sideId}
              className="rounded-xl border border-white/10 bg-[#090c12] p-4"
              style={{ borderLeftWidth: "4px", borderLeftColor: side.accentHex }}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{side.name}</span>
                <span className="font-mono text-xs text-slate-400">
                  {side.eligiblePlayers} eligible
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white">
                {formatScoreAverage(side.sideAverage)}
                <span className="text-xs font-normal text-slate-400"> avg pts</span>
              </p>
            </div>
          ))}
        </div>

        <Link
          href={`/b/${featured.slug}`}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-base font-bold text-slate-950 transition hover:bg-sky-400"
        >
          <span>Enter Battle & Pick Your Side</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      {battles.length > 1 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-300">More Published Battles</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {battles.slice(1).map((b) => (
              <Link
                key={b.id}
                href={`/b/${b.slug}`}
                className="rounded-xl border border-white/10 bg-[#121722] p-4 transition hover:border-sky-400/50"
              >
                <p className="text-xs uppercase text-slate-400">{b.category}</p>
                <p className="mt-1 font-bold text-white">{b.title}</p>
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
      <header className="space-y-3 pt-2">
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Pick a side. Prove your knowledge.
        </h1>
        <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
          {brandConfig.appName} turns fan debates into transparent 5-question trivia
          battles with server-verified scoring and equal-weight community averages.
        </p>
        <div className="flex flex-wrap gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            5 questions • 50 pts max
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Server-verified scores
          </span>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="h-80 w-full animate-pulse rounded-2xl bg-white/5" />
        }
      >
        <HomeSpotlight />
      </Suspense>
    </div>
  );
}
