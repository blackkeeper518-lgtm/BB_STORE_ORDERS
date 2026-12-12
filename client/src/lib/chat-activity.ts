import { CHAT_HUB_MAX_ROOM_COUNT } from "./chat-room-stage";

export type ChatActivityRow = Record<string, unknown>;

function text(value: unknown): string {
  return String(value ?? "").trim();
}

export function chatActivityRoomKey(row: ChatActivityRow): string {
  const pageId = text(row.page_id);
  const threadId = text(row.thread_id ?? row.threadId);
  return pageId && threadId ? `${pageId}:${threadId}` : "";
}

function activityTimestamp(row: ChatActivityRow): number {
  const parsed = Date.parse(
    text(row.occurred_at ?? row.time),
  );
  return Number.isFinite(parsed) ? parsed : 0;
}

function activitySignature(row: ChatActivityRow): string {
  const source = text(row.source_table ?? row._source_table);
  const id = text(row.message_row_id ?? row.message_id ?? row.dedupe_key);
  return source && id
    ? `${source}:${id}`
    : `${source}:${text(row.occurred_at)}:${text(row.preview)}`;
}

function cardTimestamp(row: ChatActivityRow): number {
  const parsed = Date.parse(text(row.__activityOccurredAt ?? row.occurred_at ?? row.time));
  return Number.isFinite(parsed) ? parsed : 0;
}

function cardSignature(row: ChatActivityRow): string {
  return [
    text(row.message_row_id ?? row.message_id ?? row.dedupe_key),
    text(row.speaker),
    text(row.preview ?? row.customer_message_text ?? row.page_message_text),
  ].join("\u001f");
}

/** Return only recent CHAT_HUB cards that are new or represent newer activity. */
export function findChangedChatHubRows(
  existing: ChatActivityRow[],
  incoming: ChatActivityRow[],
): ChatActivityRow[] {
  const existingByRoom = new Map(
    existing
      .map((row) => [chatActivityRoomKey(row), row])
      .filter(([key]) => Boolean(key)) as Array<[string, ChatActivityRow]>,
  );
  return incoming.filter((row) => {
    const key = chatActivityRoomKey(row);
    if (!key) return false;
    const previous = existingByRoom.get(key);
    if (!previous) return true;
    const nextTime = cardTimestamp(row);
    const previousTime = cardTimestamp(previous);
    if (nextTime > previousTime) return true;
    if (nextTime < previousTime) return false;
    return cardSignature(row) !== cardSignature(previous);
  });
}

function historyRowKey(row: ChatActivityRow): string {
  const source = text(row._source_table ?? row.source_table);
  const id = text(row.message_row_id ?? row.message_id ?? row.dedupe_key);
  return source && id
    ? `${source}:${id}`
    : `${source}:${text(row.occurred_at ?? row.time)}:${text(row.speaker)}:${text(row.message_text ?? row.customer_message_text ?? row.page_message_text)}`;
}

