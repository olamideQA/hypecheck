import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AccountPanel } from "@/components/AccountPanel";
import { getCurrentAuthUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Account",
  description: "Manage your public display name and review your competitive history.",
};

interface AttemptHistoryRow {
  id: string;
  score: number;
  status: string;
  day_bucket: string;
  completed_at: string | null;
  battle_id: string;
  battles: { slug: string; title: string } | null;
  battle_sides: { name: string; accent_hex: string } | null;
}

async function AccountContent() {
  const ctx = await getCurrentAuthUser();
  if (!ctx) {
    redirect("/auth?next=/account");
  }

  const supabase = await createSupabaseServerClient();
  const { data: attempts } = await supabase
    .from("attempts")
    .select(
      "id, score, status, day_bucket, completed_at, battle_id, battles(slug, title), battle_sides(name, accent_hex)"
    )
    .eq("user_id", ctx.userId)
    .order("started_at", { ascending: false })
    .limit(20)
    .returns<AttemptHistoryRow[]>();

  const rows = attempts ?? [];

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Your Player Profile
        </h1>
        <p className="text-sm text-slate-300">
          Update your display name and review your verified competitive attempts.
        </p>
      </header>

      <AccountPanel profile={ctx.profile} email={ctx.email} />

      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#121722] p-5">
        <h2 className="text-base font-semibold text-white">
          Recent Competitive Attempts
        </h2>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-400">
            No competitive attempts recorded yet. Join a published battle to post
            your first score.
          </p>
        ) : (
          <ul className="divide-y divide-white/10">
            {rows.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-white">
                    {item.battles?.title ?? "Battle"}
                  </p>
                  <p className="text-xs text-slate-400">
                    Side: {item.battle_sides?.name ?? "Locked"} • {item.day_bucket} •{" "}
                    <span className="capitalize">{item.status.replace("_", " ")}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-base font-bold text-sky-400">
                    {item.score}/50
                  </span>
                  {item.status === "completed" && item.battles?.slug && (
                    <Link
                      href={`/b/${item.battles.slug}/result/${item.id}`}
                      className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10"
                    >
                      Result
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 w-full animate-pulse rounded-2xl bg-white/5" />
      }
    >
      <AccountContent />
    </Suspense>
  );
}
