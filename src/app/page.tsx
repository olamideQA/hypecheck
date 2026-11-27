import Link from "next/link";
import { Suspense } from "react";
import {
  CheckCircle2,
  Flame,
  MessageSquareQuote,
  PlusCircle,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import {
  HomeIssuesCatalog,
  type BattleDiscoveryItem,
} from "@/components/HomeIssuesBrowser";
import { brandConfig } from "@/config/brand";
import {
  getBattleStandingsServer,
  getGlobalLeaderboardServer,
  getPublishedBattles,
} from "@/lib/battle-queries";
import { getProofTier } from "@/lib/proof-tiers";

const HOW_IT_WORKS_STEPS = [
  {
    num: "01",
    title: "Pick the debate",
    detail: "Jump into a featured rivalry or launch your own argument in /create.",
  },
  {
    num: "02",
    title: "Lock your camp",
    detail: "Choose your side once — no switching camps when your team trails.",
  },
  {
    num: "03",
    title: "Answer 5 in 60s",
    detail: "Earn 10 pts per verified answer (50 max). Knowledge beats spam votes.",
  },
  {
    num: "04",
    title: "Drop the receipt",
    detail: "Paste your 1v1 callout link in X/WhatsApp and dare rivals to top it.",
  },
  {
    num: "05",
    title: "Earn your mic",
    detail: "Unlock the debate wall (with your score stamped) & climb Proof Rankings.",
  },
] as const;

const VISITOR_ANSWERS = [
  {
    q: "Why isn't a claim valid without a receipt?",
    a: "Online polls let anyone spam clicks blindly. Here every point is backed by a verified 60s round.",
    icon: ShieldCheck,
  },
  {
    q: "Can I call out one specific friend?",
    a: "Yes — finish any round to get a 1v1 ?vs= link showing your score for rivals to beat head-to-head.",
    icon: Swords,
  },
  {
    q: "Do I earn rank across debates?",
    a: "Every battle feeds your global Proof Score, daily streak, Earned Badges, and takes credibility.",
    icon: Trophy,
  },
] as const;

async function HomeBattlesSection() {
  const [{ configured, battles }, globalLeaderboard] = await Promise.all([
    getPublishedBattles({ tier: "flagship" }),
    getGlobalLeaderboardServer(5).catch(() => ({ totalCompetitors: 0, entries: [] })),
  ]);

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

  const standingsList = await Promise.all(
    battles.map((b) => getBattleStandingsServer(b.id))
  );

  const items: BattleDiscoveryItem[] = battles.map((battle, idx) => ({
    battle,
    standings: standingsList[idx]!,
  }));

  return (
    <div className="space-y-8">
      {battles.length === 0 ? (
        <section className="card-editorial p-7 text-center">
          <h2 className="font-editorial text-2xl font-bold text-[#141414]">
            No Featured Debates Published Yet
          </h2>
          <p className="mt-2 text-sm text-[#575045]">
            Explore fan-launched debates in Community or publish a flagship battle in Admin.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/debates"
              className="btn-editorial-sm inline-flex min-h-[44px] items-center bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4]"
            >
              Browse Community Debates
            </Link>
            <Link
              href="/create"
              className="btn-editorial-sm inline-flex min-h-[44px] items-center bg-[#0369A1] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#FFFDF8]"
            >
              Start a Debate
            </Link>
          </div>
        </section>
      ) : (
        <HomeIssuesCatalog items={items} />
      )}

      {/* Community Hub + Global Proof Leaderboard Strip */}
      <section className="grid gap-5 border-t-2 border-[#141414] pt-7 md:grid-cols-2">
        <div className="card-editorial flex flex-col justify-between gap-4 bg-[#FFFDF8] p-5">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#0369A1]">
              <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
              Community Arena • Any Topic
            </p>
            <h2 className="font-editorial text-2xl font-black text-[#141414]">
              Got an online argument to settle?
            </h2>
            <p className="text-xs leading-relaxed text-[#3F3A31]">
              Fan-created debates live in their own clean arena so the front page stays
              curated — launch any topic in 2 minutes with a Shared Fair Pool and drop
              the link straight into X or WhatsApp.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/create"
              className="btn-editorial-sm inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 bg-[#0369A1] px-4 font-mono text-xs font-bold uppercase text-[#FFFDF8] hover:bg-[#141414]"
            >
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              <span>Start a Debate</span>
            </Link>
            <Link
              href="/debates"
              className="btn-editorial-sm inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 bg-[#F4EFE4] px-4 font-mono text-xs font-bold uppercase text-[#141414] hover:bg-[#EBE4D5]"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Community Feed →</span>
            </Link>
          </div>
        </div>

        <div className="card-editorial flex flex-col justify-between gap-4 bg-[#FFFDF8] p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-[#B45309]">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                Top Proven Fans
              </p>
              <Link
                href="/rankings"
                className="font-mono text-[11px] font-bold uppercase text-[#0369A1] underline"
              >
                Full Ledger →
              </Link>
            </div>
            {globalLeaderboard.entries.length === 0 ? (
              <p className="text-xs text-[#575045]">
                Be the first verified competitor on the global Proof Ledger.
              </p>
            ) : (
              <ul className="divide-y divide-[#141414]/15 border border-[#141414] bg-[#F4EFE4]/60">
                {globalLeaderboard.entries.map((entry) => {
                  const tier = getProofTier(entry.proofScore);
                  return (
                    <li
                      key={entry.userId}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono font-black text-[#575045]">
                          #{entry.rank}
                        </span>
                        <span className="truncate font-bold text-[#141414]">
                          {entry.displayName}
                        </span>
                        <span
                          className="hidden border border-[#141414] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase sm:inline-block"
                          style={{ backgroundColor: tier.bgHex, color: tier.textHex }}
                        >
                          {tier.label}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 font-mono">
                        {entry.currentStreakDays > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#92400E]">
                            <Flame className="h-3 w-3" aria-hidden="true" />
                            {entry.currentStreakDays}d
                          </span>
                        )}
                        <span className="font-black text-[#141414] tabular-ledger">
                          {entry.proofScore} pts
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <Link
            href="/rankings"
            className="btn-editorial-sm inline-flex min-h-[44px] items-center justify-center bg-[#141414] px-4 font-mono text-xs font-bold uppercase text-[#F4EFE4] hover:bg-[#0369A1]"
          >
            View Proof Rankings &amp; Streaks →
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="space-y-8">
      {/* Opening Hero */}
      <header className="space-y-4 border-b-2 border-[#141414] pb-6 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#575045]">
          <span>The Internet&apos;s Banter Litmus Test • Sports • Music • Culture</span>
          <span className="border border-[#141414] bg-[#FFFDF8] px-2.5 py-0.5 text-[#15803D]">
            No Receipt, No Verdict
          </span>
        </div>

        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-5xl">
          Settle the debate. Drop the receipt.
        </h1>

        <p className="max-w-2xl text-sm leading-relaxed text-[#3F3A31] sm:text-base">
          Online arguments are just noise until you prove your side on{" "}
          {brandConfig.appName}. Answer 5 verified questions in 60 seconds, stamp your
          score onto the live ledger, and force rivals to beat your 1v1 callout link.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-xs font-medium text-[#3F3A31]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#0369A1]" aria-hidden="true" />
            5 questions • 60s proof
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Swords className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            1v1 callout duels
          </span>
          <Link
            href="#discovery-heading"
            className="btn-editorial-sm inline-flex min-h-[40px] items-center bg-[#141414] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
          >
            Jump to Live Debates ↓
          </Link>
          <Link
            href="/create"
            className="btn-editorial-sm inline-flex min-h-[40px] items-center bg-[#FFFDF8] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#141414] hover:bg-[#EBE4D5]"
          >
            + Start Debate
          </Link>
        </div>
      </header>

      {/* How It Works */}
      <section aria-labelledby="how-it-works-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0369A1]">
              5-Step Playbook
            </p>
            <h2
              id="how-it-works-heading"
              className="font-editorial text-2xl font-black uppercase tracking-tight text-[#141414]"
            >
              How {brandConfig.appName} Settles It
            </h2>
          </div>
          <Link
            href="/rules"
            className="font-mono text-xs font-bold uppercase text-[#141414] underline underline-offset-4 hover:text-[#0369A1]"
          >
            Full scoring rules →
          </Link>
        </div>

        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <li
              key={step.num}
              className="card-editorial-sm flex flex-col justify-between p-4"
            >
              <div>
                <span className="inline-block border border-[#141414] bg-[#141414] px-2 py-0.5 font-mono text-[11px] font-bold text-[#F4EFE4]">
                  {step.num}
                </span>
                <h3 className="font-editorial mt-2.5 text-base font-black text-[#141414]">
                  {step.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#575045]">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="grid gap-3 pt-1 sm:grid-cols-3">
          {VISITOR_ANSWERS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.q}
                className="border-2 border-[#141414]/25 bg-[#EBE4D5]/70 p-3.5 text-xs"
              >
                <p className="inline-flex items-center gap-1.5 font-bold text-[#141414]">
                  <Icon className="h-3.5 w-3.5 text-[#0369A1]" aria-hidden="true" />
                  <span>{item.q}</span>
                </p>
                <p className="mt-1 leading-relaxed text-[#3F3A31]">{item.a}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Discovery Grid + Community & Rankings Strip */}
      <Suspense
        fallback={
          <div className="grid gap-5 md:grid-cols-2">
            <div className="card-editorial h-72 animate-pulse bg-[#EBE4D5]" />
            <div className="card-editorial h-72 animate-pulse bg-[#EBE4D5]" />
          </div>
        }
      >
        <HomeBattlesSection />
      </Suspense>
    </div>
  );
}
