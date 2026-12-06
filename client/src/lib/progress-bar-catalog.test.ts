import { describe, expect, it } from "vitest";
import { DEFAULT_PROGRESS_BAR_ID, normalizeProgressBarId, PROGRESS_BAR_CATALOG } from "@/lib/progress-bar-catalog";

describe("Progress Bar Lab V14 catalog", () => {
  it("keeps all 76 unique styles available to shared progress UI", () => {
    expect(PROGRESS_BAR_CATALOG).toHaveLength(76);
    expect(new Set(PROGRESS_BAR_CATALOG.map(style => style.id)).size).toBe(76);
    expect(PROGRESS_BAR_CATALOG.every(style => style.cssClass === style.id)).toBe(true);
    expect(PROGRESS_BAR_CATALOG.map(style => style.id)).toEqual(
      Array.from({ length: 76 }, (_, index) => `pb-${String(index + 1).padStart(2, "0")}`),
    );
  });

  it("preserves each selected style and safely falls back for stale IDs", () => {
    for (const style of PROGRESS_BAR_CATALOG) {
      expect(normalizeProgressBarId(style.id)).toBe(style.id);
    }
    expect(normalizeProgressBarId("pb-73")).toBe("pb-73");
    expect(normalizeProgressBarId("stale-style")).toBe(DEFAULT_PROGRESS_BAR_ID);
  });
});
