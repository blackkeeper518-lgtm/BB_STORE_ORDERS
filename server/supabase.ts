// ⭐⭐⭐V14 · PROGRESS BAR VAULT ALLOWLIST
// อนุญาตเฉพาะการอ่าน catalog และ appearance setting ผ่าน server-side proxy
export type LiveOrderItem = { id?: number; order_id?: number | null; product_id?: number | null; sku?: string | null; th_name?: string | null; product_name?: string | null; label_display?: string | null; emoji?: string | null; extracted_emoji?: string | null; display_for_packer?: string | null; telegram_final_mapped?: string | null; quantity?: number | null; qty?: number | null; extracted_qty?: number | null; unit_price?: number | null; expected_cod?: number | null; stock_qty?: number | null; stock_status?: string | null; raw_product_text?: string | null; raw_product_text_norm?: string | null; mapping_status?: string | null; parser_confidence?: number | null; match_method?: string | null; candidate_skus?: unknown; evidence_sources?: unknown; reject_reason?: string | null };
export type LiveOrder = { id: number; upsert_key: string | null; order_number: string; order_date: string | null; order_time: string | null; order_time_display?: string | null; created_at: string | null; updated_at: string | null; customer_name: string | null; facebook_name: string | null; phone: string | null; full_address: string | null; address_line_1?: string | null; address_line_2?: string | null; district?: string | null; amphoe?: string | null; province?: string | null; zipcode?: string | null; address_display_packer: string | null; page_name: string | null; page_id: string | null; thread_id: string | null; threadId: string | null; recipient_id: string | null; cod_amount: number | null; expected_cod: number | null; sku: string | null; th_name: string | null; emoji: string | null; display_for_packer: string | null; label_display: string | null; telegram_status: string | null; order_status: string | null; audit_status: string | null; audit_flags: string | null; cod_check_status: string | null; is_ready_to_pack: boolean; telegram_message: string | null; telegram_copy_text: string | null; telegram_chat_id: string | null; source_text: string | null; raw_text_with_phone: string | null; raw_text_with_phone_timed: string | null; full_chunk_text: string | null; chat_timeline: string[]; items_json?: unknown; items_text?: string | null; items_count?: number | null; total_quantity?: number | null; items: LiveOrderItem[] };
export type LiveOrderStats = { total: number; mapped: number; review: number; codCheck: number; sent: number; pages: number };
export type LiveThread = { key: string; pageName: string; pageId: string | null; threadId: string | null; customerId: string | null; latestAt: string | null; latestOrderNumber: string; customerName: string | null; preview: string; orderCount: number; unread: boolean; sentCount: number; messageCount: number; customerMessages: number; pageMessages: number; orderSignals: number; snippets: string[]; orders: LiveOrder[]; chatTimeline: string[]; searchText: string };
export type ExternalChatMessage = { id: number; providerMessageId: string | null; source_message_id?: string | null; dedupe_key?: string | null; pageId: string; pageName: string | null; threadId: string; senderId: string; senderName: string | null; customerName: string | null; sender_name?: string | null; customer_name?: string | null; speaker_type?: string; senderType: "customer" | "page"; side: "left" | "right"; direction: "inbound" | "outbound"; text: string | null; message_text?: string | null; attachmentsJson: string | null; occurredAt: string | null; occurred_at?: string | null; source_created_at?: string | null; createdAt: string | null };
export type LiveProductMapping = { sku: string; label: string; price: number | null; emoji: string | null; aliases?: string | null };
export type StockProduct = LiveProductMapping & { id: number; thName: string | null; stockQty: number | null; stockStatus: string | null; status: string | null; updatedAt: string | null };
export type StockWarning = { kind: "duplicate_sku" | "missing_sku"; sku: string | null; label: string | null; count?: number };

export type SupabaseProject = "main" | "tracking" | "chat" | "parcel" | "vault" | "room5";
export type ChatSupabaseCredentials = { url: string; serviceRoleKey: string };
export const CHAT_CUSTOMER_TABLE = "Cust_Chat⭐BINARY_xXx_STAR";
export const CHAT_PAGE_TABLE = "Pg_Chat⭐BINARY_xXx_STAR";
export const CHAT_PAGE_TOKEN_TABLE = "🌈MILKY_WAY_xXx_TOKEN _PAGE";
export const CHAT_HUB_VIEW = "🌠BINARY_xXx_CHAT_HUB";
export const CHAT_ORDER_INBOX_CURRENT_TABLE = "chat_order_inbox_current";
const CHAT_ACTIVITY_PAGE_SIZE = 25;

