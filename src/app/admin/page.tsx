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
      <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-6 text-sm text-red-100">
        <h1 className="text-lg font-bold">403 — Administrator Access Required</h1>
        <p className="mt-1 text-red-200/80">
          Your account does not have active administrator permissions.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Editorial & Competition Admin
        </h1>
        <p className="text-sm text-slate-300">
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
      fallback={<div className="h-72 w-full animate-pulse rounded-2xl bg-white/5" />}
    >
      <AdminGate />
    </Suspense>
  );
}
