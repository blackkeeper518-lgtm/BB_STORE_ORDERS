import { describe, expect, it } from "vitest";
import { CHAT_HUB_MAX_ROOM_COUNT, CHAT_HUB_STAGE_FIRST_DELAY_MS, CHAT_HUB_STAGE_INTERVAL_MS, nextChatHubStageBatchSize } from "./chat-room-stage";

describe("CHAT_HUB staged room loading", () => {
  it("adds 100 rooms per stage and only 50 in the final stage", () => {
    let loaded = 50;
    const batches: number[] = [];

    while (nextChatHubStageBatchSize(loaded) > 0) {
      const batch = nextChatHubStageBatchSize(loaded);
      batches.push(batch);
      loaded += batch;
    }

    expect(batches).toEqual([100, 100, 100, 100, 50]);
    expect(loaded).toBe(CHAT_HUB_MAX_ROOM_COUNT);
  });

  it("uses a one-minute first delay and two-minute intervals", () => {
    expect(CHAT_HUB_STAGE_FIRST_DELAY_MS).toBe(60_000);
    expect(CHAT_HUB_STAGE_INTERVAL_MS).toBe(120_000);
  });

  it("never schedules another batch at or beyond the 500-room cap", () => {
    expect(nextChatHubStageBatchSize(500)).toBe(0);
    expect(nextChatHubStageBatchSize(501)).toBe(0);
  });
});
