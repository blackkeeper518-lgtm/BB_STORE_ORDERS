import { describe, expect, it } from "vitest";
import {
  countUnreadChatEvents,
  countUnreadChatMessages,
  filterChatNotificationsForEnabledPages,
  getPendingChatNotificationRooms,
  isChatNotificationPageEnabled,
  markChatNotificationsRead,
  reconcileChatNotificationRows,
  resolveChatNotificationSoundKey,
  resolveInboxOrderSoundKey,
  type ChatNotificationState,
} from "./chat-notifications";

const initial: ChatNotificationState = {
  version: 2,
  initialized: false,
  cursorRowId: null,
  seenMessageKeys: [],
  pending: [],
};

const alertRow = (alertId: number, alertType: "new_message" | "new_order", dedupeKey: string, text: string, threadId = "thread-1") => ({
  _source_table: "inbox_alerts",
  alert_id: alertId,
  page_id: "page-1",
  page_name: "เพจตัวอย่าง",
  thread_id: threadId,
  facebook_name: "ลูกค้าตัวอย่าง",
  dedupe_key: dedupeKey,
  alert_type: alertType,
  preview: text,
  alert_time_display: "11/12/2569 10:00:00",
  occurred_at: "2026-12-11T03:00:00.000Z",
});

describe("chat notification reconciliation", () => {
  it("uses the first alert response as a baseline without alerting historical rows", () => {
    const result = reconcileChatNotificationRows(initial, [alertRow(10, "new_message", "old-1", "ข้อความเดิม")], 100);
    expect(result.newMessageCount).toBe(0);
    expect(result.state.initialized).toBe(true);
    expect(result.state.cursorRowId).toBe("10");
    expect(result.state.seenMessageKeys).toContain("page-1:thread-1:old-1");
    expect(result.state.pending).toEqual([]);
  });

  it("shows the latest occurred_at time instead of a stale alert display time", () => {
    const baseline = reconcileChatNotificationRows(initial, [], 100, "10").state;
    const result = reconcileChatNotificationRows(baseline, [{
      ...alertRow(11, "new_message", "message-11", "ข้อความล่าสุด"),
      occurred_at: "2026-12-12T13:16:36.000Z",
      alert_time_display: "11/12/2569 10:00:00",
    }], 200, "11");

    expect(result.state.pending[0]).toMatchObject({
      messageAt: "12/12/2569 20:16:36",
      updatedAt: Date.parse("2026-12-12T13:16:36.000Z"),
    });
  });

  it("hydrates baseline new_order alerts into the unread count without replaying sounds", () => {
    const result = reconcileChatNotificationRows(initial, [
      { ...alertRow(920, "new_order", "order-today", "COD 250"), order_number: "ORD-920", _baseline_order: true },
    ], 100, "900");

    expect(result.newMessageCount).toBe(0);
    expect(result.changed).toEqual([]);
    expect(result.state.cursorRowId).toBe("900");
    expect(countUnreadChatEvents(result.state, "order")).toBe(1);
    expect(result.state.pending[0]).toMatchObject({ kind: "order", orderNumber: "ORD-920", count: 1 });

    const resumed = reconcileChatNotificationRows(result.state, [
      alertRow(920, "new_order", "order-today", "COD 250"),
      alertRow(901, "new_message", "message-new", "ข้อความใหม่"),
    ], 200, "920");
    expect(resumed.changed.map(item => item.kind)).toEqual(["message"]);
    expect(countUnreadChatEvents(resumed.state, "order")).toBe(1);
  });

  it("expires unread orders and messages at the Bangkok business-day cutoff", () => {
    const oldOrder = {
      key: "page-1:thread-1:order:order-11",
      threadKey: "page-1:thread-1",
      pageId: "page-1",
      threadId: "thread-1",
      pageName: "เพจตัวอย่าง",
      customerName: "ลูกค้าตัวอย่าง",
      message: "COD 250",
      messageId: "order-11",
      messageAt: "11/12/2569 10:00:00",
      orderNumber: "ORD-11",
      count: 1,
      updatedAt: 100,
      kind: "order" as const,
    };
    const oldMessage = { ...oldOrder, key: "page-1:thread-1:message", messageId: "message-11", kind: "message" as const };
    const previousDay: ChatNotificationState = {
      ...initial,
      initialized: true,
      cursorRowId: "20",
      seenMessageKeys: ["page-1:thread-1:order-11", "page-1:thread-1:message-11"],
      pending: [oldOrder, oldMessage],
      businessDay: "2026-12-11",
      orderBaselineBusinessDay: "2026-12-11",
    };

    const result = reconcileChatNotificationRows(previousDay, [], Date.parse("2026-12-12T03:00:00.000Z"), "20");

    expect(result.state.businessDay).toBe("2026-12-12");
    expect(result.state.pending).toEqual([]);
    expect(countUnreadChatEvents(result.state, "order")).toBe(0);
    expect(countUnreadChatMessages(result.state)).toBe(0);
  });

  it("accepts only inbox_alerts and ignores source-table rows", () => {
    const result = reconcileChatNotificationRows(initial, [{
      _source_table: "Cust_Chat⭐BINARY_xXx_STAR",
      id: 11,
      page_id: "page-1",
      thread_id: "thread-1",
      message_id: "customer-message",
      customer_message_text: "ไม่ควรสร้างแจ้งเตือนจากตารางแชทโดยตรง",
    }], 100);
    expect(result.newMessageCount).toBe(0);
    expect(result.state.cursorRowId).toBe("0");
    expect(result.state.pending).toEqual([]);
  });

  it("deduplicates alerts by dedupe_key and groups counts per room and kind", () => {
    const baseline = reconcileChatNotificationRows(initial, [], 100, "10").state;
    const result = reconcileChatNotificationRows(baseline, [
      alertRow(11, "new_message", "message-11", "ข้อความแรก"),
      alertRow(12, "new_message", "message-12", "ข้อความที่สอง"),
      alertRow(13, "new_order", "order-13", "COD 250"),
      alertRow(13, "new_order", "order-13", "COD 250"),
    ], 200, "13");
    expect(result.newMessageCount).toBe(3);
    expect(result.state.pending).toHaveLength(2);
    expect(result.state.pending.find(item => item.kind === "message")?.count).toBe(2);
    expect(result.state.pending.find(item => item.kind === "order")?.count).toBe(1);
    expect(countUnreadChatMessages(result.state)).toBe(2);
  });

  it("keeps each new_order dedupe key as a separate detail and scopes it by page plus thread", () => {
    const baseline = reconcileChatNotificationRows(initial, [], 100, "10").state;
    const result = reconcileChatNotificationRows(baseline, [
      { ...alertRow(11, "new_order", "order-11", "COD 250"), order_number: "ORD-11" },
      { ...alertRow(12, "new_order", "order-12", "COD 350"), order_number: "ORD-12" },
      { ...alertRow(13, "new_order", "order-13", "COD 450"), page_id: "page-2", page_name: "อีกเพจ", order_number: "ORD-13" },
    ], 200, "13");
    const orders = result.state.pending.filter(item => item.kind === "order");

    expect(orders).toHaveLength(3);
    expect(orders.map(item => item.orderNumber)).toEqual(["ORD-11", "ORD-12", "ORD-13"]);
    expect(new Set(orders.map(item => item.key)).size).toBe(3);
    expect(orders.map(item => item.threadKey)).toEqual(["page-1:thread-1", "page-1:thread-1", "page-2:thread-1"]);
    expect(orders[2]?.pageName).toBe("อีกเพจ");
    expect(countUnreadChatEvents(result.state, "order")).toBe(3);
    expect(new Set(orders.map(item => item.threadKey)).size).toBe(2);
    const missingRoom = getPendingChatNotificationRooms(orders, new Set(["page-2:thread-1"]), new Map(), 20);
    expect(missingRoom).toHaveLength(1);
    expect(missingRoom[0]).toMatchObject({ pageId: "page-1", threadId: "thread-1", orderNumber: "ORD-12" });
  });

  it("does not classify a non-order alert as an order just because it has an order number", () => {
    const baseline = reconcileChatNotificationRows(initial, [], 100, "10").state;
    const result = reconcileChatNotificationRows(baseline, [{
      ...alertRow(11, "new_message", "message-11", "มีข้อความใหม่"),
      order_number: "ORD-123",
    }], 200, "11");

    expect(result.state.pending).toHaveLength(1);
    expect(result.state.pending[0]?.kind).toBe("message");
    expect(countUnreadChatEvents(result.state, "order")).toBe(0);
    expect(countUnreadChatMessages(result.state)).toBe(1);
  });

  it("does not create an event for unsupported alert types", () => {
    const baseline = reconcileChatNotificationRows(initial, [], 100, "10").state;
    const result = reconcileChatNotificationRows(baseline, [{
      ...alertRow(11, "new_message", "handoff-11", "ส่งต่อ"),
      alert_type: "handoff",
    }], 200, "11");
    expect(result.newMessageCount).toBe(0);
    expect(result.state.pending).toEqual([]);
    expect(result.state.cursorRowId).toBe("11");
  });

  it("resumes from the last completely observed alert row without replaying it", () => {
    const baseline = reconcileChatNotificationRows(initial, [], 100, "900").state;
    const firstBatch = reconcileChatNotificationRows(baseline, [
      alertRow(901, "new_message", "message-901", "ข้อความ 901"),
      alertRow(902, "new_message", "message-902", "ข้อความ 902"),
    ], 200, "902");
    const resumed = reconcileChatNotificationRows(firstBatch.state, [
      alertRow(902, "new_message", "message-902", "ข้อความ 902"),
      alertRow(903, "new_message", "message-903", "ข้อความ 903"),
    ], 300, "903");
    expect(firstBatch.state.cursorRowId).toBe("902");
    expect(resumed.newMessageCount).toBe(1);
    expect(resumed.state.cursorRowId).toBe("903");
  });

  it("treats alerts after an identity reset as new unread events", () => {
    const staleState = reconcileChatNotificationRows(initial, [], 100, "900").state;
    const rebasedState: ChatNotificationState = {
      ...staleState,
      cursorRowId: "0",
      seenMessageKeys: [],
      pending: [],
    };

    const result = reconcileChatNotificationRows(rebasedState, [
      alertRow(1, "new_message", "after-truncate-1", "ข้อความใหม่หลังล้าง"),
    ], 200, "1");

    expect(result.changed).toHaveLength(1);
    expect(result.state.cursorRowId).toBe("1");
    expect(result.state.pending[0]?.message).toBe("ข้อความใหม่หลังล้าง");
    expect(countUnreadChatMessages(result.state)).toBe(1);
  });

  it("marks one room or all pending rooms read without resetting the cursor", () => {
    const baseline = reconcileChatNotificationRows(initial, [], 100, "10").state;
    const changed = reconcileChatNotificationRows(baseline, [alertRow(11, "new_message", "message-11", "ข้อความใหม่")], 200, "11").state;
    const order = { ...changed.pending[0]!, key: "page-1:thread-1:order:order-12", messageId: "order-12", orderNumber: "ORD-12", kind: "order" as const };
    const stateWithOrder: ChatNotificationState = { ...changed, pending: [...changed.pending, order] };
    const one = markChatNotificationsRead(stateWithOrder, "page-1:thread-1");
    const all = markChatNotificationsRead(stateWithOrder);
    expect(one.pending).toEqual([order]);
    expect(all.pending).toEqual([order]);
    expect(all.cursorRowId).toBe(changed.cursorRowId);
    expect(all.seenMessageKeys).toEqual(changed.seenMessageKeys);
  });
});

