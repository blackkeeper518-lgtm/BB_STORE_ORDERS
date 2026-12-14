import { afterEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function context(): TrpcContext {
  return {
    user: { id: 1, role: "admin" } as NonNullable<TrpcContext["user"]>,
    req: {} as TrpcContext["req"],
    res: {} as TrpcContext["res"],
    adminDeviceId: "test-device",
    userAgent: "test-agent",
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Chat server-only credentials", () => {
  it("uses server CHAT config without a client credential setup", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await appRouter.createCaller(context()).chat.threads();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const [url, init] of fetchMock.mock.calls) {
      expect(String(url)).toContain("https://server-chat.supabase.co/rest/v1/");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer server-chat-key");
    }
  });

  it("checks page chat history against base columns without requiring the optional lane text migration", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await appRouter.createCaller(context()).chat.connection();
    const pageHistoryUrl = requests.find(url => decodeURIComponent(new URL(url).pathname).includes("Pg_Chat⭐BINARY_xXx_STAR"));
    expect(pageHistoryUrl).toBeTruthy();
    expect(new URL(pageHistoryUrl!).searchParams.get("select")).toBe("message_row_id,page_id,thread_id,page_message_text,occurred_at");
    expect(result.checked).toContain("Pg_Chat⭐BINARY_xXx_STAR");
  });

  it("uses the latest alert_id as the initial cursor with server credentials", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({ url: String(input), init });
      return new Response(JSON.stringify([{ alert_id: 900 }]), { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await appRouter.createCaller(context()).chat.pollNotifications({ afterRowId: null });
    expect(requests).toHaveLength(1);
    const url = new URL(requests[0].url);
    expect(url.origin).toBe("https://server-chat.supabase.co");
    expect(decodeURIComponent(url.pathname)).toContain("inbox_alerts");
    expect(url.searchParams.get("select")).toBe("alert_id");
    expect(url.searchParams.get("order")).toBe("alert_id.desc");
    expect(result).toEqual({ rows: [], cursorRowId: "900", orderBaselineIncluded: false });
    expect(new Headers(requests[0].init?.headers).get("Authorization")).toBe("Bearer server-chat-key");
  });

  it("loads only today's new_order rows as a silent baseline while keeping the latest alert cursor", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const order = {
      alert_id: 920,
      dedupe_key: "order|page-1|thread-1|ORD-TODAY",
      alert_type: "new_order",
      page_id: "page-1",
      thread_id: "thread-1",
      preview: "COD 250",
      order_number: "ORD-TODAY",
      occurred_at: "2026-12-12T03:00:00.000Z",
    };
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({ url, init });
      const params = new URL(url).searchParams;
      const payload = params.get("select") === "alert_id" ? [{ alert_id: 900 }] : [order];
      return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await appRouter.createCaller(context()).chat.pollNotifications({ afterRowId: null, includeOrderBaseline: true });

    expect(requests).toHaveLength(2);
    const baselineUrl = new URL(requests.map(request => request.url).find(url => new URL(url).searchParams.get("alert_type") === "eq.new_order")!);
    expect(baselineUrl.searchParams.get("occurred_at")).toMatch(/^gte\.\d{4}-\d{2}-\d{2}T17:00:00\.000Z$/);
    expect(baselineUrl.searchParams.get("order")).toBe("occurred_at.desc,alert_id.desc");
    expect(baselineUrl.searchParams.get("limit")).toBe("500");
    expect(result).toEqual({
      rows: [{ ...order, _source_table: "inbox_alerts", _baseline_order: true }],
      cursorRowId: "900",
      orderBaselineIncluded: true,
    });
  });

  it("reads at most 50 alert rows after the alert cursor", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fullPage = Array.from({ length: 50 }, (_, index) => ({
      alert_id: index + 101,
      page_id: "page-1",
      thread_id: "thread-1",
      message_id: `message-${index + 101}`,
      message_text: "ข้อความ",
    }));
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({ url, init });
      const params = new URL(url).searchParams;
      const payload = params.get("select") === "alert_id" ? [{ alert_id: 150 }] : params.get("alert_id") === "gt.100" ? fullPage : [];
      return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await appRouter.createCaller(context()).chat.pollNotifications({ afterRowId: "100" });

    expect(requests).toHaveLength(2);
    const pageRequest = requests.find(request => new URL(request.url).searchParams.get("alert_id") === "gt.100")!;
    expect(decodeURIComponent(new URL(pageRequest.url).pathname)).toContain("inbox_alerts");
    expect(new URL(pageRequest.url).searchParams.get("limit")).toBe("50");
    expect(new URL(pageRequest.url).searchParams.get("select")).toContain("page_name");
    expect(result.rows).toHaveLength(50);
    expect(result.rows.every(row => row._source_table === "inbox_alerts")).toBe(true);
    expect(result.cursorRowId).toBe("150");
  });

  it("restarts alert polling from zero when TRUNCATE restarted the alert identity below the saved cursor", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: string[] = [];
    const freshAlert = { alert_id: 2, dedupe_key: "message-after-truncate", alert_type: "new_message", page_id: "page-1", thread_id: "thread-1", preview: "ข้อความใหม่", occurred_at: "2026-12-12T03:00:00.000Z" };
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      const params = new URL(url).searchParams;
      const payload = params.get("select") === "alert_id" ? [{ alert_id: 2 }] : params.get("alert_id") === "gt.0" ? [freshAlert] : [];
      return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await appRouter.createCaller(context()).chat.pollNotifications({ afterRowId: "900" });

    expect(requests.map(url => new URL(url).searchParams.get("alert_id"))).toEqual([null, "gt.0"]);
    expect(result).toMatchObject({ cursorRowId: "2", cursorReset: true, orderBaselineIncluded: false });
    expect(result.rows).toContainEqual({ ...freshAlert, _source_table: "inbox_alerts" });
  });

  it("routes every thread query through server CHAT credentials", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({ url: String(input), init });
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    await appRouter.createCaller(context()).chat.threads();
    expect(requests).toHaveLength(1);
    for (const request of requests) {
      expect(request.url).toContain("https://server-chat.supabase.co/rest/v1/");
      expect(new Headers(request.init?.headers).get("Authorization")).toBe("Bearer server-chat-key");
    }
  });

  it("serves manual 20-room and initial 100-room pages through server CHAT credentials", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://server-chat.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "server-chat-key");
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({ url: String(input), init });
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    const caller = appRouter.createCaller(context());
    const result = await caller.chat.threadsPage({ limit: 20 });
    const initialResult = await caller.chat.threadsPage({});
    const cursor = "2026-12-11T12:00:00.000Z";
    const stagedResult = await caller.chat.threadsPage({ limit: 100, afterOccurredAt: cursor });
    const offsetCursor = "2026-12-11T12:00:00.000+00:00";
    const offsetStagedResult = await caller.chat.threadsPage({ limit: 100, afterOccurredAt: offsetCursor });

    expect(result).toEqual(expect.objectContaining({ rows: [], nextOffset: null, telemetry: expect.objectContaining({ source: "🌠BINARY_xXx_CHAT_HUB", requestedLimit: 20 }) }));
    expect(initialResult).toEqual(expect.objectContaining({ rows: [], nextOffset: null, telemetry: expect.objectContaining({ source: "🌠BINARY_xXx_CHAT_HUB", requestedLimit: 100 }) }));
    expect(stagedResult).toEqual(expect.objectContaining({ rows: [], nextOffset: null, telemetry: expect.objectContaining({ source: "🌠BINARY_xXx_CHAT_HUB", requestedLimit: 100 }) }));
    expect(offsetStagedResult).toEqual(expect.objectContaining({ rows: [], nextOffset: null, telemetry: expect.objectContaining({ source: "🌠BINARY_xXx_CHAT_HUB", requestedLimit: 100 }) }));
    expect(new URL(requests[0].url).searchParams.get("select")).toContain("customer_message_time_th");
    expect(new URL(requests[0].url).searchParams.get("select")).toContain("page_message_time_th");
    expect(requests).toHaveLength(4);
    expect(requests.map(request => new URL(request.url).searchParams.get("limit"))).toEqual(["20", "100", "100", "100"]);
    expect(new URL(requests[2].url).searchParams.get("occurred_at")).toBe(`lt.${cursor}`);
    expect(new URL(requests[3].url).searchParams.get("occurred_at")).toBe(`lt.${offsetCursor}`);
    expect(requests.every(request => request.url.includes("https://server-chat.supabase.co/rest/v1/%F0%9F%8C%A0BINARY_xXx_CHAT_HUB"))).toBe(true);
    expect(requests.every(request => new Headers(request.init?.headers).get("Authorization") === "Bearer server-chat-key")).toBe(true);
  });
});
