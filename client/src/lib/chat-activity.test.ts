import { describe, expect, it } from "vitest";
import { findChangedChatHubRows, mergeChatActivityRows, mergeChatHistoryRows, promoteChatHubRoomSnapshot, promoteSentChatHubRoom } from "./chat-activity";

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

describe("findChangedChatHubRows", () => {
  it("returns only new rooms or rooms with newer activity, keyed by page and thread", () => {
    const existing = [
      { page_id: "p1", thread_id: "same", occurred_at: "2026-12-11T10:00:00.000Z", message_id: "m1", preview: "เดิม" },
      { page_id: "p1", thread_id: "unchanged", occurred_at: "2026-12-11T09:00:00.000Z", message_id: "m2", preview: "เดิม" },
    ];
    const incoming = [
      { page_id: "p1", thread_id: "same", occurred_at: "2026-12-11T11:00:00.000Z", message_id: "m3", preview: "ใหม่" },
      { page_id: "p2", thread_id: "same", occurred_at: "2026-12-11T10:30:00.000Z", message_id: "m4", preview: "อีกเพจ" },
      { page_id: "p1", thread_id: "unchanged", occurred_at: "2026-12-11T09:00:00.000Z", message_id: "m2", preview: "เดิม" },
      { page_id: "p1", thread_id: "older", occurred_at: "2026-12-11T08:00:00.000Z", message_id: "m0", preview: "เก่า" },
    ];

    expect(findChangedChatHubRows(existing, incoming).map((row) => `${row.page_id}:${row.thread_id}`)).toEqual([
      "p1:same",
      "p2:same",
      "p1:older",
    ]);
  });

  it("detects a changed preview when the event timestamp is equal", () => {
    const existing = [{ page_id: "p1", thread_id: "a", occurred_at: "2026-12-11T10:00:00.000Z", message_id: "m1", preview: "ก่อน" }];
    const incoming = [{ page_id: "p1", thread_id: "a", occurred_at: "2026-12-11T10:00:00.000Z", message_id: "m1", preview: "หลัง" }];
    expect(findChangedChatHubRows(existing, incoming)).toEqual(incoming);
  });

  it("does not refetch when the same message is represented by a history row and a CHAT_HUB card", () => {
    const existing = [{ page_id: "p1", thread_id: "a", occurred_at: "2026-12-11T10:00:00.000Z", message_id: "m1", speaker: "customer", preview: "ข้อความเดิม", source_table: customerTable }];
    const incoming = [{ page_id: "p1", thread_id: "a", occurred_at: "2026-12-11T10:00:00.000Z", message_id: "m1", speaker: "customer", preview: "ข้อความเดิม", source_table: "🌠BINARY_xXx_CHAT_HUB" }];
    expect(findChangedChatHubRows(existing, incoming)).toEqual([]);
  });
});

