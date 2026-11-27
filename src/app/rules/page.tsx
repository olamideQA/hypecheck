import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";

export const metadata: Metadata = {
  title: "Rules & Proof System",
  description: "Official competition scoring, 1v1 callouts, Earn Your Mic takes, Proof Rankings, and community debate rules.",
};

export default function RulesPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2 border-b-2 border-[#141414] pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          Official Rulebook
        </p>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
          Competition Rules &amp; Verdict Proof System
        </h1>
        <p className="text-sm text-[#3F3A31]">
          Every debate on {brandConfig.appName} uses server-authoritative grading,
          anti-spam equal-weight averages, and transparent verdict stakes.
        </p>
      </header>

      <section className="card-editorial space-y-2.5 p-5 sm:p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Section 01
        </p>
        <h2 className="font-editorial text-xl font-bold text-[#141414]">Side Locking</h2>
        <p className="text-sm leading-relaxed text-[#3F3A31]">
          Before starting your first round in a debate, you pick one camp. Once your
          first round begins, your allegiance is permanently locked for that debate so
          fans cannot jump sides mid-battle.
        </p>
      </section>

      <section className="card-editorial space-y-3 p-5 sm:p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Section 02
        </p>
        <h2 className="font-editorial text-xl font-bold text-[#141414]">
          60-Second Proof Format &amp; Daily Limit
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-[#3F3A31]">
          <li>Each round consists of 5 multiple-choice questions (10 pts each, 50 max).</li>
          <li>
            Registered competitors may complete up to{" "}
            <strong className="text-[#141414]">3 rounds per debate per day</strong>{" "}
            (resetting daily in{" "}
            <code className="border border-[#141414]/25 bg-[#EBE4D5] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#141414]">
              {brandConfig.defaultLimitTimezone}
            </code>
            ).
          </li>
          <li>
            Community debates support a <strong className="text-[#141414]">Shared Fair Pool</strong> (both sides draw from the same question bank) to eliminate question rigging.
          </li>
        </ul>
      </section>

      <section className="card-editorial space-y-3 p-5 sm:p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Section 03
        </p>
        <h2 className="font-editorial text-xl font-bold text-[#141414]">
          Camp Verdict, 1v1 Callouts &amp; Earn Your Mic
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-[#3F3A31]">
          <li>
            <strong className="text-[#141414]">Equal-weight average:</strong> Every fan
            contributes their personal mean score equally to their camp average regardless
            of how many times they replay.
          </li>
          <li>
            <strong className="text-[#141414]">Official Verdict stakes:</strong> Live
            standings update from player #1. Official Verdict status unlocks once both
            camps hit the debate&apos;s stake threshold (30+ per side for Official
            Flagships; 5, 15, or 30 per side for Community Debates).
          </li>
          <li>
            <strong className="text-[#141414]">1v1 Callout Links:</strong> Any finished
            round generates a challenge link (<code className="font-mono">?vs=...</code>)
            for direct head-to-head comparison.
          </li>
          <li>
            <strong className="text-[#141414]">Earn Your Mic:</strong> Only competitors
            who finish at least 1 round in a debate can pin a 180-character take,
            permanently stamped with their verified average score.
          </li>
        </ul>
      </section>

      <section className="card-editorial space-y-3 p-5 sm:p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Section 04
        </p>
        <h2 className="font-editorial text-xl font-bold text-[#141414]">
          Global Proof Rankings &amp; Daily Streaks
        </h2>
        <p className="text-sm leading-relaxed text-[#3F3A31]">
          Global Proof Score rewards high accuracy across battles, boosted by winning
          1v1 callouts against distinct opponents, scoring Perfect 50s, and keeping a
          daily round streak alive. Low-accuracy volume spamming cannot climb the ledger.
        </p>
      </section>

      <section className="border-2 border-[#141414] bg-[#EBE4D5] p-4 font-mono text-xs leading-relaxed text-[#3F3A31]">
        {brandConfig.independentDisclaimer}
      </section>
    </article>
  );
}
