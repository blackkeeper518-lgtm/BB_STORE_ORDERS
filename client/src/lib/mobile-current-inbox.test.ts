import { describe, expect, it } from "vitest";
import {
  countMobileCurrentOrders,
  countMobilePendingTracking,
  currentInboxChatLinkKey,
  currentInboxRoomIdentity,
  filterMobileEclipseOrderRows,
  filterMobileCurrentInboxRows,
  hasCurrentOrderSignal,
  hasCurrentTrackingSignal,
  isCurrentTrackingSent,
  normalizeCurrentInboxPhone,
} from "./mobile-current-inbox";

const now = new Date("2026-12-13T06:59:00.000Z"); // 13:59 Bangkok

describe("mobile current order/tracking source", () => {
  it("uses the table's canonical key and falls back to page_id + thread_id exactly once", () => {
    expect(currentInboxChatLinkKey({ chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1" })).toBe("p1_t_1");
    expect(currentInboxChatLinkKey({ page_id: "p1", thread_id: "t_1" })).toBe("p1_t_1");
    expect(currentInboxChatLinkKey({ page_id: "p1" })).toBe("");
  });

  it("retains page/thread identity from the same current row so room opening does not depend on a CHAT_HUB join", () => {
    expect(currentInboxRoomIdentity({
      page_id: "1064404466767377",
      thread_id: "t_1207035115218787",
      chat_link_key: "1064404466767377_t_1207035115218787",
    })).toEqual({
      key: "1064404466767377:t_1207035115218787",
      pageId: "1064404466767377",
      threadId: "t_1207035115218787",
      chatLinkKey: "1064404466767377_t_1207035115218787",
    });
    expect(currentInboxRoomIdentity({ page_id: "p1" })).toBeNull();
  });

  it("normalizes Thai mobile phones but rejects incomplete values", () => {
    expect(normalizeCurrentInboxPhone("095-092-0912")).toBe("0950920912");
    expect(normalizeCurrentInboxPhone("+66 95 092 0912")).toBe("0950920912");
    expect(normalizeCurrentInboxPhone("095092")).toBeNull();
  });

  it("uses order_time_display first and the 14:00 Bangkok business-day window", () => {
    const rows = [
      { chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "A", order_time_display: "12/12/2569 14:00" },
      { chat_link_key: "p1_t_2", page_id: "p1", thread_id: "t_2", order_number: "B", order_time_display: "13/12/2569 13:59" },
    ];
    expect(filterMobileCurrentInboxRows(rows, "order", "all", "", now).map(row => row.order_number)).toEqual(["B", "A"]);
  });

  it("falls back to order_time and then occurred_at without using created_at", () => {
    const rows = [
      { chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "ISO", order_time: "2026-12-12T07:00:00.000Z" },
      { chat_link_key: "p1_t_2", page_id: "p1", thread_id: "t_2", order_number: "EVENT", occurred_at: "2026-12-12T07:00:00.000Z" },
      { chat_link_key: "p1_t_3", page_id: "p1", thread_id: "t_3", order_number: "NO-CLOCK", created_at: "2026-12-12T07:00:00.000Z" },
    ];
    expect(filterMobileCurrentInboxRows(rows, "order", "all", "", now).map(row => row.order_number)).toEqual(["ISO", "EVENT"]);
  });

  it("keeps order and tracking predicates separate, de-duplicates rooms, and ignores alerts entirely", () => {
    const rows = [
      { chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "A", order_time_display: "12/12/2569 14:00", tracking_number: "TH123456789" },
      { chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "A-duplicate", order_time_display: "12/12/2569 14:00" },
      { chat_link_key: "p1_t_2", page_id: "p1", thread_id: "t_2", tracking_number: "TH987654321", is_archived: true },
      { chat_link_key: "p1_t_4", page_id: "p1", thread_id: "t_4", tracking_number: "TH1234567890", order_time_display: "12/12/2569 14:00" },
      { chat_link_key: "p2_t_3", page_id: "p2", thread_id: "t_3", order_number: "B", order_time_display: "12/12/2569 14:00", drakside_tracking_message: "แจ้งเลข" },
    ];
    expect(hasCurrentOrderSignal(rows[0]!)).toBe(true);
    expect(hasCurrentOrderSignal(rows[3]!)).toBe(false);
    expect(hasCurrentTrackingSignal(rows[0]!)).toBe(true);
    expect(filterMobileCurrentInboxRows(rows, "order", "p1", "", now).map(row => row.order_number)).toEqual(["A"]);
    expect(filterMobileCurrentInboxRows(rows, "tracking", "all", "", now).map(row => row.chat_link_key)).toEqual(["p1_t_1", "p1_t_4", "p2_t_3"]);
  });

  it("counts distinct current-day orders rather than rooms and excludes explicitly sent tracking from the pending count", () => {
    const rows = [
      { order_inbox_id: 1, dedupe_key: "a1", chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "ORD-A", order_time_display: "13/12/2569 10:00", tracking_number: "TH000001", facebook_tracking_status: "⚡SENT" },
      { order_inbox_id: 2, dedupe_key: "a2", chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "ORD-B", order_time_display: "13/12/2569 10:05", tracking_number: "TH000002", facebook_tracking_status: "🟢" },
      { order_inbox_id: 3, dedupe_key: "a3", chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "ORD-B", order_time_display: "13/12/2569 10:05", tracking_number: "TH000002", facebook_tracking_status: "🟢" },
    ];
    expect(countMobileCurrentOrders(rows, "all", "", now)).toBe(2);
    expect(countMobilePendingTracking(rows)).toBe(1);
    expect(isCurrentTrackingSent({ facebook_tracking_message: "📌📣 แจ้งเลขพัสดุ" })).toBe(true);
  });

  it("lists distinct ECLIPSE orders even when multiple orders share one chat room", () => {
    const rows = [
      { order_inbox_id: "1", chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "ORD-A", order_time_display: "13/12/2569 10:00" },
      { order_inbox_id: "2", chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "ORD-B", order_time_display: "13/12/2569 10:05" },
      { order_inbox_id: "3", chat_link_key: "p1_t_1", page_id: "p1", thread_id: "t_1", order_number: "ORD-B", order_time_display: "13/12/2569 10:05" },
    ];
    expect(filterMobileEclipseOrderRows(rows, "all", "", now).map(row => row.order_number)).toEqual(["ORD-B", "ORD-A"]);
  });
});
