"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, PlusCircle, Users } from "lucide-react";
import { getContrastInk, splitEditorialVsTitle } from "@/lib/color-contrast";
import { formatScoreAverage } from "@/lib/standings-math";
import type { Battle, BattleStandings } from "@/types/domain";

export interface BattleDiscoveryItem {
  battle: Battle;
  standings: BattleStandings;
}

interface HomeIssuesCatalogProps {
  items: BattleDiscoveryItem[];
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
  emptyMessage?: string;
  hideTopBorder?: boolean;
}

export function HomeIssuesCatalog({
  items,
  eyebrow = "Featured Verdict Arena",
  heading = "Choose a Live Rivalry",
  subtitle = "Competitions are open immediately — post your 60s score receipt to swing live standings.",
  emptyMessage = "No live rivalries match this category yet.",
  hideTopBorder = false,
}: HomeIssuesCatalogProps) {
  const categories = Array.from(new Set(items.map((item) => item.battle.category)));
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const visible =
    selectedCategory === "all"
      ? items
      : items.filter((item) => item.battle.category === selectedCategory);

  return (
    <section
      aria-labelledby="discovery-heading"
      className={`space-y-5 ${hideTopBorder ? "" : "border-t-2 border-[#141414] pt-7"}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#0369A1]">
            {eyebrow}
          </p>
          <h2
            id="discovery-heading"
            className="font-editorial text-2xl font-black text-[#141414] sm:text-3xl"
          >
            {heading}
          </h2>
          <p className="mt-1 text-xs text-[#575045] sm:text-sm">{subtitle}</p>
        </div>

        {items.length > 0 && (
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter competitions by category"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`border-2 border-[#141414] px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition ${
                selectedCategory === "all"
                  ? "bg-[#141414] text-[#F4EFE4]"
                  : "bg-[#FFFDF8] text-[#141414] hover:bg-[#EBE4D5]"
              }`}
            >
              All ({items.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`border-2 border-[#141414] px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition ${
                  selectedCategory === cat
                    ? "bg-[#141414] text-[#F4EFE4]"
                    : "bg-[#FFFDF8] text-[#141414] hover:bg-[#EBE4D5]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="card-editorial space-y-4 p-7 text-center">
          <p className="text-sm text-[#3F3A31]">{emptyMessage}</p>
          <Link
            href="/create"
            className="btn-editorial-sm inline-flex min-h-[44px] items-center gap-2 bg-[#141414] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#F4EFE4] hover:bg-[#0369A1]"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>Launch This Debate</span>
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visible.map(({ battle, standings }, idx) => {
            const parts = splitEditorialVsTitle(battle.title);
            const totalFans = standings.sides.reduce(
              (sum, s) => sum + s.eligiblePlayers,
              0
            );
            const s1 = standings.sides[0];
            const s2 = standings.sides[1];
            const leader =
              totalFans > 0 && s1 && s2
                ? s1.sideAverage > s2.sideAverage
                  ? s1
                  : s2.sideAverage > s1.sideAverage
                    ? s2
                    : null
                : null;

            return (
              <article
                key={battle.id}
                className="card-editorial flex flex-col justify-between gap-4 p-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141414]/20 pb-2.5 font-mono text-[11px] font-bold uppercase">
                    <div className="flex items-center gap-2">
                      <span className="border border-[#141414] bg-[#F4EFE4] px-2 py-0.5 text-[#0369A1]">
                        {battle.category}
                      </span>
                      <span className="text-[#575045]">
                        NO. {String(idx + 1).padStart(2, "0")}
                      </span>
                      {battle.questionScope === "shared" && (
                        <span className="border border-[#141414]/40 bg-[#DCFCE7] px-1.5 py-0.5 text-[9px] text-[#15803D]">
                          Shared Pool
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 border border-[#141414] px-2 py-0.5 text-[10px] ${
                        standings.isOfficial
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : leader
                            ? "bg-[#FEF3C7] text-[#92400E]"
                            : "bg-[#EBE4D5] text-[#575045]"
                      }`}
                    >
                      <Users className="h-3 w-3" aria-hidden="true" />
                      {totalFans} active •{" "}
                      {standings.isOfficial
                        ? "Settled"
                        : leader
                          ? `${leader.badgeLabel} Leads`
                          : "Unproven"}
                    </span>
                  </div>

                  <h3 className="font-editorial text-2xl font-black tracking-tight text-[#141414]">
                    {parts.hasVs ? (
                      <>
                        {parts.left}{" "}
                        <span className="font-normal italic text-[#575045]">vs.</span>{" "}
                        {parts.right}
                      </>
                    ) : (
                      battle.title
                    )}
                  </h3>

                  <p className="text-xs leading-relaxed text-[#3F3A31]">
                    {battle.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {standings.sides.map((side) => (
                      <div
                        key={side.sideId}
                        className="border border-[#141414]/25 bg-[#F4EFE4]/65 px-3 py-2"
                        style={{ borderLeftWidth: "4px", borderLeftColor: side.accentHex }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="border border-[#141414] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                            style={{
                              backgroundColor: side.accentHex,
                              color: getContrastInk(side.accentHex),
                            }}
                          >
                            {side.badgeLabel}
                          </span>
                          <span className="font-mono text-[10px] text-[#575045]">
                            {side.eligiblePlayers}/{standings.minEligiblePerSide}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs font-extrabold text-[#141414]">
                          {side.name}
                        </p>
                        <p className="font-mono text-base font-black text-[#141414] tabular-ledger">
                          {formatScoreAverage(side.sideAverage)}
                          <span className="text-[10px] font-normal text-[#575045]">
                            {" "}
                            avg
                          </span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <Link
                  href={`/b/${battle.slug}`}
                  className="btn-editorial-sm inline-flex min-h-[46px] w-full items-center justify-center gap-2 bg-[#141414] px-4 font-mono text-xs font-bold uppercase tracking-widest text-[#F4EFE4] hover:bg-[#0369A1]"
                >
                  <span>Prove Your Camp</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