function config(project: SupabaseProject = "main") {
  // Tracking and Parcel are two functional lanes backed by the same SB parcel account.
  const lane = project === "parcel" ? "tracking" : project;
  const rawUrl = lane === "chat"
    ? process.env.CHAT_SUPABASE_URL?.trim()
    : lane === "vault"
      ? process.env.VAULT_SUPABASE_URL?.trim()
    : lane === "room5"
      ? process.env.ROOM5_SUPABASE_URL?.trim()
    : lane === "tracking"
      ? process.env.TRACKING_SUPABASE_URL?.trim()
        : process.env.ORDER_SUPABASE_URL?.trim();
  const key = lane === "chat"
    ? process.env.CHAT_SUPABASE_SERVICE_ROLE_KEY?.trim()
    : lane === "vault"
      ? process.env.VAULT_SUPABASE_SERVICE_ROLE_KEY?.trim()
    : lane === "room5"
      ? process.env.ROOM5_SUPABASE_SERVICE_ROLE_KEY?.trim()
    : lane === "tracking"
      ? process.env.TRACKING_SUPABASE_SERVICE_ROLE_KEY?.trim()
        : process.env.ORDER_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!rawUrl || !key) throw new Error(`Supabase ${project} server credentials are not configured`);
  let parsed: URL;
  try { parsed = new URL(rawUrl); } catch { throw new Error("SUPABASE_URL is not a valid URL"); }
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co")) throw new Error(`Invalid Supabase hostname: ${parsed.hostname}`);
  return { baseUrl: parsed.toString().replace(/\/$/, ""), key };
}
export function getServerProjectStatus() {
  const has = (url?: string, key?: string) => Boolean(url?.trim() && key?.trim());
  return {
    order: has(process.env.ORDER_SUPABASE_URL, process.env.ORDER_SUPABASE_SERVICE_ROLE_KEY),
    trackingParcel: has(process.env.TRACKING_SUPABASE_URL, process.env.TRACKING_SUPABASE_SERVICE_ROLE_KEY),
    vault: has(process.env.VAULT_SUPABASE_URL, process.env.VAULT_SUPABASE_SERVICE_ROLE_KEY),
    room5: has(process.env.ROOM5_SUPABASE_URL, process.env.ROOM5_SUPABASE_SERVICE_ROLE_KEY),
    chat: has(process.env.CHAT_SUPABASE_URL, process.env.CHAT_SUPABASE_SERVICE_ROLE_KEY),
  };
}
const PROJECT_TABLES: Record<SupabaseProject, ReadonlySet<string>> = {
  main: new Set([
    "thailand_address_master", "🌀SINGULARITY_xXx_EXCHANGE", "🌌MULTIVERSE_xXx_NEXUS",
    "🌍GALACTIC_GATEWAY_TOKEN", "🌟GENESIS_xXx_HISTORY", "💀THANATOS_xXx_DEATH_NOTE",
    "🔸PARADOX_xXx_EXCHANGE", "🗝️HERMES_ARCHIVE", "🛒product_master",
    "🛰️PIONEER_xXx_CAPSULE", "🪐ANDROMEDA_xXx_SENT", "🧿BB_xXx_ORDERCONTROL", "product_map_master", "🌑ECLIPSE_xXx_PROTOCOL",
    "canonical_orders", "canonical_order_items", "stock_auto_deduction_state", "stock_auto_deduction_ledger", "🌓VAGABOND_xXx_DISMISS", "📓DEAD_xXx_NOTE",
    "🦅ROGUE_xXx_SHIPPINGz", "parcels", "stock_best_sellers_live",
  ]),
  tracking: new Set([
    "parcels", "thailand_address_master", "⛩️VOID_xXx_GATEWAYz", "📓DEAD_xXx_NOTE",
    "🔮SHADOW_xXx_RECALL", "🛒product_master", "🦅ROGUE_xXx_SHIPPINGz",
    "🧿BB_xXx_ORDERCONTROL", "sales_script_cards", "page_tokens_vault",
  ]),
  parcel: new Set([
    "parcels", "thailand_address_master", "⛩️VOID_xXx_GATEWAYz", "📓DEAD_xXx_NOTE",
    "🔮SHADOW_xXx_RECALL", "🛒product_master", "🦅ROGUE_xXx_SHIPPINGz",
    "🧿BB_xXx_ORDERCONTROL", "sales_script_cards", "page_tokens_vault",
  ]),
  vault: new Set([
    "🛒product_master", "inventory", "product_aliases", "product_map_master",
    "app_chat_frames", "app_customization_selections", "app_progress_bars", "appearance_settings", "app_sounds", "app_themes", "chat_product_highlights",
    "sales_script_cards", "order_deck_customer_scripts", "thailand_address_master",
  ]),
  room5: new Set([
    "room5_workspaces", "room5_folders", "room5_code_files", "room5_code_revisions",
    "room5_work_notes", "room5_pipeline_heartbeats", "room5_pipeline_runs", "room5_system_alerts",
  ]),
  chat: new Set([
    CHAT_CUSTOMER_TABLE, CHAT_PAGE_TABLE, CHAT_PAGE_TOKEN_TABLE, "line_channels", "line_messages",
    "delivery_pre_send_checks", "delivery_red_zone_provinces", "delivery_telegram_urgent_queue",
    "🌓VAGABOND_xXx_DISMISS", "🏴‍☠️SIRIUS_xXx_CRASH",
  ]),
};
const STAFF_READ_COLUMNS: Record<string, ReadonlySet<string>> = {
  "main:🛒product_master": new Set(["id", "emoji", "master_sku", "th_name", "name_standard", "master_display_for_packer", "display_for_packer", "category", "unit_price", "brand", "variant", "alias", "status", "stock_qty", "stock_status", "admin_availability"]),
  "main:🗝️HERMES_ARCHIVE": new Set(["upsert_key", "sku", "order_time_display", "order_number", "order_number_display", "page_id", "threadId", "order_fibo_product", "display_for_packer", "manus_for_packer", "qty_display_th", "customer_change_summary", "customer_product_previous", "customer_product_current", "customer_quantity_previous", "customer_quantity_current", "telegram_status"]),
  "main:🌀SINGULARITY_xXx_EXCHANGE": new Set(["upsert_key", "sku", "order_time_display", "order_number", "order_number_display", "page_id", "threadId", "order_fibo_product", "display_for_packer", "manus_for_packer", "qty_display_th", "customer_change_summary", "customer_product_previous", "customer_product_current", "customer_quantity_previous", "customer_quantity_current", "telegram_status"]),
  "main:stock_auto_deduction_state": new Set(["source_table", "upsert_key", "order_number", "sku", "quantity", "status", "reason", "qty_display_th", "page_id", "thread_id", "order_time_display", "updated_at"]),
  "main:stock_auto_deduction_ledger": new Set(["id", "source_table", "upsert_key", "order_number", "sku", "event_type", "quantity_delta", "stock_before", "stock_after", "revision", "created_at", "idempotency_key"]),
  "main:stock_best_sellers_live": new Set(["period", "rank", "sku", "display_for_packer", "th_name", "total_quantity", "order_count"]),
  "vault:🛒product_master": new Set(["emoji", "master_sku", "th_name", "name_standard", "brand", "variant", "unit_price", "alias", "status", "stock_qty", "stock_status", "admin_availability"]),
  "tracking:thailand_address_master": new Set(["district", "amphoe", "province", "zipcode"]),
  "vault:thailand_address_master": new Set(["district", "amphoe", "province", "zipcode"]),
  "vault:sales_script_cards": new Set(["id", "sku", "title", "subtitle", "script_text", "ai_context", "ai_instruction", "blocks_json", "status", "version", "updated_at"]),
  "vault:order_deck_customer_scripts": new Set(["id", "app_key", "legacy_id", "title", "script_text", "stage", "situation", "situation_tags", "product_sku", "status", "sort_order", "created_at", "updated_at"]),
  "vault:app_progress_bars": new Set(["id", "name", "category", "css_class", "sort_order", "is_active"]),
  "vault:appearance_settings": new Set(["id", "active_progress_bar_id", "updated_at"]),
};
export function canStaffExecuteProjectQuery(input: { project: SupabaseProject; table: string; method: string; params?: Record<string, string> }) {
  if (input.method !== "GET" && input.method !== "HEAD") return false;
  const allowed = STAFF_READ_COLUMNS[`${input.project}:${input.table}`];
  const select = input.params?.select?.trim();
  if (!allowed || !select || select.includes("*") || /[():]/.test(select)) return false;
  const columns = select.split(",").map(column => column.trim());
  if (!columns.length || new Set(columns).size !== columns.length || columns.some(column => !allowed.has(column))) return false;
  const limit = Number(input.params?.limit);
  const offset = Number(input.params?.offset ?? "0");
  return Number.isInteger(limit) && limit > 0 && limit <= 500 && Number.isInteger(offset) && offset >= 0 && offset <= 5000;
}
export function canStaffUpdateInventoryQuantity(input: {
  project: SupabaseProject;
  table: string;
  method: string;
  params?: Record<string, string>;
  body?: unknown;
  prefer?: string;
}) {
  if (input.project !== "main" || input.table !== "🛒product_master" || input.method !== "PATCH") return false;
  if (input.prefer && input.prefer !== "return=representation") return false;
  const params = input.params ?? {};
  if (Object.keys(params).some(key => !["id", "master_sku", "select"].includes(key))) return false;
  if (!/^eq\.\d+$/.test(params.id ?? "")) return false;
  if (!/^eq\.[A-Za-z0-9_-]{1,120}$/.test(params.master_sku ?? "")) return false;
  if (params.select !== "id,master_sku,stock_qty,stock_status,admin_availability") return false;
  if (!input.body || typeof input.body !== "object" || Array.isArray(input.body)) return false;
  const body = input.body as Record<string, unknown>;
  return Object.keys(body).length === 1
    && Number.isInteger(body.stock_qty)
    && Number(body.stock_qty) >= 0;
}
export function canStaffUploadVaultStorage(input: { operation: string; bucket: string; path?: string; contentBase64?: string; contentType?: string; upsert?: boolean }) {
  const path = (input.path ?? "").trim().replace(/^\/+/, "");
  const allowedPath = (input.bucket === "sales-script-images" && path.startsWith("script-art/chat/"))
    || (input.bucket === "warp-images" && path.startsWith("warp/order-deck/"));
  return input.operation === "upload" && allowedPath && path.length <= 500
    && !path.split("/").some(part => !part || part === "." || part === "..")
    && input.upsert !== true
    && ["image/jpeg", "image/png", "image/gif", "image/webp"].includes((input.contentType ?? "").toLowerCase())
    && Boolean(input.contentBase64) && input.contentBase64!.length <= 24_000_000;
}
export async function executeProjectQuery(input: {
  project: SupabaseProject;
  table: string;
  method: "GET" | "HEAD" | "POST" | "PATCH" | "DELETE";
  params?: Record<string, string>;
  body?: unknown;
  prefer?: string;
}) {
  if (!PROJECT_TABLES[input.project]?.has(input.table)) throw new Error(`Supabase relation is not enabled for ${input.project}`);
  const { baseUrl, key } = config(input.project);
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(input.params ?? {})) {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name) || value.length > 4000) throw new Error("Invalid Supabase query parameter");
    if (name === "select" && /[()]/.test(value)) throw new Error("Embedded relation selects are not enabled");
    if (name === "limit" && (!/^\d+$/.test(value) || Number(value) > 10_000)) throw new Error("Supabase row limit exceeds the server cap");
    if (name === "offset" && (!/^\d+$/.test(value) || Number(value) > 100_000)) throw new Error("Supabase row offset exceeds the server cap");
    query.set(name, value);
  }
  if ((input.method === "PATCH" || input.method === "DELETE") && !Object.keys(input.params ?? {}).some(name => !["select", "order", "limit", "offset", "on_conflict"].includes(name))) {
    throw new Error("Updates and deletes must include a row filter");
  }
  const url = `${baseUrl}/rest/v1/${encodeURIComponent(input.table)}${query.size ? `?${query.toString()}` : ""}`;
  const headers: Record<string, string> = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  const allowedPrefer = new Set(["return=representation", "return=minimal", "resolution=merge-duplicates,return=representation", "resolution=merge-duplicates,return=minimal", "count=exact", "count=exact,return=representation", "count=exact,return=minimal", "resolution=merge-duplicates,return=representation,count=exact"]);
  if (input.prefer) {
    if (!allowedPrefer.has(input.prefer)) throw new Error("Invalid Supabase preference");
    headers.Prefer = input.prefer;
  }
  const response = await fetch(url, {
    method: input.method,
    headers,
    ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
  });
  const text = input.method === "HEAD" ? "" : await response.text();
  if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status}: ${text.slice(0, 500)}`);
  let data: unknown = null;
  if (text) {
    try { data = JSON.parse(text); }
    catch { throw new Error("Supabase returned an invalid JSON response"); }
  }
  const contentRange = response.headers.get("content-range") ?? "";
  const total = contentRange.match(/\/(\d+)$/)?.[1];
  return { data, count: total ? Number(total) : null, error: null };
}
const STORAGE_BUCKET_PREFIXES: Record<string, string> = {
  "sales-script-images": "script-art/",
  "chat-sounds": "sounds/",
  "theme-graphics": "themes/",
  "warp-images": "warp/",
};
function safeStoragePath(path: string) {
  const clean = path.trim().replace(/^\/+/, "");
  if (!clean || clean.split("/").some(part => !part || part === "." || part === "..") || clean.length > 500) throw new Error("Invalid storage path");
  return clean;
}
export async function executeVaultStorage(input: {
  operation: "upload" | "remove" | "signed" | "public" | "download";
  bucket: string;
  path?: string;
  paths?: string[];
  contentBase64?: string;
  contentType?: string;
  upsert?: boolean;
  expiresIn?: number;
}) {
  const prefix = STORAGE_BUCKET_PREFIXES[input.bucket];
  if (!prefix) throw new Error("Storage bucket is not enabled for VAULT");
  const { baseUrl, key } = config("vault");
  const base = `${baseUrl}/storage/v1/object`;
  const auth = { apikey: key, Authorization: `Bearer ${key}` };
  const checkedPath = (value: string) => {
    const path = safeStoragePath(value);
    if (!path.startsWith(prefix)) throw new Error(`Storage path must start with ${prefix}`);
    return path;
  };
  if (input.operation === "public") {
    const path = checkedPath(input.path ?? "");
    return { publicUrl: `${base}/public/${encodeURIComponent(input.bucket)}/${path.split("/").map(encodeURIComponent).join("/")}` };
  }
  if (input.operation === "signed") {
    const path = checkedPath(input.path ?? "");
    const response = await fetch(`${base}/sign/${encodeURIComponent(input.bucket)}/${path.split("/").map(encodeURIComponent).join("/")}`, {
      method: "POST", headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: Math.max(60, Math.min(3600, Number(input.expiresIn) || 300)) }),
    });
    const body = await response.text();
    if (!response.ok) throw new Error(`Vault signed URL failed (${response.status}): ${body.slice(0, 300)}`);
    const payload = JSON.parse(body) as { signedURL?: string };
    if (!payload.signedURL) throw new Error("Vault returned an empty signed URL");
    const signedPath = payload.signedURL.startsWith("/") ? payload.signedURL : `/${payload.signedURL}`;
    return { signedUrl: new URL(`/storage/v1${signedPath}`, baseUrl).toString() };
  }
  if (input.operation === "download") {
    const path = checkedPath(input.path ?? "");
    const response = await fetch(`${base}/${encodeURIComponent(input.bucket)}/${path.split("/").map(encodeURIComponent).join("/")}`, {
      method: "GET", headers: auth,
    });
    if (!response.ok) throw new Error(`Vault storage download failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 18_000_000) throw new Error("Asset exceeds the 18 MB server download limit");
    return { contentBase64: bytes.toString("base64"), contentType: response.headers.get("content-type") || "application/octet-stream" };
  }
  if (input.operation === "remove") {
    const paths = (input.paths ?? []).map(checkedPath);
    if (!paths.length || paths.length > 100) throw new Error("Invalid storage removal list");
    const response = await fetch(`${base}/${encodeURIComponent(input.bucket)}`, {
      method: "DELETE", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: paths }),
    });
    const body = await response.text();
    if (!response.ok) throw new Error(`Vault storage delete failed (${response.status}): ${body.slice(0, 300)}`);
    return { ok: true };
  }
  const path = checkedPath(input.path ?? "");
  if (!input.contentBase64 || input.contentBase64.length > 24_000_000) throw new Error("Asset is missing or exceeds the 18 MB server upload limit");
  const bytes = Buffer.from(input.contentBase64, "base64");
  if (bytes.length > 18_000_000) throw new Error("Asset exceeds the 18 MB server upload limit");
  const response = await fetch(`${base}/${encodeURIComponent(input.bucket)}/${path.split("/").map(encodeURIComponent).join("/")}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": input.contentType || "application/octet-stream", "x-upsert": input.upsert ? "true" : "false" },
    body: bytes,
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Vault storage upload failed (${response.status}): ${body.slice(0, 300)}`);
  return { ok: true, path, publicUrl: `${base}/public/${encodeURIComponent(input.bucket)}/${path.split("/").map(encodeURIComponent).join("/")}` };
}

const PROJECT_CONNECTION_CHECKS: Partial<Record<SupabaseProject, Array<{ table: string; label: string }>>> = {
  main: [
    { table: "🗝️HERMES_ARCHIVE", label: "Order Control" },
    { table: "🌌MULTIVERSE_xXx_NEXUS", label: "Telegram Queue" },
    { table: "🌀SINGULARITY_xXx_EXCHANGE", label: "Order Change History" },
    { table: "🛒product_master", label: "Product Master" },
    { table: "🌍GALACTIC_GATEWAY_TOKEN", label: "Page Tokens (server-only)" },
  ],
  tracking: [
    { table: "parcels", label: "Parcel Lookup" },
    { table: "🦅ROGUE_xXx_SHIPPINGz", label: "Tracking Queue" },
    { table: "📓DEAD_xXx_NOTE", label: "Tracking History" },
  ],
  parcel: [
    { table: "parcels", label: "Parcel Lookup" },
    { table: "🦅ROGUE_xXx_SHIPPINGz", label: "Tracking Queue" },
    { table: "📓DEAD_xXx_NOTE", label: "Tracking History" },
  ],
  vault: [
    { table: "🛒product_master", label: "Product Catalog" },
    { table: "thailand_address_master", label: "Thai Address Master" },
    { table: "sales_script_cards", label: "Sales Script Cards" },
    { table: "order_deck_customer_scripts", label: "Order Deck Customer Scripts" },
    { table: "app_themes", label: "Themes" },
    { table: "app_chat_frames", label: "Chat Frames" },
    { table: "app_sounds", label: "Sounds" },
  ],
  room5: [
    { table: "room5_workspaces", label: "Project Workspace" },
    { table: "room5_code_files", label: "Code Vault" },
    { table: "room5_pipeline_heartbeats", label: "Pipeline Heartbeats" },
    { table: "room5_system_alerts", label: "System Alerts" },
  ],
  chat: [
    { table: CHAT_CUSTOMER_TABLE, label: "Customer Chat History" },
    { table: CHAT_PAGE_TABLE, label: "Page Chat History" },
    { table: CHAT_PAGE_TOKEN_TABLE, label: "Page Tokens (server-only)" },
  ],
};

export async function checkServerProject(project: "main" | "tracking" | "parcel" | "vault" | "chat" | "room5") {
  const checks = PROJECT_CONNECTION_CHECKS[project] ?? [];
  const results = await Promise.all(checks.map(async ({ table, label }) => {
    try {
      const result = await executeProjectQuery({ project, table, method: "HEAD", params: { select: "*", limit: "0" }, prefer: "count=exact" });
      return { table, label, status: "ready" as const, count: result.count };
    } catch (error) {
      return { table, label, status: "error" as const, detail: error instanceof Error ? error.message : String(error) };
    }
  }));
  return { project: project === "tracking" || project === "parcel" ? "trackingParcel" : project, results };
}

