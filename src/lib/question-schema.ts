import { z } from "zod";
import { BATTLE_CATEGORIES } from "@/types/domain";

export const questionInputSchema = z
  .object({
    prompt: z.string().trim().min(10, "Prompt must be at least 10 characters.").max(320),
    options: z
      .tuple([
        z.string().trim().min(1).max(160),
        z.string().trim().min(1).max(160),
        z.string().trim().min(1).max(160),
        z.string().trim().min(1).max(160),
      ])
      .refine(
        (opts) => new Set(opts.map((o) => o.toLowerCase())).size === 4,
        "All 4 answer options must be distinct."
      ),
    correctOption: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(8).max(400),
    sourceReference: z.string().trim().min(3).max(180),
    tags: z.array(z.string().trim().min(1).max(40)).default([]),
    reviewStatus: z
      .enum(["draft", "pending_review", "approved", "published", "rejected", "retired"])
      .default("draft"),
  });

export const launchBattleDatasetSchema = z.object({
  battle: z.object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    title: z.string().trim().min(3).max(120),
    category: z.enum(BATTLE_CATEGORIES),
    description: z.string().trim().min(10),
    rulesSummary: z.string().trim().min(10),
    limitTimezone: z.string().trim().min(3),
    minEligiblePerSide: z.number().int().min(1).default(30),
    sides: z.tuple([
      z.object({
        slot: z.literal(1),
        name: z.string().trim().min(1).max(60),
        slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
        badgeLabel: z.string().trim().min(1).max(12),
      }),
      z.object({
        slot: z.literal(2),
        name: z.string().trim().min(1).max(60),
        slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
        accentHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
        badgeLabel: z.string().trim().min(1).max(12),
      }),
    ]),
  }),
  questionsBySide: z.record(
    z.string(),
    z.array(questionInputSchema)
  ),
});

export type QuestionInput = z.infer<typeof questionInputSchema>;
export type LaunchBattleDataset = z.infer<typeof launchBattleDatasetSchema>;

export function validateLaunchDataset(raw: unknown): {
  ok: true;
  data: LaunchBattleDataset;
  counts: Record<string, number>;
} | {
  ok: false;
  errors: string[];
} {
  const parsed = launchBattleDatasetSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map(
        (i) => `${i.path.join(".")}: ${i.message}`
      ),
    };
  }

  const errors: string[] = [];
  const counts: Record<string, number> = {};
  const seenPrompts = new Set<string>();

  for (const side of parsed.data.battle.sides) {
    const qs = parsed.data.questionsBySide[side.slug] ?? [];
    const publishable = qs.filter(
      (q) => q.reviewStatus === "approved" || q.reviewStatus === "published"
    );
    counts[side.slug] = publishable.length;

    if (publishable.length < 40) {
      errors.push(
        `Side "${side.slug}" has only ${publishable.length} approved/published questions (minimum 40 required).`
      );
    }

    qs.forEach((q, idx) => {
      const norm = q.prompt.toLowerCase().replace(/\s+/g, " ").trim();
      if (seenPrompts.has(norm)) {
        errors.push(`Duplicate question prompt in ${side.slug}[${idx}]: "${q.prompt}"`);
      }
      seenPrompts.add(norm);
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, data: parsed.data, counts };
}
