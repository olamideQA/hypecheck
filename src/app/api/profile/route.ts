import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuthenticatedUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { displayNameSchema } from "@/lib/validation";

const updateProfileSchema = z.object({
  displayName: displayNameSchema,
});

export async function GET() {
  try {
    const ctx = await requireAuthenticatedUser();
    return NextResponse.json({ profile: ctx.profile });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await requireAuthenticatedUser();
    const limit = checkRateLimit(`profile:${ctx.userId}:${getClientIp(request)}`, 10, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many profile updates. Please wait." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body: unknown = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid display name." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: parsed.data.displayName })
      .eq("id", ctx.userId)
      .select("id, display_name, role, status, is_test_account, created_at")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Could not update display name." }, { status: 400 });
    }

    return NextResponse.json({
      profile: {
        id: data.id,
        displayName: data.display_name,
        role: data.role,
        status: data.status,
        isTestAccount: data.is_test_account,
        createdAt: data.created_at,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
