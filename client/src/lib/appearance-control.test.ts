import { describe, expect, it } from "vitest";
import { DEFAULT_APPEARANCE, normalizeAppearanceSettings } from "./appearance-control";

describe("KPI glass appearance settings", () => {
  it("defaults older saved appearance payloads to theme-linked glass controls", () => {
    const normalized = normalizeAppearanceSettings({ ...DEFAULT_APPEARANCE, kpiGloss: undefined, kpiColorMix: undefined });
    expect(normalized.kpiGloss).toBe("0.72");
    expect(normalized.kpiColorMix).toBe("50");
  });

  it("clamps gloss and theme color mix to their supported ranges", () => {
    const normalized = normalizeAppearanceSettings({ ...DEFAULT_APPEARANCE, kpiGloss: "1.5", kpiColorMix: "-20" });
    expect(normalized.kpiGloss).toBe("1.00");
    expect(normalized.kpiColorMix).toBe("0");
  });

  it("rounds the color mix to an integer percentage", () => {
    const normalized = normalizeAppearanceSettings({ ...DEFAULT_APPEARANCE, kpiColorMix: "62.8" });
    expect(normalized.kpiColorMix).toBe("63");
  });
});
