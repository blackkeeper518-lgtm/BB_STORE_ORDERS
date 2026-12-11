import { describe, expect, it } from "vitest";
import { mergeChatActivityRows, promoteChatHubRoomSnapshot } from "./chat-activity";

const customerTable = "Cust_Chat⭐BINARY_xXx_STAR";
const pageTable = "Pg_Chat⭐BINARY_xXx_STAR";

function room(
  pageId: string,
  threadId: string,
  occurredAt: string,
  messageRowId: number,
) {
  return {
    page_id: pageId,
    thread_id: threadId,
    occurred_at: occurredAt,
    message_row_id: messageRowId,
    source_table: customerTable,
    _source_table: customerTable,
    preview: `${threadId} message ${messageRowId}`,
  };
}

describe("mergeChatActivityRows", () => {
  it("moves only changed rooms to the top, ordered by their latest event", () => {
    const existing = [
      {
        ...room("p1", "a", "2026-12-11T10:00:00.000Z", 1),
        preserved: "keep-a",
      },
      {
        ...room("p1", "b", "2026-12-11T09:00:00.000Z", 2),
        preserved: "keep-b",
      },
      {
        ...room("p1", "c", "2026-12-11T08:00:00.000Z", 3),
        preserved: "keep-c",
      },
    ];
    const activity = [
      {
        ...room("p1", "a", "2026-12-11T11:00:00.000Z", 4),
        customer_message_text: "ลูกค้าทักใหม่",
      },
      {
        ...room("p1", "b", "2026-12-11T12:00:00.000Z", 5),
        source_table: pageTable,
        _source_table: pageTable,
        speaker: "page",
        page_message_text: "เพจตอบแล้ว",
        preview: "เพจตอบแล้ว",
      },
      room("p1", "a", "2026-12-11T10:30:00.000Z", 6),
    ];

    const merged = mergeChatActivityRows(existing, activity);

    expect(merged.map((row) => row.thread_id)).toEqual(["b", "a", "c"]);
    expect(merged[0]).toMatchObject({
      preview: "เพจตอบแล้ว",
      preserved: "keep-b",
      source_table: pageTable,
    });
    expect(merged[1]).toMatchObject({
      preview: "ลูกค้าทักใหม่",
      preserved: "keep-a",
    });
    expect(merged[2]).toEqual(existing[2]);
  });

  it("ignores duplicate signatures and older activity without moving a room", () => {
    const existing = [
      {
        ...room("p1", "a", "2026-12-11T10:00:00.000Z", 7),
        __activitySignature: `${customerTable}:7`,
        __activityOccurredAt: "2026-12-11T10:00:00.000Z",
      },
      room("p1", "b", "2026-12-11T09:00:00.000Z", 2),
    ];
    const merged = mergeChatActivityRows(existing, [
      room("p1", "a", "2026-12-11T10:00:00.000Z", 7),
      room("p1", "b", "2026-12-11T08:00:00.000Z", 1),
    ]);

    expect(merged).toEqual(existing);
  });

  it("creates an unseen room from a valid activity row", () => {
    const activity = room("p2", "new-thread", "2026-12-11T12:00:00.000Z", 99);
    expect(mergeChatActivityRows([], [activity])).toMatchObject([
      {
        page_id: "p2",
        thread_id: "new-thread",
        preview: "new-thread message 99",
      },
    ]);
  });

  it("promotes only the room from a canonical CHAT_HUB snapshot and preserves other room order", () => {
    const existing = [
      { ...room("p1", "a", "2026-12-11T10:00:00.000Z", 1), preserved: "keep-a" },
      { ...room("p1", "b", "2026-12-11T09:00:00.000Z", 2), preserved: "keep-b" },
      { ...room("p1", "c", "2026-12-11T08:00:00.000Z", 3), preserved: "keep-c" },
    ];
    const snapshot = {
      page_id: "p1",
      thread_id: "b",
      occurred_at: "2026-12-11T12:00:00.000Z",
      preview: "จาก CHAT_HUB ล่าสุด",
      _source_table: "🌠BINARY_xXx_CHAT_HUB",
    };

    const merged = promoteChatHubRoomSnapshot(existing, snapshot);

    expect(merged.map((row) => row.thread_id)).toEqual(["b", "a", "c"]);
    expect(merged[0]).toMatchObject({ preview: "จาก CHAT_HUB ล่าสุด", preserved: "keep-b" });
    expect(merged.slice(1)).toEqual([existing[0], existing[2]]);
  });
});
