import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAudit } from "@/lib/admin-audit";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { questionInputSchema } from "@/lib/question-schema";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const createQuestionsSchema = z.object({
  battleId: z.string().uuid(),
  sideId: z.string().uuid(),
  questions: z.array(questionInputSchema).min(1).max(200),
});

export async function GET(request: Request) {
  try {
    await requireAdminUser();
    const url = new URL(request.url);
    const battleId = url.searchParams.get("battleId");
    const status = url.searchParams.get("status");

    const admin = createSupabaseAdminClient();
    let query = admin
      .from("questions")
      .select(
        "id, battle_id, side_id, prompt, options, correct_option, explanation, source_reference, tags, review_status, retired_reason, reviewed_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(200);

    if (battleId && z.string().uuid().safeParse(battleId).success) {
      query = query.eq("battle_id", battleId);
    }
    if (status) {
      query = query.eq("review_status", status);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    const questions = (data ?? []).map((row) => ({
      id: row.id,
      battleId: row.battle_id,
      sideId: row.side_id,
      prompt: row.prompt,
      options: row.options,
      correctOption: row.correct_option,
      explanation: row.explanation,
      sourceReference: row.source_reference,
      tags: row.tags,
      reviewStatus: row.review_status,
      retiredReason: row.retired_reason,
      reviewedAt: row.reviewed_at,
      createdAt: row.created_at,
    }));
    return NextResponse.json({ questions });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load questions." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const adminCtx = await requireAdminUser();
    const body: unknown = await request.json();
    const parsed = createQuestionsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid question payload." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const rows = parsed.data.questions.map((q) => ({
      battle_id: parsed.data.battleId,
      side_id: parsed.data.sideId,
      prompt: q.prompt,
      options: q.options,
      correct_option: q.correctOption,
      explanation: q.explanation,
      source_reference: q.sourceReference,
      tags: q.tags,
      review_status: q.reviewStatus,
      reviewed_by:
        q.reviewStatus === "approved" || q.reviewStatus === "published"
          ? adminCtx.userId
          : null,
      reviewed_at:
        q.reviewStatus === "approved" || q.reviewStatus === "published"
          ? new Date().toISOString()
          : null,
    }));

    const { data, error } = await admin
      .from("questions")
      .insert(rows)
      .select("id, review_status");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await recordAdminAudit({
      actorId: adminCtx.userId,
      action: rows.length > 1 ? "bulk_import_questions" : "create_question",
      targetTable: "questions",
      targetId: parsed.data.battleId,
      metadata: { sideId: parsed.data.sideId, insertedCount: data?.length ?? 0 },
    });

    return NextResponse.json({ inserted: data?.length ?? 0 }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save questions." }, { status: 500 });
  }
}
