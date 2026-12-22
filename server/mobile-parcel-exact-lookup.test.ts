import { afterEach, describe, expect, it, vi } from "vitest";
import { searchMobileParcels } from "./supabase";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("mobile exact parcel-number lookup", () => {
  it("queries the Rogue view and returns the exact tracking row", async () => {
    vi.stubEnv("TRACKING_SUPABASE_URL", "https://tracking-test.supabase.co");
    vi.stubEnv("TRACKING_SUPABASE_SERVICE_ROLE_KEY", "tracking-server-test-key");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{
      tracking_number: "THTEST000000",
      phone_number: "0900000000",
      address: "must-not-be-returned",
      order_number: "ORD-TEST-1",
    }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const rows = await searchMobileParcels(" thtest000000 ");

    expect(rows).toEqual([expect.objectContaining({ tracking_number: "THTEST000000" })]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [input, init] = fetchMock.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit];
    const parsed = new URL(String(input));
    expect(decodeURIComponent(parsed.pathname)).toBe("/rest/v1/🦅ROGUE_xXx_SHIPPINGz");
    expect(parsed.searchParams.get("select")).toContain("tracking_number");
    expect(parsed.searchParams.get("or")).toBe("tracking_number.eq.THTEST000000");
    expect(parsed.searchParams.get("limit")).toBe("50");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer tracking-server-test-key");
  });

  it("does not accept a prefix or longer nearby tracking number", async () => {
    vi.stubEnv("TRACKING_SUPABASE_URL", "https://tracking-test.supabase.co");
    vi.stubEnv("TRACKING_SUPABASE_SERVICE_ROLE_KEY", "tracking-server-test-key");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([
      { tracking_number: "THTEST000000-EXTRA" },
    ]), { status: 200 })));

    await expect(searchMobileParcels("THTEST000000")).resolves.toEqual([]);
  });

  it("searches by address and returns parcel details used to locate the room", async () => {
    vi.stubEnv("TRACKING_SUPABASE_URL", "https://tracking-test.supabase.co");
    vi.stubEnv("TRACKING_SUPABASE_SERVICE_ROLE_KEY", "tracking-server-test-key");
    vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-test.supabase.co");
    vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "chat-server-test-key");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify([{
      tracking_number: "TH48019G56D13B",
      consignee: "สยาม จันปา",
      phone_number: "0621081123",
      address: "172 ม.7 บ้านหนองมะคัง ต.ท้อแท้ อ.วัดโบสถ์ จ.พิษณุโลก",
      order_number: "ORD-191226-114842",
      chat_link_key: "page_thread_1",
      page_id: "page_1",
    }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const rows = await searchMobileParcels("วัดโบสถ์");

    expect(rows).toContainEqual(expect.objectContaining({
      tracking_number: "TH48019G56D13B",
      consignee: "สยาม จันปา",
      chat_link_key: "page_thread_1",
    }));
    const [input] = fetchMock.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit];
    const parsed = new URL(String(input));
    expect(decodeURIComponent(parsed.pathname)).toBe("/rest/v1/🦅ROGUE_xXx_SHIPPINGz");
    expect(parsed.searchParams.get("select")).toContain("consignee");
    expect(parsed.searchParams.get("select")).toContain("chat_link_key");
    expect(parsed.searchParams.get("or")).toContain("consignee.ilike.*วัดโบสถ์*");
    expect(parsed.searchParams.get("or")).toContain("parcel_address.ilike.*วัดโบสถ์*");
  });
});
