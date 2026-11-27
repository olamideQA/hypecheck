import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreateDebateBuilder } from "@/components/CreateDebateBuilder";
import { brandConfig } from "@/config/brand";
import { getCurrentAuthUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Start a Debate",
  description: `Launch a custom argument or fan rivalry on ${brandConfig.appName} with instant shareable proof links.`,
};

async function CreateDebateContent() {
  const ctx = await getCurrentAuthUser();
  if (!ctx) {
    redirect("/auth?next=/create");
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b-2 border-[#141414] pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          <span className="border border-[#141414] bg-[#E0F2FE] px-2.5 py-0.5 text-[#0369A1]">
            Community Builder
          </span>
          <span>Live Immediately Upon Publish</span>
        </div>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414] sm:text-5xl">
          Start a New Debate
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#3F3A31]">
          Turn any online argument into an official 60-second knowledge test. Use a{" "}
          <strong>Shared Fair Pool (8+ Qs)</strong> so neither side can claim bias, set
          your stake threshold, and drop the link straight into X or WhatsApp.
        </p>
      </header>

      <CreateDebateBuilder />
    </div>
  );
}

export default function CreateDebatePage() {
  return (
    <Suspense
      fallback={<div className="card-editorial h-96 animate-pulse bg-[#EBE4D5]" />}
    >
      <CreateDebateContent />
    </Suspense>
  );
}
