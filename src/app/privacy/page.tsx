import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description: "Data collection, authentication cookies, and retention notice.",
};

export default function PrivacyPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2 border-b border-white/10 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Privacy Notice
        </h1>
        <p className="text-sm text-slate-300">
          {brandConfig.appName} collects only the minimum data needed to operate
          fair trivia competitions.
        </p>
      </header>

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#121722] p-5 text-sm leading-relaxed text-slate-300">
        <h2 className="text-base font-semibold text-white">What We Store</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Account data:</strong> Your email address for authentication
            (kept private and never displayed on public leaderboards) and your chosen
            public display name.
          </li>
          <li>
            <strong>Competition records:</strong> Locked battle side, attempt
            timestamps, answers submitted, and scores to enforce daily limits and
            compute standings.
          </li>
          <li>
            <strong>First-party gameplay events:</strong> Battle visits, challenge
            starts, completions, and share referral codes—without third-party ad
            trackers.
          </li>
        </ul>
      </section>

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#121722] p-5 text-sm leading-relaxed text-slate-300">
        <h2 className="text-base font-semibold text-white">
          Cookies & Account Deletion
        </h2>
        <p>
          Essential session cookies are used strictly to keep you signed in securely
          across requests. To request account deletion or ask privacy questions,
          contact{" "}
          <a
            href={`mailto:${brandConfig.supportEmail}`}
            className="font-medium text-sky-400 underline"
          >
            {brandConfig.supportEmail}
          </a>
          .
        </p>
      </section>
    </article>
  );
}
