import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchMobileEclipseOrderInbox, fetchMobileEclipseTrackingInbox } from "./supabase";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("mobile ECLIPSE order inbox reader", () => {
  it("reads the Order project with an explicit safe projection and maps order rows", async () => {
    vi.stubEnv("ORDER_SUPABASE_URL", "https://orders-test.supabase.co");
    vi.stubEnv("ORDER_SUPABASE_SERVICE_ROLE_KEY", "order-server-test-key");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{
      page_id: "page-1",
      page_name: "BB Store",
      thread_id: "thread-1",
      chat_link_key: "page-1_thread-1",
      customer_id: "customer-1",
      customer_name: "Test Customer",
      upsert_key: "order-key-1",
      dedupe_key: "dedupe-1",
      page_message_text: "ยืนยันรายการทดสอบ",
      original: "ข้อความต้นฉบับ",
      order_number: "ORD-TEST-1",
      order_time: "2026-12-20T03:00:00.000Z",
      order_time_display: "20/12/69 10:00:00",
      cod_amount: 250,
      phone: "0900000000",
      access_token: "must-not-be-selected-or-returned",
    }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const rows = await fetchMobileEclipseOrderInbox();

    expect(rows).toEqual([expect.objectContaining({
      order_inbox_id: "order-key-1",
      dedupe_key: "order-key-1",
      order_number: "ORD-TEST-1",
      order_number_display: "ORD-TEST-1",
      thread_id: "thread-1",
      chat_link_key: "page-1_thread-1",
      preview: "ยืนยันรายการทดสอบ",
      order_time_display: "20/12/69 10:00:00",
      cod_amount: 250,
      is_open: true,
      is_archived: false,
    })]);
    expect(rows[0]).not.toHaveProperty("access_token");

    const [input, init] = fetchMock.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit];
    const parsed = new URL(String(input));
    expect(decodeURIComponent(parsed.pathname)).toBe("/rest/v1/🌑ECLIPSE_CURRENT_BUSINESS");
    expect(parsed.searchParams.get("select")).toContain("order_number");
    expect(parsed.searchParams.get("select")).toContain("chat_link_key");
    expect(parsed.searchParams.get("select")).not.toContain("access_token");
    expect(parsed.searchParams.get("select")).not.toContain("tracking_number");
    expect(parsed.searchParams.get("select")).not.toContain("parcel_status_emoji");
    expect(parsed.searchParams.get("select")).not.toContain("facebook_tracking_status");
    expect(parsed.searchParams.get("select")).not.toContain("facebook_tracking_message");
    expect(parsed.searchParams.get("select")).not.toContain("drakside_tracking_message");
    expect(parsed.searchParams.get("order")).toBe("order_time.desc.nullslast");
    expect(parsed.searchParams.get("limit")).toBe("1000");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer order-server-test-key");
  });

  it("reads tracking rows directly from the protocol table using the parcel project", async () => {
    vi.stubEnv("TRACKING_SUPABASE_URL", "https://tracking-test.supabase.co");
    vi.stubEnv("TRACKING_SUPABASE_SERVICE_ROLE_KEY", "tracking-server-test-key");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{
      upsert_key: "parcel-key-1",
      tracking_number: "TH1234567890",
      chat_link_key: "page-1_thread-1",
      page_id: "page-1",
      page_name: "BB Store",
      thread_id: "thread-1",
      order_number: "ORD-TEST-1",
      facebook_tracking_status: null,
      parcel_pickup_date: "2026-12-25 10:00:00",
    }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const rows = await fetchMobileEclipseTrackingInbox();

    expect(rows).toEqual([expect.objectContaining({
      tracking_number: "TH1234567890",
      order_inbox_id: "parcel-key-1",
      chat_link_key: "page-1_thread-1",
      order_number: "ORD-TEST-1",
      facebook_tracking_status: null,
    })]);
    const [input, init] = fetchMock.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit];
    const parsed = new URL(String(input));
    expect(decodeURIComponent(parsed.pathname)).toBe("/rest/v1/🌑ECLIPSE_xXx_PROTOCOL");
    expect(parsed.searchParams.get("select")).toContain("tracking_number");
    expect(parsed.searchParams.get("select")).toContain("facebook_tracking_status");
    expect(parsed.searchParams.get("tracking_number")).toBe("not.is.null");
    expect(parsed.searchParams.get("order")).toBe("parcel_pickup_date.desc.nullslast,order_time.desc.nullslast");
    expect(parsed.searchParams.get("limit")).toBe("1000");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tracking-server-test-key");
  });
});
