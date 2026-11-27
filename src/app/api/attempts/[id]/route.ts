import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuthenticatedUser } from "@/lib/auth";
import { mapRpcError } from "@/lib/quiz-errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AttemptState } from "@/types/domain";

const uuidParamSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAuthenticatedUser();
    const { id } = await context.params;
    const parsedId = uuidParamSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid attempt ID." }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_attempt_state", {
      p_attempt_id: parsedId.data,
    });

    if (error) {
      const mapped = mapRpcError(error.message);
      return NextResponse.json(
        { error: mapped.message, code: mapped.code },
        { status: mapped.status }
      );
    }

    return NextResponse.json({ attempt: data as AttemptState });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to fetch attempt state." },
      { status: 500 }
    );
  }
}
