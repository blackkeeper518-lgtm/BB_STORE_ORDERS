import { afterEach, describe, expect, it, vi } from "vitest";
import { CHAT_PAGE_TABLE, CHAT_PAGE_TOKEN_TABLE, searchChatTrackingMessages } from "./supabase";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Order Deck chat tracking lookup", () => {
  it("reads drakside_tracking_message from Pg_Chat by phone without using Parcel RPC", async () => {
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "chat-server-key");
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      requests.push(url);
      if (url.includes(encodeURIComponent(CHAT_PAGE_TOKEN_TABLE))) {
        return new Response(JSON.stringify([{ page_id: "page-1", status: "ON", status_web: "ON" }]), { status: 200, headers: { "content-type": "application/json" } });
      }
      if (url.includes(encodeURIComponent(CHAT_PAGE_TABLE))) {
        return new Response(JSON.stringify([{
          id: 5,
          page_id: "page-1",
          page_name: "เพจตัวอย่าง",
          thread_id: "thread-1",
          phone: "094-783-2752",
          order_number_display: "ORD-SAME-ORDER",
          tracking_number: "TH-CHAT-001",
          drakside_tracking_message: "╳╳ [ DRKSIDE CHAT MESSAGE ] ╳╳",
          facebook_tracking_message: "FACEBOOK CHAT MESSAGE",
          occurred_at: "2026-12-03T14:00:00.000Z",
        }, {
          id: 6,
          page_id: "page-2",
          thread_id: "thread-2",
          phone: "081-870-3471",
          order_number_display: "ORD-SAME-ORDER",
          tracking_number: "TH-WRONG-PHONE",
          drakside_tracking_message: "wrong customer",
        }]), { status: 200, headers: { "content-type": "application/json" } });
      }
      return new Response("not found", { status: 404 });
    });

    const result = await searchChatTrackingMessages("094-783-2752");
    const chatRequest = requests.find(url => url.includes(encodeURIComponent(CHAT_PAGE_TABLE)));
    expect(result).toMatchObject({ success: true, data: [{ tracking_number: "TH-CHAT-001", drakside_tracking_message: "╳╳ [ DRKSIDE CHAT MESSAGE ] ╳╳" }] });
    expect(chatRequest).toBeTruthy();
    const chatUrl = new URL(chatRequest!);
    expect(chatUrl.origin).toBe("https://chat-project.supabase.co");
    expect(chatUrl.searchParams.get("or")).toBe("(phone.eq.0947832752,phone.ilike.*947832752)");
    expect(chatUrl.searchParams.get("and")).toContain("tracking_number.not.is.null");
    expect(chatUrl.searchParams.get("select")).toContain("drakside_tracking_message");
    expect(chatUrl.searchParams.get("and")).toContain("drakside_tracking_message.not.is.null");
    expect(requests.some(url => url.includes("rpc/get_parcel_by_phone_v2"))).toBe(false);
  });
});