function historyRowTimestamp(row: ChatActivityRow): number {
  const parsed = Date.parse(text(row.occurred_at ?? row.time));
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Keep a bounded, deduplicated union so an older response cannot erase recent chat rows. */
export function mergeChatHistoryRows(
  existing: ChatActivityRow[] | undefined,
  incoming: ChatActivityRow[],
  max = 300,
  expectedRoomKey?: string,
): ChatActivityRow[] {
  const merged = new Map<string, ChatActivityRow>();
  for (const row of [...(existing ?? []), ...incoming]) {
    if (expectedRoomKey && chatActivityRoomKey(row) !== expectedRoomKey) continue;
    const key = historyRowKey(row);
    if (!key) continue;
    const previous = merged.get(key);
    if (!previous) {
      merged.set(key, row);
      continue;
    }
    const next = historyRowTimestamp(row) >= historyRowTimestamp(previous) ? row : previous;
    const fallback = next === row ? previous : row;
    const combined = { ...fallback, ...next };
    for (const [field, value] of Object.entries(fallback)) {
      if (combined[field] == null || (typeof combined[field] === "string" && !combined[field].trim()))
        combined[field] = value;
    }
    merged.set(key, combined);
  }
  return Array.from(merged.values())
    .sort((left, right) => historyRowTimestamp(right) - historyRowTimestamp(left))
    .slice(0, Math.max(0, max));
}

function compareActivity(
  left: ChatActivityRow,
  right: ChatActivityRow,
): number {
  const timeDifference = activityTimestamp(left) - activityTimestamp(right);
  if (timeDifference) return timeDifference;
  const leftSource = text(left.source_table ?? left._source_table);
  const rightSource = text(right.source_table ?? right._source_table);
  const leftId = text(
    left.message_row_id ?? left.message_id ?? left.dedupe_key,
  );
  const rightId = text(
    right.message_row_id ?? right.message_id ?? right.dedupe_key,
  );
  if (
    leftSource === rightSource &&
    /^\d+$/.test(leftId) &&
    /^\d+$/.test(rightId)
  ) {
    const a = BigInt(leftId);
    const b = BigInt(rightId);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  return 0;
}

function activityPreview(row: ChatActivityRow): string {
  const source = text(row.source_table ?? row._source_table);
  const sourceText = source.startsWith("Cust_Chat")
    ? text(row.customer_message_text) || text(row.preview)
    : source.startsWith("Pg_Chat")
      ? text(row.page_message_text) || text(row.preview)
      : text(row.preview) ||
        text(row.customer_message_text) ||
        text(row.page_message_text);
  return sourceText || (row.has_attachment ? "[ไฟล์แนบ]" : "");
}

function preserveExistingValues(
  existing: ChatActivityRow | undefined,
  activity: ChatActivityRow,
): ChatActivityRow {
  const merged: ChatActivityRow = { ...existing, ...activity };
  if (existing) {
    for (const [field, value] of Object.entries(activity)) {
      if (value == null || (typeof value === "string" && !value.trim()))
        merged[field] = existing[field];
    }
  }
  const sourceTable = text(activity.source_table ?? activity._source_table);
  const signature = activitySignature(activity);
  merged.source_table = sourceTable || existing?.source_table;
  merged._source_table =
    text(activity._source_table) || existing?._source_table || sourceTable;
  merged.preview = activityPreview(activity) || text(existing?.preview);
  merged.occurred_at = activity.occurred_at ?? existing?.occurred_at ?? null;
  merged.message_row_id =
    activity.message_row_id ?? existing?.message_row_id ?? null;
  merged.__activitySignature = signature;
  merged.__activityOccurredAt =
    activity.occurred_at ?? existing?.__activityOccurredAt ?? null;
  return merged;
}

/**
 * Merge a bounded activity batch into an existing room snapshot. Only rooms with
 * a newer signature are moved; cards without a matching event keep their exact
 * relative order.
 */
export function mergeChatActivityRows(
  existing: ChatActivityRow[],
  activityRows: ChatActivityRow[],
  max = 200,
): ChatActivityRow[] {
  const latestByRoom = new Map<string, ChatActivityRow>();
  for (const row of activityRows) {
    const key = chatActivityRoomKey(row);
    if (!key) continue;
    const previous = latestByRoom.get(key);
    if (!previous || compareActivity(row, previous) >= 0)
      latestByRoom.set(key, row);
  }

  const existingByRoom = new Map(
    existing
      .map((row) => [chatActivityRoomKey(row), row])
      .filter(([key]) => Boolean(key)) as Array<[string, ChatActivityRow]>,
  );
  const changed: Array<{
    key: string;
    row: ChatActivityRow;
    timestamp: number;
  }> = [];
  for (const [key, activity] of latestByRoom) {
    const previous = existingByRoom.get(key);
    const previousTime = activityTimestamp({
      ...previous,
      occurred_at: previous?.__activityOccurredAt ?? previous?.occurred_at,
    });
    const previousSignature =
      text(previous?.__activitySignature) ||
      (previous ? activitySignature(previous) : "");
    const signature = activitySignature(activity);
    if (
      previous &&
      (signature === previousSignature ||
        compareActivity(activity, {
          ...previous,
          occurred_at: previous.__activityOccurredAt ?? previous.occurred_at,
        }) < 0)
    )
      continue;
    if (previous && activityTimestamp(activity) < previousTime) continue;
    changed.push({
      key,
      row: preserveExistingValues(previous, activity),
      timestamp: activityTimestamp(activity),
    });
  }

  changed.sort((left, right) => right.timestamp - left.timestamp);
  const changedKeys = new Set(changed.map((item) => item.key));
  const unchanged = existing.filter(
    (row) => !changedKeys.has(chatActivityRoomKey(row)),
  );
  return [...changed.map((item) => item.row), ...unchanged].slice(
    0,
    Math.max(0, max),
  );
}

/** Replace one canonical CHAT_HUB card and promote it without reordering other rooms. */
export function promoteChatHubRoomSnapshot(
  existing: ChatActivityRow[],
  snapshot: ChatActivityRow,
  max = CHAT_HUB_MAX_ROOM_COUNT,
): ChatActivityRow[] {
  const key = chatActivityRoomKey(snapshot);
  if (!key) return existing;
  const previous = existing.find((row) => chatActivityRoomKey(row) === key);
  const merged: ChatActivityRow = { ...previous, ...snapshot };
  if (previous) {
    for (const [field, value] of Object.entries(snapshot)) {
      if (value == null || (typeof value === "string" && !value.trim()))
        merged[field] = previous[field];
    }
  }
  merged._source_table = text(snapshot._source_table ?? snapshot.source_table) || "🌠BINARY_xXx_CHAT_HUB";
  const otherRooms = existing.filter((row) => chatActivityRoomKey(row) !== key);
  return [merged, ...otherRooms].slice(0, Math.max(0, max));
}

export function promoteSentChatHubRoom(
  existing: ChatActivityRow[],
  sent: {
    pageId: string;
    threadId: string;
    messageId?: string | null;
    text?: string | null;
    hasAttachment?: boolean;
    occurredAt: string;
    time?: string | null;
    timeTh?: string | null;
    messageTimeDisplay?: string | null;
    pageMessageTimeTh?: string | null;
  },
  max = CHAT_HUB_MAX_ROOM_COUNT,
): ChatActivityRow[] {
  const key = `${text(sent.pageId)}:${text(sent.threadId)}`;
  const previous = existing.find((row) => chatActivityRoomKey(row) === key);
  if (!previous || !sent.occurredAt) return existing;
  const preview = text(sent.text) || (sent.hasAttachment ? "📷 ส่งรูปภาพ" : "ส่งข้อความ");
  const messageId = text(sent.messageId);
  return promoteChatHubRoomSnapshot(
    existing,
    {
      ...previous,
      page_id: sent.pageId,
      thread_id: sent.threadId,
      source_table: "Pg_Chat⭐BINARY_xXx_STAR",
      _source_table: "Pg_Chat⭐BINARY_xXx_STAR",
      message_id: messageId || previous.message_id,
      speaker: "page",
      is_sent: true,
      page_message_text: preview,
      preview,
      time: sent.time || sent.occurredAt,
      occurred_at: sent.occurredAt,
      time_th: sent.timeTh || previous.time_th,
      message_time_display: sent.messageTimeDisplay || previous.message_time_display,
      page_message_time_th: sent.pageMessageTimeTh || sent.timeTh || previous.page_message_time_th,
      __activitySignature: messageId ? `Pg_Chat⭐BINARY_xXx_STAR:${messageId}` : `Pg_Chat⭐BINARY_xXx_STAR:${sent.occurredAt}`,
      __activityOccurredAt: sent.occurredAt,
    },
    max,
  );
}