export async function lookupParcelByPhone(phone: string) {
  const searchPhone = phone.replace(/\D/g, "");
  if (!/^0\d{9}$/.test(searchPhone)) throw new Error("กรุณากรอกเบอร์โทรศัพท์ 10 หลัก");
  const { baseUrl, key } = config("parcel");
  // Room 03 creates public.FUNCTION_get_parcel_by_phone_v2. PostgreSQL folds
  // that unquoted identifier to function_get_parcel_by_phone_v2. Keep the
  // old endpoint as a compatibility fallback for older Room 03 projects.
  const rpcNames = ["function_get_parcel_by_phone_v2", "get_parcel_by_phone_v2"];
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" };
  let lastStatus = 0;
  let lastText = "";
  for (const rpcName of rpcNames) {
    const response = await fetch(`${baseUrl}/rest/v1/rpc/${rpcName}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ search_phone: searchPhone }),
    });
    const text = await response.text();
    if (response.ok) {
      try { return JSON.parse(text) as unknown; } catch { throw new Error("Parcel RPC returned invalid JSON"); }
    }
    lastStatus = response.status;
    lastText = text;
    if (![404, 405].includes(response.status)) break;
  }
  throw new Error(`function_get_parcel_by_phone_v2 HTTP ${lastStatus}: ${lastText.slice(0, 300)}`);
}
export async function searchChatTrackingMessages(phone: string, surface: "web" | "mobile" = "web") {
  const searchPhone = String(phone ?? "").replace(/\D/g, "");
  if (!/^0\d{9}$/.test(searchPhone)) throw new Error("กรุณากรอกเบอร์โทรศัพท์ 10 หลัก");
  const params = new URLSearchParams({
    select: "id,chat_link_key,page_id,page_name,thread_id,customer_name,facebook_name,phone,tracking_number,drakside_tracking_message,facebook_tracking_message,order_number_display,order_time_display,occurred_at,shipping_carrier",
    phone: `eq.${searchPhone}`,
    or: "(tracking_number.not.is.null,drakside_tracking_message.not.is.null,facebook_tracking_message.not.is.null)",
    order: "occurred_at.desc",
    limit: "200",
  });
  const [rows, activePageIds] = await Promise.all([
    supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(CHAT_PAGE_TABLE)}?${params.toString()}`, "chat"),
    getActiveChatPageIds(undefined, surface),
  ]);
  const seen = new Set<string>();
  const data = rows.filter(row => !activePageIds || activePageIds.has(String(row.page_id ?? "").trim()))
    .filter(row => [row.tracking_number, row.drakside_tracking_message, row.facebook_tracking_message].some(value => String(value ?? "").trim()))
    .filter(row => {
      const key = [row.page_id, row.thread_id, row.tracking_number, row.drakside_tracking_message, row.facebook_tracking_message].map(value => String(value ?? "").trim()).join("\u0000");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 20)
    .map(row => {
      const text = (key: string, max: number) => typeof row[key] === "string" ? String(row[key]).slice(0, max) : null;
      return {
        id: row.id ?? null,
        chat_link_key: text("chat_link_key", 240),
        page_id: text("page_id", 120),
        page_name: text("page_name", 240),
        thread_id: text("thread_id", 240),
        customer_name: text("customer_name", 240),
        facebook_name: text("facebook_name", 240),
        phone: text("phone", 40),
        tracking_number: text("tracking_number", 160),
        drakside_tracking_message: text("drakside_tracking_message", 12_000),
        facebook_tracking_message: text("facebook_tracking_message", 12_000),
        order_number_display: text("order_number_display", 160),
        order_time_display: text("order_time_display", 120),
        occurred_at: text("occurred_at", 80),
        shipping_carrier: text("shipping_carrier", 120),
      };
    });
  return data.length ? { success: true, data } : { success: false, reason: "ไม่พบข้อความ tracking ใน Pg_Chat" };
}
export async function lookupPublicParcelByPhone(phone: string) {
  const raw = await lookupParcelByPhone(phone);
  if (!raw || typeof raw !== "object") return { success: false, reason: "ไม่พบข้อมูลพัสดุ" };
  const result = raw as Record<string, unknown>;
  if (result.success !== true) {
    return { success: false, reason: typeof result.reason === "string" ? result.reason.slice(0, 160) : "ไม่พบข้อมูลพัสดุ" };
  }
  const records = Array.isArray(result.data) ? result.data.slice(0, 50) : [];
  const data = records.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object").map(row => ({
    pickup_date: typeof row.pickup_date === "string" ? row.pickup_date.slice(0, 80) : null,
    tracking_number: typeof row.tracking_number === "string" ? row.tracking_number.slice(0, 120) : null,
    consignee: typeof row.consignee === "string" ? row.consignee.slice(0, 160) : null,
    cod_amount: typeof row.cod_amount === "number" || typeof row.cod_amount === "string" ? row.cod_amount : null,
  }));
  return data.length ? { success: true, data } : { success: false, reason: "ไม่พบข้อมูลพัสดุ" };
}
export async function searchMobileParcels(term: string) {
  const raw = String(term ?? "").normalize("NFC").trim().slice(0, 80);
  const phone = normalizeLookupPhone(raw);
  const tracking = raw.toUpperCase();
  const isPhone = /^0\d{9}$/.test(phone);
  const isTracking = /^TH[A-Z0-9-]{6,40}$/.test(tracking);
  const safeTerm = raw.replace(/[,*()\\%]/gu, " ").replace(/\s+/gu, " ").trim();
  const isBroadLookup = safeTerm.length >= 2;
  if (!isPhone && !isTracking && !isBroadLookup) return [];
  const eclipseFields = "upsert_key,parcel_row_id,tracking_number,parcel_pickup_date,parcel_match_phone,parcel_address,parcel_status_emoji,facebook_tracking_status,facebook_tracking_sent_at,chat_link_key,facebook_name,thread_id,time_th,customer_id,customer_name,order_date,order_time,order_time_display,page_id,page_name,order_number,phone,extracted_phone,recipient_id,source_lane,message_id,customer_message_text,customer_message_time_th,page_message_time_th,page_message_text,cod_amount,facebook_tracking_message,drakside_tracking_message";
  const or = isTracking
    ? `tracking_number.eq.${tracking}`
    : isPhone
      ? `(phone.eq.${phone},extracted_phone.eq.${phone},parcel_match_phone.eq.${phone},phone.ilike.*${phone.slice(-9)},extracted_phone.ilike.*${phone.slice(-9)},parcel_match_phone.ilike.*${phone.slice(-9)})`
      : `(tracking_number.ilike.*${safeTerm}*,upsert_key.ilike.*${safeTerm}*,chat_link_key.ilike.*${safeTerm}*,facebook_name.ilike.*${safeTerm}*,customer_name.ilike.*${safeTerm}*,parcel_address.ilike.*${safeTerm}*,page_name.ilike.*${safeTerm}*,order_number.ilike.*${safeTerm}*)`;
  const query = new URLSearchParams({ select: eclipseFields, or, order: "parcel_pickup_date.desc.nullslast,order_time.desc.nullslast", limit: "50" });
  const rows = await supabaseGet<Array<Record<string, unknown>>>(
    `${encodeURIComponent("🌑ECLIPSE_xXx_PROTOCOL")}?${query.toString()}`,
    "parcel",
  );
  const seen = new Set<string>();
  return rows.filter(row => {
    if (isTracking && String(row.tracking_number ?? "").trim().toUpperCase() !== tracking) return false;
    const key = `${String(row.tracking_number ?? "").trim().toUpperCase()}|${String(row.page_id ?? "").trim()}|${String(row.thread_id ?? "").trim()}`;
    if (!key.replace(/[|]/g, "") || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(row => ({
    ...row,
    pickup_date: row.parcel_pickup_date ?? null,
    phone_number: row.parcel_match_phone ?? row.phone ?? row.extracted_phone ?? null,
    recipient_name: row.customer_name ?? row.facebook_name ?? null,
  })).slice(0, 20);
}
type ParcelLookupRecord = { pickup_date?: unknown; tracking_number?: unknown; consignee?: unknown; cod_amount?: unknown; delivery_status?: unknown; facebook_tracking_status?: unknown; parcel_status_emoji?: unknown; sent_at?: unknown; facebook_tracking_sent_at?: unknown };
function parcelDateMs(value: unknown): number | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const isoLike = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)/);
  if (isoLike) return Date.parse(`${isoLike[1]}-${isoLike[2].padStart(2, "0")}-${isoLike[3].padStart(2, "0")}T${isoLike[4].padStart(2, "0")}:${isoLike[5]}:${isoLike[6] ?? "00"}+07:00`);
  const thai = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)/);
  if (thai) {
    let year = Number(thai[3]);
    if (year < 100) year += 1957;
    else if (year > 2400) year -= 543;
    return Date.parse(`${year}-${thai[2].padStart(2, "0")}-${thai[1].padStart(2, "0")}T${thai[4].padStart(2, "0")}:${thai[5]}:${thai[6] ?? "00"}+07:00`);
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}
function normalizeLookupPhone(value: unknown) { return String(value ?? "").replace(/\D/g, ""); }
export function selectValidParcelForOrder(records: ParcelLookupRecord[], orderTimeDisplay: unknown) {
  const orderMs = parcelDateMs(orderTimeDisplay);
  if (orderMs === null) return null;
  return records
    .map(record => ({
      record,
      pickupMs: parcelDateMs(record.pickup_date),
      tracking: String(record.tracking_number ?? "").trim(),
      sent: Boolean(String(record.sent_at ?? record.facebook_tracking_sent_at ?? "").trim()) || [record.delivery_status, record.facebook_tracking_status, record.parcel_status_emoji].some(value => ["SENT", "DELIVERED", "SUCCESS", "COMPLETED", "SENT_TO_TELEGRAM"].includes(String(value ?? "").trim().toUpperCase().replace(/^[^A-Z0-9]+/, ""))),
    }))
    .filter(candidate => Boolean(candidate.tracking) && !candidate.sent && candidate.pickupMs !== null && candidate.pickupMs >= orderMs)
    .sort((a, b) => (b.pickupMs ?? 0) - (a.pickupMs ?? 0))[0]?.record ?? null;
}
export function getChatSupabaseConfig(credentials?: ChatSupabaseCredentials) {
  return config("chat");
}
async function fetchSupabaseWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = new Headers(init.headers);
    // กัน Render/undici นำ keep-alive socket ที่ค้างกับ Supabase กลับมาใช้ซ้ำ
    headers.set("Connection", "close");
    return await fetch(input, { ...init, headers, cache: "no-store", signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw new Error(`Supabase request timed out after ${timeoutMs / 1000}s`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
export type SupabaseGetOptions = { timeoutMs?: number; attempts?: number };
export async function supabaseGet<T>(path: string, project: SupabaseProject = "main", browserChatCredentials?: ChatSupabaseCredentials, options: SupabaseGetOptions = {}): Promise<T> {
  const { baseUrl, key } = config(project);
  const target = `${baseUrl}/rest/v1/${path.replace(/^\/+/, "")}`;
  let lastError: unknown = null;
  // A timed-out chat query is usually still unwinding in PostgREST/Postgres.
  // Retrying it immediately multiplies pressure on the same project.
  const attempts = options.attempts ?? (project === "chat" ? 1 : 3);
  const timeoutMs = options.timeoutMs ?? (project === "chat" ? 5_000 : 30_000);
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchSupabaseWithTimeout(target, { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json", "Cache-Control": "no-cache" } }, timeoutMs);
      const body = await response.text();
      if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status} for ${path}: ${body.slice(0, 500)}`);
      try { return JSON.parse(body) as T; } catch { throw new Error(`Supabase returned non-JSON for ${path}: ${body.slice(0, 300)}`); }
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, attempt * 500));
    }
  }
  throw new Error(`Supabase connection failed after ${attempts} attempt${attempts === 1 ? "" : "s"} (${path}): ${lastError instanceof Error ? lastError.message : String(lastError)}. Target=${target}`);
}
// ChatHub ใช้ CHAT_HUB เป็นแหล่งรายการห้อง ส่วนสองตารางต้นทางใช้เฉพาะประวัติห้องที่เลือก
const CHAT_READ_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
const CHAT_HISTORY_INITIAL_LIMIT = 50;
const CHAT_SOURCE_COMMON_SELECT = [
  "message_row_id", "page_id", "page_name", "portal_key",
  "thread_id", "customer_id", "customer_name", "recipient_id", "facebook_name", "profile_picture_url",
  "phone", "message_id", "dedupe_key", "chat_link_key", "tracking_number", "drakside_tracking_message",
  "parcel_status_emoji", "speaker", "is_sent", "time", "occurred_at", "time_th", "message_time_display",
  "has_attachment", "attachment_type", "attachment_url", "attachment_urls", "attachments_raw", "sticker_url",
  "shares_link", "source_lane", "sync_status",
].join(",");
const CHAT_CUSTOMER_SELECT = `${CHAT_SOURCE_COMMON_SELECT},customer_message_text,customer_message_time_th`;
const CHAT_PAGE_SELECT = `${CHAT_SOURCE_COMMON_SELECT},page_message_text,page_message_time_th`;
type ChatReadFilter = { pageId?: string; threadId?: string };
function chatReadPath(table: string, filter: ChatReadFilter = {}, history = false, limit = CHAT_HISTORY_INITIAL_LIMIT) {
  const query = new URLSearchParams();
  query.set("select", table === CHAT_CUSTOMER_TABLE ? CHAT_CUSTOMER_SELECT : CHAT_PAGE_SELECT);
  // รายการห้องใช้ recent window เพื่อลดภาระ แต่ห้องที่เปิดอยู่ต้องเห็นประวัติทั้ง thread
  if (!history) query.set("occurred_at", `gte.${new Date(Date.now() - CHAT_READ_WINDOW_MS).toISOString()}`);
  query.set("order", "occurred_at.desc");
  query.set("limit", String(limit));
  if (filter.pageId) query.set("page_id", `eq.${filter.pageId}`);
  if (filter.threadId) query.set("thread_id", `eq.${filter.threadId}`);
  return `${encodeURIComponent(table)}?${query.toString()}`;
}
async function fetchChatRows(filter: ChatReadFilter = {}, credentials?: ChatSupabaseCredentials, history = false): Promise<Array<Record<string, unknown>>> {
  if (!filter.pageId || !filter.threadId) throw new Error("Chat history requires page_id and thread_id");
  const [customerRows, pageRows] = await Promise.all([
    supabaseGet<Array<Record<string, unknown>>>(chatReadPath(CHAT_CUSTOMER_TABLE, filter, history, CHAT_HISTORY_INITIAL_LIMIT), "chat", credentials),
    supabaseGet<Array<Record<string, unknown>>>(chatReadPath(CHAT_PAGE_TABLE, filter, history, CHAT_HISTORY_INITIAL_LIMIT), "chat", credentials),
  ]);
  return [
    ...customerRows.map(row => ({ ...row, _source_table: CHAT_CUSTOMER_TABLE })),
    ...pageRows.map(row => ({ ...row, _source_table: CHAT_PAGE_TABLE })),
  ];
}
function isChatStatusEnabled(value: unknown) {
  const status = String(value ?? "").trim().toUpperCase();
  if (!status) return false;
  if (["OFF", "FALSE", "0", "INACTIVE", "DISABLED", "CLOSED", "ปิด", "ปิดใช้งาน"].some(disabled => status === disabled || status.includes(disabled))) return false;
  return ["ON", "TRUE", "1", "ACTIVE", "เปิด", "เปิดใช้งาน", "ใช้งาน", "✅", "🟢"].some(enabled => status === enabled || status.includes(enabled));
}
function effectiveWebStatus(row: Record<string, unknown>) {
  return Object.prototype.hasOwnProperty.call(row, "status_web") && String(row.status_web ?? "").trim() ? row.status_web : row.status;
}
function effectiveChatStatus(row: Record<string, unknown>, surface: "web" | "mobile") {
  return surface === "mobile" ? row.status : effectiveWebStatus(row);
}
const activeChatPageIdsCache = new Map<string, { ids: Set<string>; expiresAt: number }>();
async function getActiveChatPageIds(credentials?: ChatSupabaseCredentials, surface: "web" | "mobile" = "web") {
  const cacheKey = `${surface}:${credentials?.url ?? "server"}`;
  const cached = activeChatPageIdsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.ids;
  const query = new URLSearchParams({ select: "page_id,status,status_web", limit: "5000" });
  const rows = await supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)}?${query.toString()}`, "chat", credentials);
  if (!rows.some(row => Object.prototype.hasOwnProperty.call(row, "status_web") || Object.prototype.hasOwnProperty.call(row, "status"))) return null;
  const ids = new Set(rows.filter(row => isChatStatusEnabled(effectiveChatStatus(row, surface))).map(row => String(row.page_id ?? "").trim()).filter(Boolean));
  activeChatPageIdsCache.set(cacheKey, { ids, expiresAt: Date.now() + 15_000 });
  return ids;
}
export async function fetchChatPages(credentials?: ChatSupabaseCredentials) {
  const query = new URLSearchParams({ select: "page_id,page_name,status,status_web,updated_at", order: "page_id.asc", limit: "5000" });
  const rows = await supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)}?${query.toString()}`, "chat", credentials);
  return rows.map(row => ({ pageId: String(row.page_id ?? "").trim(), pageName: String(row.page_name ?? "ไม่ระบุเพจ").trim() || "ไม่ระบุเพจ", status: row.status ?? null, statusWeb: row.status_web ?? row.status ?? null, updatedAt: row.updated_at ?? null, enabledMobile: isChatStatusEnabled(row.status), enabledWeb: isChatStatusEnabled(effectiveWebStatus(row)) })).filter(row => row.pageId);
}
export async function saveChatPage(input: { pageId: string; pageName: string; accessToken?: string; enabledMobile: boolean; enabledWeb: boolean }, credentials?: ChatSupabaseCredentials) {
  const pageId = input.pageId.trim();
  const body: Record<string, unknown> = { page_id: pageId, page_name: input.pageName.trim(), status: input.enabledMobile ? "ON" : "OFF", status_web: input.enabledWeb ? "ON" : "OFF", updated_at: new Date().toISOString() };
  if (input.accessToken?.trim()) body.access_token = input.accessToken.trim();
  const table = encodeURIComponent(CHAT_PAGE_TOKEN_TABLE);
  if (typeof body.access_token === "string") {
    const rows = await supabasePost<Array<Record<string, unknown>>>(`${table}?on_conflict=page_id`, body, "chat", "resolution=merge-duplicates,return=representation", credentials);
    return rows[0] ?? null;
  }
  const query = `${table}?page_id=eq.${encodeURIComponent(pageId)}`;
  const rows = await supabasePatch<Array<Record<string, unknown>>>(query, body, "chat", credentials);
  if (rows.length) return rows[0];
  throw new Error("เพิ่มเพจใหม่ต้องใส่ Page Access Token");
}
export async function deleteChatPage(pageId: string, credentials?: ChatSupabaseCredentials) {
  return supabaseDelete<Array<Record<string, unknown>>>(`${encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)}?page_id=eq.${encodeURIComponent(pageId)}`, "chat", credentials);
}
export async function setChatPageWebStatus(pageId: string, enabled: boolean, credentials?: ChatSupabaseCredentials) {
  const query = `${encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)}?page_id=eq.${encodeURIComponent(pageId)}`;
  return supabasePatch<Array<Record<string, unknown>>>(query, { status_web: enabled ? "ON" : "OFF" }, "chat", credentials);
}
export async function setChatPageAppStatus(pageId: string, enabled: boolean, credentials?: ChatSupabaseCredentials) {
  const query = `${encodeURIComponent(CHAT_PAGE_TOKEN_TABLE)}?page_id=eq.${encodeURIComponent(pageId)}`;
  return supabasePatch<Array<Record<string, unknown>>>(query, { status: enabled ? "ON" : "OFF" }, "chat", credentials);
}
export async function assertChatPageEnabled(pageId: string, credentials?: ChatSupabaseCredentials, surface: "web" | "mobile" = "web") {
  const activeIds = await getActiveChatPageIds(credentials, surface);
  if (activeIds && !activeIds.has(pageId.trim())) throw new Error("เพจนี้ถูกปิดใช้งานโดยผู้ดูแลระบบ");
}
const CHAT_HUB_SELECT = [
  "source_table", "page_id", "page_name", "portal_key",
  "thread_id", "customer_id", "customer_name", "recipient_id", "facebook_name", "profile_picture_url",
  "message_row_id", "message_id", "dedupe_key", "chat_link_key", "parcel_status_emoji", "speaker", "is_sent",
  "time", "occurred_at", "time_th", "message_time_display", "customer_message_time_th", "page_message_time_th", "has_attachment", "attachment_type", "preview",
].join(",");
const CHAT_HUB_INITIAL_ROOMS = 100;
const CHAT_HUB_MAX_ROOMS = 500;
type ChatHubPageInput = { limit: number; afterOccurredAt?: string | null };
export async function fetchChatThreadRows(credentials?: ChatSupabaseCredentials, _surface: "web" | "mobile" = "web") {
  const result = await fetchChatThreadRowsPage({ limit: CHAT_HUB_INITIAL_ROOMS }, credentials);
  return result.rows;
}
export async function fetchChatThreadRowsPage(input: ChatHubPageInput | number, credentials?: ChatSupabaseCredentials) {
  // The inbox room list is deliberately served by the single-room-per-key view.
  // Messages for an opened room still use the source tables below.
  const requestedLimit = typeof input === "number" ? CHAT_HUB_INITIAL_ROOMS : input.limit;
  const limit = Math.max(1, Math.min(CHAT_HUB_MAX_ROOMS, Math.floor(requestedLimit)));
  const afterOccurredAt = typeof input === "number" ? null : input.afterOccurredAt;
  const query = new URLSearchParams({ select: CHAT_HUB_SELECT, order: "occurred_at.desc", limit: String(limit) });
  if (afterOccurredAt) query.set("occurred_at", `lt.${afterOccurredAt}`);
  const startedAt = Date.now();
  const rows = await supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(CHAT_HUB_VIEW)}?${query.toString()}`, "chat", credentials, { timeoutMs: 15_000, attempts: 1 });
  const elapsedMs = Date.now() - startedAt;
  if (!Array.isArray(rows)) throw new Error("CHAT_HUB response is not an array");
  return {
    rows: rows.map(row => ({ ...row, _source_table: CHAT_HUB_VIEW })),
    nextOffset: null,
    telemetry: {
      source: CHAT_HUB_VIEW,
      requestedLimit: limit,
      returnedRows: rows.length,
      queryTimeMs: elapsedMs,
      serverProcessingTimeMs: null,
      networkPayloadTimeMs: elapsedMs,
      totalTimeMs: elapsedMs,
    },
  };
}
const CHAT_ORDER_INBOX_CURRENT_SELECT = [
  "order_inbox_id", "dedupe_key", "order_number", "page_id", "thread_id", "chat_link_key",
  "page_name", "facebook_name", "phone", "preview", "order_number_display", "order_time",
  "order_time_display", "cod_amount", "shipping_carrier", "tracking_number",
  "drakside_tracking_message", "facebook_tracking_message", "parcel_status_emoji", "order_status",
  "is_open", "is_archived", "occurred_at", "first_seen_at", "last_seen_at", "updated_at",
].join(",");
export async function fetchChatOrderInboxCurrent(credentials?: ChatSupabaseCredentials) {
  const pageSize = 500;
  const allRows: Array<Record<string, unknown>> = [];
  for (let offset = 0; offset <= 10_000; offset += pageSize) {
    const query = new URLSearchParams({
      select: CHAT_ORDER_INBOX_CURRENT_SELECT,
      order: "occurred_at.desc,order_inbox_id.desc",
      limit: String(pageSize),
      offset: String(offset),
    });
    const rows = await supabaseGet<Array<Record<string, unknown>>>(
      `${encodeURIComponent(CHAT_ORDER_INBOX_CURRENT_TABLE)}?${query.toString()}`,
      "chat",
      credentials,
      { timeoutMs: 15_000, attempts: 1 },
    );
    if (!Array.isArray(rows)) throw new Error("chat_order_inbox_current response is not an array");
    allRows.push(...rows);
    if (rows.length < pageSize) return allRows;
  }
  throw new Error("chat_order_inbox_current exceeded the 10,000 row server cap");
}
// Mobile Inbox order counter/list reads the current-business projection.
// Tracking data has a separate direct protocol reader below; CHAT_HUB remains the room source.
const ECLIPSE_ORDER_INBOX_TABLE = "🌑ECLIPSE_CURRENT_BUSINESS";
const ECLIPSE_ORDER_INBOX_SELECT = [
  "page_id", "page_name", "thread_id", "chat_link_key", "customer_id",
  "customer_name", "recipient_id", "facebook_name", "upsert_key", "dedupe_key",
  "time", "occurred_at", "message_time_display", "page_message_text", "original",
  "order_number", "order_time", "order_time_display", "cod_amount", "phone",
].join(",");
export async function fetchMobileEclipseOrderInbox() {
  const query = new URLSearchParams({
    select: ECLIPSE_ORDER_INBOX_SELECT,
    order: "order_time.desc.nullslast",
    limit: "1000",
  });
  const rows = await supabaseGet<Array<Record<string, unknown>>>(
    `${encodeURIComponent(ECLIPSE_ORDER_INBOX_TABLE)}?${query.toString()}`,
    "main",
    undefined,
    { timeoutMs: 15_000, attempts: 1 },
  );
  if (!Array.isArray(rows)) throw new Error(`${ECLIPSE_ORDER_INBOX_TABLE} response is not an array`);
  return rows.map(row => {
    const orderNumber = String(row.order_number ?? "").trim();
    const threadId = String(row.thread_id ?? row.threadId ?? "").trim();
    const upsertKey = String(row.upsert_key ?? row.dedupe_key ?? "").trim();
    const eventTime = row.order_time ?? row.time ?? row.occurred_at ?? null;
    return {
      order_inbox_id: upsertKey || String(row.chat_link_key ?? "").trim(),
      dedupe_key: upsertKey || String(row.dedupe_key ?? "").trim(),
      order_number: orderNumber || null,
      order_number_display: orderNumber || null,
      page_id: row.page_id ?? null,
      thread_id: threadId || null,
      chat_link_key: row.chat_link_key ?? null,
      page_name: row.page_name ?? null,
      facebook_name: row.facebook_name ?? row.customer_name ?? null,
      customer_id: row.customer_id ?? null,
      recipient_id: row.recipient_id ?? row.customer_id ?? null,
      phone: row.phone ?? null,
      preview: String(row.page_message_text ?? row.original ?? "").trim() || orderNumber,
      order_time: row.order_time ?? eventTime,
      order_time_display: row.order_time_display ?? row.message_time_display ?? null,
      occurred_at: eventTime,
      cod_amount: row.cod_amount ?? null,
      is_open: true,
      is_archived: false,
    };
  });
}
const ECLIPSE_TRACKING_INBOX_SELECT = [
  "upsert_key", "parcel_row_id", "tracking_number", "parcel_pickup_date",
  "parcel_match_phone", "chat_link_key", "page_id", "page_name", "thread_id",
  "customer_id", "customer_name", "facebook_name", "order_number", "order_time",
  "order_time_display", "phone", "extracted_phone", "parcel_status_emoji",
  "facebook_tracking_status", "facebook_tracking_message", "drakside_tracking_message",
].join(",");
export async function fetchMobileEclipseTrackingInbox() {
  const query = new URLSearchParams({
    select: ECLIPSE_TRACKING_INBOX_SELECT,
    tracking_number: "not.is.null",
    order: "parcel_pickup_date.desc.nullslast,order_time.desc.nullslast",
    limit: "1000",
  });
  const rows = await supabaseGet<Array<Record<string, unknown>>>(
    `${encodeURIComponent("🌑ECLIPSE_xXx_PROTOCOL")}?${query.toString()}`,
    "parcel",
    undefined,
    { timeoutMs: 15_000, attempts: 1 },
  );
  if (!Array.isArray(rows)) throw new Error("🌑ECLIPSE_xXx_PROTOCOL tracking response is not an array");
  return rows.map(row => {
    const upsertKey = String(row.upsert_key ?? "").trim();
    const trackingNumber = String(row.tracking_number ?? "").trim();
    const threadId = String(row.thread_id ?? "").trim();
    const eventTime = row.order_time ?? row.parcel_pickup_date ?? null;
    return {
      order_inbox_id: upsertKey || `${String(row.page_id ?? "").trim()}:${trackingNumber}`,
      dedupe_key: upsertKey,
      order_number: row.order_number ?? null,
      order_number_display: row.order_number ?? null,
      page_id: row.page_id ?? null,
      page_name: row.page_name ?? null,
      thread_id: threadId || null,
      chat_link_key: row.chat_link_key ?? null,
      customer_id: row.customer_id ?? null,
      facebook_name: row.facebook_name ?? row.customer_name ?? null,
      phone: row.parcel_match_phone ?? row.phone ?? row.extracted_phone ?? null,
      tracking_number: trackingNumber || null,
      parcel_status_emoji: row.parcel_status_emoji ?? null,
      facebook_tracking_status: row.facebook_tracking_status ?? null,
      facebook_tracking_message: row.facebook_tracking_message ?? null,
      drakside_tracking_message: row.drakside_tracking_message ?? null,
      order_time: row.order_time ?? eventTime,
      order_time_display: row.order_time_display ?? null,
      occurred_at: eventTime,
      is_open: true,
      is_archived: false,
    };
  }).filter(row => Boolean(row.tracking_number));
}
function universalRoomSearchFilter(term: string, textColumns: string[], phoneColumns: string[]) {
  const raw = String(term ?? "").normalize("NFC").trim();
  const safe = raw.replace(/[,*()\\%]/gu, " ").replace(/\s+/gu, " ").trim().slice(0, 80);
  const digits = raw.replace(/\D/g, "");
  const filters = safe.length >= 2 ? textColumns.map(column => `${column}.ilike.*${safe}*`) : [];
  if (digits.length >= 4) {
    const phoneFragment = digits.slice(-9);
    filters.push(...phoneColumns.map(column => `${column}.ilike.*${phoneFragment}*`));
  }
  return filters.length ? `(${filters.join(",")})` : "";
}
export async function searchChatOrderInbox(term: string, credentials?: ChatSupabaseCredentials) {
  const orFilter = universalRoomSearchFilter(
    term,
    ["order_number", "order_number_display", "facebook_name", "page_name", "tracking_number", "chat_link_key"],
    ["phone"],
  );
  if (!orFilter) return [];
  const query = new URLSearchParams({
    select: CHAT_ORDER_INBOX_CURRENT_SELECT,
    or: orFilter,
    order: "occurred_at.desc,order_inbox_id.desc",
    limit: "30",
  });
  const rows = await supabaseGet<Array<Record<string, unknown>>>(
    `${encodeURIComponent(CHAT_ORDER_INBOX_CURRENT_TABLE)}?${query.toString()}`,
    "chat",
    credentials,
    { timeoutMs: 12_000, attempts: 1 },
  );
  if (!Array.isArray(rows)) throw new Error("chat_order_inbox_current search response is not an array");
  return rows;
}
export async function fetchChatRoomSnapshot(input: { pageId: string; threadId: string }, credentials?: ChatSupabaseCredentials) {
  const query = new URLSearchParams({
    select: CHAT_HUB_SELECT,
    page_id: `eq.${input.pageId}`,
    thread_id: `eq.${input.threadId}`,
    order: "occurred_at.desc,message_row_id.desc",
    limit: "1",
  });
  const rows = await supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(CHAT_HUB_VIEW)}?${query.toString()}`, "chat", credentials, { timeoutMs: 15_000, attempts: 1 });
  if (!Array.isArray(rows)) throw new Error("CHAT_HUB room response is not an array");
  return rows[0] ? { ...rows[0], _source_table: CHAT_HUB_VIEW } : null;
}
export function room2EventTimeFields(occurredAt: Date) {
  const iso = occurredAt.toISOString();
  const fullThai = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(occurredAt);
  const messageTimeDisplay = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(occurredAt);
  return {
    time: iso,
    occurred_at: iso,
    time_th: fullThai,
    message_time_display: messageTimeDisplay,
    page_message_time_th: fullThai,
  };
}
function bangkokDayStartIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value);
  return new Date(Date.UTC(part("year"), part("month") - 1, part("day")) - 7 * 60 * 60 * 1000).toISOString();
}

export async function fetchChatNotificationRows(afterRowId: string | null, credentials?: ChatSupabaseCredentials, includeOrderBaseline = false) {
  const notificationLimit = 50;
  const orderBaselineLimit = 500;
  const select = "alert_id,dedupe_key,alert_type,page_id,page_name,thread_id,facebook_name,preview,order_number,occurred_at,alert_time_display";
  const loadOrderBaseline = () => {
    if (!includeOrderBaseline) return Promise.resolve([] as Array<Record<string, unknown>>);
    const query = new URLSearchParams({
      select,
      alert_type: "eq.new_order",
      occurred_at: `gte.${bangkokDayStartIso()}`,
      order: "occurred_at.desc,alert_id.desc",
      limit: String(orderBaselineLimit),
    });
    return supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent("inbox_alerts")}?${query.toString()}`, "chat", credentials);
  };
  if (afterRowId === null) {
    const query = new URLSearchParams({ select: "alert_id", order: "alert_id.desc", limit: "1" });
    const [latestRows, baselineOrders] = await Promise.all([
      supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent("inbox_alerts")}?${query.toString()}`, "chat", credentials),
      loadOrderBaseline(),
    ]);
    const latest = String(latestRows[0]?.alert_id ?? "0");
    const rows = baselineOrders.map(row => ({ ...row, _source_table: "inbox_alerts", _baseline_order: true }));
    return { rows, cursorRowId: /^\d+$/.test(latest) ? latest : "0", orderBaselineIncluded: includeOrderBaseline };
  }
  if (!/^\d+$/.test(afterRowId)) throw new Error("Chat notification cursor ไม่ถูกต้อง");

  const latestQuery = new URLSearchParams({ select: "alert_id", order: "alert_id.desc", limit: "1" });
  const latestRows = await supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent("inbox_alerts")}?${latestQuery.toString()}`, "chat", credentials);
  const latest = String(latestRows[0]?.alert_id ?? "0");
  const validLatest = /^\d+$/.test(latest) ? latest : "0";
  const cursorReset = BigInt(validLatest) < BigInt(afterRowId);
  const query = new URLSearchParams({
    select,
    alert_id: `gt.${cursorReset ? "0" : BigInt(afterRowId).toString()}`,
    order: "alert_id.asc",
    limit: String(notificationLimit),
  });
  const [page, baselineOrders] = await Promise.all([
    supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent("inbox_alerts")}?${query.toString()}`, "chat", credentials),
    loadOrderBaseline(),
  ]);
  if (!Array.isArray(page)) throw new Error("Chat notification response ไม่ใช่รายการข้อมูล");

  const mergedRows = new Map<string, Record<string, unknown>>();
  for (const row of baselineOrders) {
    mergedRows.set(String(row.alert_id ?? row.dedupe_key ?? mergedRows.size), { ...row, _source_table: "inbox_alerts", _baseline_order: true });
  }
  for (const row of page) {
    mergedRows.set(String(row.alert_id ?? row.dedupe_key ?? mergedRows.size), { ...row, _source_table: "inbox_alerts" });
  }
  const rows = Array.from(mergedRows.values());
  const cursorRowId = page
    .map(row => String(row.alert_id ?? ""))
    .filter(value => /^\d+$/.test(value))
    .sort((a, b) => BigInt(b) > BigInt(a) ? 1 : BigInt(b) < BigInt(a) ? -1 : 0)[0] ?? (cursorReset ? validLatest : afterRowId);
  return { rows, cursorRowId, orderBaselineIncluded: includeOrderBaseline, ...(cursorReset ? { cursorReset: true } : {}) };
}
const CHAT_ACTIVITY_COMMON_SELECT = [
  "message_row_id", "page_id", "page_name", "portal_key", "thread_id", "customer_id", "customer_name",
  "recipient_id", "facebook_name", "profile_picture_url", "phone", "message_id", "dedupe_key", "chat_link_key",
  "tracking_number", "drakside_tracking_message", "parcel_status_emoji", "speaker", "is_sent", "time", "occurred_at", "time_th",
  "message_time_display", "has_attachment", "attachment_type", "attachment_url", "attachment_urls", "attachments_raw",
  "sticker_url", "shares_link", "source_lane", "sync_status",
].join(",");
function chatActivityPath(table: string, afterRowId: string | null) {
  const query = new URLSearchParams({
    select: `${CHAT_ACTIVITY_COMMON_SELECT},${table === CHAT_CUSTOMER_TABLE ? "customer_message_text,customer_message_time_th" : "page_message_text,page_message_time_th"}`,
    order: afterRowId === null ? "message_row_id.desc" : "message_row_id.asc",
    limit: String(CHAT_ACTIVITY_PAGE_SIZE),
  });
  if (afterRowId !== null) query.set("message_row_id", `gt.${afterRowId}`);
  return `${encodeURIComponent(table)}?${query.toString()}`;
}
function newestChatActivityCursor(rows: Array<Record<string, unknown>>, previous: string | null) {
  let latest = /^\d+$/.test(previous ?? "") ? BigInt(previous!) : 0n;
  for (const row of rows) {
    const value = String(row.message_row_id ?? "");
    if (/^\d+$/.test(value) && BigInt(value) > latest) latest = BigInt(value);
  }
  return latest.toString();
}
export async function fetchChatRecentActivity(
  input: { afterCustomerRowId: string | null; afterPageRowId: string | null },
  credentials?: ChatSupabaseCredentials,
) {
  const [customerRows, pageRows] = await Promise.all([
    supabaseGet<Array<Record<string, unknown>>>(chatActivityPath(CHAT_CUSTOMER_TABLE, input.afterCustomerRowId), "chat", credentials),
    supabaseGet<Array<Record<string, unknown>>>(chatActivityPath(CHAT_PAGE_TABLE, input.afterPageRowId), "chat", credentials),
  ]);
  if (!Array.isArray(customerRows) || !Array.isArray(pageRows)) throw new Error("Chat activity response ไม่ใช่รายการข้อมูล");
  const rows = [
    ...customerRows.map(row => ({ ...row, source_table: CHAT_CUSTOMER_TABLE, _source_table: CHAT_CUSTOMER_TABLE, preview: row.customer_message_text || row.message_text || "" })),
    ...pageRows.map(row => ({ ...row, source_table: CHAT_PAGE_TABLE, _source_table: CHAT_PAGE_TABLE, preview: row.page_message_text || row.message_text || row.customer_message_text || "" })),
  ];
  return {
    rows,
    cursors: {
      afterCustomerRowId: newestChatActivityCursor(customerRows, input.afterCustomerRowId),
      afterPageRowId: newestChatActivityCursor(pageRows, input.afterPageRowId),
    },
  };
}
const CHAT_HISTORY_SEARCH_PAGE_SIZE = 1000;
const CHAT_HISTORY_SEARCH_MAX_OFFSET = 50_000;
function escapePostgrestIlikeLiteral(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[%_*]/g, character => `\\${character}`);
}
async function searchChatHistoryTable(
  table: string,
  textColumns: string[],
  term: string,
  credentials?: ChatSupabaseCredentials,
) {
  const roomKeys = new Set<string>();
  const searchTerms = term.trim().split(/\s+/).filter(Boolean);
  for (let offset = 0; offset <= CHAT_HISTORY_SEARCH_MAX_OFFSET; offset += CHAT_HISTORY_SEARCH_PAGE_SIZE) {
    const query = new URLSearchParams({
      select: "page_id,thread_id",
      order: "message_row_id.desc",
      limit: String(CHAT_HISTORY_SEARCH_PAGE_SIZE),
      offset: String(offset),
    });
    const columnFilter = (column: string) => searchTerms.length > 1
      ? `and(${searchTerms.map(searchTerm => `${column}.ilike."*${escapePostgrestIlikeLiteral(searchTerm)}*"`).join(",")})`
      : `${column}.ilike."*${escapePostgrestIlikeLiteral(searchTerms[0] ?? "")}*"`;
    query.set("or", `(${textColumns.map(columnFilter).join(",")})`);
    const rows = await supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(table)}?${query.toString()}`, "chat", credentials);
    if (!Array.isArray(rows)) throw new Error(`Chat history search response from ${table} is not an array`);
    for (const row of rows) {
      const pageId = String(row.page_id ?? "").trim();
      const threadId = String(row.thread_id ?? "").trim();
      if (pageId && threadId) roomKeys.add(`${pageId}:${threadId}`);
    }
    if (rows.length < CHAT_HISTORY_SEARCH_PAGE_SIZE) return { roomKeys, truncated: false };
    if (offset >= CHAT_HISTORY_SEARCH_MAX_OFFSET) return { roomKeys, truncated: true };
  }
  return { roomKeys, truncated: false };
}
export async function searchChatHistoryRooms(term: string, credentials?: ChatSupabaseCredentials) {
  const normalizedTerm = String(term ?? "").trim().replace(/\s+/g, " ");
  if (!normalizedTerm) return { roomKeys: [], truncated: false };
  const [customerResult, pageResult] = await Promise.all([
    searchChatHistoryTable(CHAT_CUSTOMER_TABLE, ["customer_message_text", "original"], normalizedTerm, credentials),
    searchChatHistoryTable(CHAT_PAGE_TABLE, ["page_message_text", "original"], normalizedTerm, credentials),
  ]);
  return {
    roomKeys: Array.from(new Set([...customerResult.roomKeys, ...pageResult.roomKeys])).sort(),
    truncated: customerResult.truncated || pageResult.truncated,
  };
}
export async function fetchChatMessageRows(input: { pageId: string; threadId: string }, credentials?: ChatSupabaseCredentials, _surface: "web" | "mobile" = "web") {
  // Keep room history readable even when the page toggle is OFF.
  return fetchChatRows({ pageId: input.pageId, threadId: input.threadId }, credentials, true);
}
export async function fetchChatMessageRowsBefore(input: { pageId: string; threadId: string; beforeCustomerRowId: string; beforePageRowId: string }, credentials?: ChatSupabaseCredentials) {
  const pageSize = CHAT_HISTORY_INITIAL_LIMIT;
  const readPage = (table: string, beforeRowId: string) => {
    const query = new URLSearchParams({
      select: table === CHAT_CUSTOMER_TABLE ? CHAT_CUSTOMER_SELECT : CHAT_PAGE_SELECT,
      page_id: `eq.${input.pageId}`,
      thread_id: `eq.${input.threadId}`,
      order: "message_row_id.desc",
      limit: String(pageSize),
    });
    query.set("message_row_id", `lt.${beforeRowId}`);
    return supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(table)}?${query.toString()}`, "chat", credentials);
  };
  const [customerRows, pageRows] = await Promise.all([
    readPage(CHAT_CUSTOMER_TABLE, input.beforeCustomerRowId),
    readPage(CHAT_PAGE_TABLE, input.beforePageRowId),
  ]);
  if (!Array.isArray(customerRows) || !Array.isArray(pageRows)) throw new Error("Older chat history response is not an array");
  const oldestCursor = (rows: Array<Record<string, unknown>>, previous: string) => {
    const ids = rows.map(row => String(row.message_row_id ?? "")).filter(id => /^\d+$/.test(id));
    return ids.length ? ids.reduce((min, id) => BigInt(id) < BigInt(min) ? id : min) : previous;
  };
  return {
    rows: [
      ...customerRows.map(row => ({ ...row, _source_table: CHAT_CUSTOMER_TABLE })),
      ...pageRows.map(row => ({ ...row, _source_table: CHAT_PAGE_TABLE })),
    ],
    cursors: {
      beforeCustomerRowId: customerRows.length < pageSize ? "0" : oldestCursor(customerRows, input.beforeCustomerRowId),
      beforePageRowId: pageRows.length < pageSize ? "0" : oldestCursor(pageRows, input.beforePageRowId),
    },
  };
}
const CHAT_CONNECTION_CHECKS = [
  { name: CHAT_CUSTOMER_TABLE, columns: "message_row_id,page_id,thread_id,customer_message_text,occurred_at" },
  { name: CHAT_PAGE_TABLE, columns: "message_row_id,page_id,thread_id,page_message_text,occurred_at" },
  { name: CHAT_PAGE_TOKEN_TABLE, columns: "page_id,access_token" },
  { name: "delivery_pre_send_checks", columns: "*" },
  { name: "delivery_red_zone_provinces", columns: "*" },
  { name: "delivery_telegram_urgent_queue", columns: "*" },
  { name: "line_channels", columns: "*" },
  { name: "line_messages", columns: "*" },
  { name: "🌓VAGABOND_xXx_DISMISS", columns: "*" },
  { name: "🏴‍☠️SIRIUS_xXx_CRASH", columns: "*" },
] as const;
export async function checkChatConnection(credentials?: ChatSupabaseCredentials) {
  const results = await Promise.all(CHAT_CONNECTION_CHECKS.map(async ({ name, columns }) => {
    const query = new URLSearchParams({ select: columns, limit: "0" });
    try {
      await supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent(name)}?${query.toString()}`, "chat", credentials);
      return { name, status: "ready" as const };
    } catch {
      return { name, status: "error" as const };
    }
  }));
  // ส่งกลับเฉพาะชื่อและสถานะ object; ห้ามส่ง page token หรือข้อมูลแชทออกจาก server
  return {
    checked: results.filter(result => result.status === "ready").map(({ name }) => name),
    results,
  };
}
export async function supabasePost<T>(path: string, body: unknown, project: SupabaseProject = "main", prefer?: string, browserChatCredentials?: ChatSupabaseCredentials): Promise<T> { const { baseUrl, key } = config(project); const headers: Record<string, string> = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }; if (prefer) headers.Prefer = prefer; const response = await fetchSupabaseWithTimeout(`${baseUrl}/rest/v1/${path}`, { method: "POST", headers, body: JSON.stringify(body) }, project === "chat" ? 15_000 : 30_000); if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`); return response.json() as Promise<T>; }

export type ChatProductHighlights = { configured: boolean; productNames: string[] };
function normalizeChatProductHighlights(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string").map(item => item.trim().slice(0, 120)).filter(Boolean))].slice(0, 30);
}
export async function fetchChatProductHighlights(appKey: "SNIPER_ORDERS"): Promise<ChatProductHighlights> {
  const rows = await supabaseGet<Array<{ product_names?: unknown }>>(`chat_product_highlights?select=product_names&app_key=eq.${encodeURIComponent(appKey)}&limit=1`, "vault");
  return { configured: rows.length > 0, productNames: normalizeChatProductHighlights(rows[0]?.product_names) };
}
export async function saveChatProductHighlights(appKey: "SNIPER_ORDERS", productNames: unknown): Promise<ChatProductHighlights> {
  const normalized = normalizeChatProductHighlights(productNames);
  const rows = await supabasePost<Array<{ product_names?: unknown }>>("chat_product_highlights?on_conflict=app_key", { app_key: appKey, product_names: normalized }, "vault", "resolution=merge-duplicates,return=representation");
  return { configured: true, productNames: normalizeChatProductHighlights(rows[0]?.product_names ?? normalized) };
}
export async function supabasePatch<T>(path: string, body: unknown, project: SupabaseProject = "main", browserChatCredentials?: ChatSupabaseCredentials): Promise<T> { const { baseUrl, key } = config(project); const response = await fetchSupabaseWithTimeout(`${baseUrl}/rest/v1/${path.replace(/^\/+/, "")}`, { method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(body) }, project === "chat" ? 15_000 : 30_000); if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`); const text = await response.text(); return (text ? JSON.parse(text) : []) as T; }
export async function supabaseDelete<T>(path: string, project: SupabaseProject = "main", browserChatCredentials?: ChatSupabaseCredentials): Promise<T> { const { baseUrl, key } = config(project); const response = await fetch(`${baseUrl}/rest/v1/${path.replace(/^\/+/, "")}`, { method: "DELETE", headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "return=representation" } }); if (!response.ok) throw new Error(`Supabase returned HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`); const text = await response.text(); return (text ? JSON.parse(text) : []) as T; }
export async function recordOutgoingChatMessage(input: { portalKey?: string; chatLinkKey?: string; pageId: string; pageName?: string; facebookName?: string; threadId: string; recipientId: string; messageId?: string; text?: string; imageUrl?: string; occurredAt?: Date }, credentials?: ChatSupabaseCredentials) {
  const messageId = input.messageId?.trim() || null;
  const timeFields = room2EventTimeFields(input.occurredAt ?? new Date());
  const roomChatLinkKey = input.chatLinkKey?.trim() || `${input.pageId}_t_${input.threadId}`;
  // ST's current Pg schema uses chat_link_key as the primary key even though
  // one room contains many messages. Keep the canonical room key as a prefix,
  // but make each persisted outgoing row unique so polling cannot lose it.
  const chatLinkKey = `${roomChatLinkKey}:${messageId || "outgoing"}`;
  // Pg Chat is append-only for outgoing messages. Keep this payload limited to
  // columns that exist in Pg_Chat⭐BINARY_xXx_STAR; do not write to the order
  // control table from the chat lane.
  const attachmentUrl = input.imageUrl?.trim() || null;
  const pageMessagePayload = {
    chat_link_key: chatLinkKey,
    page_id: input.pageId,
    page_name: input.pageName?.trim() || null,
    facebook_name: input.facebookName?.trim() || null,
    portal_key: input.portalKey?.trim() || null,
    thread_id: input.threadId,
    recipient_id: input.recipientId,
    message_id: messageId,
    ...timeFields,
    speaker: "page",
    is_sent: true,
    page_message_text: input.text?.trim() || (input.imageUrl ? "📷 ส่งรูปภาพ" : null),
    has_attachment: Boolean(attachmentUrl),
    attachment_type: attachmentUrl ? "image" : null,
    attachment_url: attachmentUrl,
    attachment_urls: attachmentUrl ? [attachmentUrl] : [],
    attachments_raw: attachmentUrl ? [{ url: attachmentUrl, type: "image" }] : [],
    sync_status: "SENT",
    dedupe_key: messageId ? `${roomChatLinkKey}:${messageId}` : chatLinkKey,
  };
  const postPageMessage = (payload: unknown) =>
    supabasePost<Record<string, unknown>[]>(encodeURIComponent(CHAT_PAGE_TABLE), payload, "chat", "return=representation", credentials);
  const isMissingPageMessageText = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error ?? "");
    return message.includes("page_message_text") && /PGRST204|column|schema cache/i.test(message);
  };
  const legacyPageMessagePayload = () => {
    const { page_message_text, ...payload } = pageMessagePayload;
    return { ...payload, message_text: page_message_text };
  };
  try {
    return await postPageMessage(pageMessagePayload);
  } catch (firstInsertError) {
    let insertError = firstInsertError;
    if (isMissingPageMessageText(firstInsertError)) {
      try {
        return await postPageMessage(legacyPageMessagePayload());
      } catch (legacyInsertError) {
        insertError = legacyInsertError;
      }
    }
    // Without the provider id there is no safe row to patch. Otherwise a
    // webhook may already have inserted the Meta message, or PostgREST may
    // have committed the insert before the network failed.
    if (!messageId) throw insertError;
    // Patch by provider message_id so text-only and image sends remain idempotent.
    const patchPayload: Record<string, unknown> = {
      page_message_text: pageMessagePayload.page_message_text,
      ...timeFields,
      has_attachment: Boolean(attachmentUrl),
      attachment_type: attachmentUrl ? "image" : null,
      attachment_url: attachmentUrl,
      attachment_urls: attachmentUrl ? [attachmentUrl] : [],
      attachments_raw: attachmentUrl ? [{ url: attachmentUrl, type: "image" }] : [],
      is_sent: true,
      sync_status: "SENT",
    };
    const facebookName = input.facebookName?.trim();
    if (facebookName) patchPayload.facebook_name = facebookName;
    try {
      const patched = await supabasePatch<Record<string, unknown>[]>(
        `${encodeURIComponent(CHAT_PAGE_TABLE)}?message_id=eq.${encodeURIComponent(messageId)}`,
        patchPayload,
        "chat",
        credentials,
      );
      if (patched.length) return patched;
    } catch (patchError) {
      if (isMissingPageMessageText(patchError)) {
        const { page_message_text, ...legacyPatch } = patchPayload;
        try {
          const patched = await supabasePatch<Record<string, unknown>[]>(
            `${encodeURIComponent(CHAT_PAGE_TABLE)}?message_id=eq.${encodeURIComponent(messageId)}`,
            { ...legacyPatch, message_text: page_message_text },
            "chat",
            credentials,
          );
          if (patched.length) return patched;
        } catch {
          // Preserve the original insert error when no write-back succeeded.
        }
      }
    }
    throw insertError;
  }
}
export async function fetchParcelMappingQueue(input: { status: "all" | "sent"; limit: number; offset?: number }) {
  // These are the exact PostgreSQL relation names; the emoji is part of each identifier.
  // n8n owns the pipeline mutations. This room only reads the queue and history.
  const activeView = encodeURIComponent("🦅ROGUE_xXx_SHIPPINGz");
  const sentView = encodeURIComponent("📓DEAD_xXx_NOTE");
  const rogueSelect = [
    "upsert_key", "parcel_row_id", "chat_link_key", "express_send_route", "facebook_name", "thread_id", "time_th",
    "customer_id", "order_date", "order_time", "order_time_display", "page_id", "page_name", "order_number", "phone",
    "phone_number", "extracted_phone", "message_id", "customer_message_time_th", "customer_message_text",
    "page_message_time_th", "page_message_text", "cod_amount", "parcel_address",
    "parcel_status_emoji", "facebook_tracking_status", "facebook_tracking_sent_at", "facebook_tracking_message",
    "drakside_tracking_message", "tracking_number", "pickup_date",
  ].join(",");
  const offset = Math.max(0, Math.trunc(input.offset ?? 0));
  const activeQuery = new URLSearchParams({ select: rogueSelect, limit: String(input.limit), offset: String(offset) }).toString();
  const sentQuery = new URLSearchParams({
    select: "*",
    order: "facebook_tracking_sent_at.desc.nullslast,created_at.desc.nullslast,upsert_key.asc",
    limit: String(input.limit),
    offset: String(offset),
  }).toString();
  // SQL already maps Room 3 data. Read its view as-is; do not join, enrich,
  // deduplicate, or backfill rows from parcels in the website layer.
  return input.status === "sent"
    ? await supabaseGet<Array<Record<string, unknown>>>(`${sentView}?${sentQuery}`, "parcel")
    : await supabaseGet<Array<Record<string, unknown>>>(`${activeView}?${activeQuery}`, "parcel");
}
export async function searchRoom3OrderRecords(term: string) {
  const activeFilter = universalRoomSearchFilter(
    term,
    ["upsert_key", "chat_link_key", "order_number", "facebook_name", "tracking_number"],
    ["phone", "phone_number", "extracted_phone"],
  );
  const sentFilter = universalRoomSearchFilter(
    term,
    ["upsert_key", "chat_link_key", "order_number", "facebook_name"],
    ["phone", "extracted_phone"],
  );
  if (!activeFilter || !sentFilter) return { activeRows: [], sentRows: [], activeError: false, sentError: false };

  const activeColumns = [
    "upsert_key", "chat_link_key", "facebook_name", "thread_id", "order_date", "order_time", "order_time_display",
    "page_id", "page_name", "order_number", "phone", "phone_number", "extracted_phone", "cod_amount",
    "parcel_status_emoji", "facebook_tracking_status", "facebook_tracking_sent_at", "facebook_tracking_message",
    "drakside_tracking_message", "tracking_number", "pickup_date",
  ].join(",");
  const sentColumns = [
    "upsert_key", "chat_link_key", "parcel_status_emoji", "facebook_name", "time_th", "order_date", "order_time",
    "order_time_display", "page_id", "page_name", "order_number", "phone", "extracted_phone", "cod_amount",
    "facebook_tracking_message", "drakside_tracking_message", "facebook_tracking_status", "facebook_tracking_sent_at", "created_at",
  ].join(",");
  const activeQuery = new URLSearchParams({ select: activeColumns, or: activeFilter, order: "order_time_display.desc.nullslast", limit: "30" });
  const sentQuery = new URLSearchParams({ select: sentColumns, or: sentFilter, order: "facebook_tracking_sent_at.desc.nullslast,created_at.desc.nullslast", limit: "30" });
  const [activeResult, sentResult] = await Promise.allSettled([
    supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent("🦅ROGUE_xXx_SHIPPINGz")}?${activeQuery.toString()}`, "parcel", undefined, { timeoutMs: 12_000, attempts: 1 }),
    supabaseGet<Array<Record<string, unknown>>>(`${encodeURIComponent("📓DEAD_xXx_NOTE")}?${sentQuery.toString()}`, "parcel", undefined, { timeoutMs: 12_000, attempts: 1 }),
  ]);
  return {
    activeRows: activeResult.status === "fulfilled" && Array.isArray(activeResult.value) ? activeResult.value : [],
    sentRows: sentResult.status === "fulfilled" && Array.isArray(sentResult.value) ? sentResult.value : [],
    activeError: activeResult.status === "rejected",
    sentError: sentResult.status === "rejected",
  };
}
export async function purgeOldParcels() {
  const deleted = await supabasePost<number>("rpc/ST_purge_old_parcels_3day", {}, "parcel");
  return { deleted: Number(deleted) || 0 };
}
function text(v: unknown) { return v == null ? null : String(v); }
function num(v: unknown) { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? null : n; }
function quantityFromText(v: unknown) { const match = String(v ?? "").replace(/,/g, "").match(/(?:^|[^\d])([\d]+(?:\.\d+)?)/); return match ? Number(match[1]) : null; }
function bool(v: unknown) { return v === true || v === "true" || v === 1; }
function timeline(v: unknown) { if (Array.isArray(v)) return v.map(String).filter(Boolean); if (typeof v === "string" && v.trim()) { try { const parsed = JSON.parse(v); if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean); } catch {} return v.split("\n").map(s => s.trim()).filter(Boolean); } return []; }
function normalizeItem(r: Record<string, unknown>): LiveOrderItem { return { id: num(r.id) ?? undefined, order_id: num(r.order_id), product_id: num(r.product_id), sku: text(r.sku), th_name: text(r.th_name), product_name: text(r.product_name), label_display: text(r.label_display), emoji: text(r.emoji), extracted_emoji: text(r.extracted_emoji), display_for_packer: text(r.display_for_packer), telegram_final_mapped: text(r.display_for_packer), quantity: num(r.quantity), qty: num(r.quantity), extracted_qty: num(r.extracted_qty), unit_price: num(r.unit_price), expected_cod: num(r.expected_cod), mapping_status: text(r.mapping_status), stock_qty: num(r.stock_qty), stock_status: text(r.stock_status), raw_product_text: text(r.raw_product_text), raw_product_text_norm: text(r.raw_product_text_norm), parser_confidence: num(r.parser_confidence), match_method: text(r.match_method), candidate_skus: r.candidate_skus, evidence_sources: r.evidence_sources, reject_reason: text(r.reject_reason) }; }
function normalizeOrder(r: Record<string, unknown>, items: LiveOrderItem[]): LiveOrder { const sourcePayload = (() => { if (r.source_payload && typeof r.source_payload === "object") return r.source_payload as Record<string, unknown>; if (typeof r.source_payload === "string") { try { const parsed = JSON.parse(r.source_payload); return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {}; } catch { return {}; } } return {}; })(); const raw = text(r.source_text ?? r.clean_text ?? sourcePayload.raw_text); const chat = timeline(r.chat_timeline ?? sourcePayload.chat_timeline ?? raw); const thread = text(r.source_chat_id); const cod = num(r.cod_amount) ?? num(r.expected_cod); const orderTime = text(r.order_time); return { id: num(r.id) ?? 0, upsert_key: text(r.upsert_key), order_number: text(r.order_number) ?? `#${r.id ?? "unknown"}`, order_date: orderTime?.slice(0, 10) ?? text(r.created_at)?.slice(0, 10) ?? null, order_time: orderTime, order_time_display: text(r.order_time_display), created_at: text(r.created_at), updated_at: text(r.updated_at), customer_name: text(r.customer_name ?? r.facebook_name), facebook_name: text(r.facebook_name), phone: text(r.phone), full_address: text(r.full_address), address_line_1: text(r.address_line_1), address_line_2: text(r.address_line_2), district: text(r.district), amphoe: text(r.amphoe), province: text(r.province), zipcode: text(r.zipcode), address_display_packer: text(r.full_address), page_name: text(r.page_name), page_id: text(r.page_id), thread_id: thread, threadId: thread, recipient_id: text(r.recipient_id), cod_amount: cod, expected_cod: num(r.expected_cod) ?? cod, risk_header_override_active: r.risk_header_override_active, risk_header_override: text(r.risk_header_override), sku: items[0]?.sku ?? null, th_name: items[0]?.th_name ?? null, emoji: items[0]?.emoji ?? null, display_for_packer: items.map(i => i.display_for_packer ?? i.label_display ?? i.product_name ?? i.raw_product_text ?? i.sku ?? "").filter(Boolean).join("\n") || null, label_display: items[0]?.label_display ?? null, telegram_status: text(r.view_status), order_status: text(r.order_status), audit_status: text(r.mapping_status), audit_flags: text(r.warning_text), cod_check_status: text(r.cod_check_status) ?? (cod == null ? "CHECK" : "PASS"), is_ready_to_pack: text(r.mapping_status) === "MATCHED" && text(r.order_status) === "READY", telegram_message: text(r.telegram_body_view), telegram_copy_text: text(r.telegram_body_view), telegram_chat_id: text(r.telegram_view_chat_id), source_text: raw, raw_text_with_phone: raw, raw_text_with_phone_timed: raw, full_chunk_text: raw, chat_timeline: chat, items_json: items, items_text: items.map(i => i.display_for_packer ?? i.product_name ?? i.raw_product_text ?? i.sku ?? "").join("\n"), items_count: items.length, total_quantity: items.reduce((s, i) => s + Number(i.quantity ?? 0), 0), items }; }
function parseObjectArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
      if (parsed && typeof parsed === "object" && Array.isArray((parsed as any).items)) return (parsed as any).items.filter((item: unknown) => Boolean(item) && typeof item === "object" && !Array.isArray(item));
    } catch { /* plain text is handled by the HERMES row fallback below */ }
  }
  return [];
}
function hermesItems(row: Record<string, unknown>): LiveOrderItem[] {
  for (const value of [row.product_items_matched, row.product_items_v5, row.product_map_items, row.orderItems]) {
    const parsed = parseObjectArray(value);
    if (parsed.length) return parsed.map(normalizeItem);
  }
  const product = text(row.final_display_for_packer ?? row.order_fibo_product ?? row.for_packer_st_display ?? row.manus_for_packer ?? row.google_for_packer ?? row.telegram_product_display);
  if (!product && !row.sku) return [];
  return [normalizeItem({
    sku: row.master_sku ?? row.sku,
    th_name: row.trusted_product ?? row.final_product ?? row.sku,
    product_name: product,
    display_for_packer: product,
    quantity: quantityFromText(row.qty_display_th) ?? quantityFromText(row.extracted_text_qty),
    mapping_status: row.mapping_status ?? row.product_mapping_status,
    expected_cod: row.expected_cod,
  })];
}
function stableOrderId(key: unknown, index: number) {
  const source = String(key ?? "");
  if (!source) return index + 1;
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) hash = (hash * 31 + source.charCodeAt(i)) | 0;
  return Math.abs(hash) || index + 1;
}
async function orderRows(limit = 3000) {
  const relation = encodeURIComponent("🗝️HERMES_ARCHIVE");
  return supabaseGet<Array<Record<string, unknown>>>(`${relation}?select=*&order=order_time_display.desc.nullslast&limit=${limit}`);
}
export async function fetchLiveOrders(search?: string) {
  const response = await orderRows();
  const rows = Array.isArray(response)
    ? response.filter((row): row is Record<string, unknown> => row !== null && typeof row === "object" && !Array.isArray(row))
    : [];
  const q = search?.trim().toLowerCase();
  return rows.map((row, index) => {
    const items = hermesItems(row);
    const eligible = bool(row.send_eligible) || bool(row.telegram_bill_send_eligible) || bool(row.bill_data_complete);
    const viewRow = {
      ...row,
      id: num(row.id) ?? stableOrderId(row.upsert_key, index),
      source_chat_id: row.source_chat_id ?? row.threadId ?? row.thread_id,
      source_text: row.source_text ?? row.original ?? row.telegram_copy_text ?? row.telegram_message,
      full_address: row.final_address_for_bill ?? row.full_address ?? row.address_display_packer ?? row.addressclean,
      order_status: eligible ? "READY" : row.life_status ?? row.status_color ?? row.routing_tag,
      mapping_status: row.mapping_status ?? row.product_mapping_status ?? (eligible ? "MATCHED" : null),
      view_status: row.telegram_status ?? row.delivery_state ?? row.delivery_status,
      telegram_body_view: row.telegram_message_for_send_final ?? row.telegram_main_bill ?? row.telegram_body ?? row.telegram_copy_text ?? row.telegram_message,
    };
    return normalizeOrder(viewRow, items);
  }).filter(order => !q || JSON.stringify(order).toLowerCase().includes(q));
}
export function getLiveOrderStats(orders: LiveOrder[]): LiveOrderStats { const safeOrders = Array.isArray(orders) ? orders.filter((order): order is LiveOrder => order !== null && typeof order === "object") : []; return { total: safeOrders.length, mapped: safeOrders.filter(o => o.is_ready_to_pack).length, review: safeOrders.filter(o => !o.is_ready_to_pack).length, codCheck: safeOrders.filter(o => o.cod_check_status !== "PASS").length, sent: safeOrders.filter(o => String(o.telegram_status ?? "").toUpperCase() === "SENT").length, pages: new Set(safeOrders.map(o => o.page_id).filter(Boolean)).size }; }
export async function fetchLiveThreads(search?: string) { const orders = await fetchLiveOrders(search); const map = new Map<string, LiveThread>(); for (const order of orders) { const key = `${order.page_id ?? ""}:${order.thread_id ?? order.order_number}`; const current = map.get(key) ?? { key, pageName: order.page_name ?? "ไม่ระบุเพจ", pageId: order.page_id, threadId: order.thread_id, customerId: order.recipient_id ?? null, latestAt: order.created_at, latestOrderNumber: order.order_number, customerName: order.customer_name, preview: order.source_text ?? order.display_for_packer ?? "", orderCount: 0, unread: false, sentCount: 0, messageCount: 0, customerMessages: 0, pageMessages: 0, orderSignals: 0, snippets: [], orders: [], chatTimeline: [], searchText: "" }; current.orders.push(order); current.orderCount++; current.messageCount += order.chat_timeline.length; current.customerMessages = (current.customerMessages ?? 0) + order.chat_timeline.filter(x => !/เพจ|admin|แอดมิน/i.test(x)).length; current.pageMessages = (current.pageMessages ?? 0) + order.chat_timeline.filter(x => /เพจ|admin|แอดมิน/i.test(x)).length; current.orderSignals = current.orderCount; current.snippets = [...(current.snippets ?? []), ...order.chat_timeline.slice(0, 3)]; current.chatTimeline.push(...order.chat_timeline); current.searchText += ` ${order.customer_name ?? ""} ${order.source_text ?? ""} ${order.order_number}`; map.set(key, current); } return Array.from(map.values()).sort((a, b) => String(b.latestAt).localeCompare(String(a.latestAt))); }
export async function fetchExternalChatMessages(pageId: string, threadId: string): Promise<ExternalChatMessage[]> { const orders = (await fetchLiveOrders()).filter(o => o.page_id === pageId && o.thread_id === threadId); return orders.flatMap(o => o.chat_timeline.map((line, i) => { const outbound = /เพจ|admin|แอดมิน/i.test(line); return { id: o.id * 10000 + i, providerMessageId: null, pageId, pageName: o.page_name, threadId, senderId: o.recipient_id ?? "", senderName: o.customer_name, customerName: o.customer_name, sender_name: o.customer_name, customer_name: o.customer_name, speaker_type: outbound ? "page" : "customer", senderType: outbound ? "page" : "customer", side: outbound ? "right" : "left", direction: outbound ? "outbound" : "inbound", text: line, message_text: line, attachmentsJson: null, occurredAt: o.order_time, occurred_at: o.order_time, source_created_at: o.created_at, createdAt: o.created_at, source_message_id: null, dedupe_key: `:` }; })); }
export async function fetchConversationEvidence(pageId: string, threadId: string) { return fetchExternalChatMessages(pageId, threadId); }
export async function fetchDailyChatOrderSummary(date: string) { const orders = await fetchDailyOrderHistory(date); const threads = await fetchLiveThreads(); const dayThreads = threads.filter(t => t.orders.some(o => o.order_date === date)); return { date, total: orders.total, orders: orders.orders, threads: dayThreads, totalMessages: dayThreads.reduce((s, t) => s + t.messageCount, 0), customerMessages: dayThreads.reduce((s, t) => s + t.chatTimeline.filter(x => !/เพจ|admin|แอดมิน/i.test(x)).length, 0), pageMessages: dayThreads.reduce((s, t) => s + t.chatTimeline.filter(x => /เพจ|admin|แอดมิน/i.test(x)).length, 0), threadCount: dayThreads.length, orderSignalThreads: dayThreads.filter(t => t.orderCount > 0).length }; }
export async function fetchDailyOrderHistory(date: string, search?: string) { const orders = (await fetchLiveOrders(search)).filter(o => (o.order_date ?? o.created_at?.slice(0, 10)) === date); return { date, total: orders.length, orders }; }
export async function fetchStockProducts(): Promise<StockProduct[]> { const products = await supabaseGet<Array<Record<string, unknown>>>("product_master?select=*&order=sku.asc&limit=5000"); const [inventoryResult, aliasesResult] = await Promise.allSettled([supabaseGet<Array<Record<string, unknown>>>("inventory?select=*&limit=5000"), supabaseGet<Array<Record<string, unknown>>>("product_aliases?select=*&mapping_status=eq.APPROVED&limit=10000")]); const inventory = inventoryResult.status === "fulfilled" ? inventoryResult.value : []; const aliases = aliasesResult.status === "fulfilled" ? aliasesResult.value : []; const inv = new Map(inventory.map(r => [String(r.product_id), r])); const alias = new Map<string, string>(); for (const a of aliases) { const k = String(a.product_id); alias.set(k, [...(alias.get(k)?.split(", ") ?? []), String(a.alias_text ?? "")].filter(Boolean).join(", ")); } return products.map(r => { const i = inv.get(String(r.id)); return { id: Number(r.id), sku: String(r.sku ?? ""), label: String(r.label_display ?? r.display_for_packer ?? r.name_standard ?? r.sku ?? ""), price: num(r.unit_price), emoji: text(r.emoji), aliases: alias.get(String(r.id)) ?? null, thName: text(r.th_name), stockQty: num(i?.stock_qty), stockStatus: text(i?.stock_status), status: text(r.status), updatedAt: text(i?.updated_at ?? r.updated_at) }; }); }
export async function fetchStockWarnings(): Promise<StockWarning[]> { const p = await supabaseGet<Array<Record<string, unknown>>>("product_master?select=sku,th_name,label_display&limit=5000"); const seen = new Set<string>(); const warnings: StockWarning[] = []; for (const r of p) { const sku = text(r.sku); if (!sku) warnings.push({ kind: "missing_sku", sku: null, label: text(r.th_name ?? r.label_display) }); else if (seen.has(sku)) warnings.push({ kind: "duplicate_sku", sku, label: text(r.th_name ?? r.label_display) }); else seen.add(sku); } return warnings; }
export async function updateStockProduct(id: number, input: { stockQty?: number; stockStatus?: string; labelDisplay?: string; unitPrice?: number }) { const { baseUrl, key } = config(); if (input.labelDisplay !== undefined || input.unitPrice !== undefined) { const body: Record<string, unknown> = {}; if (input.labelDisplay !== undefined) body.label_display = input.labelDisplay; if (input.unitPrice !== undefined) body.unit_price = input.unitPrice; await fetch(`${baseUrl}/rest/v1/product_master?id=eq.${id}`, { method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); } if (input.stockQty !== undefined || input.stockStatus !== undefined) { const body: Record<string, unknown> = {}; if (input.stockQty !== undefined) body.stock_qty = input.stockQty; if (input.stockStatus !== undefined) body.stock_status = input.stockStatus; await fetch(`${baseUrl}/rest/v1/inventory?product_id=eq.${id}`, { method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); } return fetchStockProducts(); }
export async function updateProductMapAlias(sku: string, alias: string) { const products = await supabaseGet<Array<{ id: number }>>(`product_master?select=id&sku=eq.${encodeURIComponent(sku)}&limit=1`); const product = products[0]; if (!product) throw new Error(`SKU not found: ${sku}`); const { baseUrl, key } = config(); await fetch(`${baseUrl}/rest/v1/product_aliases`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ product_id: product.id, alias_text: alias.trim(), alias_norm: alias.trim().toLowerCase(), mapping_status: "APPROVED" }) }); return { ok: true, sku, alias: alias.trim() }; }
export async function fetchOrdersForThread(pageId: string, threadId: string) { return (await fetchLiveOrders()).filter(o => o.page_id === pageId && o.thread_id === threadId); }

