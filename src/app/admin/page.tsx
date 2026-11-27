import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminConsole } from "@/components/AdminConsole";
import { getCurrentAuthUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Admin Console",
  description: "Manage battles, editorial question reviews, moderation reports, and metrics.",
};

async function AdminGate() {
  const ctx = await getCurrentAuthUser();
  if (!ctx) {
    redirect("/auth?next=/admin");
  }

  if (ctx.profile.role !== "admin" || ctx.profile.status !== "active") {
    return (
      <div className="card-editorial border-[#B91C1C] bg-[#FEE2E2] p-6 text-sm text-[#7F1D1D]">
        <h1 className="font-editorial text-xl font-black">
          403 — Administrator Access Required
        </h1>
        <p className="mt-1">
          Your account does not have active administrator permissions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5 border-b-2 border-[#141414] pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          Editorial Newsroom
        </p>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
          Editorial &amp; Competition Admin
        </h1>
        <p className="text-sm text-[#3F3A31]">
          Review questions, enforce publication thresholds, moderate reports, and inspect
          competition metrics.
        </p>
      </header>
      <AdminConsole />
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="card-editorial h-72 w-full animate-pulse bg-[#EBE4D5]" />
      }
    >
      <AdminGate />
    </Suspense>
  );
}
