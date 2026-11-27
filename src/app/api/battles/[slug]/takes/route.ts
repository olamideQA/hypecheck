import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuthenticatedUser } from "@/lib/auth";
import { mapRpcError } from "@/lib/quiz-errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { BattleTake } from "@/types/domain";

const submitTakeSchema = z.object({
  battleId: z.string().uuid("Valid battleId is required."),
  body: z
    .string()
    .trim()
    .min(3, "Take must be at least 3 characters.")
    .max(180, "Keep your take punchy (180 characters max)."),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireAuthenticatedUser();
    const limit = checkRateLimit(
      `take-submit:${ctx.userId}:${getClientIp(request)}`,
      12,
      60_000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many take updates. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body: unknown = await request.json();
    const parsed = submitTakeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid take payload." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("submit_battle_take", {
      p_battle_id: parsed.data.battleId,
      p_body: parsed.data.body,
    });

    if (error) {
      const mapped = mapRpcError(error.message);
      return NextResponse.json(
        { error: mapped.message, code: mapped.code },
        { status: mapped.status }
      );
    }

    const { data: takesData } = await supabase.rpc("get_battle_takes", {
      p_battle_id: parsed.data.battleId,
      p_limit: 30,
    });

    return NextResponse.json({
      takes: (Array.isArray(takesData) ? takesData : []) as BattleTake[],
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to publish battle take." },
      { status: 500 }
    );
  }
}
