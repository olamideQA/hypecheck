import fs from "node:fs";
import path from "node:path";

const STATIC_DIR = path.join(process.cwd(), ".next", "static");

if (!fs.existsSync(STATIC_DIR)) {
  console.error(".next/static not found. Run `pnpm build` before `pnpm verify:bundle`.");
  process.exit(1);
}

const forbiddenInClientChunks = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "correct_option",
  "service_role",
  "admin_audit_log",
];

function walkJs(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkJs(full));
    } else if (entry.name.endsWith(".js")) {
      out.push(full);
    }
  }
  return out;
}

const chunks = walkJs(STATIC_DIR);
const leaks = [];

for (const chunk of chunks) {
  const content = fs.readFileSync(chunk, "utf8");
  for (const token of forbiddenInClientChunks) {
    if (content.includes(token)) {
      leaks.push(`${path.relative(process.cwd(), chunk)}: contains "${token}"`);
    }
  }
}

if (leaks.length > 0) {
  console.error("CLIENT BUNDLE SECURITY LEAKS DETECTED:");
  for (const l of leaks) console.error(`  - ${l}`);
  process.exit(1);
}

console.log(`verify-bundle passed (${chunks.length} client JS chunks audited, 0 secret/answer leaks).`);
