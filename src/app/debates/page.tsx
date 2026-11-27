import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PlusCircle } from "lucide-react";
import {
  HomeIssuesCatalog,
  type BattleDiscoveryItem,
} from "@/components/HomeIssuesBrowser";
import { brandConfig } from "@/config/brand";
import {
  getBattleStandingsServer,
  getPublishedBattles,
} from "@/lib/battle-queries";

export const metadata: Metadata = {
  title: "Community Debates",
  description: `User-launched arguments, fan rivalries, and live community showdowns on ${brandConfig.appName}.`,
};

async function CommunityDebatesContent() {
  const { configured, battles } = await getPublishedBattles({ tier: "community" });

  if (!configured) {
    return (
      <section className="card-editorial p-6 text-sm text-[#3F3A31]">
        Database environment not configured.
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
    <HomeIssuesCatalog
      items={items}
      eyebrow="User-Created Arena"
      heading="Live Community Debates"
      subtitle="Arguments created by members across every topic. Pick a side, prove what you know, or launch your own."
      emptyMessage="No public community debates yet. Be the first to launch an argument and drop the link!"
      hideTopBorder
    />
  );
}

export default function CommunityDebatesPage() {
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#141414] pb-5">
        <div className="space-y-2">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0369A1]">
            Open Arena • Fan-Created Debates
          </p>
          <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-5xl">
            Community Debates
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-[#3F3A31]">
            Dedicated home for debates launched by the community — keeping featured
            editorial rivalries clean while letting any fanbase settle the banter.
          </p>
        </div>

        <Link
          href="/create"
          className="btn-editorial inline-flex min-h-[46px] items-center gap-2 bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
        >
          <PlusCircle className="h-4 w-4" aria-hidden="true" />
          <span>Start a Debate</span>
        </Link>
      </header>

      <Suspense
        fallback={
          <div className="grid gap-5 md:grid-cols-2">
            <div className="card-editorial h-72 animate-pulse bg-[#EBE4D5]" />
            <div className="card-editorial h-72 animate-pulse bg-[#EBE4D5]" />
          </div>
        }
      >
        <CommunityDebatesContent />
      </Suspense>
    </div>
  );
}
