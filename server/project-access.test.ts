import { afterEach, describe, expect, it, vi } from "vitest";
import { canStaffExecuteProjectQuery, canStaffUpdateInventoryQuantity, canStaffUploadVaultStorage, executeProjectQuery, executeVaultStorage, getServerProjectStatus, lookupParcelByPhone, searchChatOrderInbox, searchRoom3OrderRecords, selectValidParcelForOrder } from "./supabase";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function configureProjects() {
  vi.stubEnv("ORDER_SUPABASE_URL", "https://order-project.supabase.co");
  vi.stubEnv("ORDER_SUPABASE_SERVICE_ROLE_KEY", "order-server-key");
  vi.stubEnv("TRACKING_SUPABASE_URL", "https://parcel-project.supabase.co");
  vi.stubEnv("TRACKING_SUPABASE_SERVICE_ROLE_KEY", "parcel-server-key");
  vi.stubEnv("VAULT_SUPABASE_URL", "https://vault-project.supabase.co");
  vi.stubEnv("VAULT_SUPABASE_SERVICE_ROLE_KEY", "vault-server-key");
  vi.stubEnv("CHAT_SUPABASE_URL", "https://chat-project.supabase.co");
  vi.stubEnv("CHAT_SUPABASE_SERVICE_ROLE_KEY", "chat-server-key");
}

