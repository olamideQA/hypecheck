import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAudit } from "@/lib/admin-audit";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const patchBattleSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(10).optional(),
  rulesSummary: z.string().trim().min(10).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  battleTier: z.enum(["flagship", "community"]).optional(),
  visibility: z.enum(["public", "unlisted"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminCtx = await requireAdminUser();
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid battle ID." }, { status: 400 });
    }

    const body: unknown = await request.json();
    const parsed = patchBattleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.title !== undefined) updates.title = parsed.data.title;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description;
    if (parsed.data.rulesSummary !== undefined) updates.rules_summary = parsed.data.rulesSummary;
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.battleTier !== undefined) updates.battle_tier = parsed.data.battleTier;
    if (parsed.data.visibility !== undefined) updates.visibility = parsed.data.visibility;

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("battles")
      .update(updates)
      .eq("id", id)
      .select("id, slug, title, status, published_at")
      .single();

    if (error) {
      if (error.message.includes("BATTLE_PUBLISH_REQUIRES_40_QUESTIONS_PER_SIDE")) {
        return NextResponse.json(
          {
            error:
              "Cannot publish battle: each side requires at least 40 questions with review status 'published'.",
            code: "BATTLE_PUBLISH_REQUIRES_40_QUESTIONS_PER_SIDE",
          },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await recordAdminAudit({
      actorId: adminCtx.userId,
      action: parsed.data.status ? `battle_status_${parsed.data.status}` : "update_battle",
      targetTable: "battles",
      targetId: id,
      metadata: updates,
    });

    return NextResponse.json({ battle: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update battle." }, { status: 500 });
  }
}
