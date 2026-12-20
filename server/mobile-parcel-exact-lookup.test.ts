import { afterEach, describe, expect, it, vi } from "vitest";
import { searchMobileParcels } from "./supabase";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("mobile exact parcel-number lookup", () => {
  it("queries only the parcels primary key and returns only tracking_number", async () => {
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

    expect(rows).toEqual([{ tracking_number: "THTEST000000" }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [input, init] = fetchMock.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit];
    const parsed = new URL(String(input));
    expect(decodeURIComponent(parsed.pathname)).toBe("/rest/v1/parcels");
    expect(parsed.searchParams.get("select")).toBe("tracking_number");
    expect(parsed.searchParams.get("tracking_number")).toBe("eq.THTEST000000");
    expect(parsed.searchParams.get("limit")).toBe("1");
    expect(parsed.searchParams.has("or")).toBe(false);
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
});
