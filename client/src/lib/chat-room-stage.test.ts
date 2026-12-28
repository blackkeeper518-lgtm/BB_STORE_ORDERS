import { describe, expect, it } from "vitest";
import { CHAT_HUB_LATEST_REFRESH_INTERVAL_MS, CHAT_HUB_MAX_ROOM_COUNT, CHAT_HUB_STAGE_FIRST_DELAY_MS, CHAT_HUB_STAGE_INTERVAL_MS, nextChatHubStageBatchSize } from "./chat-room-stage";

describe("CHAT_HUB staged room loading", () => {
  it("adds 100 rooms per stage from the initial 100-room batch", () => {
    let loaded = 100;
    const batches: number[] = [];

    while (nextChatHubStageBatchSize(loaded) > 0) {
      const batch = nextChatHubStageBatchSize(loaded);
      batches.push(batch);
      loaded += batch;
    }

    expect(batches).toEqual([100, 100, 100, 100, 100, 100, 100, 100, 100]);
    expect(loaded).toBe(CHAT_HUB_MAX_ROOM_COUNT);
  });

  it("continues counting from the number actually received when the initial batch is short", () => {
    let loaded = 97;
    const batches: number[] = [];
    while (nextChatHubStageBatchSize(loaded) > 0) {
      const batch = nextChatHubStageBatchSize(loaded);
      batches.push(batch);
      loaded += batch;
    }
    expect(batches).toEqual([100, 100, 100, 100, 100, 100, 100, 100, 100, 3]);
    expect(loaded).toBe(CHAT_HUB_MAX_ROOM_COUNT);
  });

  it("uses a one-minute first delay and one-minute intervals", () => {
    expect(CHAT_HUB_STAGE_FIRST_DELAY_MS).toBe(60_000);
    expect(CHAT_HUB_STAGE_INTERVAL_MS).toBe(60_000);
  });

  it("refreshes the latest room window every 8–10 seconds after the cap", () => {
    expect(CHAT_HUB_LATEST_REFRESH_INTERVAL_MS).toBeGreaterThanOrEqual(8_000);
    expect(CHAT_HUB_LATEST_REFRESH_INTERVAL_MS).toBeLessThanOrEqual(10_000);
  });

  it("never schedules another batch at or beyond the 1000-room cap", () => {
    expect(nextChatHubStageBatchSize(1000)).toBe(0);
    expect(nextChatHubStageBatchSize(1001)).toBe(0);
  });
});
