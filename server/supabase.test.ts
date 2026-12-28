import { afterEach, describe, expect, it, vi } from "vitest";
import { CHAT_CUSTOMER_TABLE, CHAT_PAGE_TABLE, fetchChatMessageRowsBefore, fetchChatPages, fetchChatProductHighlights, fetchChatRecentActivity, fetchChatRoomSnapshot, getLiveOrderStats, recordOutgoingChatMessage, saveChatPage, saveChatProductHighlights, searchChatHistoryRooms, type LiveOrder } from "./supabase";

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("getLiveOrderStats", () => {
  it("ignores null rows before reading telegram_status", () => {
    const orders = [
      { telegram_status: "SENT", is_ready_to_pack: true, cod_check_status: "PASS", page_id: "page-1" },
      null,
      undefined,
    ] as unknown as LiveOrder[];

    expect(getLiveOrderStats(orders)).toEqual({
      total: 1,
      mapped: 1,
      review: 0,
      codCheck: 0,
      sent: 1,
      pages: 1,
    });
  });

  it("treats missing and non-canonical status values as text safely", () => {
    const orders = [
      { telegram_status: null, is_ready_to_pack: false, cod_check_status: "CHECK", page_id: null },
      { telegram_status: "sent", is_ready_to_pack: false, cod_check_status: "PASS", page_id: "page-1" },
    ] as unknown as LiveOrder[];

    expect(getLiveOrderStats(orders).sent).toBe(1);
    expect(getLiveOrderStats(orders).total).toBe(2);
  });
});

