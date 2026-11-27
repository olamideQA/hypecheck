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
      <header className="space-y-1.5 border-b-2 border-[#141414] pb-4">
        <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#575045]">
          Competitor Record
        </p>
        <h1 className="font-editorial text-3xl font-black tracking-tight text-[#141414]">
          Your Player Profile
        </h1>
        <p className="text-sm text-[#3F3A31]">
          Update your display name and review your verified competitive attempts.
        </p>
      </header>

      <AccountPanel profile={ctx.profile} email={ctx.email} />

      <section className="card-editorial space-y-4 p-5 sm:p-6">
        <div className="flex items-center justify-between border-b-2 border-[#141414] pb-3">
          <h2 className="font-editorial text-xl font-bold text-[#141414]">
            Recent Competitive Attempts
          </h2>
          <span className="font-mono text-xs text-[#575045]">{rows.length} logged</span>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-[#575045]">
            No competitive attempts recorded yet. Join a published battle to post
            your first score.
          </p>
        ) : (
          <ul className="divide-y divide-[#141414]/20">
            {rows.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
              >
                <div>
                  <p className="font-bold text-[#141414]">
                    {item.battles?.title ?? "Battle"}
                  </p>
                  <p className="font-mono text-xs text-[#575045]">
                    Side: {item.battle_sides?.name ?? "Locked"} • {item.day_bucket} •{" "}
                    <span className="uppercase">{item.status.replace("_", " ")}</span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-base font-black text-[#141414] tabular-ledger">
                    {item.score}/50
                  </span>
                  {item.status === "completed" && item.battles?.slug && (
                    <Link
                      href={`/b/${item.battles.slug}/result/${item.id}`}
                      className="btn-editorial-sm bg-[#FFFDF8] px-3 py-1 font-mono text-xs font-bold uppercase text-[#141414] hover:bg-[#EBE4D5]"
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
        <div className="card-editorial h-64 w-full animate-pulse bg-[#EBE4D5]" />
      }
    >
      <AccountContent />
    </Suspense>
  );
}