describe("server-side Supabase project routing", () => {
  it("limits authenticated staff to explicit safe Order Deck reads", () => {
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🛒product_master", method: "GET", params: { select: "emoji,master_sku,th_name,name_standard,brand,variant,unit_price,alias,status", limit: "500" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🛒product_master", method: "GET", params: { select: "id,master_sku,th_name,name_standard,master_display_for_packer,display_for_packer,emoji,category,unit_price,stock_qty,stock_status,status,admin_availability", limit: "500", order: "master_sku.asc" } })).toBe(true);
    const stockOrderColumns = "upsert_key,sku,order_time_display,order_number,order_number_display,page_id,threadId,order_fibo_product,display_for_packer,manus_for_packer,qty_display_th,customer_change_summary,customer_product_previous,customer_product_current,customer_quantity_previous,customer_quantity_current,telegram_status";
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🗝️HERMES_ARCHIVE", method: "GET", params: { select: stockOrderColumns, limit: "500" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🌀SINGULARITY_xXx_EXCHANGE", method: "GET", params: { select: stockOrderColumns, limit: "500" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🗝️HERMES_ARCHIVE", method: "GET", params: { select: "upsert_key,phone", limit: "500" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🗝️HERMES_ARCHIVE", method: "GET", params: { select: "delivery_status", limit: "500" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "tracking", table: "thailand_address_master", method: "GET", params: { select: "district,amphoe,province,zipcode", limit: "100" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "vault", table: "sales_script_cards", method: "GET", params: { select: "id,title,script_text,blocks_json", limit: "500" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "vault", table: "order_deck_customer_scripts", method: "GET", params: { select: "id,title,script_text,stage,situation,situation_tags,product_sku,status,sort_order,updated_at", app_key: "eq.ST_STORE_ORDERS", status: "eq.ACTIVE", limit: "500", offset: "0" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "stock_auto_deduction_state", method: "GET", params: { select: "source_table,upsert_key,order_number,sku,quantity,status,reason,qty_display_th,page_id,thread_id,order_time_display,updated_at", limit: "500" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "stock_auto_deduction_ledger", method: "GET", params: { select: "id,source_table,upsert_key,order_number,sku,event_type,quantity_delta,stock_before,stock_after,revision,created_at,idempotency_key", limit: "500" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "stock_best_sellers_live", method: "GET", params: { select: "period,rank,sku,display_for_packer,th_name,total_quantity,order_count", period: "eq.today", order: "rank.asc", limit: "15" } })).toBe(true);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "stock_best_sellers_live", method: "GET", params: { select: "period,rank,sku,display_for_packer,th_name,emoji,total_quantity,order_count", period: "eq.today", order: "rank.asc", limit: "15" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "stock_best_sellers_live", method: "GET", params: { select: "*", limit: "15" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🌍GALACTIC_GATEWAY_TOKEN", method: "GET", params: { select: "*", limit: "500" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "stock_auto_deduction_ledger", method: "GET", params: { select: "*", limit: "500" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "stock_auto_deduction_ledger", method: "PATCH", params: { select: "id,quantity_delta", limit: "1" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "vault", table: "sales_script_cards", method: "PATCH", params: { select: "id,title", limit: "1" } })).toBe(false);
    expect(canStaffExecuteProjectQuery({ project: "main", table: "🛒product_master", method: "GET", params: { select: "*", limit: "500" } })).toBe(false);
  });

  it("allows staff to update only a bounded product stock quantity in the ORDER project", () => {
    const safeUpdate = {
      project: "main" as const,
      table: "🛒product_master",
      method: "PATCH",
      params: { id: "eq.42", master_sku: "eq.CAVALLO_GREEN", select: "id,master_sku,stock_qty,stock_status,admin_availability" },
      body: { stock_qty: 12 },
      prefer: "return=representation",
    };
    expect(canStaffUpdateInventoryQuantity(safeUpdate)).toBe(true);
    expect(canStaffUpdateInventoryQuantity({ ...safeUpdate, body: { stock_qty: -1 } })).toBe(false);
    expect(canStaffUpdateInventoryQuantity({ ...safeUpdate, body: { stock_qty: 12, status: "ACTIVE" } })).toBe(false);
    const { id: _id, ...paramsWithoutId } = safeUpdate.params;
    expect(canStaffUpdateInventoryQuantity({ ...safeUpdate, params: paramsWithoutId })).toBe(false);
    expect(canStaffUpdateInventoryQuantity({ ...safeUpdate, project: "vault" })).toBe(false);
  });

  it("limits authenticated staff uploads to non-overwriting chat and Order Deck images", () => {
    expect(canStaffUploadVaultStorage({ operation: "upload", bucket: "sales-script-images", path: "script-art/chat/id-image.png", contentType: "image/png", contentBase64: "aGVsbG8=", upsert: false })).toBe(true);
    expect(canStaffUploadVaultStorage({ operation: "upload", bucket: "warp-images", path: "warp/order-deck/id.webp", contentType: "image/webp", contentBase64: "aGVsbG8=", upsert: false })).toBe(true);
    expect(canStaffUploadVaultStorage({ operation: "remove", bucket: "sales-script-images", path: "script-art/chat/id-image.png" })).toBe(false);
    expect(canStaffUploadVaultStorage({ operation: "upload", bucket: "theme-graphics", path: "themes/id.svg", contentType: "image/svg+xml", contentBase64: "aGVsbG8=" })).toBe(false);
    expect(canStaffUploadVaultStorage({ operation: "upload", bucket: "warp-images", path: "warp/order-deck/../secret.png", contentType: "image/png", contentBase64: "aGVsbG8=" })).toBe(false);
  });

  it("reports readiness only from server environment configuration", () => {
    configureProjects();
    expect(getServerProjectStatus()).toEqual({ order: true, trackingParcel: true, vault: true, room5: false, chat: true });
  });

  it("routes ORDER, TRACKING/PARCEL, VAULT and CHAT to their mapped project servers", async () => {
    configureProjects();
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({ url: String(input), init });
      return new Response("[]", { status: 200, headers: { "content-range": "0-0/0", "content-type": "application/json" } });
    });

    await executeProjectQuery({ project: "main", table: "🗝️HERMES_ARCHIVE", method: "GET", params: { select: "*" } });
    await executeProjectQuery({ project: "tracking", table: "thailand_address_master", method: "GET", params: { select: "*" } });
    await executeProjectQuery({ project: "parcel", table: "parcels", method: "GET", params: { select: "*" } });
    await executeProjectQuery({ project: "vault", table: "sales_script_cards", method: "GET", params: { select: "*" } });
    await executeProjectQuery({ project: "chat", table: "Cust_Chat⭐BINARY_xXx_STAR", method: "GET", params: { select: "*" } });

    expect(requests.map(({ url }) => new URL(url).origin)).toEqual([
      "https://order-project.supabase.co",
      "https://parcel-project.supabase.co",
      "https://parcel-project.supabase.co",
      "https://vault-project.supabase.co",
      "https://chat-project.supabase.co",
    ]);
    expect(requests.map(({ init }) => (init?.headers as Record<string, string>).Authorization)).toEqual([
      "Bearer order-server-key",
      "Bearer parcel-server-key",
      "Bearer parcel-server-key",
      "Bearer vault-server-key",
      "Bearer chat-server-key",
    ]);
    await expect(executeProjectQuery({ project: "main", table: "Cust_Chat⭐BINARY_xXx_STAR", method: "GET" }))
      .rejects.toThrow("not enabled for main");
  });

  it("routes product stock quantity updates to the ORDER project", async () => {
    configureProjects();
    let requestUrl = "";
    let requestInit: RequestInit | undefined;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify([{ id: 42, master_sku: "CAVALLO_GREEN", stock_qty: 12 }]), { status: 200, headers: { "Content-Type": "application/json" } });
    });

    await executeProjectQuery({
      project: "main",
      table: "🛒product_master",
      method: "PATCH",
      params: { id: "eq.42", master_sku: "eq.CAVALLO_GREEN", select: "id,master_sku,stock_qty,stock_status,admin_availability" },
      body: { stock_qty: 12 },
      prefer: "return=representation",
    });

    expect(new URL(requestUrl).origin).toBe("https://order-project.supabase.co");
    expect(requestUrl).toContain("/rest/v1/%F0%9F%9B%92product_master");
    expect(requestInit?.method).toBe("PATCH");
    expect(JSON.parse(String(requestInit?.body))).toEqual({ stock_qty: 12 });
    expect(new Headers(requestInit?.headers).get("authorization")).toBe("Bearer order-server-key");
  });

  it("rejects embedded PostgREST relations even when the top-level table is allowed", async () => {
    configureProjects();
    await expect(executeProjectQuery({
      project: "main", table: "🗝️HERMES_ARCHIVE", method: "GET", params: { select: "*,private_table(*)" },
    })).rejects.toThrow("Embedded relation selects are not enabled");
  });

  it("looks up parcel phone numbers using the same TRACKING/PARCEL server account", async () => {
    configureProjects();
    let requestUrl = "";
    let requestInit: RequestInit | undefined;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    await lookupParcelByPhone("0812345678");
    expect(requestUrl).toBe("https://parcel-project.supabase.co/rest/v1/rpc/function_get_parcel_by_phone_v2");
    expect((requestInit?.headers as Record<string, string>).Authorization).toBe("Bearer parcel-server-key");
    expect(requestInit?.body).toBe(JSON.stringify({ search_phone: "0812345678" }));
  });

  it("searches the Room 02 current order inbox with a bounded GET on known columns", async () => {
    configureProjects();
    let requestUrl = "";
    let requestInit: RequestInit | undefined;
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    await searchChatOrderInbox("ORD-123");
    const url = new URL(requestUrl);
    expect(url.pathname).toContain("chat_order_inbox_current");
    expect(url.searchParams.get("select")).toContain("order_number_display");
    expect(url.searchParams.get("or")).toContain("order_number.ilike.*ORD-123*");
    expect(url.searchParams.get("limit")).toBe("30");
    expect(new Headers(requestInit?.headers).get("authorization")).toBe("Bearer chat-server-key");
  });

  it("searches Room 03 current and sent views through TRACKING/PARCEL only", async () => {
    configureProjects();
    const requestUrls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      requestUrls.push(String(input));
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    });

    const result = await searchRoom3OrderRecords("ORD-123");
    const urls = requestUrls.map(value => new URL(value));
    const paths = urls.map(url => decodeURIComponent(url.pathname.split("/rest/v1/")[1] ?? ""));
    expect(paths).toEqual(expect.arrayContaining(["🦅ROGUE_xXx_SHIPPINGz", "📓DEAD_xXx_NOTE"]));
    expect(urls.every(url => url.origin === "https://parcel-project.supabase.co")).toBe(true);
    expect(urls.every(url => url.searchParams.get("select") !== "*")).toBe(true);
    expect(result).toEqual({ activeRows: [], sentRows: [], activeError: false, sentError: false });
  });

  it("falls back to the legacy parcel phone RPC when Room 03 has not renamed it yet", async () => {
    configureProjects();
    const requestUrls: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = String(input);
      requestUrls.push(url);
      return new Response(url.endsWith("/get_parcel_by_phone_v2") ? '{"success":true,"data":[]}' : "not found", { status: url.endsWith("/get_parcel_by_phone_v2") ? 200 : 404 });
    });

    await lookupParcelByPhone("0812345678");
    expect(requestUrls).toEqual([
      "https://parcel-project.supabase.co/rest/v1/rpc/function_get_parcel_by_phone_v2",
      "https://parcel-project.supabase.co/rest/v1/rpc/get_parcel_by_phone_v2",
    ]);
  });

  it("only exposes a parcel after pickup_date reaches the canonical order_time_display", () => {
    const result = selectValidParcelForOrder([
      { tracking_number: "OLD-001", pickup_date: "2026-12-01 08:00:00" },
      { tracking_number: "NEW-002", pickup_date: "2026-12-01 18:36:34" },
    ], "01/12/69 18:00:00");
    expect(result?.tracking_number).toBe("NEW-002");
    expect(selectValidParcelForOrder([{ tracking_number: "OLD-001", pickup_date: "2026-12-01 08:00:00" }], "01/12/69 18:00:00")).toBeNull();
    expect(selectValidParcelForOrder([{ tracking_number: "SENT-003", pickup_date: "2026-12-01 19:00:00", facebook_tracking_status: "🔥SENT" }], "01/12/69 18:00:00")).toBeNull();
  });
});

