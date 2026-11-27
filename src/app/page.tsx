import Link from "next/link";
import { Suspense } from "react";
import {
  CheckCircle2,
  Share2,
  ShieldCheck,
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
  getPublishedBattles,
} from "@/lib/battle-queries";

const HOW_IT_WORKS_STEPS = [
  {
    num: "01",
    title: "Choose a rivalry",
    detail: "Pick any open battle across Football, Music, or Pop Culture.",
  },
  {
    num: "02",
    title: "Pick your side",
    detail: "Commit your camp allegiance before your first competitive run.",
  },
  {
    num: "03",
    title: "Answer 5 questions",
    detail: "Earn 10 points per verified correct answer (50 points max).",
  },
  {
    num: "04",
    title: "Compare camp scores",
    detail: "Your score updates live standings against the rival fanbase immediately.",
  },
  {
    num: "05",
    title: "Share & climb ranks",
    detail: "Post your verified result card, challenge friends, and climb top 50.",
  },
] as const;

const VISITOR_ANSWERS = [
  {
    q: "What am I competing for?",
    a: "Individual leaderboard rank, bragging rights, and your camp's verified win.",
    icon: Trophy,
  },
  {
    q: "Can I challenge friends?",
    a: "Yes — every battle & score page gives an instant invite link to pull friends in.",
    icon: Share2,
  },
  {
    q: "When do my points count?",
    a: "Right away. Live standings update from player #1; 30+ fans/side locks Official status.",
    icon: Users,
  },
] as const;

async function HomeBattlesSection() {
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

  if (battles.length === 0) {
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

  const standingsList = await Promise.all(
    battles.map((b) => getBattleStandingsServer(b.id))
  );

  const items: BattleDiscoveryItem[] = battles.map((battle, idx) => ({
    battle,
    standings: standingsList[idx]!,
  }));

  return <HomeIssuesCatalog items={items} />;
}

export default function HomePage() {
  return (
    <div className="space-y-8">
      {/* Opening Hero */}
      <header className="space-y-4 border-b-2 border-[#141414] pb-6 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#575045]">
          <span>Sports • Music • Pop Culture Trivia</span>
          <span className="border border-[#141414] bg-[#FFFDF8] px-2.5 py-0.5 text-[#15803D]">
            Live Now • Free To Enter
          </span>
        </div>

        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-5xl">
          Pick a side. Prove your knowledge.
        </h1>

        <p className="max-w-2xl text-sm leading-relaxed text-[#3F3A31] sm:text-base">
          {brandConfig.appName} turns cultural rivalries into head-to-head 5-question
          competitions where your knowledge—not spam voting—decides which camp owns the
          debate.
        </p>

        <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs font-medium text-[#3F3A31]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#0369A1]" aria-hidden="true" />
            5 questions • 50 pts max
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
            Server-verified scores
          </span>
          <Link
            href="#discovery-heading"
            className="btn-editorial-sm inline-flex min-h-[40px] items-center bg-[#141414] px-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
          >
            Jump to Live Battles ↓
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
              How {brandConfig.appName} Works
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

        {/* Direct Visitor Answers */}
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

      {/* Competition Discovery Section */}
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
