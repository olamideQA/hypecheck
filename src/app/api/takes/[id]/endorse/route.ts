import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuthenticatedUser } from "@/lib/auth";
import { mapRpcError } from "@/lib/quiz-errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAuthenticatedUser();
    const limit = checkRateLimit(
      `take-endorse:${ctx.userId}:${getClientIp(request)}`,
      30,
      60_000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Slow down a bit before endorsing more takes." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid take id." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("toggle_take_endorsement", {
      p_take_id: id,
    });

    if (error) {
      const mapped = mapRpcError(error.message);
      return NextResponse.json(
        { error: mapped.message, code: mapped.code },
        { status: mapped.status }
      );
    }

    return NextResponse.json({ result: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to update endorsement." },
      { status: 500 }
    );
  }
}
