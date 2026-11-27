import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";

export const metadata: Metadata = {
  title: "Rules & Scoring",
  description: "Official competition scoring, daily attempt limits, side locking, and winner rules.",
};

export default function RulesPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2 border-b border-white/10 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Competition Rules & Scoring
        </h1>
        <p className="text-sm text-slate-300">
          Every battle on {brandConfig.appName} uses server-authoritative scoring
          and transparent winner eligibility rules.
        </p>
      </header>

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#121722] p-5">
        <h2 className="text-base font-semibold text-white">1. Side Locking</h2>
        <p className="text-sm leading-relaxed text-slate-300">
          Before starting your first competitive attempt in a battle, you choose
          one side. Once your first competitive attempt begins, your side is
          permanently locked for that battle and cannot be switched.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#121722] p-5">
        <h2 className="text-base font-semibold text-white">
          2. Challenge Format & Daily Limit
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-300">
          <li>Each competitive attempt consists of 5 multiple-choice questions.</li>
          <li>Correct answers earn 10 points; incorrect answers earn 0 points.</li>
          <li>Maximum score per attempt is 50 points.</li>
          <li>
            Registered players may complete up to <strong>3 competitive attempts per battle per day</strong>{" "}
            (resetting daily in the battle&apos;s published timezone, default{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">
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

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#121722] p-5">
        <h2 className="text-base font-semibold text-white">
          3. Standings & Official Winner Calculation
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm text-slate-300">
          <li>
            <strong>Individual average:</strong> Your arithmetic mean score across
            all your completed competitive attempts in that battle (rounded to 2
            decimal places).
          </li>
          <li>
            <strong>Side average:</strong> The arithmetic mean of each eligible
            player&apos;s average score. Every eligible player has equal weight,
            regardless of how many attempts they played.
          </li>
          <li>
            <strong>Minimum participation:</strong> An official side winner is
            declared only when <strong>each side has at least 30 eligible players</strong>.
            Below that threshold, standings display <em>Insufficient participation</em>.
          </li>
          <li>
            <strong>Draw rule:</strong> If both sides reach 30+ eligible players and
            have identical side averages at 2-decimal precision, the battle is a draw.
          </li>
          <li>
            <strong>Eligibility:</strong> Active registered players with at least 1
            completed competitive attempt. Admin and test accounts are excluded.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-4 text-sm text-sky-100">
        {brandConfig.independentDisclaimer}
      </section>
    </article>
  );
}
