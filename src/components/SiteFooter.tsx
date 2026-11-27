import Link from "next/link";
import { brandConfig } from "@/config/brand";

export function SiteFooter() {
  return (
    <footer className="pb-safe mt-auto border-t border-white/10 bg-[#090c12] px-4 py-8 text-xs text-slate-400">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <p className="leading-relaxed text-slate-300">
          {brandConfig.independentDisclaimer}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/rules" className="hover:text-white">
              Rules & Scoring
            </Link>
            <Link href="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link href="/report" className="hover:text-white">
              Report / Rights Notice
            </Link>
          </div>
          <a
            href={`mailto:${brandConfig.supportEmail}`}
            className="text-slate-400 hover:text-white"
          >
            {brandConfig.supportEmail}
          </a>
        </div>
      </div>
    </footer>
  );
}
