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
      <header className="space-y-2 border-b-2 border-[#141414] pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          Editorial Desk &amp; Moderation
        </p>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
          Report Content or Rights Notice
        </h1>
        <p className="text-sm text-[#3F3A31]">
          Found an inaccurate question, abusive display name, or media rights issue?
          Send a direct report or email{" "}
          <a
            href={`mailto:${brandConfig.supportEmail}`}
            className="font-semibold text-[#0369A1] underline"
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
