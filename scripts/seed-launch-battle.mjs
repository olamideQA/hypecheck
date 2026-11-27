import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const posArg = process.argv.slice(2).find((a) => !a.startsWith("-"));
const datasetPath = path.resolve(
  process.cwd(),
  posArg ?? "content/launch-battle.json"
);
const publishFlag = process.argv.includes("--publish");

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment or .env.local"
  );
  process.exit(1);
}

const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf8"));
const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const b = dataset.battle;

  const { data: battleRow, error: bErr } = await supabase
    .from("battles")
    .upsert(
      {
        slug: b.slug,
        title: b.title,
        category: b.category,
        description: b.description,
        rules_summary: b.rulesSummary,
        limit_timezone: b.limitTimezone,
        min_eligible_per_side: b.minEligiblePerSide ?? 30,
      },
      { onConflict: "slug" }
    )
    .select("id, slug, status")
    .single();

  if (bErr || !battleRow) {
    throw new Error(`Battle upsert failed: ${bErr?.message}`);
  }

  const sideIdsBySlug = {};
  for (const s of b.sides) {
    const { data: sideRow, error: sErr } = await supabase
      .from("battle_sides")
      .upsert(
        {
          battle_id: battleRow.id,
          slot: s.slot,
          name: s.name,
          slug: s.slug,
          accent_hex: s.accentHex,
          badge_label: s.badgeLabel,
        },
        { onConflict: "battle_id,slot" }
      )
      .select("id, slug")
      .single();

    if (sErr || !sideRow) {
      throw new Error(`Side upsert failed for ${s.slug}: ${sErr?.message}`);
    }
    sideIdsBySlug[s.slug] = sideRow.id;
  }

  // Fetch existing prompts to avoid duplicating on re-runs.
  const { data: existingQs } = await supabase
    .from("questions")
    .select("prompt")
    .eq("battle_id", battleRow.id);

  const existingSet = new Set(
    (existingQs ?? []).map((q) => q.prompt.toLowerCase().replace(/\s+/g, " ").trim())
  );

  const toInsert = [];
  for (const s of b.sides) {
    const items = dataset.questionsBySide[s.slug] ?? [];
    for (const q of items) {
      const norm = q.prompt.toLowerCase().replace(/\s+/g, " ").trim();
      if (existingSet.has(norm)) continue;
      toInsert.push({
        battle_id: battleRow.id,
        side_id: sideIdsBySlug[s.slug],
        prompt: q.prompt,
        options: q.options,
        correct_option: q.correctOption,
        explanation: q.explanation,
        source_reference: q.sourceReference,
        tags: q.tags ?? [],
        review_status: q.reviewStatus === "approved" || q.reviewStatus === "published" ? "published" : q.reviewStatus,
      });
    }
  }

  if (toInsert.length > 0) {
    const { error: qErr } = await supabase.from("questions").insert(toInsert);
    if (qErr) {
      throw new Error(`Question insert failed: ${qErr.message}`);
    }
  }

  console.log(`Seeded battle "${b.slug}": inserted ${toInsert.length} new questions.`);

  if (publishFlag && battleRow.status !== "published") {
    const { error: pErr } = await supabase
      .from("battles")
      .update({ status: "published" })
      .eq("id", battleRow.id);
    if (pErr) {
      throw new Error(`Battle publish failed: ${pErr.message}`);
    }
    console.log(`Battle "${b.slug}" is now PUBLISHED.`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
