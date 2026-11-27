import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAudit } from "@/lib/admin-audit";
import { AuthError, requireAdminUser } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { BATTLE_CATEGORIES } from "@/types/domain";

const sideInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  badgeLabel: z.string().trim().min(1).max(12),
});

const createBattleSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(3).max(120),
  category: z.enum(BATTLE_CATEGORIES),
  description: z.string().trim().min(10),
  rulesSummary: z.string().trim().min(10),
  limitTimezone: z.string().trim().min(3).default("Africa/Lagos"),
  minEligiblePerSide: z.number().int().min(1).default(30),
  side1: sideInputSchema,
  side2: sideInputSchema,
});

export async function GET() {
  try {
    await requireAdminUser();
    const admin = createSupabaseAdminClient();

    const { data: battles, error } = await admin
      .from("battles")
      .select(
        "id, slug, title, category, description, rules_summary, limit_timezone, min_eligible_per_side, battle_tier, visibility, question_scope, status, published_at, created_at, battle_sides(id, slot, name, slug, accent_hex, badge_label)"
      )
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: questionCounts } = await admin
      .from("questions")
      .select("battle_id, side_id, review_status");

    const countMap: Record<string, Record<string, number>> = {};
    for (const q of questionCounts ?? []) {
      const key = `${q.battle_id}:${q.side_id}`;
      const bucket = countMap[key] ?? {};
      bucket[q.review_status] = (bucket[q.review_status] ?? 0) + 1;
      countMap[key] = bucket;
    }

    return NextResponse.json({ battles: battles ?? [], questionCounts: countMap });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load battles." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const adminCtx = await requireAdminUser();
    const body: unknown = await request.json();
    const parsed = createBattleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid battle payload." },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: battle, error: battleError } = await admin
      .from("battles")
      .insert({
        slug: parsed.data.slug,
        title: parsed.data.title,
        category: parsed.data.category,
        description: parsed.data.description,
        rules_summary: parsed.data.rulesSummary,
        limit_timezone: parsed.data.limitTimezone,
        min_eligible_per_side: parsed.data.minEligiblePerSide,
        status: "draft",
      })
      .select("id, slug, title, status")
      .single();

    if (battleError || !battle) {
      return NextResponse.json(
        { error: battleError?.message ?? "Failed to create battle." },
        { status: 400 }
      );
    }

    const { error: sidesError } = await admin.from("battle_sides").insert([
      {
        battle_id: battle.id,
        slot: 1,
        name: parsed.data.side1.name,
        slug: parsed.data.side1.slug,
        accent_hex: parsed.data.side1.accentHex,
        badge_label: parsed.data.side1.badgeLabel,
      },
      {
        battle_id: battle.id,
        slot: 2,
        name: parsed.data.side2.name,
        slug: parsed.data.side2.slug,
        accent_hex: parsed.data.side2.accentHex,
        badge_label: parsed.data.side2.badgeLabel,
      },
    ]);

    if (sidesError) {
      await admin.from("battles").delete().eq("id", battle.id);
      return NextResponse.json({ error: sidesError.message }, { status: 400 });
    }

    await recordAdminAudit({
      actorId: adminCtx.userId,
      action: "create_battle",
      targetTable: "battles",
      targetId: battle.id,
      metadata: { slug: battle.slug, title: battle.title },
    });

    return NextResponse.json({ battle }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create battle." }, { status: 500 });
  }
}
