"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { Battle } from "@/types/domain";

export function HomeIssuesCatalog({ battles }: { battles: Battle[] }) {
  const categories = Array.from(new Set(battles.map((b) => b.category)));
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const visible =
    selectedCategory === "all"
      ? battles
      : battles.filter((b) => b.category === selectedCategory);

  return (
    <section className="space-y-4 border-t-2 border-[#141414] pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-editorial text-2xl font-black text-[#141414]">
            All Live Battles
          </h3>
          <p className="font-mono text-xs text-[#575045]">
            Browse active rivalries across categories
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter battles by category">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`border-2 border-[#141414] px-3 py-1 font-mono text-[11px] font-bold uppercase transition ${
              selectedCategory === "all"
                ? "bg-[#141414] text-[#F4EFE4]"
                : "bg-[#FFFDF8] text-[#141414] hover:bg-[#EBE4D5]"
            }`}
          >
            All ({battles.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`border-2 border-[#141414] px-3 py-1 font-mono text-[11px] font-bold uppercase transition ${
                selectedCategory === cat
                  ? "bg-[#141414] text-[#F4EFE4]"
                  : "bg-[#FFFDF8] text-[#141414] hover:bg-[#EBE4D5]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {visible.map((b, idx) => (
          <Link
            key={b.id}
            href={`/b/${b.slug}`}
            className="card-editorial-sm group flex flex-col justify-between gap-3 p-5 transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase text-[#575045]">
                <span className="border border-[#141414] bg-[#F4EFE4] px-2 py-0.5 text-[#0369A1]">
                  {b.category}
                </span>
                <span>NO. {String(idx + 1).padStart(2, "0")}</span>
              </div>
              <p className="font-editorial text-2xl font-black text-[#141414] group-hover:text-[#0369A1]">
                {b.title}
              </p>
              <p className="text-xs leading-relaxed text-[#3F3A31]">
                {b.description}
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-[#141414]/20 pt-3 font-mono text-[11px] font-bold uppercase text-[#141414]">
              <span>
                {b.sides[0].name} vs {b.sides[1].name}
              </span>
              <span className="inline-flex items-center gap-1 text-[#0369A1]">
                Enter <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
