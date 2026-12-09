import { describe, expect, it } from "vitest";
import { mapChatRowsToThreads } from "./canonical";

describe("CHAT_HUB room previews", () => {
  it("keeps a room visible when the view provides preview but no per-message text", () => {
    const threads = mapChatRowsToThreads([
      {
        _source_table: "🌠BINARY_xXx_CHAT_HUB",
        page_id: "page-1",
        thread_id: "thread-1",
        speaker: "customer",
        facebook_name: "ลูกค้าทดสอบ",
        preview: "ข้อความล่าสุดจากลูกค้า",
        occurred_at: "2026-12-10T00:00:00.000Z",
      },
    ]);

    expect(threads).toHaveLength(1);
    expect(threads[0]).toMatchObject({
      key: "page-1:thread-1",
      customerName: "ลูกค้าทดสอบ",
      preview: "ข้อความล่าสุดจากลูกค้า",
    });
  });

  it("keeps a page-side room when the view preview comes from customer_message_text", () => {
    const threads = mapChatRowsToThreads([
      {
        _source_table: "🌠BINARY_xXx_CHAT_HUB",
        page_id: "page-2",
        thread_id: "thread-2",
        speaker: "page",
        facebook_name: "ลูกค้าทดสอบสอง",
        customer_message_text: "ลูกค้าถามเลขพัสดุ",
        preview: "ลูกค้าถามเลขพัสดุ",
        occurred_at: "2026-12-10T00:01:00.000Z",
      },
    ]);

    expect(threads).toHaveLength(1);
    expect(threads[0]).toMatchObject({ key: "page-2:thread-2", preview: "ลูกค้าถามเลขพัสดุ" });
  });
});
