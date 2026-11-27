import fs from "node:fs";
import path from "node:path";

const targetArg = process.argv[2] ?? "content/launch-battle.json";
const targetPath = path.resolve(process.cwd(), targetArg);

if (!fs.existsSync(targetPath)) {
  console.error(`Dataset file not found: ${targetPath}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(targetPath, "utf8"));

if (!raw?.battle?.sides || raw.battle.sides.length !== 2) {
  console.error("Invalid dataset: battle.sides must contain exactly 2 sides.");
  process.exit(1);
}

const errors = [];
const seenPrompts = new Set();

for (const side of raw.battle.sides) {
  const list = raw.questionsBySide?.[side.slug];
  if (!Array.isArray(list)) {
    errors.push(`Missing questionsBySide["${side.slug}"] array.`);
    continue;
  }

  let approvedCount = 0;
  list.forEach((q, i) => {
    const prefix = `${side.slug}[${i}]`;
    if (typeof q.prompt !== "string" || q.prompt.trim().length < 10) {
      errors.push(`${prefix}: prompt must be at least 10 chars.`);
    } else {
      const norm = q.prompt.toLowerCase().replace(/\s+/g, " ").trim();
      if (seenPrompts.has(norm)) {
        errors.push(`${prefix}: duplicate prompt "${q.prompt}".`);
      }
      seenPrompts.add(norm);
    }

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errors.push(`${prefix}: options must have exactly 4 entries.`);
    } else {
      const normOpts = q.options.map((o) => String(o).trim().toLowerCase());
      if (normOpts.some((o) => o.length === 0) || new Set(normOpts).size !== 4) {
        errors.push(`${prefix}: all 4 options must be non-empty and distinct.`);
      }
    }

    if (!Number.isInteger(q.correctOption) || q.correctOption < 0 || q.correctOption > 3) {
      errors.push(`${prefix}: correctOption must be integer 0..3.`);
    }

    if (typeof q.sourceReference !== "string" || q.sourceReference.trim().length < 3) {
      errors.push(`${prefix}: sourceReference is required.`);
    }

    if (typeof q.explanation !== "string" || q.explanation.trim().length < 8) {
      errors.push(`${prefix}: explanation is required.`);
    }

    if (q.reviewStatus === "approved" || q.reviewStatus === "published") {
      approvedCount += 1;
    }
  });

  if (approvedCount < 40) {
    errors.push(
      `Side "${side.slug}" has ${approvedCount} approved/published questions; minimum 40 required.`
    );
  } else {
    console.log(`Side "${side.slug}": ${approvedCount} approved/published questions verified.`);
  }
}

if (errors.length > 0) {
  console.error("QUESTION DATASET VALIDATION FAILED:");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`Dataset ${targetArg} passed strict editorial validation.`);
