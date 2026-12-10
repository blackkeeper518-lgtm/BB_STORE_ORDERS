import { describe, expect, it } from "vitest";
import { shouldAutoScrollTimeline } from "./mobile-inbox-scroll";

describe("shouldAutoScrollTimeline", () => {
  it("scrolls an open conversation when the reader is already at the bottom", () => {
    expect(shouldAutoScrollTimeline(true, true)).toBe(true);
  });

  it("does not pull the reader away from older messages", () => {
    expect(shouldAutoScrollTimeline(true, false)).toBe(false);
  });

  it("does not scroll while the conversation is closed", () => {
    expect(shouldAutoScrollTimeline(false, true)).toBe(false);
  });
});
