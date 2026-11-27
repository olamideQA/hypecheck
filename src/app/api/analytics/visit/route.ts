import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentAuthUser } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const visitSchema = z.object({
  battleId: z.string().uuid(),
  referralCode: z.string().trim().min(1).max(64).optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`visit:${ip}`, 60, 60_000);
    if (!limit.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const body: unknown = await request.json();
    const parsed = visitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid visit payload." }, { status: 400 });
    }

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ ok: true });
    }

    const authCtx = await getCurrentAuthUser().catch(() => null);
    const admin = createSupabaseAdminClient();

    const rows: Array<{
      battle_id: string;
      user_id: string | null;
      referral_code: string | null;
      event_type: "battle_visit" | "referred_visit";
    }> = [
      {
        battle_id: parsed.data.battleId,
        user_id: authCtx?.userId ?? null,
        referral_code: parsed.data.referralCode ?? null,
        event_type: "battle_visit",
      },
    ];

    if (parsed.data.referralCode) {
      rows.push({
        battle_id: parsed.data.battleId,
        user_id: authCtx?.userId ?? null,
        referral_code: parsed.data.referralCode,
        event_type: "referred_visit",
      });
    }

    await admin.from("analytics_events").insert(rows);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
