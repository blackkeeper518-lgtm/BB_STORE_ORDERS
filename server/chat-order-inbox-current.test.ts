import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchChatOrderInboxCurrent } from "./supabase";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("chat_order_inbox_current server read", () => {
  it("uses the Chat server credential and only schema-backed columns", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-test.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");
    const fetchMock = vi.fn(async () => new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await fetchChatOrderInboxCurrent()).toEqual([]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const parsed = new URL(url);
    expect(parsed.pathname).toBe("/rest/v1/chat_order_inbox_current");
    expect(parsed.searchParams.get("select")).toContain("drakside_tracking_message");
    expect(parsed.searchParams.get("select")).toContain("facebook_tracking_message");
    expect(parsed.searchParams.get("select")).not.toContain("facebook_tracking_status");
    expect(parsed.searchParams.get("limit")).toBe("500");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer server-only-test-key");
  });

  it("paginates current rows without losing later room records", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-test.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-only-test-key");
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const offset = Number(new URL(String(input)).searchParams.get("offset"));
      const rows = offset === 0
        ? Array.from({ length: 500 }, (_, index) => ({ order_inbox_id: index + 1 }))
        : [{ order_inbox_id: 501 }];
      return new Response(JSON.stringify(rows), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const rows = await fetchChatOrderInboxCurrent();
    expect(rows).toHaveLength(501);
    expect(rows[500]?.order_inbox_id).toBe(501);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
