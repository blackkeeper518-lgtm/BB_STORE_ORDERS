export const CHAT_HUB_INITIAL_ROOM_COUNT = 100;
export const CHAT_HUB_MAX_ROOM_COUNT = 1000;
export const CHAT_HUB_STAGE_BATCH_SIZE = 100;
export const CHAT_HUB_STAGE_FIRST_DELAY_MS = 60_000;
export const CHAT_HUB_STAGE_INTERVAL_MS = 60_000;
export const CHAT_HUB_STAGE_RETRY_DELAY_MS = 15_000;
export const CHAT_HUB_LATEST_REFRESH_INTERVAL_MS = 9_000;

export function nextChatHubStageBatchSize(loadedRooms: number): number {
  if (!Number.isFinite(loadedRooms)) return 0;
  const loaded = Math.min(CHAT_HUB_MAX_ROOM_COUNT, Math.max(0, Math.floor(loadedRooms)));
  return Math.min(CHAT_HUB_STAGE_BATCH_SIZE, CHAT_HUB_MAX_ROOM_COUNT - loaded);
}
