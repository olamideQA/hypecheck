import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAudit } from "@/lib/admin-audit";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const patchReportSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["reviewing", "resolved", "dismissed"]),
  resolutionNote: z.string().trim().min(3).max(500),
});

export async function GET() {
  try {
    await requireAdminUser();
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("reports")
      .select(
        "id, reporter_user_id, battle_id, question_id, target_user_id, reason, details, contact_email, status, resolution_note, created_at, resolved_at"
      )
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ reports: data ?? [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load reports." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const adminCtx = await requireAdminUser();
    const body: unknown = await request.json();
    const parsed = patchReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report update." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("reports")
      .update({
        status: parsed.data.status,
        resolution_note: parsed.data.resolutionNote,
        moderator_id: adminCtx.userId,
        resolved_at:
          parsed.data.status === "resolved" || parsed.data.status === "dismissed"
            ? new Date().toISOString()
            : null,
      })
      .eq("id", parsed.data.id)
      .select("id, status, resolution_note, resolved_at")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Report not found." },
        { status: 400 }
      );
    }

    await recordAdminAudit({
      actorId: adminCtx.userId,
      action: `report_${parsed.data.status}`,
      targetTable: "reports",
      targetId: parsed.data.id,
      metadata: { resolutionNote: parsed.data.resolutionNote },
    });

    return NextResponse.json({ report: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update report." }, { status: 500 });
  }
}
