import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHAT_CUSTOMER_TABLE,
  CHAT_HUB_VIEW,
  CHAT_PAGE_TABLE,
  CHAT_PAGE_TOKEN_TABLE,
  checkChatConnection,
  fetchChatMessageRows,
  fetchChatThreadRows,
  fetchChatThreadRowsPage,
} from "../../../server/supabase";
import { extractChatImageUrls, mapChatRowsToMessages, mapChatRowsToThreads, reconcileOptimisticMessages } from "./canonical";
import { mergeChatHistoryRows } from "./chat-activity";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("ChatHub read contract v5", () => {
  it("reads Cust and Pg source tables with dedicated Chat credentials", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({ url, init });
      const isPage = url.includes(encodeURIComponent(CHAT_PAGE_TABLE));
      return new Response(JSON.stringify(isPage
        ? [{ speaker: "page", id: 2, message_text: "page message" }]
        : [{ speaker: "customer", id: 1, facebook_name: "Facebook customer", message_text: "customer message" }]), { status: 200, headers: { "content-type": "application/json" } });
    });

    const rows = await fetchChatThreadRows();
    expect(requests).toHaveLength(2);
    expect(requests.map(url => url.url)).toEqual(expect.arrayContaining([
      expect.stringContaining(`/rest/v1/${encodeURIComponent(CHAT_CUSTOMER_TABLE)}?`),
      expect.stringContaining(`/rest/v1/${encodeURIComponent(CHAT_PAGE_TABLE)}?`),
    ]));
    expect(requests.filter(({ url }) => new URL(url).searchParams.get("select") === "*")).toHaveLength(2);
    expect(requests.some(({ url }) => url.includes(encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)))).toBe(false);
    expect(rows.map(row => row._source_table)).toEqual([CHAT_CUSTOMER_TABLE, CHAT_PAGE_TABLE]);
    expect(requests.every(({ init }) => (init?.headers as Record<string, string>).Authorization === "Bearer test-chat-service-role-key")).toBe(true);
  });

  it("keeps the main CHAT_HUB room snapshot free of order and parcel fields", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    await fetchChatThreadRows(undefined, "mobile");
    const hubRequest = requests.find(url => url.includes(encodeURIComponent(CHAT_HUB_VIEW)));
    expect(hubRequest).toBeTruthy();
    const select = new URL(hubRequest!).searchParams.get("select") || "";
    expect(select).not.toMatch(/tracking|parcel|order_number|order_time/i);
  });

  it("loads recent chat rows in bounded pages without truncating the 10000-row window", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: string[] = [];
    const firstCustomerPage = Array.from({ length: 1000 }, (_, index) => ({ page_id: "page-customer", thread_id: `thread-${index}`, occurred_at: "2026-12-06T00:00:00.000Z" }));
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      const parsed = new URL(url);
      if (!url.includes(encodeURIComponent(CHAT_CUSTOMER_TABLE))) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
      return new Response(JSON.stringify(parsed.searchParams.get("offset") === "1000" ? [{ page_id: "page-customer", thread_id: "thread-extra", occurred_at: "2026-12-05T23:59:00.000Z" }] : firstCustomerPage), { status: 200, headers: { "content-type": "application/json" } });
    });

    const rows = await fetchChatThreadRows();

    expect(requests).toHaveLength(3);
    expect(rows).toHaveLength(1001);
    expect(requests.every(request => new URL(request).searchParams.get("limit") === "1000")).toBe(true);
    expect(requests.some(request => new URL(request).searchParams.get("offset") === "1000")).toBe(true);
  });

  it("loads a lightweight Mobile Inbox chunk and returns the next offset", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      const isCustomer = url.includes(encodeURIComponent(CHAT_CUSTOMER_TABLE));
      const rows = isCustomer
        ? Array.from({ length: 500 }, (_, index) => ({ page_id: "page-1", thread_id: `thread-${index}`, occurred_at: "2026-12-06T00:00:00.000Z" }))
        : [{ page_id: "page-2", thread_id: "page-page", occurred_at: "2026-12-06T00:00:00.000Z" }];
      return new Response(JSON.stringify(rows), { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await fetchChatThreadRowsPage(0);

    expect(requests).toHaveLength(2);
    expect(requests.every(request => new URL(request).searchParams.get("limit") === "500")).toBe(true);
    expect(requests.every(request => new URL(request).searchParams.get("offset") === null)).toBe(true);
    expect(result.rows).toHaveLength(501);
    expect(result.rows[0]._source_table).toBe(CHAT_CUSTOMER_TABLE);
    expect(result.rows.at(-1)?._source_table).toBe(CHAT_PAGE_TABLE);
    expect(result.nextOffset).toBe(500);
  });

  it("stops Mobile Inbox pagination when both table chunks are shorter than the batch size", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    vi.stubGlobal("fetch", async () => new Response("[]", { status: 200, headers: { "content-type": "application/json" } }));

    const result = await fetchChatThreadRowsPage(500);

    expect(result.rows).toEqual([]);
    expect(result.nextOffset).toBeNull();
  });

  it("keeps MobileInbox tracking off the main room cards and never reads ROOM 03", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      if (url.includes(encodeURIComponent(CHAT_PAGE_TOKEN_TABLE))) return new Response("[{\"page_id\":\"page-four\",\"status\":\"OFF\"}]", { status: 200, headers: { "content-type": "application/json" } });
      if (url.includes(encodeURIComponent(CHAT_CUSTOMER_TABLE))) return new Response(JSON.stringify([{ page_id: "page-four", thread_id: "thread-four", chat_link_key: "link-four", message_id: "c-four", message_text: "สวัสดี", occurred_at: "2026-11-26T03:00:00.000Z", order_time_display: "26/11/69 10:00:00", order_number_display: "ORD-FOUR-001", tracking_number: "TH-FOUR-001", drakside_tracking_message: "ข้อความดาร์กไซด์ TH-FOUR-001", facebook_tracking_message: "เลขพัสดุ TH-FOUR-001" }]), { status: 200, headers: { "content-type": "application/json" } });
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    const rows = await fetchChatThreadRows(undefined, "mobile");
    expect(rows).toEqual([]);
    expect(requests.some(url => url.includes(encodeURIComponent("xXx_🧿RDERCONTROL_xXx")))).toBe(false);
    expect(requests.some(url => url.includes(encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)))).toBe(false);
    expect(requests.every(url => url.startsWith("https://zxmczmgmtbnammtljdls.supabase.co/rest/v1/"))).toBe(true);
  });

  it("reads Four tracking/order fields from chat_order_inbox even before auto-send succeeds", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes(encodeURIComponent("chat_order_inbox_current"))) {
        return new Response(JSON.stringify([{
          id: 77, page_id: "page-four", thread_id: "thread-four",
          chat_link_key: "four-room-key", facebook_name: "เจ๊บี", phone: "0625609884",
          order_number: "ORD-FOUR-002", tracking_number: "TH45089F92VQ7A",
          drakside_tracking_message: "📦 เลขพัสดุ TH45089F92VQ7A", parcel_status_emoji: "🟡",
          occurred_at: "2026-12-12T07:46:22.000Z",
        }]), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response(JSON.stringify([{
        page_id: "page-four", thread_id: "thread-four", chat_link_key: "four-room-key",
        facebook_name: "เจ๊บี", preview: "สั่งซื้อแล้ว", occurred_at: "2026-12-12T07:40:00.000Z",
      }]), { status: 200, headers: { "content-type": "application/json" } });
    });

    const rows = await fetchChatThreadRows(undefined, "mobile");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      chat_link_key: "four-room-key", order_number: "ORD-FOUR-002", tracking_number: "TH45089F92VQ7A",
      drakside_tracking_message: "📦 เลขพัสดุ TH45089F92VQ7A", parcel_status_emoji: "🟡", phone: "0625609884",
    });
  });

  it("does not create a room card from a current order row without CHAT_HUB", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes(encodeURIComponent("chat_order_inbox_current"))) {
        return new Response(JSON.stringify([{
          order_inbox_id: 88, page_id: "page-only", thread_id: "thread-only",
          chat_link_key: "page-only_thread-only", order_number: "ORD-ONLY",
          tracking_number: "TH-ONLY", facebook_tracking_status: "⚡SENT",
          occurred_at: "2026-12-13T00:00:00.000Z",
        }]), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    const rows = await fetchChatThreadRows(undefined, "mobile");
    expect(rows).toEqual([]);
  });

  it("cannot redirect Chat reads with a legacy credential argument", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({ url: String(input), init });
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    await fetchChatThreadRows({ url: "https://browser-chat.supabase.co", serviceRoleKey: "browser-chat-key" });
    expect(requests).toHaveLength(2);
    expect(requests.every(({ url }) => url.startsWith("https://server-chat.supabase.co/rest/v1/"))).toBe(true);
    expect(requests.every(({ init }) => (init?.headers as Record<string, string>).Authorization === "Bearer server-chat-key")).toBe(true);
  });

  it("filters selected-room messages in both source-table requests", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    await expect(fetchChatMessageRows({ pageId: "page-1", threadId: "thread-1" })).resolves.toEqual([]);
    expect(requests).toHaveLength(2);
    expect(requests.some(request => request.includes(encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)))).toBe(false);
    for (const request of requests) {
      const url = new URL(request);
      expect(url.pathname).toContain("/rest/v1/");
      expect(url.searchParams.get("page_id")).toBe("eq.page-1");
      expect(url.searchParams.get("thread_id")).toBe("eq.thread-1");
      expect(url.searchParams.get("select")).toBe("*");
      expect(url.searchParams.has("occurred_at")).toBe(false);
    }
  });

  it("checks all ten Room 02 tables without returning token values or rows", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({ url: String(input), init });
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await checkChatConnection();
    expect(result.checked).toHaveLength(10);
    expect(result.results).toHaveLength(10);
    expect(result.results.every(room => room.status === "ready")).toBe(true);
    expect(requests).toHaveLength(10);
    expect(requests.every(({ url }) => new URL(url).searchParams.get("limit") === "0")).toBe(true);
    expect(requests.some(({ url }) => url.includes(encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)) && url.includes("select=page_id%2Caccess_token"))).toBe(true);
    expect(requests.every(({ init }) => (init?.headers as Record<string, string>).Authorization === "Bearer test-chat-service-role-key")).toBe(true);
    expect(JSON.stringify(result)).not.toContain("access_token");
    expect(JSON.stringify(result)).not.toContain("test-chat-service-role-key");
  });

  it("returns per-table Chat status when one room cannot be read", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://zxmczmgmtbnammtljdls.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-chat-service-role-key");
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      return url.includes("/rest/v1/line_channels?")
        ? new Response("not found", { status: 404 })
        : new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await checkChatConnection();
    expect(requests).toHaveLength(12); // ตารางที่อ่านไม่ได้ถูกลองซ้ำ 3 ครั้ง
    expect(requests.filter(url => url.includes("/rest/v1/line_channels?")).length).toBe(3);
    expect(result.checked).toHaveLength(9);
    expect(result.results.find(room => room.name === "line_channels")).toEqual({ name: "line_channels", status: "error" });
    expect(result.results.filter(room => room.status === "ready")).toHaveLength(9);
    expect(JSON.stringify(result)).not.toContain("test-chat-service-role-key");
  });

  it("treats delivery_status as optional instead of requiring it in every row", () => {
    const baseRow = {
      page_id: "page-1",
      page_name: "เจ๊บี 🅱🅱",
      thread_id: "thread-1",
      customer_name: "ลูกค้าตัวอย่าง",
      speaker: "customer",
      message_text: "ข้อความทดสอบ",
    };
    const [withStatus] = mapChatRowsToThreads([{ ...baseRow, delivery_status: "🔥SENT" }]);
    const [withoutStatus] = mapChatRowsToThreads([baseRow]);
    expect(withStatus.delivery_status).toBe("🔥SENT");
    expect(withoutStatus.delivery_status).toBeNull();
  });

  it("keeps the Facebook tracking message when it is the only populated tracking field", () => {
    const [thread] = mapChatRowsToThreads([{
      _source_table: "🌠BINARY_xXx_CHAT_HUB",
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "page",
      message_text: "ส่งเลขพัสดุแล้ว",
      facebook_tracking_message: "📌 แจ้งเลขพัสดุ: TH123456789TH",
      occurred_at: "2026-12-09T10:00:00.000Z",
    }]);

    expect(thread.facebook_tracking_message).toBe("📌 แจ้งเลขพัสดุ: TH123456789TH");
    expect(thread.drakside_tracking_message).toBeNull();
    expect(thread.tracking_number).toBeNull();
  });

  it("uses facebook_name first and never displays the bill customer_name as the room name", () => {
    const [thread] = mapChatRowsToThreads([
      {
        page_id: "page-1",
        thread_id: "thread-1",
        speaker: "customer",
        facebook_name: "ชื่อ Facebook จาก API",
        customer_name: "ชื่อในบิล",
        message_text: "สวัสดี",
        occurred_at: "2026-11-13T08:00:00.000Z",
      },
      {
        page_id: "page-1",
        thread_id: "thread-1",
        speaker: "page",
        customer_name: "ชื่อบิลแถวล่าสุด",
        message_text: "ตอบกลับ",
        occurred_at: "2026-11-13T08:01:00.000Z",
      },
    ]);
    expect(thread.customerName).toBe("ชื่อ Facebook จาก API");
  });

  it("does not replace a missing Facebook name with the bill customer_name", () => {
    const [thread] = mapChatRowsToThreads([{
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "customer",
      customer_name: "ชื่อจากแถวแชท",
      recipient_name: "ชื่อผู้รับ",
      message_text: "สวัสดี",
    }]);

    expect(thread.customerName).toBe("");
  });

  it("does not create an empty room from rows without page_id or thread_id", () => {
    const threads = mapChatRowsToThreads([
      { page_id: null, thread_id: null, speaker: "customer", customer_name: "ไม่มีห้อง", message_text: "metadata" },
      { page_id: "page-1", thread_id: "", speaker: "page", page_name: "เพจ", message_text: "ไม่มีคีย์" },
      { page_id: "page-1", thread_id: "thread-1", speaker: "customer", facebook_name: "ชื่อ Facebook จริง", customer_name: "ชื่อในบิล", message_text: "มีห้อง" },
    ]);

    expect(threads).toHaveLength(1);
    expect(threads[0].key).toBe("page-1:thread-1");
    expect(threads[0].customerName).toBe("ชื่อ Facebook จริง");
  });

  it("does not create an empty room from a delivery-status-only row", () => {
    const threads = mapChatRowsToThreads([{
      _source_table: CHAT_PAGE_TABLE,
      page_id: "page-1",
      thread_id: "thread-status-only",
      speaker: "page",
      delivery_status: "🔥SENT",
      parcel_status_emoji: "🔴",
      tracking_number: "TH123456789",
      message_text: null,
      facebook_tracking_message: null,
    }]);

    expect(threads).toEqual([]);
  });

  it("uses CHAT_HUB preview text when the per-side message fields are empty", () => {
    const [thread] = mapChatRowsToThreads([{
      _source_table: "🌠BINARY_xXx_CHAT_HUB",
      source_table: CHAT_PAGE_TABLE,
      speaker: "page",
      page_id: "page-1",
      thread_id: "thread-1",
      preview: "ข้อความล่าสุดจาก preview",
      customer_message_text: "ข้อความล่าสุดจาก preview",
      page_message_text: null,
      message_text: null,
      has_attachment: false,
      occurred_at: "2026-12-09T08:37:55.000Z",
    }]);

    expect(thread.preview).toBe("ข้อความล่าสุดจาก preview");
  });

  it("does not create a room from page-only rows", () => {
    const threads = mapChatRowsToThreads([{
      _source_table: CHAT_PAGE_TABLE,
      page_id: "page-only",
      thread_id: "thread-only",
      message_text: "ข้อความที่เพจส่งออกไป",
      occurred_at: "2026-11-14T04:50:06.000Z",
    }]);

    expect(threads).toEqual([]);
  });

  it("preserves the existing order-slot and tracking fields for ChatHub filters", () => {
    const [thread] = mapChatRowsToThreads([{
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "page",
      page_name: "เพจตัวอย่าง",
      facebook_name: "ลูกค้าตัวอย่าง",
      message_text: "มีเลขพัสดุแล้ว",
      time_slot_label: "🌤 ออเดอร์รอบบ่าย [สั่ง:13/11/2026 18:11 น.]",
      tracking_number: "TH123456789",
      tracking_created_at: "2026-11-12T00:00:00.000Z",
      parcel_status_emoji: "🔴",
    }, {
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "customer",
      message_text: "ลูกค้าทักเข้ามา",
    }]);

    expect(thread.timeSlotLabel).toContain("ออเดอร์รอบบ่าย");
    expect(thread.tracking_number).toBe("TH123456789");
    expect(thread.trackingAgeMs).toBeGreaterThan(24 * 60 * 60 * 1000);
    expect(thread.parcel_status_emoji).toBe("🔴");
  });

  it("does not expose an old parcel when the room has a newer order", () => {
    const [thread] = mapChatRowsToThreads([{
      page_id: "page-1", thread_id: "thread-1", speaker: "page", message_text: "เลขเก่า",
      occurred_at: "2026-11-13T08:00:00.000Z", order_time_display: "13/11/69 15:00:00",
      tracking_number: "TH-OLD-001", facebook_tracking_message: "เลขพัสดุเก่า TH-OLD-001",
    }, {
      page_id: "page-1", thread_id: "thread-1", speaker: "customer", message_text: "สั่งออเดอร์ใหม่",
      occurred_at: "2026-11-14T08:00:00.000Z", order_time_display: "14/11/69 15:00:00",
      order_number_display: "ORD-NEW-001",
    }]);

    expect(thread.order_number_display).toBe("ORD-NEW-001");
    expect(thread.tracking_number).toBeUndefined();
    expect(thread.facebook_tracking_message).toBeUndefined();
  });

  it("keeps the newest parcel bundle together even when rows arrive out of order", () => {
    const [thread] = mapChatRowsToThreads([{
      page_id: "page-1", thread_id: "thread-1", speaker: "page", message_text: "เลขใหม่",
      occurred_at: "2026-11-14T08:00:00.000Z", order_time_display: "14/11/69 15:00:00",
      tracking_number: "TH-NEW-002", facebook_tracking_message: "ข้อความแต่งหล่อ TH-NEW-002",
    }, {
      page_id: "page-1", thread_id: "thread-1", speaker: "customer", message_text: "ข้อความเก่า",
      occurred_at: "2026-11-13T08:00:00.000Z", order_time_display: "13/11/69 15:00:00",
      tracking_number: "TH-OLD-001", facebook_tracking_message: "ข้อความเก่า TH-OLD-001",
    }]);

    expect(thread.tracking_number).toBe("TH-NEW-002");
    expect(thread.facebook_tracking_message).toContain("TH-NEW-002");
  });

  it("sorts rooms by the latest speaker-specific Thai message time and counts customer messages", () => {
    const threads = mapChatRowsToThreads([
      {
        page_id: "page-1", thread_id: "thread-old-activity", speaker: "customer",
        facebook_name: "ลูกค้าเก่า", message_text: "ทักมา", customer_message_time_th: "15/11/2569 08:01:00",
        occurred_at: "2026-11-15T01:01:00.000Z",
      },
      {
        page_id: "page-1", thread_id: "thread-old-activity", speaker: "page",
        facebook_name: "ลูกค้าเก่า", message_text: "ตอบกลับ", page_message_time_th: "15/11/2569 08:06:00",
        occurred_at: "2026-11-15T01:06:00.000Z",
      },
      {
        page_id: "page-1", thread_id: "thread-new-customer", speaker: "customer",
        facebook_name: "ลูกค้าใหม่", message_text: "มีข้อความใหม่", customer_message_time_th: "15/11/2569 08:05:00",
        occurred_at: "2026-11-15T01:05:00.000Z",
      },
    ]);

    expect(threads.map(thread => thread.key)).toEqual([
      "page-1:thread-old-activity",
      "page-1:thread-new-customer",
    ]);
    expect(threads[0].latestAt).toBe("2026-11-15T01:06:00.000Z");
    expect(threads[0].customerMessageCount).toBe(1);
    expect(threads[1].customerMessageCount).toBe(1);
  });

  it("keeps search tokens from every order row in the same room", () => {
    const [thread] = mapChatRowsToThreads([
      { page_id: "page-1", thread_id: "thread-1", speaker: "customer", facebook_name: "ลูกค้า", message_text: "สั่งรอบแรก", phone: "0811111111", order_number: "ORD-OLD-001" },
      { page_id: "page-1", thread_id: "thread-1", speaker: "page", message_text: "ยืนยันรอบล่าสุด", phone: "0899999999", order_number: "ORD-NEW-002" },
    ]);

    expect(thread.searchText).toContain("ORD-OLD-001");
    expect(thread.searchText).toContain("ORD-NEW-002");
    expect(thread.searchText).toContain("0811111111");
  });

  it("reconciles sent optimistic messages by provider message_id, not duplicate text", () => {
    const optimistic = [{ id: "optimistic-1", messageId: "meta-new", text: "👍", direction: "outbound" }];
    const previousSameText = [{ messageId: "meta-old", text: "👍", direction: "outbound" }];
    const persistedSameMessage = [{ messageId: "meta-new", text: "👍", direction: "outbound" }];
    expect(reconcileOptimisticMessages(optimistic, previousSameText)).toEqual(optimistic);
    expect(reconcileOptimisticMessages(optimistic, persistedSameMessage)).toEqual([]);
  });

  it("keeps an unconfirmed optimistic message across another room refresh", () => {
    const optimistic = [{ id: "optimistic-2", page_id: "page-1", thread_id: "thread-1", messageId: "meta-new", text: "ตอบแล้ว", direction: "outbound" }];
    const otherRoomSameProviderId = [{ page_id: "page-1", thread_id: "thread-2", messageId: "meta-new", text: "ตอบแล้ว", direction: "outbound" }];

    expect(reconcileOptimisticMessages(optimistic, otherRoomSameProviderId)).toEqual(optimistic);
  });

  it("reconciles only with a renderable persisted row from the same room and provider id", () => {
    const optimistic = [{ id: "optimistic-3", page_id: "page-1", thread_id: "thread-1", messageId: "meta-new", text: "ตอบแล้ว", direction: "outbound" }];
    const persisted = [{ page_id: "page-1", thread_id: "thread-1", messageId: "meta-new", text: "ตอบแล้ว", direction: "outbound" }];

    expect(reconcileOptimisticMessages(optimistic, persisted)).toEqual([]);
  });

  it("keeps the optimistic bubble while a matching history row has no renderable content", () => {
    const optimistic = [{ id: "optimistic-4", page_id: "page-1", thread_id: "thread-1", messageId: "meta-new", text: "ตอบแล้ว", direction: "outbound" }];
    const incompleteHistoryRow = [{ page_id: "page-1", thread_id: "thread-1", messageId: "meta-new", text: "", direction: "outbound" }];

    expect(reconcileOptimisticMessages(optimistic, incompleteHistoryRow)).toEqual(optimistic);
  });

  it("reconciles a matching image message when its attachment is renderable", () => {
    const optimistic = [{ id: "optimistic-5", page_id: "page-1", thread_id: "thread-1", messageId: "meta-image", text: "ส่งรูปภาพ", direction: "outbound" }];
    const persistedImage = [{ page_id: "page-1", thread_id: "thread-1", messageId: "meta-image", direction: "outbound", attachmentsJson: '[{"url":"https://example.com/photo.jpg"}]' }];

    expect(reconcileOptimisticMessages(optimistic, persistedImage)).toEqual([]);
  });

  it("uses the per-message text and time for bubbles instead of room snapshots", () => {
    const row = {
      _source_table: CHAT_CUSTOMER_TABLE,
      id: 41,
      page_id: "page-1",
      page_name: "ร้านตัวอย่าง",
      portal_key: "ST_06",
      chat_link_key: "page-1_t_thread-1",
      thread_id: "thread-1",
      customer_id: "customer-1",
      recipient_id: "customer-1",
      customer_name: "ลูกค้าตัวอย่าง",
      phone: "0812345678",
      message_id: "message-1",
      speaker: "customer",
      message_text: "ส่งของยังคัย",
      message_raw: "ข้อความต้องไม่ถูกใช้",
      customer_latest_message: "ส่งของยังคัย",
      customer_message_time_th: "09/11/2569 11:50:06",
      page_latest_message: "Your AI agent transferred this chat to you.",
      page_message_time_th: "09/11/2569 11:50:27",
      message_time_display: "09/11 11:50",
      time_th: "09/11/2569 11:50:06",
      occurred_at: "2026-11-09T04:50:06.000Z",
      time: "2026-11-09T04:50:06.000Z",
      upsert_key: "ST_06_ORD-081126-192451_0615107528_22180",
      order_number: "ORD-081126-192451",
      order_time_display: "09/11 11:50",
      cod_amount: 990,
      parcel_status_emoji: "⚡SENT",
      delivery_status: "🔥SENT",
    };

    const [message] = mapChatRowsToMessages([row]);
    expect(message.text).toBe("ส่งของยังคัย");
    expect(message.message_text).toBe("ส่งของยังคัย");
    expect(message.customerLatestMessage).toBe("ส่งของยังคัย");
    expect(message.pageLatestMessage).toBeNull();
    expect(message.customerMessageTimeTh).toBe("09/11/2569 11:50:06");
    expect(message.pageMessageTimeTh).toBeNull();

    const [thread] = mapChatRowsToThreads([row]);
    expect(thread.preview).toBe("ส่งของยังคัย");
    expect(thread.customerLatestMessage).toBe("ส่งของยังคัย");
    expect(thread.pageLatestMessage).toBeNull();
    expect(thread.customerPhone).toBe("0812345678");
    expect(thread.upsert_key).toBe("ST_06_ORD-081126-192451_0615107528_22180");
    expect(thread.order_number).toBe("ORD-081126-192451");
    expect(thread.cod_amount).toBe(990);
    expect(thread.parcel_status_emoji).toBe("⚡SENT");
    expect(thread.delivery_status).toBe("🔥SENT");
  });

  it("ignores removed customer_latest_message when the customer source row has no message_text", () => {
    const messages = mapChatRowsToMessages([{
      _source_table: CHAT_CUSTOMER_TABLE,
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "CUSTOMER",
      facebook_name: "ลูกค้าตัวอย่าง",
      message_text: null,
      customer_latest_message: "ลูกค้าทักมาก่อน ขอเช็กค่าส่งหน่อยค่ะ",
      page_latest_message: "Your AI agent transferred this chat to you.",
      occurred_at: "2026-11-13T08:00:00.000Z",
    }]);

    expect(messages).toHaveLength(0);
  });

  it("reads the base message_text field when the per-message migration is absent", () => {
    const [message] = mapChatRowsToMessages([{
      _source_table: CHAT_PAGE_TABLE,
      id: 55,
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "page",
      message_text: "📷 ส่งรูปภาพ",
      has_attachment: true,
      attachment_url: "https://cdn.example.test/photo.jpg",
      occurred_at: "2026-11-23T00:00:00.000Z",
    }]);

    expect(message.direction).toBe("outbound");
    expect(message.text).toBe("📷 ส่งรูปภาพ");
    expect(message.attachmentsJson).toContain("https://cdn.example.test/photo.jpg");
  });

  it("keeps one image when an attachment repeats a thumbs-up URL across preview and signed variants", () => {
    const images = extractChatImageUrls([
      { url: "https://cdn.example.test/thumbs-up.png?token=first", preview_url: "https://cdn.example.test/thumbs-up.png?size=small#preview" },
      "https://cdn.example.test/thumbs-up.png?token=second#original",
    ]);

    expect(images).toEqual(["https://cdn.example.test/thumbs-up.png?token=first"]);
  });

  it("falls back to generic text fields while keeping the source-table speaker", () => {
    const [message] = mapChatRowsToMessages([{
      _source_table: CHAT_CUSTOMER_TABLE,
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "page",
      text: "ข้อความจากแถว legacy",
      occurred_at: "2026-11-23T00:00:00.000Z",
    }]);

    expect(message.senderType).toBe("customer");
    expect(message.text).toBe("ข้อความจากแถว legacy");
  });

  it("preserves explicit system speakers so they cannot be selected as customer messages", () => {
    const [message] = mapChatRowsToMessages([{
      _source_table: CHAT_CUSTOMER_TABLE,
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "system",
      message_text: "ข้อความแจ้งเตือนของระบบ",
    }]);

    expect(message.senderType).toBe("system");
    expect(message.direction).toBe("inbound");
  });

  it("expands both customer and page fields from a legacy summary row", () => {
    const messages = mapChatRowsToMessages([{
      _source_table: CHAT_PAGE_TABLE,
      id: 103,
      page_id: "page-1",
      thread_id: "thread-1",
      message_text: null,
      customer_latest_message: "🔥ร้อนๆมีป่าว",
      customer_message_time_th: "14/11/2569 11:17:38",
      page_latest_message: "รับโปรลับในแชทนะเจ้าค่ะ",
      page_message_time_th: "14/11/2569 11:17:37",
      time_th: "14/11/2569 10:00:00",
    }]);

    expect(messages).toHaveLength(2);
    expect(messages.map(message => [message.senderType, message.text])).toEqual([
      ["page", "รับโปรลับในแชทนะเจ้าค่ะ"],
      ["customer", "🔥ร้อนๆมีป่าว"],
    ]);
    expect(messages.map(message => message.timeTh)).toEqual([
      "14/11/2569 11:17:37",
      "14/11/2569 11:17:38",
    ]);
  });

  it("maps customer_message_text/page_message_text to separate per-message bubbles", () => {
    const messages = mapChatRowsToMessages([
      {
        _source_table: CHAT_CUSTOMER_TABLE,
        id: 101, page_id: "page-1", thread_id: "thread-1", speaker: "customer",
        source_lane: "🌌ST_CHAT", message_text: null,
        customer_message_text: "ลูกค้าทักสด", page_message_text: null,
        occurred_at: "2026-11-15T10:04:18.000Z", time_th: "15/11/2569 17:04:18", message_id: "customer-101",
      },
      {
        _source_table: CHAT_PAGE_TABLE,
        id: 102, page_id: "page-1", thread_id: "thread-1", speaker: "page",
        customer_message_text: null, page_message_text: "เพจตอบสด",
        occurred_at: "2026-11-15T10:06:46.000Z", time_th: "15/11/2569 17:06:46", message_id: "page-102",
      },
    ]);

    expect(messages.map(message => [message.senderType, message.text, message.message_text, message.timeTh])).toEqual([
      ["customer", "ลูกค้าทักสด", "ลูกค้าทักสด", "15/11/2569 17:04:18"],
      ["page", "เพจตอบสด", "เพจตอบสด", "15/11/2569 17:06:46"],
    ]);
    expect(messages[0].customer_message_text).toBe("ลูกค้าทักสด");
    expect(messages[0].source_lane).toBe("🌌ST_CHAT");
  });

  it("preserves room history when structural sharing merges mapped bubbles after refresh", () => {
    const initial = mapChatRowsToMessages([
      {
        _source_table: CHAT_CUSTOMER_TABLE,
        page_id: "page-1", thread_id: "thread-1", message_row_id: 101,
        message_id: "customer-101", speaker: "customer", customer_message_text: "ข้อความก่อนส่ง",
        occurred_at: "2026-12-12T10:00:00.000Z",
      },
    ]);
    const refreshed = mapChatRowsToMessages([
      {
        _source_table: CHAT_CUSTOMER_TABLE,
        page_id: "page-1", thread_id: "thread-1", message_row_id: 101,
        message_id: "customer-101", speaker: "customer", customer_message_text: "ข้อความก่อนส่ง",
        occurred_at: "2026-12-12T10:00:00.000Z",
      },
      {
        _source_table: CHAT_PAGE_TABLE,
        page_id: "page-1", thread_id: "thread-1", message_row_id: 102,
        message_id: "page-102", speaker: "page", page_message_text: "ข้อความที่เพิ่งส่ง",
        occurred_at: "2026-12-12T10:01:00.000Z",
      },
    ]);

    const merged = mergeChatHistoryRows(initial, refreshed, 300, "page-1:thread-1");

    expect(merged.map(message => message.text)).toEqual(["ข้อความที่เพิ่งส่ง", "ข้อความก่อนส่ง"]);
    expect(merged.map(message => message.id)).toEqual(["Pg_Chat⭐BINARY_xXx_STAR:102:page", "Cust_Chat⭐BINARY_xXx_STAR:101:customer"]);
  });

  it("keeps a late-arriving old-time message in history but never replaces the room's newest preview", () => {
    const threads = mapChatRowsToThreads([
      {
        _source_table: CHAT_CUSTOMER_TABLE, id: 900,
        page_id: "page-1", thread_id: "thread-1", speaker: "customer", facebook_name: "ลูกค้าทดสอบ",
        customer_message_text: "ข้อความล่าสุดจริง", occurred_at: "2026-11-15T10:22:29.000Z", time_th: "15/11/2569 17:22:29", message_id: "newest-message",
      },
      {
        _source_table: CHAT_CUSTOMER_TABLE, id: 901,
        page_id: "page-1", thread_id: "thread-1", speaker: "customer", facebook_name: "ลูกค้าทดสอบ",
        customer_message_text: "ข้อความเก่าที่เพิ่งไหลมาช้า", occurred_at: "2026-11-15T10:04:18.000Z", time_th: "15/11/2569 17:04:18", message_id: "late-old-message",
      },
    ]);

    expect(threads).toHaveLength(1);
    expect(threads[0].latestAt).toBe("2026-11-15T10:22:29.000Z");
    expect(threads[0].preview).toBe("ข้อความล่าสุดจริง");
    expect(threads[0].latestCustomerMessage).toBe("ข้อความล่าสุดจริง");
    expect(threads[0].chatTimeline).toEqual([
      "[ลูกค้า] ข้อความเก่าที่เพิ่งไหลมาช้า",
      "[ลูกค้า] ข้อความล่าสุดจริง",
    ]);
  });

  it("deduplicates by message_id even when dedupe_key differs, preserving same text with distinct IDs", () => {
    const [first, duplicate, repeatedText] = [
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-1", thread_id: "thread-1", speaker: "customer", message_id: "message-1", dedupe_key: "page-1|thread-1|message-1", message_text: "ครับ", occurred_at: "2026-11-14T04:00:00.000Z" },
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-1", thread_id: "thread-1", speaker: "customer", message_id: "message-1", dedupe_key: "different-dedupe-key", message_text: "ครับ", occurred_at: "2026-11-14T04:00:00.000Z" },
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-1", thread_id: "thread-1", speaker: "customer", message_id: "message-2", dedupe_key: "page-1|thread-1|message-2", message_text: "ครับ", occurred_at: "2026-11-14T04:01:00.000Z" },
    ];

    const messages = mapChatRowsToMessages([first, duplicate, repeatedText]);
    expect(messages).toHaveLength(2);
    expect(messages.map(message => message.messageId)).toEqual(["message-1", "message-2"]);
  });

  it("uses the source table as authority when speaker metadata is wrong", () => {
    const [message] = mapChatRowsToMessages([{
      _source_table: CHAT_CUSTOMER_TABLE,
      source_side: "page",
      page_id: "page-1",
      thread_id: "thread-1",
      speaker: "page",
      message_text: "ข้อความจากลูกค้า",
      occurred_at: "2026-11-09T04:50:06.000Z",
    }]);

    expect(message.senderType).toBe("customer");
    expect(message.direction).toBe("inbound");
    expect(message.side).toBe("left");
  });

  it("marks each room once for page-sent bills and preserves n8n ORD counts", () => {
    const compactBill = "COD 220 อมร บ้านเลขที่ 12 ซอย 3 กรุงเทพฯ 10110 โทร 0812345678\nซีวอสแดง 1";
    const summaryBill = "🍁[สรุปรายการสั่งซื้อ]\nเลขออเดอร์: ORD-261126-062741\nเวลาสั่งซื้อ: 26/11/2026 06:27:41\nเพจ: ST STORE\nCOD: ฿220 บาท\nรายการสินค้า:\nSEVIOS_GREEN x 1";
    const closedBill = "🚨 [สถานะ: ปิดยอดสำเร็จ]\nเลขที่ออเดอร์: 20261126-001\nเวลาสั่งซื้อ: 25/11/2026 15:02\nยอด COD: 220 บาท\nรายการสินค้า:\nSEVIOS_GREEN จำนวน 1\n#ST_ORDER✅";
    const threads = mapChatRowsToThreads([
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-1", thread_id: "thread-1", facebook_name: "ลูกค้าหนึ่ง", message_id: "c1", message_text: compactBill, occurred_at: "2026-11-26T03:00:00.000Z", currentThreadTotalBills: 8 },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-1", thread_id: "thread-1", message_id: "p1", page_message_text: compactBill, occurred_at: "2026-11-26T03:00:00.000Z" },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-1", thread_id: "thread-1", message_id: "p2", page_message_text: summaryBill, occurred_at: "2026-11-26T03:01:00.000Z" },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-1", thread_id: "thread-1", message_id: "p3", page_message_text: summaryBill, occurred_at: "2026-11-26T03:02:00.000Z" },
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-2", thread_id: "thread-2", facebook_name: "ลูกค้าสอง", message_id: "c2", message_text: "สนใจสั่งซื้อครับ", occurred_at: "2026-11-26T03:00:00.000Z" },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-2", thread_id: "thread-2", message_id: "p4", page_message_text: closedBill, occurred_at: "2026-11-26T03:02:00.000Z" },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-2", thread_id: "thread-2", message_id: "p5", page_message_text: "รับทราบครับ กำลังเช็กสินค้าให้", occurred_at: "2026-11-26T03:03:00.000Z" },
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-3", thread_id: "thread-3", facebook_name: "แอดมินสาม", message_id: "c3", message_text: "ขอรายละเอียดครับ", occurred_at: "2026-11-26T03:00:00.000Z" },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-3", thread_id: "thread-3", message_id: "p6", page_message_text: "COD", occurred_at: "2026-11-26T03:03:00.000Z" },
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-4", thread_id: "thread-4", facebook_name: "ลูกค้าสี่", message_id: "c4", message_text: "COD", occurred_at: "2026-11-26T03:03:00.000Z" },
    ], new Date("2026-11-26T03:00:00.000Z"));

    const firstRoom = threads.find(thread => thread.pageId === "page-1");
    const secondRoom = threads.find(thread => thread.pageId === "page-2");
    const adminCodRoom = threads.find(thread => thread.pageId === "page-3");
    const customerCodRoom = threads.find(thread => thread.pageId === "page-4");
    expect(firstRoom).toMatchObject({ orderSignalCountToday: 1, orderSignalFormatsToday: { compact: true, summary: true, closed: false }, orderCount: 8 });
    expect(secondRoom).toMatchObject({ orderSignalCountToday: 1, orderSignalFormatsToday: { compact: false, summary: false, closed: true } });
    expect(adminCodRoom).toMatchObject({ orderSignalCountToday: 1, orderSignalFormatsToday: { compact: true } });
    expect(customerCodRoom).toMatchObject({ orderSignalCountToday: 0 });
  });

  it("does not count a page bill whose printed order time falls outside the current business day", () => {
    const outOfWindowBill = "🍁[สรุปรายการสั่งซื้อ]\nเลขออเดอร์: ORD-251126-135900\nเวลาสั่งซื้อ: 25/11/2026 13:59:00\nCOD: 220 บาท\nรายการสินค้า:\nSEVIOS_GREEN x 1";
    const [thread] = mapChatRowsToThreads([
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-1", thread_id: "thread-1", message_id: "customer", message_text: "ครับ", occurred_at: "2026-11-26T03:00:00.000Z" },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-1", thread_id: "thread-1", message_id: "bill", page_message_text: outOfWindowBill, occurred_at: "2026-11-26T03:00:00.000Z" },
    ], new Date("2026-11-26T03:00:00.000Z"));

    expect(thread.orderSignalCountToday).toBe(0);
  });
  it("counts a closed bill from the page message itself, without a ROOM 03 signal row", () => {
    const closedBill = "✅ ปิดยอดสำเร็จ #BB_ORDER_05\nเลขออเดอร์: 261126-ABCDEF\nเวลาสั่งซื้อ: 26/11/2026 10:00:00\nCOD: 350 บาท\nรายการสินค้า:\nSEVIOS_GREEN x 1";
    const threads = mapChatRowsToThreads([
      { _source_table: CHAT_CUSTOMER_TABLE, page_id: "page-four", thread_id: "thread-four", message_id: "c1", message_text: "สวัสดี", occurred_at: "2026-11-26T03:00:00.000Z" },
      { _source_table: CHAT_PAGE_TABLE, page_id: "page-four", thread_id: "thread-four", message_id: "p1", page_message_text: closedBill, occurred_at: "2026-11-26T03:01:00.000Z" },
    ], new Date("2026-11-26T03:00:00.000Z"));
    expect(threads).toHaveLength(1);
    expect(threads[0]).toMatchObject({ orderSignalCountToday: 1, orderSignalFormatsToday: { closed: true } });
  });
});
