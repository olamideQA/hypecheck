import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuthenticatedUser } from "@/lib/auth";
import { mapRpcError } from "@/lib/quiz-errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SubmitAnswerResult } from "@/types/domain";

const uuidParamSchema = z.string().uuid();
const submitAnswerSchema = z.object({
  questionOrder: z.number().int().min(1).max(5),
  selectedOption: z.number().int().min(0).max(3),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthenticatedUser();
    const limit = checkRateLimit(
      `attempt-answer:${ctx.userId}:${getClientIp(request)}`,
      60,
      60_000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many answer submissions. Slow down slightly." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const { id } = await context.params;
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid attempt ID." }, { status: 400 });
    }

    const body: unknown = await request.json();
    const parsedBody = submitAnswerSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid answer submission." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("submit_attempt_answer", {
      p_attempt_id: parsedId.data,
      p_question_order: parsedBody.data.questionOrder,
      p_selected_option: parsedBody.data.selectedOption,
    });

    if (error) {
      const mapped = mapRpcError(error.message);
      return NextResponse.json(
        { error: mapped.message, code: mapped.code },
        { status: mapped.status }
      );
    }

    return NextResponse.json({ result: data as SubmitAnswerResult });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to submit answer." },
      { status: 500 }
    );
  }
}
