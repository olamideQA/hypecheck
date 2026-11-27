import type { Metadata } from "next";
import { ReportForm } from "@/components/ReportForm";
import { brandConfig } from "@/config/brand";

export const metadata: Metadata = {
  title: "Report Content or Rights Notice",
  description: "Flag inaccurate questions, abusive profiles, or rights-holder takedown requests.",
};

export default function ReportPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-white/10 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Report Content or Rights Notice
        </h1>
        <p className="text-sm text-slate-300">
          Found an inaccurate question, abusive display name, or media rights issue?
          Send a direct report or email{" "}
          <a
            href={`mailto:${brandConfig.supportEmail}`}
            className="text-sky-400 underline"
          >
            {brandConfig.supportEmail}
          </a>
          .
        </p>
      </header>

      <ReportForm />
    </div>
  );
}
