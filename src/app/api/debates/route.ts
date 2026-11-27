import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuthenticatedUser } from "@/lib/auth";
import { slugifyDebateText } from "@/lib/debate-parser";
import { mapRpcError } from "@/lib/quiz-errors";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { BATTLE_CATEGORIES } from "@/types/domain";

const sideSchema = z.object({
  name: z.string().trim().min(1, "Side name is required.").max(60),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid side slug."),
  accentHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color hex."),
  badgeLabel: z.string().trim().min(1, "Badge is required.").max(12),
});

const questionSchema = z.object({
  sideSlot: z.union([z.literal(1), z.literal(2), z.null()]),
  prompt: z.string().trim().min(10, "Each question prompt needs at least 10 characters."),
  options: z.tuple([
    z.string().trim().min(1, "All 4 options must be filled."),
    z.string().trim().min(1, "All 4 options must be filled."),
    z.string().trim().min(1, "All 4 options must be filled."),
    z.string().trim().min(1, "All 4 options must be filled."),
  ]),
  correctOption: z.number().int().min(0).max(3),
  explanation: z.string().trim().max(400).optional(),
  sourceReference: z.string().trim().max(200).optional(),
});

const createDebateSchema = z.object({
  title: z.string().trim().min(5, "Debate title needs at least 5 characters.").max(120),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must use lowercase letters, numbers, and hyphens.")
    .max(72)
    .optional(),
  category: z.enum(BATTLE_CATEGORIES),
  description: z.string().trim().min(10, "Describe what this debate settles (10+ chars).").max(320),
  questionScope: z.enum(["shared", "side_specific"]).default("shared"),
  visibility: z.enum(["public", "unlisted"]).default("public"),
  minEligiblePerSide: z.number().int().min(5).max(30).default(15),
  side1: sideSchema,
  side2: sideSchema,
  questions: z.array(questionSchema).min(8).max(100),
});

export async function POST(request: Request) {
  try {
    const ctx = await requireAuthenticatedUser();
    const limit = checkRateLimit(
      `debate-create:${ctx.userId}:${getClientIp(request)}`,
      6,
      3_600_000
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "You have created too many debates recently. Please try later." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body: unknown = await request.json();
    const parsed = createDebateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid debate payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.side1.slug === d.side2.slug) {
      return NextResponse.json(
        { error: "Both sides must have distinct names and slugs." },
        { status: 400 }
      );
    }

    const normalizedPrompts = new Set<string>();
    for (let i = 0; i < d.questions.length; i++) {
      const q = d.questions[i]!;
      const normPrompt = q.prompt.toLowerCase().replace(/\s+/g, " ");
      if (normalizedPrompts.has(normPrompt)) {
        return NextResponse.json(
          { error: `Question #${i + 1} duplicates an earlier prompt.` },
          { status: 400 }
        );
      }
      normalizedPrompts.add(normPrompt);

      const distinctOpts = new Set(q.options.map((o) => o.toLowerCase()));
      if (distinctOpts.size !== 4) {
        return NextResponse.json(
          { error: `Question #${i + 1} must have 4 distinct answer choices.` },
          { status: 400 }
        );
      }
    }

    if (d.questionScope === "shared" && d.questions.length < 8) {
      return NextResponse.json(
        { error: "Shared fair pool debates require at least 8 questions." },
        { status: 400 }
      );
    }
    if (d.questionScope === "side_specific") {
      const s1Count = d.questions.filter((q) => q.sideSlot === 1).length;
      const s2Count = d.questions.filter((q) => q.sideSlot === 2).length;
      if (s1Count < 5 || s2Count < 5) {
        return NextResponse.json(
          { error: "Side-specific debates require at least 5 questions per side." },
          { status: 400 }
        );
      }
    }

    const finalSlug = d.slug || slugifyDebateText(d.title, "community-debate");
    const rulesSummary = `5 questions drawn from ${d.questions.length} ${
      d.questionScope === "shared" ? "shared neutral" : "verified"
    } questions (10 pts each, 50 max). Verdict unlocks at ${
      d.minEligiblePerSide
    }+ fans per side.`;

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("create_community_debate", {
      p_slug: finalSlug,
      p_title: d.title,
      p_category: d.category,
      p_description: d.description,
      p_rules_summary: rulesSummary,
      p_question_scope: d.questionScope,
      p_visibility: d.visibility,
      p_min_eligible_per_side: d.minEligiblePerSide,
      p_side1: d.side1,
      p_side2: d.side2,
      p_questions: d.questions.map((q) => ({
        sideSlot: d.questionScope === "shared" ? null : q.sideSlot,
        prompt: q.prompt,
        options: q.options,
        correctOption: q.correctOption,
        explanation: q.explanation ?? "",
        sourceReference: q.sourceReference || "Community Debate Source",
      })),
    });

    if (error) {
      const mapped = mapRpcError(error.message);
      return NextResponse.json(
        { error: mapped.message || error.message, code: mapped.code },
        { status: mapped.status }
      );
    }

    return NextResponse.json({ debate: data }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to create community debate." },
      { status: 500 }
    );
  }
}
