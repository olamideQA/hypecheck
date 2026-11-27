import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";

export const metadata: Metadata = {
  title: "Rules & Scoring",
  description: "Official competition scoring, daily attempt limits, side locking, and winner rules.",
};

export default function RulesPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2 border-b-2 border-[#141414] pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          Official Rulebook
        </p>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
          Competition Rules &amp; Scoring
        </h1>
        <p className="text-sm text-[#3F3A31]">
          Every battle on {brandConfig.appName} uses server-authoritative scoring
          and transparent winner eligibility rules across every category.
        </p>
      </header>

      <section className="card-editorial space-y-2.5 p-5 sm:p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Section 01
        </p>
        <h2 className="font-editorial text-xl font-bold text-[#141414]">Side Locking</h2>
        <p className="text-sm leading-relaxed text-[#3F3A31]">
          Before starting your first competitive attempt in a battle, you choose
          one side. Once your first competitive attempt begins, your allegiance is
          permanently locked for that battle and cannot be switched.
        </p>
      </section>

      <section className="card-editorial space-y-3 p-5 sm:p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Section 02
        </p>
        <h2 className="font-editorial text-xl font-bold text-[#141414]">
          Challenge Format &amp; Daily Limit
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-[#3F3A31]">
          <li>Each competitive attempt consists of 5 multiple-choice questions.</li>
          <li>Correct answers earn 10 points; incorrect answers earn 0 points.</li>
          <li>Maximum score per attempt is 50 points.</li>
          <li>
            Registered players may complete up to{" "}
            <strong className="text-[#141414]">3 competitive attempts per battle per day</strong>{" "}
            (resetting daily in the battle&apos;s published timezone, default{" "}
            <code className="border border-[#141414]/25 bg-[#EBE4D5] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#141414]">
              {brandConfig.defaultLimitTimezone}
            </code>
            ).
          </li>
          <li>
            Refreshing or replaying requests resumes your active attempt and never
            awards duplicate points.
          </li>
        </ul>
      </section>

      <section className="card-editorial space-y-3 p-5 sm:p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0369A1]">
          Section 03
        </p>
        <h2 className="font-editorial text-xl font-bold text-[#141414]">
          Standings &amp; Official Winner Calculation
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-[#3F3A31]">
          <li>
            <strong className="text-[#141414]">Individual average:</strong> Your
            arithmetic mean score across all your completed competitive attempts in that
            battle (rounded to 2 decimal places).
          </li>
          <li>
            <strong className="text-[#141414]">Side average:</strong> The arithmetic
            mean of each eligible player&apos;s average score. Every eligible player has
            equal weight, regardless of how many attempts they played.
          </li>
          <li>
            <strong className="text-[#141414]">Minimum participation:</strong> An
            official side winner is declared only when{" "}
            <strong className="text-[#141414]">
              each side has at least 30 eligible players
            </strong>
            . Below that threshold, standings display <em>Insufficient participation</em>.
          </li>
          <li>
            <strong className="text-[#141414]">Draw rule:</strong> If both sides reach
            30+ eligible players and have identical side averages at 2-decimal precision,
            the battle is a draw.
          </li>
          <li>
            <strong className="text-[#141414]">Eligibility:</strong> Active registered
            players with at least 1 completed competitive attempt. Admin and test accounts
            are excluded.
          </li>
        </ul>
      </section>

      <section className="border-2 border-[#141414] bg-[#EBE4D5] p-4 font-mono text-xs leading-relaxed text-[#3F3A31]">
        {brandConfig.independentDisclaimer}
      </section>
    </article>
  );
}