export type PackingStatusRow = {
  upsert_key: string;
  order_number?: string | null;
  status: "READY_TO_PACK" | "PACKED";
  packed_at?: string | null;
  packed_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

const PACKING_STATUS_TABLE = "order_packing_status";
const PACKING_STATUS_SELECT = "upsert_key,order_number,status,packed_at,packed_by,created_at,updated_at";

async function fetchPackingStatusRows(status?: "READY_TO_PACK" | "PACKED") {
  const filter = status ? `&status=eq.${status}` : "";
  return supabaseGet<PackingStatusRow[]>(`${PACKING_STATUS_TABLE}?select=${PACKING_STATUS_SELECT}&order=updated_at.desc&limit=10000${filter}`);
}

function packingKey(order: LiveOrder) { return String(order.upsert_key ?? "").trim(); }

export async function fetchPackingQueue(search = "") {
  const [orders, packedRows] = await Promise.all([fetchLiveOrders(search), fetchPackingStatusRows("PACKED")]);
  const packed = new Set(packedRows.map(row => row.upsert_key));
  return orders.filter(order => Boolean(packingKey(order)) && !packed.has(packingKey(order)));
}

export async function fetchPackingHistory(search = "") {
  const [orders, packedRows] = await Promise.all([fetchLiveOrders(search), fetchPackingStatusRows("PACKED")]);
  const ordersByKey = new Map(orders.map(order => [packingKey(order), order]));
  return packedRows.map(row => ({ ...row, order: ordersByKey.get(row.upsert_key) ?? null })).filter(row => row.order !== null);
}

export async function markOrderPacked(upsertKey: string, orderNumber: string | null, packedBy: string | null) {
  const key = upsertKey.trim();
  if (!key) throw new Error("ไม่พบ upsert_key ของออเดอร์");
  const now = new Date().toISOString();
  const rows = await supabasePost<PackingStatusRow[]>(`${PACKING_STATUS_TABLE}?on_conflict=upsert_key`, {
    upsert_key: key,
    order_number: orderNumber?.trim() || null,
    status: "PACKED",
    packed_at: now,
    packed_by: packedBy?.trim() || "ไม่ระบุผู้แพ็ก",
    updated_at: now,
  }, "main", "resolution=merge-duplicates,return=representation");
  return rows[0] ?? { upsert_key: key, order_number: orderNumber ?? null, status: "PACKED", packed_at: now, packed_by: packedBy ?? null };
}

export async function unmarkOrderPacked(upsertKey: string) {
  const key = upsertKey.trim();
  if (!key) throw new Error("ไม่พบ upsert_key ของออเดอร์");
  const rows = await supabasePatch<PackingStatusRow[]>(`${PACKING_STATUS_TABLE}?upsert_key=eq.${encodeURIComponent(key)}`, {
    status: "READY_TO_PACK",
    packed_at: null,
    packed_by: null,
    updated_at: new Date().toISOString(),
  }, "main");
  return rows[0] ?? { upsert_key: key, status: "READY_TO_PACK" };
}

export type ProductAlienTerm = Record<string, unknown>;
export async function listProductAlienTerms(search = "") {
  const filter = search.trim() ? `&or=(raw_text.ilike.*${encodeURIComponent(search.trim())}*,alias_text.ilike.*${encodeURIComponent(search.trim())}*,order_number.ilike.*${encodeURIComponent(search.trim())}*)` : "";
  return supabaseGet<ProductAlienTerm[]>(`product_alien_terms?select=*&order=created_at.desc&limit=500${filter}`);
}
export async function createProductAlienTerm(input: ProductAlienTerm) {
  return supabasePost<ProductAlienTerm>("product_alien_terms", { ...input, raw_text: String(input.raw_text ?? ""), mapping_status: input.mapping_status ?? "REVIEW" });
}
export async function listProductAlienMapReviews() {
  return supabaseGet<ProductAlienTerm[]>("product_alien_map_reviews?select=*&order=created_at.desc&limit=500");
}
export async function createProductAlienMapReview(input: ProductAlienTerm) {
  return supabasePost<ProductAlienTerm>("product_alien_map_reviews", { ...input, raw_text: String(input.raw_text ?? ""), mapping_status: input.mapping_status ?? "REVIEW" });
}
export async function listCanonicalAliases() { return supabaseGet<Array<Record<string, unknown>>>("product_aliases?select=*&order=updated_at.desc&limit=10000"); }
export async function createCanonicalAlias(input: { alias: string; canonicalSku: string; canonicalLabel: string }) { const products = await supabaseGet<Array<{ id: number }>>(`product_master?select=id&sku=eq.${encodeURIComponent(input.canonicalSku)}&limit=1`); const product = products[0]; if (!product) throw new Error(`SKU not found: ${input.canonicalSku}`); await supabasePost("product_aliases", { product_id: product.id, alias_text: input.alias.trim(), alias_norm: input.alias.trim().toLowerCase(), mapping_status: "APPROVED", note: input.canonicalLabel }); return listCanonicalAliases(); }
export async function updateCanonicalAlias(input: { id: number; alias: string; canonicalSku: string; canonicalLabel: string; isActive?: boolean }) { const products = await supabaseGet<Array<{ id: number }>>(`product_master?select=id&sku=eq.${encodeURIComponent(input.canonicalSku)}&limit=1`); const { baseUrl, key } = config(); const body = { product_id: products[0]?.id ?? null, alias_text: input.alias.trim(), alias_norm: input.alias.trim().toLowerCase(), mapping_status: input.isActive === false ? "REJECTED" : "APPROVED", note: input.canonicalLabel }; await fetch(`${baseUrl}/rest/v1/product_aliases?id=eq.${input.id}`, { method: "PATCH", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); return listCanonicalAliases(); }
