export interface ParsedDebateQuestionInput {
  sideSlot: 1 | 2 | null;
  prompt: string;
  options: [string, string, string, string];
  correctOption: number;
  explanation: string;
  sourceReference: string;
}

export function slugifyDebateText(raw: string, fallback = "debate"): string {
  const clean = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  return clean.length > 0 ? clean.slice(0, 64) : fallback;
}

export function deriveSideBadge(name: string, fallback: string): string {
  const words = name
    .trim()
    .replace(/^team\s+/i, "")
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return fallback;
  if (words.length === 1) {
    return words[0]!.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() || fallback;
  }
  const initials = words
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, "")[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 6);
  return initials.length >= 2 ? initials : fallback;
}

/**
 * Parses either a JSON array OR line-by-line Q/A/B/C/D blocks into question drafts.
 * Marking the correct line with an asterisk `*` at the end OR adding `Answer: B` sets `correctOption`.
 */
export function parseBulkQuestionsInput(raw: string): {
  questions: ParsedDebateQuestionInput[];
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { questions: [], error: "Paste at least one question block or JSON array." };
  }

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as Array<{
        prompt?: string;
        options?: string[];
        correctOption?: number;
        explanation?: string;
        sourceReference?: string;
        sideSlot?: 1 | 2 | null;
      }>;
      if (!Array.isArray(parsed)) {
        return { questions: [], error: "JSON paste must be an array of question objects." };
      }
      const mapped: ParsedDebateQuestionInput[] = parsed.map((q) => ({
        sideSlot: q.sideSlot === 1 || q.sideSlot === 2 ? q.sideSlot : null,
        prompt: String(q.prompt ?? "").trim(),
        options: [
          String(q.options?.[0] ?? "").trim(),
          String(q.options?.[1] ?? "").trim(),
          String(q.options?.[2] ?? "").trim(),
          String(q.options?.[3] ?? "").trim(),
        ],
        correctOption:
          typeof q.correctOption === "number" && q.correctOption >= 0 && q.correctOption <= 3
            ? q.correctOption
            : 0,
        explanation: String(q.explanation ?? "").trim(),
        sourceReference: String(q.sourceReference ?? "Community Debate Source").trim(),
      }));
      return { questions: mapped };
    } catch {
      return { questions: [], error: "Invalid JSON syntax." };
    }
  }

  const blocks = trimmed.split(/\n\s*\n+/);
  const out: ParsedDebateQuestionInput[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let prompt = "";
    const opts: string[] = [];
    let correctOption = -1;
    let sourceReference = "Community Debate Source";
    let explanation = "";

    for (const line of lines) {
      const optMatch = line.match(/^([A-Da-d])[)\].:\-]\s*(.+)$/);
      if (optMatch && opts.length < 4) {
        let optText = optMatch[2]!.trim();
        if (optText.endsWith("*")) {
          optText = optText.slice(0, -1).trim();
          correctOption = opts.length;
        }
        opts.push(optText);
        continue;
      }

      const ansMatch = line.match(/^(?:answer|correct)\s*[:\-]\s*([A-Da-d1-4])/i);
      if (ansMatch) {
        const token = ansMatch[1]!.toUpperCase();
        const idx = ["A", "B", "C", "D"].indexOf(token);
        if (idx !== -1) {
          correctOption = idx;
        } else {
          const num = Number(token) - 1;
          if (num >= 0 && num <= 3) correctOption = num;
        }
        continue;
      }

      const srcMatch = line.match(/^source\s*[:\-]\s*(.+)$/i);
      if (srcMatch) {
        sourceReference = srcMatch[1]!.trim();
        continue;
      }

      const expMatch = line.match(/^explanation\s*[:\-]\s*(.+)$/i);
      if (expMatch) {
        explanation = expMatch[1]!.trim();
        continue;
      }

      if (!prompt) {
        prompt = line.replace(/^(?:q\d*|\d+[.)]|question\s*\d*)\s*[:\-]?\s*/i, "").trim();
      }
    }

    if (prompt && opts.length === 4) {
      out.push({
        sideSlot: null,
        prompt,
        options: [opts[0]!, opts[1]!, opts[2]!, opts[3]!],
        correctOption: correctOption >= 0 ? correctOption : 0,
        explanation,
        sourceReference,
      });
    }
  }

  if (out.length === 0) {
    return {
      questions: [],
      error:
        "Could not parse questions. Separate blocks by blank lines with 4 options (A..D) and mark the right answer with * or 'Answer: B'.",
    };
  }

  return { questions: out };
}
