import { NextResponse } from "next/server";
import { getCurrentAuthUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { reportSubmissionSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`reports:${ip}`, 5, 10 * 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many reports submitted recently. Please wait before trying again." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body: unknown = await request.json();
    const parsed = reportSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report input." },
        { status: 400 }
      );
    }

    let reporterUserId: string | null = null;
    try {
      const authCtx = await getCurrentAuthUser();
      reporterUserId = authCtx?.userId ?? null;
    } catch {
      reporterUserId = null;
    }

    const contactEmail =
      parsed.data.contactEmail && parsed.data.contactEmail.length > 0
        ? parsed.data.contactEmail
        : null;

    if (!reporterUserId && !contactEmail) {
      return NextResponse.json(
        { error: "Please provide a contact email or sign in before submitting a report." },
        { status: 400 }
      );
    }

    const adminClient = createSupabaseAdminClient();
    const { data, error } = await adminClient
      .from("reports")
      .insert({
        reporter_user_id: reporterUserId,
        battle_id: parsed.data.battleId ?? null,
        question_id: parsed.data.questionId ?? null,
        reason: parsed.data.reason,
        details: parsed.data.details,
        contact_email: contactEmail,
        status: "open",
      })
      .select("id, created_at")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Unable to record report at this time." },
        { status: 500 }
      );
    }

    return NextResponse.json({ id: data.id, createdAt: data.created_at }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Report service unavailable." },
      { status: 500 }
    );
  }
}
