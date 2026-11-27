import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAudit } from "@/lib/admin-audit";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { displayNameSchema } from "@/lib/validation";

const moderateUserSchema = z.object({
  status: z.enum(["active", "banned"]).optional(),
  displayName: displayNameSchema.optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminCtx = await requireAdminUser();
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
    }

    const body: unknown = await request.json();
    const parsed = moderateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid moderation input." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.displayName !== undefined) updates.display_name = parsed.data.displayName;

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .update(updates)
      .eq("id", id)
      .select("id, display_name, status")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message ?? "User not found." }, { status: 400 });
    }

    await recordAdminAudit({
      actorId: adminCtx.userId,
      action: "moderate_user_profile",
      targetTable: "profiles",
      targetId: id,
      metadata: updates,
    });

    return NextResponse.json({ profile: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to moderate user." }, { status: 500 });
  }
}