describe("per-page chat notification settings", () => {
  it("keeps existing pages enabled unless explicitly disabled", () => {
    expect(isChatNotificationPageEnabled("page-1", {})).toBe(true);
    expect(isChatNotificationPageEnabled("page-1", { "page-1": true })).toBe(true);
    expect(isChatNotificationPageEnabled("page-1", { "page-1": false })).toBe(false);
  });

  it("filters only notifications from pages explicitly switched off", () => {
    const items = [
      { pageId: "page-1", threadKey: "page-1:thread-1" },
      { pageId: "page-2", threadKey: "page-2:thread-2" },
    ];
    expect(filterChatNotificationsForEnabledPages(items, { "page-1": false })).toEqual([items[1]]);
  });
});

describe("per-page chat notification sounds", () => {
  it("uses a page-specific sound without changing the default sound for other pages", () => {
    const pageSounds = { "page-1": "bell-page" };
    expect(resolveChatNotificationSoundKey("page-1", pageSounds, "default-ping")).toBe("bell-page");
    expect(resolveChatNotificationSoundKey("page-2", pageSounds, "default-ping")).toBe("default-ping");
  });

  it("falls back to the global default when no global sound is configured", () => {
    expect(resolveChatNotificationSoundKey("page-2", {}, undefined)).toBeUndefined();
  });

  it("resolves order sounds from the new inbox-specific page settings", () => {
    const orderPageSounds = { "page-1": "order-bell" };
    expect(resolveInboxOrderSoundKey("page-1", orderPageSounds, "order-default")).toBe("order-bell");
    expect(resolveInboxOrderSoundKey("page-2", orderPageSounds, "order-default")).toBe("order-default");
  });
});