describe("server-side VAULT storage routing", () => {
  it("uploads, signs, downloads and removes files using VAULT credentials", async () => {
    configureProjects();
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({ url, init });
      if (url.includes("/sign/")) return new Response(JSON.stringify({ signedURL: "/object/sign/chat-sounds/sounds/test.mp3?token=signed" }), { status: 200 });
      if (url.includes("/chat-sounds/sounds/test.mp3")) return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "audio/mpeg" } });
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
    });

    const uploaded = await executeVaultStorage({ operation: "upload", bucket: "warp-images", path: "warp/test.webp", contentBase64: "aW1hZ2U=", contentType: "image/webp" });
    const signed = await executeVaultStorage({ operation: "signed", bucket: "chat-sounds", path: "sounds/test.mp3", expiresIn: 300 });
    const downloaded = await executeVaultStorage({ operation: "download", bucket: "chat-sounds", path: "sounds/test.mp3" });
    const removed = await executeVaultStorage({ operation: "remove", bucket: "chat-sounds", paths: ["sounds/test.mp3"] });

    expect(uploaded.publicUrl).toBe("https://vault-project.supabase.co/storage/v1/object/public/warp-images/warp/test.webp");
    expect(signed.signedUrl).toContain("https://vault-project.supabase.co/storage/v1/object/sign/chat-sounds/sounds/test.mp3?token=signed");
    expect(downloaded.contentType).toBe("audio/mpeg");
    expect(Buffer.from(downloaded.contentBase64, "base64")).toEqual(Buffer.from([1, 2, 3]));
    expect(removed).toEqual({ ok: true });
    const publicUrls = await Promise.all([
      executeVaultStorage({ operation: "public", bucket: "sales-script-images", path: "script-art/chat/test.png" }),
      executeVaultStorage({ operation: "public", bucket: "theme-graphics", path: "themes/test.png" }),
      executeVaultStorage({ operation: "public", bucket: "warp-images", path: "warp/order-deck/test.webp" }),
      executeVaultStorage({ operation: "public", bucket: "chat-sounds", path: "sounds/test.mp3" }),
    ]);
    expect(publicUrls.map(result => result.publicUrl)).toEqual([
      "https://vault-project.supabase.co/storage/v1/object/public/sales-script-images/script-art/chat/test.png",
      "https://vault-project.supabase.co/storage/v1/object/public/theme-graphics/themes/test.png",
      "https://vault-project.supabase.co/storage/v1/object/public/warp-images/warp/order-deck/test.webp",
      "https://vault-project.supabase.co/storage/v1/object/public/chat-sounds/sounds/test.mp3",
    ]);
    await expect(executeVaultStorage({ operation: "public", bucket: "theme-graphics", path: "warp/wrong.png" }))
      .rejects.toThrow("Storage path must start with themes/");
    expect(requests).toHaveLength(4);
    expect(requests.every(({ url, init }) => url.startsWith("https://vault-project.supabase.co/storage/v1/") && (init?.headers as Record<string, string>).Authorization === "Bearer vault-server-key")).toBe(true);
  });
});