describe("chat product highlights", () => {
  it("reads and saves the shared SNIPER_ORDERS app key", async () => {
    vi.stubEnv("VAULT_SUPABASE_URL", "https://vault-project.supabase.co");
    vi.stubEnv("VAULT_SUPABASE_SERVICE_ROLE_KEY", "test-vault-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify([{ product_names: ["Pinned product"] }]), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ product_names: ["Updated product"] }]), { status: 201, headers: { "Content-Type": "application/json" } }));

    try {
      const loaded = await fetchChatProductHighlights("SNIPER_ORDERS");
      const saved = await saveChatProductHighlights("SNIPER_ORDERS", ["Updated product"]);

      expect(loaded).toEqual({ configured: true, productNames: ["Pinned product"] });
      expect(saved).toEqual({ configured: true, productNames: ["Updated product"] });
      const readUrl = new URL(String(fetchSpy.mock.calls[0]?.[0]));
      const writeUrl = new URL(String(fetchSpy.mock.calls[1]?.[0]));
      expect(readUrl.searchParams.get("app_key")).toBe("eq.SNIPER_ORDERS");
      expect(writeUrl.pathname).toBe("/rest/v1/chat_product_highlights");
      expect(JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body))).toEqual({ app_key: "SNIPER_ORDERS", product_names: ["Updated product"] });
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("fetchChatPages", () => {
  it("keeps 5,000-row coverage and orders by the page ID primary key", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify([
      { page_id: "page-001", page_name: "Example Page", status: "ON", status_web: "OFF", updated_at: "2026-12-07T00:00:00Z" },
    ]), { status: 200, headers: { "Content-Type": "application/json" } }));

    try {
      const pages = await fetchChatPages({ url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      expect(pages[0]).toMatchObject({ pageId: "page-001", pageName: "Example Page", enabledMobile: true, enabledWeb: false });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const requestUrl = new URL(String(fetchSpy.mock.calls[0]?.[0]));
      expect(requestUrl.searchParams.get("limit")).toBe("5000");
      expect(requestUrl.searchParams.get("order")).toBe("page_id.asc");
      expect(requestUrl.searchParams.get("select")).toBe("page_id,page_name,status,status_web,updated_at");
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("fetchChatRecentActivity", () => {
  it("reads no more than 25 rows from each source and initializes source cursors", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async input => {
      const path = decodeURIComponent(new URL(String(input)).pathname);
      const isCustomer = path.endsWith(CHAT_CUSTOMER_TABLE);
      const row = isCustomer
        ? { message_row_id: 11, page_id: "p1", thread_id: "customer-thread", occurred_at: "2026-12-11T10:00:00Z", customer_message_text: "ลูกค้าทัก" }
        : { message_row_id: 22, page_id: "p2", thread_id: "page-thread", occurred_at: "2026-12-11T10:01:00Z", page_message_text: "เพจตอบ" };
      return new Response(JSON.stringify([row]), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    try {
      const result = await fetchChatRecentActivity({ afterCustomerRowId: null, afterPageRowId: null }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(result.rows).toHaveLength(2);
      expect(result.cursors).toEqual({ afterCustomerRowId: "11", afterPageRowId: "22" });
      const requests = fetchSpy.mock.calls.map(([input]) => new URL(String(input)));
      expect(requests.every(url => url.searchParams.get("limit") === "25")).toBe(true);
      expect(requests.every(url => url.searchParams.get("order") === "message_row_id.desc")).toBe(true);
      expect(requests.find(url => decodeURIComponent(url.pathname).endsWith(CHAT_CUSTOMER_TABLE))?.searchParams.get("select")).toContain("customer_message_text");
      expect(requests.find(url => decodeURIComponent(url.pathname).endsWith(CHAT_PAGE_TABLE))?.searchParams.get("select")).toContain("page_message_text");
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("uses keyset cursors and does not advance past rows returned from either source", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async input => {
      const path = decodeURIComponent(new URL(String(input)).pathname);
      const row = path.endsWith(CHAT_CUSTOMER_TABLE)
        ? { message_row_id: 13, page_id: "p1", thread_id: "t1", occurred_at: "2026-12-11T10:00:00Z", customer_message_text: "ใหม่" }
        : { message_row_id: 24, page_id: "p1", thread_id: "t2", occurred_at: "2026-12-11T10:01:00Z", page_message_text: "ตอบ" };
      return new Response(JSON.stringify([row]), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    try {
      const result = await fetchChatRecentActivity({ afterCustomerRowId: "12", afterPageRowId: "20" }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });
      const requests = fetchSpy.mock.calls.map(([input]) => new URL(String(input)));

      expect(requests.every(url => url.searchParams.get("message_row_id")?.startsWith("gt.") === true)).toBe(true);
      expect(requests.map(url => url.searchParams.get("message_row_id")).sort()).toEqual(["gt.12", "gt.20"]);
      expect(result.cursors).toEqual({ afterCustomerRowId: "13", afterPageRowId: "24" });
      expect(result.rows).toHaveLength(2);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("targeted chat room reads", () => {
  it("reads a single CHAT_HUB card by page and thread without loading the room list", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response(JSON.stringify([
      { page_id: "p1", thread_id: "t1", preview: "latest", occurred_at: "2026-12-11T12:00:00Z" },
    ]), { status: 200, headers: { "Content-Type": "application/json" } }));
    try {
      const row = await fetchChatRoomSnapshot({ pageId: "p1", threadId: "t1" }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });
      const url = new URL(String(fetchSpy.mock.calls[0]?.[0]));
      expect(url.searchParams.get("page_id")).toBe("eq.p1");
      expect(url.searchParams.get("thread_id")).toBe("eq.t1");
      expect(url.searchParams.get("limit")).toBe("1");
      expect(row).toMatchObject({ page_id: "p1", thread_id: "t1", _source_table: "🌠BINARY_xXx_CHAT_HUB" });
    } finally { fetchSpy.mockRestore(); }
  });

  it("loads older history with separate keyset cursors and 50-row caps per source", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async input => {
      const url = new URL(String(input));
      const table = decodeURIComponent(url.pathname);
      const isCustomer = table.endsWith(CHAT_CUSTOMER_TABLE);
      return new Response(JSON.stringify([{ message_row_id: isCustomer ? 7 : 13, page_id: "p1", thread_id: "t1" }]), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    try {
      const result = await fetchChatMessageRowsBefore({ pageId: "p1", threadId: "t1", beforeCustomerRowId: "8", beforePageRowId: "14" }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });
      const requests = fetchSpy.mock.calls.map(([input]) => new URL(String(input)));
      expect(requests).toHaveLength(2);
      expect(requests.every(url => url.searchParams.get("limit") === "50" && url.searchParams.get("order") === "message_row_id.desc")).toBe(true);
      expect(requests.every(url => url.searchParams.get("page_id") === "eq.p1" && url.searchParams.get("thread_id") === "eq.t1")).toBe(true);
      expect(requests.map(url => url.searchParams.get("message_row_id")).sort()).toEqual(["lt.14", "lt.8"]);
      expect(result.cursors).toEqual({ beforeCustomerRowId: "0", beforePageRowId: "0" });
      expect(result.rows).toHaveLength(2);
    } finally { fetchSpy.mockRestore(); }
  });
});

describe("saveChatPage", () => {
  it("PATCHes an existing page directly without a preflight read or replacing its token", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify([{ page_id: "page-existing", page_name: "Updated page" }]), { status: 200, headers: { "Content-Type": "application/json" } }));

    try {
      const saved = await saveChatPage({ pageId: "page-existing", pageName: "Updated page", enabledMobile: true, enabledWeb: false }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      expect(saved).toEqual({ page_id: "page-existing", page_name: "Updated page" });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("PATCH");
      const updateUrl = new URL(String(fetchSpy.mock.calls[0]?.[0]));
      expect(updateUrl.searchParams.get("page_id")).toBe("eq.page-existing");
      expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).not.toHaveProperty("access_token");
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("upserts a new page directly when an access token is supplied", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify([{ page_id: "page-new", page_name: "New page" }]), { status: 201, headers: { "Content-Type": "application/json" } }));

    try {
      const saved = await saveChatPage({ pageId: "page-new", pageName: "New page", accessToken: "test-page-token", enabledMobile: true, enabledWeb: true }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      expect(saved).toEqual({ page_id: "page-new", page_name: "New page" });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("POST");
      expect(new URL(String(fetchSpy.mock.calls[0]?.[0])).searchParams.get("on_conflict")).toBe("page_id");
      expect(fetchSpy.mock.calls[0]?.[1]?.headers).toMatchObject({ Prefer: "resolution=merge-duplicates,return=representation" });
      expect(JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body))).toMatchObject({ page_id: "page-new", access_token: "test-page-token" });
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("does not create a new page without an access token", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "test-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } }));

    try {
      await expect(saveChatPage({ pageId: "page-new", pageName: "New page", enabledMobile: true, enabledWeb: true }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" })).rejects.toThrow("เพิ่มเพจใหม่ต้องใส่ Page Access Token");
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0]?.[1]?.method).toBe("PATCH");
      expect(new URL(String(fetchSpy.mock.calls[0]?.[0])).searchParams.get("page_id")).toBe("eq.page-new");
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("recordOutgoingChatMessage", () => {
  it("persists the explicit event timestamp using ROOM2 page-time fields", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("[]", { status: 201, headers: { "Content-Type": "application/json" } }),
    );

    try {
      await recordOutgoingChatMessage({
        pageId: "page-1",
        threadId: "thread-1",
        recipientId: "customer-1",
        messageId: "sent-at-123",
        text: "ส่งสำเร็จ",
        occurredAt: new Date("2026-12-11T17:29:26.000Z"),
      }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      const payload = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
      expect(payload.occurred_at).toBe("2026-12-11T17:29:26.000Z");
      expect(payload.time).toBe(payload.occurred_at);
      expect(payload.message_time_display).toBe("00:29");
      expect(payload.time_th).toBeTruthy();
      expect(payload.page_message_time_th).toBe(payload.time_th);
      expect(payload).not.toHaveProperty("created_at");
      expect(payload).not.toHaveProperty("customer_message_time_th");
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("persists each outgoing image URL alongside its own provider message ID", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response("[]", { status: 201, headers: { "Content-Type": "application/json" } }),
    );
    const imageUrls = [1, 2, 3, 4].map(index => `https://cdn.example.test/image-${index}.jpg`);
    const messageIds = [1, 2, 3, 4].map(index => `meta-message-${index}`);
    const facebookName = "ชื่อจาก Facebook API";

    try {
      await Promise.all(imageUrls.map((imageUrl, index) => recordOutgoingChatMessage({
        pageId: "page-1",
        threadId: "thread-1",
        recipientId: "customer-1",
        facebookName,
        messageId: messageIds[index],
        text: "📷 ส่งรูปภาพ",
        imageUrl,
      }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" })));

      const persisted = fetchSpy.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
      expect(persisted).toHaveLength(4);
      expect(persisted.map(row => row.attachment_url)).toEqual(imageUrls);
      expect(persisted.map(row => row.message_id)).toEqual(messageIds);
      expect(persisted.map(row => row.facebook_name)).toEqual(Array(4).fill(facebookName));
      expect(persisted.every(row => !("customer_name" in row) && !("recipient_name" in row))).toBe(true);
      expect(persisted.map(row => row.dedupe_key)).toEqual(messageIds.map(id => `page-1_t_thread-1:${id}`));
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("patches an existing webhook row when a text-only write-back hits the same provider message_id", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: "23505", message: "duplicate key value violates unique constraint on message_id" }), { status: 409, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ message_id: "meta-webhook-text-race", page_message_text: "ส่งสำเร็จ" }]), { status: 200, headers: { "Content-Type": "application/json" } }));

    try {
      const result = await recordOutgoingChatMessage({
        pageId: "page-1",
        pageName: "ร้านตัวอย่าง",
        threadId: "thread-1",
        recipientId: "customer-1",
        messageId: "meta-webhook-text-race",
        text: "ส่งสำเร็จ",
        occurredAt: new Date("2026-12-12T04:08:35.000Z"),
      }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      expect(fetchSpy.mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual(["POST", "PATCH"]);
      expect(new URL(String(fetchSpy.mock.calls[1]?.[0])).searchParams.get("message_id")).toBe("eq.meta-webhook-text-race");
      const patch = JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body));
      expect(patch.page_message_text).toBe("ส่งสำเร็จ");
      expect(patch.occurred_at).toBe("2026-12-12T04:08:35.000Z");
      expect(patch.is_sent).toBe(true);
      expect(patch.sync_status).toBe("SENT");
      expect(patch.has_attachment).toBe(false);
      expect(result).toEqual([{ message_id: "meta-webhook-text-race", page_message_text: "ส่งสำเร็จ" }]);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("retries the webhook-race PATCH without page_message_text when the migration is absent", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const missingColumn = {
      code: "PGRST204",
      message: "Could not find the 'page_message_text' column of 'Pg_Chat⭐BINARY_xXx_STAR' in the schema cache",
    };
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify(missingColumn), { status: 400, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: "23505", message: "duplicate key value violates unique constraint on message_id" }), { status: 409, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify(missingColumn), { status: 400, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ message_id: "meta-webhook-race" }]), { status: 200, headers: { "Content-Type": "application/json" } }));

    try {
      const result = await recordOutgoingChatMessage({
        pageId: "page-1",
        threadId: "thread-1",
        recipientId: "customer-1",
        messageId: "meta-webhook-race",
        text: "📷 ส่งรูปภาพ",
        imageUrl: "https://cdn.example.test/race.jpg",
      }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      expect(fetchSpy).toHaveBeenCalledTimes(4);
      expect(fetchSpy.mock.calls.map(([, init]) => init?.method ?? "GET")).toEqual(["POST", "POST", "PATCH", "PATCH"]);
      const firstPatch = JSON.parse(String(fetchSpy.mock.calls[2]?.[1]?.body));
      const legacyPatch = JSON.parse(String(fetchSpy.mock.calls[3]?.[1]?.body));
      expect(firstPatch.page_message_text).toBe("📷 ส่งรูปภาพ");
      expect(legacyPatch).not.toHaveProperty("page_message_text");
      expect(legacyPatch.message_text).toBe("📷 ส่งรูปภาพ");
      expect(legacyPatch.attachment_url).toBe("https://cdn.example.test/race.jpg");
      expect(result).toEqual([{ message_id: "meta-webhook-race" }]);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("retries with the base message_text contract when page_message_text is missing", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: "PGRST204",
        message: "Could not find the 'page_message_text' column of 'Pg_Chat⭐BINARY_xXx_STAR' in the schema cache",
      }), { status: 400, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response("[]", { status: 201, headers: { "Content-Type": "application/json" } }));

    try {
      await recordOutgoingChatMessage({
        pageId: "page-1",
        threadId: "thread-1",
        recipientId: "customer-1",
        messageId: "meta-message-legacy-schema",
        text: "📷 ส่งรูปภาพ",
        imageUrl: "https://cdn.example.test/photo.jpg",
      }, { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" });

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      const firstPayload = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body));
      const retryPayload = JSON.parse(String(fetchSpy.mock.calls[1]?.[1]?.body));
      expect(firstPayload.page_message_text).toBe("📷 ส่งรูปภาพ");
      expect(retryPayload).not.toHaveProperty("page_message_text");
      expect(retryPayload.message_text).toBe("📷 ส่งรูปภาพ");
      expect(retryPayload.attachment_url).toBe("https://cdn.example.test/photo.jpg");
      expect(retryPayload.message_id).toBe("meta-message-legacy-schema");
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe("searchChatHistoryRooms", () => {
  const credentials = { url: "https://chat-project.supabase.co", serviceRoleKey: "test-key" };

  it("searches customer and page text/original columns and returns unique room keys", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", credentials.url);
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", credentials.serviceRoleKey);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async input => {
      const url = new URL(String(input));
      const isCustomer = decodeURIComponent(url.pathname).endsWith(CHAT_CUSTOMER_TABLE);
      const rows = isCustomer
        ? [{ page_id: "p2", thread_id: "t2" }, { page_id: "p1", thread_id: "t1" }, { page_id: "p2", thread_id: "t2" }, { page_id: "", thread_id: "ignored" }]
        : [{ page_id: "p1", thread_id: "t1" }, { page_id: "p3", thread_id: "t3" }];
      return new Response(JSON.stringify(rows), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    try {
      const result = await searchChatHistoryRooms("  จ่าย   แล้ว  ", credentials);
      const requests = fetchSpy.mock.calls.map(([input]) => new URL(String(input)));
      const customerRequest = requests.find(url => decodeURIComponent(url.pathname).endsWith(CHAT_CUSTOMER_TABLE));
      const pageRequest = requests.find(url => decodeURIComponent(url.pathname).endsWith(CHAT_PAGE_TABLE));

      expect(result).toEqual({ roomKeys: ["p1:t1", "p2:t2", "p3:t3"], truncated: false });
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(customerRequest?.searchParams.get("or")).toContain('and(customer_message_text.ilike."*จ่าย*",customer_message_text.ilike."*แล้ว*")');
      expect(customerRequest?.searchParams.get("or")).toContain("and(original.ilike.");
      expect(pageRequest?.searchParams.get("or")).toContain("and(page_message_text.ilike.");
      expect(pageRequest?.searchParams.get("or")).toContain("original.ilike.");
      expect(requests.every(url => url.searchParams.get("select") === "page_id,thread_id")).toBe(true);
      expect(requests.every(url => url.searchParams.get("order") === "message_row_id.desc")).toBe(true);
      expect(requests.every(url => url.searchParams.get("limit") === "1000" && url.searchParams.get("offset") === "0")).toBe(true);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("paginates matching messages and deduplicates rooms across pages", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", credentials.url);
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", credentials.serviceRoleKey);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async input => {
      const url = new URL(String(input));
      const isCustomer = decodeURIComponent(url.pathname).endsWith(CHAT_CUSTOMER_TABLE);
      const offset = Number(url.searchParams.get("offset"));
      const rows = !isCustomer
        ? []
        : offset === 0
          ? Array.from({ length: 1000 }, () => ({ page_id: "p1", thread_id: "t1" }))
          : [{ page_id: "p1", thread_id: "t2" }];
      return new Response(JSON.stringify(rows), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    try {
      const result = await searchChatHistoryRooms("ข้อความ", credentials);
      const customerOffsets = fetchSpy.mock.calls
        .map(([input]) => new URL(String(input)))
        .filter(url => decodeURIComponent(url.pathname).endsWith(CHAT_CUSTOMER_TABLE))
        .map(url => url.searchParams.get("offset"));

      expect(customerOffsets).toEqual(["0", "1000"]);
      expect(result).toEqual({ roomKeys: ["p1:t1", "p1:t2"], truncated: false });
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("marks results truncated after the server-side 50,000-row scan cap", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", credentials.url);
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", credentials.serviceRoleKey);
    const fullPage = Array.from({ length: 1000 }, () => ({ page_id: "p1", thread_id: "t1" }));
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async input => {
      const url = new URL(String(input));
      const isCustomer = decodeURIComponent(url.pathname).endsWith(CHAT_CUSTOMER_TABLE);
      return new Response(JSON.stringify(isCustomer ? fullPage : []), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    try {
      const result = await searchChatHistoryRooms("ข้อความ", credentials);
      const customerOffsets = fetchSpy.mock.calls
        .map(([input]) => new URL(String(input)))
        .filter(url => decodeURIComponent(url.pathname).endsWith(CHAT_CUSTOMER_TABLE))
        .map(url => url.searchParams.get("offset"));

      expect(customerOffsets).toHaveLength(51);
      expect(customerOffsets.at(-1)).toBe("50000");
      expect(result).toEqual({ roomKeys: ["p1:t1"], truncated: true });
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
