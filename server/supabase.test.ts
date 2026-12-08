import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchChatPages, fetchChatProductHighlights, getLiveOrderStats, recordOutgoingChatMessage, saveChatPage, saveChatProductHighlights, type LiveOrder } from "./supabase";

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
