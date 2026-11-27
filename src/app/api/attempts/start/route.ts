import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuthenticatedUser } from "@/lib/auth";
import { mapRpcError } from "@/lib/quiz-errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AttemptState } from "@/types/domain";

const startAttemptSchema = z.object({
  battleId: z.string().uuid("Valid battleId is required."),
  sideId: z.string().uuid("Valid sideId is required."),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, "idempotencyKey must be at least 8 characters.")
    .max(128),
  referralCode: z.string().trim().max(64).optional(),
  challengedAttemptId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireAuthenticatedUser();
    const limit = checkRateLimit(
      `attempt-start:${ctx.userId}:${getClientIp(request)}`,
      20,
      60_000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many attempt requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body: unknown = await request.json();
    const parsed = startAttemptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid start payload." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("start_or_resume_attempt", {
      p_battle_id: parsed.data.battleId,
      p_side_id: parsed.data.sideId,
      p_idempotency_key: parsed.data.idempotencyKey,
      p_challenged_attempt_id: parsed.data.challengedAttemptId ?? null,
    });

    if (error) {
      const mapped = mapRpcError(error.message);
      return NextResponse.json(
        { error: mapped.message, code: mapped.code },
        { status: mapped.status }
      );
    }

    const attempt = data as AttemptState;

    if (parsed.data.referralCode && parsed.data.referralCode.length > 0) {
      try {
        const adminClient = createSupabaseAdminClient();
        await adminClient.from("analytics_events").insert({
          battle_id: parsed.data.battleId,
          attempt_id: attempt.attemptId,
          user_id: ctx.userId,
          referral_code: parsed.data.referralCode,
          event_type: "referred_start",
        });
      } catch {
        // Non-blocking telemetry failure must never break gameplay.
      }
    }

    return NextResponse.json({ attempt });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to start competitive attempt." },
      { status: 500 }
    );
  }
}
