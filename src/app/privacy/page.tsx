import type { Metadata } from "next";
import { brandConfig } from "@/config/brand";

export const metadata: Metadata = {
  title: "Privacy Notice",
  description: "Data collection, authentication cookies, and retention notice.",
};

export default function PrivacyPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2 border-b-2 border-[#141414] pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          Transparency &amp; Data
        </p>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
          Privacy Notice
        </h1>
        <p className="text-sm text-[#3F3A31]">
          {brandConfig.appName} collects only the minimum data needed to operate
          fair trivia competitions.
        </p>
      </header>

      <section className="card-editorial space-y-3 p-5 sm:p-6 text-sm leading-relaxed text-[#3F3A31]">
        <h2 className="font-editorial text-xl font-bold text-[#141414]">What We Store</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-[#141414]">Account data:</strong> Your email
            address for authentication (kept private and never displayed on public
            leaderboards) and your chosen public display name.
          </li>
          <li>
            <strong className="text-[#141414]">Competition records:</strong> Locked
            battle side, attempt timestamps, answers submitted, and scores to enforce
            daily limits and compute standings.
          </li>
          <li>
            <strong className="text-[#141414]">First-party gameplay events:</strong>{" "}
            Battle visits, challenge starts, completions, and share referral codes—without
            third-party ad trackers.
          </li>
        </ul>
      </section>

      <section className="card-editorial space-y-3 p-5 sm:p-6 text-sm leading-relaxed text-[#3F3A31]">
        <h2 className="font-editorial text-xl font-bold text-[#141414]">
          Cookies &amp; Account Deletion
        </h2>
        <p>
          Essential session cookies are used strictly to keep you signed in securely
          across requests. To request account deletion or ask privacy questions,
          contact{" "}
          <a
            href={`mailto:${brandConfig.supportEmail}`}
            className="font-semibold text-[#0369A1] underline"
          >
            {brandConfig.supportEmail}
          </a>
          .
        </p>
      </section>
    </article>
  );
}
