import { describe, expect, it } from "vitest";
import { mapChatRowsToThreads } from "./canonical";

describe("canonical chat tracking search", () => {
  it("indexes both tracking message columns from Pg_Chat in the thread search text", () => {
    const [thread] = mapChatRowsToThreads([
      {
        page_id: "page-1",
        thread_id: "thread-1",
        speaker: "customer",
        phone: "0947832752",
        message_text: "สวัสดีครับ",
        occurred_at: "2026-12-03T14:00:00.000Z",
      },
      {
        page_id: "page-1",
        thread_id: "thread-1",
        speaker: "page",
        phone: "0947832752",
        tracking_number: "TH-SEARCH-001",
        drakside_tracking_message: "DRKSIDE-SEARCH-TOKEN-TH-SEARCH-001",
        facebook_tracking_message: "FACEBOOK-SEARCH-TOKEN-TH-SEARCH-001",
        message_text: "ส่งเลขพัสดุแล้ว",
        occurred_at: "2026-12-03T14:01:00.000Z",
      },
    ]);

    expect(thread.searchText).toContain("DRKSIDE-SEARCH-TOKEN-TH-SEARCH-001");
    expect(thread.searchText).toContain("FACEBOOK-SEARCH-TOKEN-TH-SEARCH-001");
  });
});
