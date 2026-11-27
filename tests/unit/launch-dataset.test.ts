import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getContrastInk, splitEditorialVsTitle } from "@/lib/color-contrast";
import { validateLaunchDataset } from "@/lib/question-schema";

describe("Launch, Music, Culture & Football editorial datasets", () => {
  it("messi-vs-ronaldo contains >= 40 valid, distinct, source-cited questions per side", () => {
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

  it("wizkid-vs-davido contains >= 40 valid, distinct, source-cited questions per side", () => {
    const raw = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "content", "music-battle.json"),
        "utf8"
      )
    );
    const res = validateLaunchDataset(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.counts["team-wizkid"]).toBeGreaterThanOrEqual(40);
      expect(res.counts["team-davido"]).toBeGreaterThanOrEqual(40);
    }
  });

  it("marvel-vs-dc contains >= 40 valid, distinct, source-cited questions per side", () => {
    const raw = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "content", "culture-battle.json"),
        "utf8"
      )
    );
    const res = validateLaunchDataset(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.counts["team-marvel"]).toBeGreaterThanOrEqual(40);
      expect(res.counts["team-dc"]).toBeGreaterThanOrEqual(40);
    }
  });

  it("arsenal-vs-chelsea contains >= 40 valid, distinct, source-cited questions per side", () => {
    const raw = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), "content", "arsenal-chelsea.json"),
        "utf8"
      )
    );
    const res = validateLaunchDataset(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.counts["team-arsenal"]).toBeGreaterThanOrEqual(40);
      expect(res.counts["team-chelsea"]).toBeGreaterThanOrEqual(40);
    }
  });

  it("computes WCAG-accessible ink contrast and editorial title splits", () => {
    expect(getContrastInk("#000000")).toBe("#FFFDF8");
    expect(getContrastInk("#D4FF00")).toBe("#141414");
    expect(getContrastInk("#0369A1")).toBe("#FFFDF8");
    expect(splitEditorialVsTitle("Wizkid vs Davido")).toEqual({
      left: "Wizkid",
      hasVs: true,
      right: "Davido",
    });
  });
});