describe("mergeChatHistoryRows", () => {
  it("keeps the newest rows when a stale response arrives and deduplicates by source row", () => {
    const customer = "Cust_Chat⭐BINARY_xXx_STAR";
    const page = "Pg_Chat⭐BINARY_xXx_STAR";
    const existing = [
      { _source_table: page, message_row_id: 22, occurred_at: "2026-12-11T12:00:00.000Z", page_message_text: "ล่าสุด" },
      { _source_table: customer, message_row_id: 21, occurred_at: "2026-12-11T11:00:00.000Z", customer_message_text: "ลูกค้าทัก" },
    ];
    const staleResponse = [
      { _source_table: customer, message_row_id: 20, occurred_at: "2026-12-11T10:00:00.000Z", customer_message_text: "เก่า" },
      { _source_table: page, message_row_id: 22, occurred_at: "2026-12-11T12:00:00.000Z", page_message_text: "ล่าสุด" },
    ];

    const merged = mergeChatHistoryRows(existing, staleResponse);

    expect(merged.map((row) => row.message_row_id)).toEqual([22, 21, 20]);
    expect(merged.filter((row) => row.message_row_id === 22)).toHaveLength(1);
  });

  it("caps the retained history", () => {
    const rows = Array.from({ length: 5 }, (_, index) => ({
      _source_table: customerTable,
      message_row_id: index + 1,
      occurred_at: `2026-12-11T10:0${index}:00.000Z`,
    }));
    expect(mergeChatHistoryRows([], rows, 3)).toHaveLength(3);
  });

  it("rejects cached or incoming rows from another page or thread", () => {
    const expected = { page_id: "p1", thread_id: "t1", _source_table: customerTable, message_row_id: 1, occurred_at: "2026-12-11T10:00:00.000Z" };
    const wrongPage = { page_id: "p2", thread_id: "t1", _source_table: customerTable, message_row_id: 2, occurred_at: "2026-12-11T11:00:00.000Z" };
    const wrongThread = { page_id: "p1", thread_id: "t2", _source_table: customerTable, message_row_id: 3, occurred_at: "2026-12-11T12:00:00.000Z" };

    expect(mergeChatHistoryRows([wrongPage], [expected, wrongThread], 300, "p1:t1")).toEqual([expected]);
  });
});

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

  it("promotes the existing room after a successful page send without creating a customer notification", () => {
    const existing = [
      room("p1", "a", "2026-12-11T10:00:00.000Z", 1),
      room("p1", "b", "2026-12-11T09:00:00.000Z", 2),
      room("p1", "c", "2026-12-11T08:00:00.000Z", 3),
    ];

    const promoted = promoteSentChatHubRoom(existing, {
      pageId: "p1",
      threadId: "b",
      messageId: "sent-123",
      text: "ตอบลูกค้าแล้ว",
      occurredAt: "2026-12-11T12:00:00.000Z",
      time: "2026-12-11T12:00:00.000Z",
      timeTh: "12/12/2569 19:00:00",
      messageTimeDisplay: "19:00",
      pageMessageTimeTh: "12/12/2569 19:00:00",
    });

    expect(promoted.map((row) => row.thread_id)).toEqual(["b", "a", "c"]);
    expect(promoted[0]).toMatchObject({
      source_table: pageTable,
      speaker: "page",
      is_sent: true,
      message_id: "sent-123",
      preview: "ตอบลูกค้าแล้ว",
      occurred_at: "2026-12-11T12:00:00.000Z",
      message_time_display: "19:00",
      __activityOccurredAt: "2026-12-11T12:00:00.000Z",
    });
    expect(promoted.slice(1)).toEqual(existing.filter((row) => row.thread_id !== "b"));
    expect(promoteSentChatHubRoom(existing, {
      pageId: "p2",
      threadId: "missing-room",
      occurredAt: "2026-12-11T12:00:00.000Z",
      text: "ไม่สร้างห้องใหม่",
    })).toBe(existing);
  });

  it("keeps the image label on the room card preview when a page sends an image without a caption", () => {
    const existing = [room("p1", "b", "2026-12-11T09:00:00.000Z", 2)];
    const promoted = promoteSentChatHubRoom(existing, {
      pageId: "p1",
      threadId: "b",
      messageId: "image-123",
      text: "",
      hasAttachment: true,
      occurredAt: "2026-12-11T12:00:00.000Z",
    });

    expect(promoted[0]).toMatchObject({
      preview: "📷 ส่งรูปภาพ",
      page_message_text: "📷 ส่งรูปภาพ",
    });
  });

  it("keeps all 500 loaded room cards when promoting one existing room", () => {
    const existing = Array.from({ length: 500 }, (_, index) =>
      room("p1", `t${index}`, "2026-12-11T10:00:00.000Z", index + 1),
    );
    const promoted = promoteChatHubRoomSnapshot(existing, {
      ...existing[499],
      occurred_at: "2026-12-11T12:00:00.000Z",
      preview: "อัปเดตห้องเดิม",
    });

    expect(promoted).toHaveLength(500);
    expect(new Set(promoted.map((row) => `${row.page_id}:${row.thread_id}`)).size).toBe(500);
    expect(promoted[0]).toMatchObject({ thread_id: "t499", preview: "อัปเดตห้องเดิม" });
  });
});
