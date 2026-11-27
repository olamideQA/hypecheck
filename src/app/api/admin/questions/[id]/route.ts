import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAudit } from "@/lib/admin-audit";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const patchQuestionSchema = z.object({
  prompt: z.string().trim().min(10).max(320).optional(),
  options: z
    .tuple([
      z.string().trim().min(1).max(160),
      z.string().trim().min(1).max(160),
      z.string().trim().min(1).max(160),
      z.string().trim().min(1).max(160),
    ])
    .optional(),
  correctOption: z.number().int().min(0).max(3).optional(),
  explanation: z.string().trim().min(8).max(400).optional(),
  sourceReference: z.string().trim().min(3).max(180).optional(),
  reviewStatus: z
    .enum(["draft", "pending_review", "approved", "published", "rejected", "retired"])
    .optional(),
  retiredReason: z.string().trim().max(300).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const adminCtx = await requireAdminUser();
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid question ID." }, { status: 400 });
    }

    const body: unknown = await request.json();
    const parsed = patchQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid question update." },
        { status: 400 }
      );
    }

    if (
      parsed.data.reviewStatus === "retired" &&
      (!parsed.data.retiredReason || parsed.data.retiredReason.trim().length < 3)
    ) {
      return NextResponse.json(
        { error: "Please provide a reason when retiring a question." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.prompt !== undefined) updates.prompt = parsed.data.prompt;
    if (parsed.data.options !== undefined) updates.options = parsed.data.options;
    if (parsed.data.correctOption !== undefined) updates.correct_option = parsed.data.correctOption;
    if (parsed.data.explanation !== undefined) updates.explanation = parsed.data.explanation;
    if (parsed.data.sourceReference !== undefined) {
      updates.source_reference = parsed.data.sourceReference;
    }
    if (parsed.data.reviewStatus !== undefined) {
      updates.review_status = parsed.data.reviewStatus;
      updates.reviewed_by = adminCtx.userId;
      updates.reviewed_at = new Date().toISOString();
    }
    if (parsed.data.retiredReason !== undefined) {
      updates.retired_reason = parsed.data.retiredReason;
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("questions")
      .update(updates)
      .eq("id", id)
      .select("id, review_status, retired_reason, reviewed_at")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message ?? "Question not found." },
        { status: 400 }
      );
    }

    await recordAdminAudit({
      actorId: adminCtx.userId,
      action: parsed.data.reviewStatus
        ? `question_status_${parsed.data.reviewStatus}`
        : "update_question",
      targetTable: "questions",
      targetId: id,
      metadata: updates,
    });

    return NextResponse.json({ question: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update question." }, { status: 500 });
  }
}
