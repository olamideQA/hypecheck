import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateLaunchDataset } from "@/lib/question-schema";

describe("Launch battle editorial dataset", () => {
  it("contains >= 40 valid, distinct, source-cited questions per side", () => {
    const raw = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "content", "launch-battle.json"),
        "utf8"
      )
    );
    const res = validateLaunchDataset(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.counts["team-messi"]).toBeGreaterThanOrEqual(40);
      expect(res.counts["team-ronaldo"]).toBeGreaterThanOrEqual(40);
    }
  });
});
