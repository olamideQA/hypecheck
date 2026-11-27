import Link from "next/link";
import { brandConfig } from "@/config/brand";

export function SiteFooter() {
  return (
    <footer className="pb-safe mt-auto border-t-2 border-[#141414] bg-[#EBE4D5] px-4 py-8 text-xs text-[#575045] sm:px-6">
      <div className="mx-auto flex max-w-4xl flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#141414]/25 pb-3 font-mono text-[11px] uppercase tracking-wider text-[#141414]">
          <span>{brandConfig.appName} • Print &amp; Digital Edition</span>
          <span>Server-Authoritative Verified Standings</span>
        </div>
        <p className="leading-relaxed text-[#3F3A31]">
          {brandConfig.independentDisclaimer}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#141414]/25 pt-4 font-mono text-xs font-semibold">
          <div className="flex flex-wrap items-center gap-5 text-[#141414]">
            <Link href="/rules" className="underline decoration-1 underline-offset-4 hover:text-[#0369A1]">
              Rules &amp; Scoring
            </Link>
            <Link href="/privacy" className="underline decoration-1 underline-offset-4 hover:text-[#0369A1]">
              Privacy
            </Link>
            <Link href="/report" className="underline decoration-1 underline-offset-4 hover:text-[#0369A1]">
              Report / Rights Notice
            </Link>
          </div>
          <a
            href={`mailto:${brandConfig.supportEmail}`}
            className="text-[#575045] underline decoration-1 underline-offset-4 hover:text-[#141414]"
          >
            {brandConfig.supportEmail}
          </a>
        </div>
      </div>
    </footer>
  );
}
