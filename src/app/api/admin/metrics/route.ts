import { NextResponse } from "next/server";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    await requireAdminUser();
    const admin = createSupabaseAdminClient();

    const [{ data: events }, { data: attempts }, { data: auditLogs }] =
      await Promise.all([
        admin.from("analytics_events").select("battle_id, event_type, created_at"),
        admin.from("attempts").select("battle_id, status"),
        admin
          .from("admin_audit_log")
          .select("id, actor_id, action, target_table, target_id, metadata, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    const eventCounts: Record<string, number> = {};
    for (const ev of events ?? []) {
      eventCounts[ev.event_type] = (eventCounts[ev.event_type] ?? 0) + 1;
    }

    const totalAttempts = (attempts ?? []).length;
    const completedAttempts = (attempts ?? []).filter(
      (a) => a.status === "completed"
    ).length;

    return NextResponse.json({
      eventCounts,
      totalAttempts,
      completedAttempts,
      completionRate:
        totalAttempts > 0
          ? Number(((completedAttempts / totalAttempts) * 100).toFixed(1))
          : 0,
      auditLogs: auditLogs ?? [],
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load admin metrics." }, { status: 500 });
  }
}
