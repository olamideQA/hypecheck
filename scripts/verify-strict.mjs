import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

const violations = [];

const BANNED_MOCK_PATTERNS = [
  { regex: /\bmockData\b/i, reason: "Banned mock data identifier" },
  { regex: /\bMOCK_[A-Z0-9_]+\b/, reason: "Banned MOCK_* constant" },
  { regex: /\bDUMMY_[A-Z0-9_]+\b/, reason: "Banned DUMMY_* constant" },
  { regex: /\bfake(?:Data|Battles|Leaderboard|Questions|Users)\b/i, reason: "Banned fake data identifier" },
  { regex: /\bsample(?:Battles|Questions|Leaderboard)\b/i, reason: "Banned sample data identifier" },
  { regex: /\bplaceholderQuestions\b/i, reason: "Banned placeholder questions identifier" },
];

const BANNED_TYPE_PATTERNS = [
  { regex: /\bas\s+any\b/, reason: "Forbidden 'as any' cast in src/" },
  { regex: /:\s*any\b/, reason: "Forbidden ': any' type annotation in src/" },
];

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

const files = walkFiles(SRC_DIR);

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8");
  const isClientFile = /^\s*["']use client["']/.test(content);

  for (const rule of BANNED_MOCK_PATTERNS) {
    if (rule.regex.test(content)) {
      violations.push(`${rel}: ${rule.reason} (${rule.regex})`);
    }
  }

  for (const rule of BANNED_TYPE_PATTERNS) {
    if (rule.regex.test(content)) {
      violations.push(`${rel}: ${rule.reason}`);
    }
  }

  if (rel !== "src/config/brand.ts" && /\bHypeCheck\b/.test(content)) {
    violations.push(`${rel}: Hardcoded working brand 'HypeCheck' outside src/config/brand.ts`);
  }

  if (isClientFile) {
    if (/SUPABASE_SERVICE_ROLE_KEY/.test(content)) {
      violations.push(`${rel}: Client component references SUPABASE_SERVICE_ROLE_KEY`);
    }
    if (/@\/lib\/supabase\/admin/.test(content)) {
      violations.push(`${rel}: Client component imports server admin Supabase module`);
    }
    if (/correct_option/.test(content)) {
      violations.push(`${rel}: Client component references raw DB column 'correct_option'`);
    }
  }

  if (/NEXT_PUBLIC_[A-Z0-9_]*SERVICE_ROLE/i.test(content)) {
    violations.push(`${rel}: Public env var name contains SERVICE_ROLE`);
  }
}

const envExamplePath = path.join(ROOT, ".env.example");
if (!fs.existsSync(envExamplePath)) {
  violations.push(".env.example is missing");
}

if (violations.length > 0) {
  console.error("STRICT GUARDRAIL VIOLATIONS FOUND:");
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(`verify-strict passed (${files.length} source files checked, 0 violations).`);
