import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAuthUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const shareSchema = z.object({
  battleId: z.string().uuid(),
  attemptId: z.string().uuid().optional(),
  referralCode: z.string().trim().min(1).max(64).optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`share:${ip}`, 30, 60_000);
    if (!limit.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const body: unknown = await request.json();
    const parsed = shareSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid share payload." }, { status: 400 });
    }

    const authCtx = await getCurrentAuthUser().catch(() => null);
    const admin = createSupabaseAdminClient();
    await admin.from("analytics_events").insert({
      battle_id: parsed.data.battleId,
      attempt_id: parsed.data.attemptId ?? null,
      user_id: authCtx?.userId ?? null,
      referral_code: parsed.data.referralCode ?? null,
      event_type: "share_click",
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
