// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// 🎯 ST OrderControl : DATA ROUTE RULES
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// Scope: ST only · อ่านและตรวจออเดอร์
// โต๊ะหลัก: 🗝️HERMES_ARCHIVE
// สินค้า/หัวบิล: ฟิลด์จาก FOUR_SEND_BILL_BUILDER
// หน้าเว็บอ่าน projection ที่ตรงกับ schema ปัจจุบันและใช้ upsert_key เป็นคีย์
// คีย์หลัก: upsert_key · เวลาหลัก: order_time_display
// ที่อยู่สำรอง: address_display_packer
// สถานะส่งอ่านตรงจาก delivery_status ของแถวหลัก · ห้ามลบหลักฐาน · ห้ามเอา ST logic มาปน
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘

import { cacheServerProjectStatus, clearLegacyBrowserSupabaseSettings, createServerSupabaseClient, getCachedServerProjectStatus, projectApi, type ServerProjectStatus } from "@/lib/server-project-client";
import { isCurrentBangkokBusinessDay, isTimestampInCurrentBangkokBusinessDay } from "@/lib/business-day";
import { detectOrderSignal } from "../../../server/order-summary";

export type SupabaseProject = "main" | "tracking" | "parcel" | "vault" | "chat" | "room5";
export type SupabaseConfig = { url: string; anonKey: string; orderTable?: string };
export function getSupabaseConfig(project: SupabaseProject = "main"): SupabaseConfig | null {
  const status = getCachedServerProjectStatus();
  const configured = project === "vault" ? status?.vault : project === "room5" ? status?.room5 : project === "chat" ? status?.chat : project === "tracking" || project === "parcel" ? status?.trackingParcel : status?.order;
  return configured ? { url: "server-only", anonKey: "server-only", orderTable: project === "main" ? defaultOrderView() : undefined } : null;
}
export function saveSupabaseConfig(config: SupabaseConfig, project: SupabaseProject = "main") {
  void config; void project;
  throw new Error("การเชื่อมต่อ Supabase ต้องตั้งค่าเฉพาะบน Server ไม่สามารถบันทึก credential ใน browser ได้");
}
export function clearSupabaseConfig(project: SupabaseProject = "main") {
  void project;
  clearLegacyBrowserSupabaseSettings();
}
export function getSupabase(project: SupabaseProject = "main") {
  return createServerSupabaseClient(project);
}
function getOrderInventoryClient() {
  return createServerSupabaseClient("main");
}
export const supabase = { from: (table: string) => getSupabase().from(table) } as any;
function fail(error: any): never { throw new Error(error?.message || "Supabase connection failed"); }
function num(v: any) { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? null : n; }
function asText(v: any) { return typeof v === "string" ? v : v == null ? "" : JSON.stringify(v); }
export function extractChatImageUrls(value: unknown) {
  const urls: string[] = [];
  const seen = new Set<string>();
  const addUrl = (candidate: unknown) => {
    if (typeof candidate !== "string") return;
    const url = candidate.trim();
    if (!/^https?:\/\//i.test(url)) return;
    let identity = url;
    try {
      const parsed = new URL(url);
      identity = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    } catch { identity = url.split(/[?#]/, 1)[0]; }
    if (seen.has(identity)) return;
    seen.add(identity);
    urls.push(url);
  };
  const walk = (item: unknown) => {
    if (item == null || item === "") return;
    if (typeof item === "string") {
      const text = item.trim();
      addUrl(text);
      try { walk(JSON.parse(text)); } catch { /* plain non-JSON text */ }
      return;
    }
    if (Array.isArray(item)) { item.forEach(walk); return; }
    if (typeof item !== "object") return;
    const record = item as Record<string, unknown>;
    for (const key of ["url", "file_url", "image_url", "original_url", "source_url", "preview_url"]) {
      const candidate = record[key];
      if (typeof candidate === "string" && /^https?:\/\//i.test(candidate.trim())) {
        addUrl(candidate);
        break;
      }
    }
    for (const key of ["payload", "image_data", "media", "shares"]) {
      const child = record[key];
      if (child && typeof child === "object") walk(child);
    }
    for (const [key, child] of Object.entries(record)) {
      if (["payload", "image_data", "media", "shares"].includes(key)) continue;
      if (Array.isArray(child) || (child && typeof child === "object")) walk(child);
    }
  };
  walk(value);
  return urls;
}
function chatAttachmentPayload(row: any) {
  const values: any[] = [];
  const add = (value: any) => {
    if (value == null || value === "") return;
    if (Array.isArray(value)) { value.forEach(add); return; }
    if (typeof value === "string") {
      const text = value.trim();
      if (/^https?:\/\//i.test(text)) { values.push({ url: text }); return; }
      try { add(JSON.parse(text)); } catch { /* keep non-JSON text out of image payload */ }
      return;
    }
    if (typeof value === "object") values.push(value);
  };
  // ROOM2 attachment contract: these are the fields emitted by the current
  // Cust/Pg schema. Do not read legacy snapshot column names here.
  for (const value of [
    row?.attachments_raw,
    row?.attachment_urls,
    row?.attachment_url,
    row?.sticker_url,
  ]) add(value);
  return JSON.stringify(values);
}
function hasChatAttachment(row: any) {
  return Boolean(row?.has_attachment || chatAttachmentPayload(row) !== "[]");
}
export type CanonicalOrder = Record<string, any> & { upsert_key: string; order_time_display: string };
// Order screens load at most 1,000 rows per explicit refresh.
const ORDER_OPERATIONAL_LIMIT = 250;
function defaultOrderView() { return "🗝️HERMES_ARCHIVE"; }
function currentOrderWindowStart() { const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()); const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, Number(part.value)])); return new Date(Date.UTC(values.year, values.month - 1, values.day - 1, 7, 0, 0)).toISOString(); }
function displayOrderSortKey(value: unknown): number {
  const match = String(value ?? "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  let year = Number(match[3]);
  if (year < 100) year = 1957 + year; // Thai short year: 69 = 2026
  else if (year > 2400) year -= 543;
  return Number(`${year}${match[2].padStart(2, "0")}${match[1].padStart(2, "0")}${match[4].padStart(2, "0")}${match[5]}`);
}
// ⫘ CENTRAL ORDER CLOCK · เวลากลางของเว็บ ใช้เรียงออเดอร์ล่าสุดก่อนทุกห้อง
// แหล่งเวลาเดียวของระบบ: order_time_display แบบ DD/MM/YY HH:mm
export function orderTimeSortKey(value: unknown): number {
  const raw = String(value ?? "").trim();
  // order_time_display เป็นก้อนเวลาแบบ DD/MM/YY จาก n8n
  // ต้องอ่านรูปแบบนี้ก่อน new Date() เพื่อไม่ให้ browser ตีความเป็น MM/DD/YY
  const displayKey = displayOrderSortKey(raw);
  if (displayKey) return displayKey;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(parsed);
    const part = (name: string) => parts.find((item) => item.type === name)?.value ?? "0";
    return Number(`${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}`);
  }
  return displayOrderSortKey(raw);
}

function chatDateMs(value: unknown): number | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const display = raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (display) {
    let year = Number(display[3]);
    if (year < 100) year += 1957;
    else if (year > 2400) year -= 543;
    const localAsUtc = Date.UTC(year, Number(display[2]) - 1, Number(display[1]), Number(display[4] ?? 0), Number(display[5] ?? 0), Number(display[6] ?? 0));
    return localAsUtc - 7 * 60 * 60 * 1000;
  }
  const parsed = new Date(raw).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

function isoDateKey(value: string | null): string {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, part.value]));
  return values.year && values.month && values.day ? `${values.year}-${values.month}-${values.day}` : "";
}
// Projection aligned to FOUR_SEND_BILL_BUILDER and the applied HERMES schema.
// Keep only known columns; upsert_key is the row key (the table has no id column).
function firstText(...values: unknown[]): string {
  return values.map(value => String(value ?? "").trim()).find(Boolean) ?? "";
}
function asBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true;
  return ["true", "t", "1", "yes", "ใช่"].includes(String(value ?? "").trim().toLowerCase());
}

// stock_notice is generated upstream from live stock/order data. The browser may
// display it, but must never overwrite the dynamic source-of-truth value.
function writableOrderPatch(patch: Record<string, unknown>): Record<string, unknown> {
  const next = { ...patch };
  delete next.stock_notice;
  if (!Object.keys(next).length) {
    fail({ message: "stock_notice เป็นข้อมูลอ่านอย่างเดียวจากระบบต้นทาง เว็บไม่สามารถเขียนทับได้" });
  }
  return next;
}

// ROOM 01 web projection: exact read contract emitted by the n8n send view.
// Keep this list in lockstep with the view; do not add legacy/product JSON fields.
const ROOM_01_ORDER_COLUMNS = [
  "upsert_key", "source_table", "express_send_route", "source_gate_status", "source_gate_color", "four2_route_reason", "four2_route_reason_label", "chat_link_key", "threadId",
  "order_date", "order_time", "order_time_display", "page_id", "page_name",
  "order_number", "order_number_display", "cod_amount", "expected_cod",
  "customer_name", "facebook_name", "phone", "extracted_phone", "order_fibo_product",
  "display_for_packer", "manus_for_packer", "final_order_qty", "extracted_text_qty", "qty_display_th",
  "mapping_status", "address_fibo_selected_clean", "final_address_for_bill", "address_display_packer",
  "district", "amphoe", "province", "zipcode", "shipping_carrier", "original",
  "telegram_message", "telegram_copy_text", "customer_change_summary",
  "customer_quantity_previous", "customer_quantity_current", "telegram_message_web",
  "telegram_change_alert_web", "telegram_change_alert", "pre_save_change_group_key",
  "customer_change_audit_group_key", "delivery_status", "sent_at", "telegram_status",
  "telegram_sent_at", "audit_flags", "category", "stock_notice",
  "risk_header_override_active", "risk_header_override"
].join(",");

export async function readCanonicalOrders(search = "") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });

  // n8n owns parsing, mapping, canonical selection and deduplication.
  // The browser reads the explicit ROOM 01 staging view, never a legacy table.
  const ordersResult = await api.from("🌌MULTIVERSE_xXx_NEXUS")
    .select(ROOM_01_ORDER_COLUMNS)
    // n8n derives this ISO key only from order_time_display; sort before the cap,
    // while the browser still applies the cutoff and final order using order_time_display.
    .order("order_time_display", { ascending: false, nullsFirst: false })
    .limit(ORDER_OPERATIONAL_LIMIT);
  if (ordersResult.error) fail(ordersResult.error);

  const query = search.trim().toLowerCase();
  const orders = (ordersResult.data ?? []).filter((row: any) => {
      if (query && !JSON.stringify(row).toLowerCase().includes(query)) return false;
      return true; // n8n คัดชุดออเดอร์สดมาแล้ว เว็บไม่กรองวันที่ซ้ำ
    }).sort((a: any, b: any) => orderTimeSortKey(b.order_time_display) - orderTimeSortKey(a.order_time_display)) as unknown as CanonicalOrder[];
  return { orders, itemError: null, sourceTable: "🌌MULTIVERSE_xXx_NEXUS", fetchedAt: new Date().toISOString(), since: null };
}

const ORDER_NOTIFICATION_COLUMNS = [
  "upsert_key",
  "order_number_display",
  "order_number",
  "order_fibo_product",
  "display_for_packer",
  "manus_for_packer",
  "order_time_display",
  "order_time",
].join(",");

export async function readCanonicalOrderNotifications() {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });

  // A projection/schema mismatch must fail closed; never fall back to select=*.
  const result = await api.from("🌌MULTIVERSE_xXx_NEXUS").select(ORDER_NOTIFICATION_COLUMNS).limit(ORDER_OPERATIONAL_LIMIT);
  if (result.error) fail(result.error);

  const orders = (result.data ?? []).sort((a: any, b: any) => orderTimeSortKey(b.order_time_display) - orderTimeSortKey(a.order_time_display)) as CanonicalOrder[];
  return { orders, itemError: null, sourceTable: "🌌MULTIVERSE_xXx_NEXUS", fetchedAt: new Date().toISOString(), since: null };
}

export async function readTelegramDeliveryOrders(search = "", room: "queue" | "today" | "yesterday_after_14" | "sent" = "queue") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from("🌌MULTIVERSE_xXx_NEXUS")
    .select(ROOM_01_ORDER_COLUMNS)
    // ให้เหมือนระบบหลัก: ดึงตามฟิลด์กลาง order_time_display แล้วเรียงซ้ำด้วย parser กลางด้านล่าง
    .order("order_time_display", { ascending: false, nullsFirst: false })
    .limit(ORDER_OPERATIONAL_LIMIT);
  if (error) fail(error);
  const isSent = (row: any) => String(row.delivery_status ?? row.telegram_status ?? "").trim().toUpperCase().replace(/^🔥\s*/, "") === "SENT" || Boolean(String(row.sent_at ?? row.telegram_sent_at ?? "").trim());
  const inCurrentSystemDay = (row: any) => isCurrentBangkokBusinessDay(row.order_time_display);
  const query = search.trim().toLowerCase();
  const orders = (data ?? [])
    .filter((row: any) => room === "sent" ? isSent(row) : room === "today" ? inCurrentSystemDay(row) : room === "yesterday_after_14" ? !inCurrentSystemDay(row) : !isSent(row))
    .filter((row: any) => !query || JSON.stringify(row).toLowerCase().includes(query))
    .sort((a: any, b: any) => orderTimeSortKey(b.order_time_display) - orderTimeSortKey(a.order_time_display));
  return { orders, sourceTable: "🌌MULTIVERSE_xXx_NEXUS", fetchedAt: new Date().toISOString(), room };
}

export async function readBbAlertRoom(search = "") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from("🌌MULTIVERSE_xXx_NEXUS")
    .select(ROOM_01_ORDER_COLUMNS)
    .order("order_time_display", { ascending: false })
    .limit(ORDER_OPERATIONAL_LIMIT);
  if (error) fail(error);
  const query = search.trim().toLowerCase();
  return (data ?? [])
    // 🟨 is the canonical route marker for the latest customer-changed order.
    // The summary fields explain the change; they do not decide room membership.
    .filter((row: any) => String(row.express_send_route ?? "").includes("🟨"))
    .filter((row: any) => !query || JSON.stringify(row).toLowerCase().includes(query))
    .sort((a: any, b: any) => displayOrderSortKey(b.order_time_display) - displayOrderSortKey(a.order_time_display));
}

// Blackbox is a read-only diagnostic card. Keep its projection explicit so a
// large original/chat_timeline column cannot cause the room to fetch unrelated
// Death Note columns on every refresh.
const BLACKBOX_ROOM_COLUMNS = [
  "upsert_key", "express_send_route", "source_gate_status", "source_gate_color", "four2_route_reason", "four2_route_reason_label", "currentthreadtotalbills", "facebook_name", "threadId", "chat_link_key",
  "order_time_display", "page_id", "page_name", "order_number", "cod_amount", "expected_cod", "final_order_price",
  "customer_name", "phone", "extracted_phone", "phone_status", "recipient_id", "address_display_packer",
  "chat_timeline", "original", "customer_latest_message", "customer_message_text", "page_latest_message", "page_message_text",
  "order_fibo_product", "display_for_packer", "manus_for_packer", "packer_obj",
  "darksideBillDataComplete", "bill_data_complete", "darkside_completeness_status",
  "darkside_missing_reasons", "bill_data_reason", "route_reason_label", "duplicate_count_th",
  "pair_route", "pair_position", "pair_group_size", "target_room", "delivery_status", "sent_at", "telegram_status", "telegram_sent_at"
].join(",");

export async function readBlackboxRoom(search = "") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from("💀THANATOS_xXx_DEATH_NOTE").select(BLACKBOX_ROOM_COLUMNS).order("order_time_display", { ascending: false }).limit(2000);
  if (error) fail(error);
  const query = search.trim().toLowerCase();
  return (data ?? []).filter((row: any) => !query || JSON.stringify(row).toLowerCase().includes(query));
}

export async function updateBbOrder(upsertKey: string | number, patch: Record<string, unknown>) {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from(defaultOrderView()).update(writableOrderPatch(patch)).eq("upsert_key", String(upsertKey)).select("upsert_key");
  if (error) fail(error);
  if (!data?.length) fail({ message: `ไม่พบออเดอร์ upsert_key=${upsertKey} หรือสิทธิ์ RLS ไม่อนุญาตให้อัปเดต` });
  if (data.length > 1) fail({ message: `พบออเดอร์ซ้ำ ${data.length} แถวด้วย upsert_key=${upsertKey}` });
  return data[0];
}
export async function updateBbOrderByKey(upsertKey: string, patch: Record<string, unknown>, sourceTable: "🗝️HERMES_ARCHIVE" | "🌀SINGULARITY_xXx_EXCHANGE" = "🗝️HERMES_ARCHIVE") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from(sourceTable).update(writableOrderPatch(patch)).eq("upsert_key", upsertKey).select("upsert_key");
  if (error) fail(error);
  if (!data?.length) fail({ message: `ไม่พบออเดอร์ upsert_key=${upsertKey} หรือสิทธิ์ RLS ไม่อนุญาตให้อัปเดต` });
  if (data.length > 1) fail({ message: `พบ upsert_key ซ้ำ ${data.length} แถว ต้องตรวจข้อมูลก่อนแก้ไข` });
  return data[0];
}

async function withSentWriteTimeout<T>(request: PromiseLike<T>, timeoutMs = 15_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Supabase ไม่ตอบใน 15 วินาที — สถานะอาจเขียนแล้ว ให้รีเฟรชเช็กก่อนกดซ้ำ")), timeoutMs);
  });
  try {
    return await Promise.race([Promise.resolve(request), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function markBbOrderSentByKey(upsertKey: string, sourceTable: "🗝️HERMES_ARCHIVE" | "🌀SINGULARITY_xXx_EXCHANGE") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const patch = { delivery_status: "SENT", sent_at: new Date().toISOString() };
  const request = api.from(sourceTable)
    .update(patch)
    .eq("upsert_key", upsertKey)
    .select("upsert_key,delivery_status,sent_at");
  const { data, error } = await withSentWriteTimeout(request);
  if (error) fail(error);
  if (!data?.length) fail({ message: `เขียน 🔥SENT ไม่สำเร็จ: ไม่พบ ${upsertKey} ใน ${sourceTable} หรือสิทธิ์ RLS ไม่อนุญาต` });
  if (data.length > 1) fail({ message: `เขียน 🔥SENT ไม่สำเร็จ: พบ ${data.length} แถวสำหรับ ${upsertKey}` });
  const row = data[0] as Record<string, unknown>;
  const deliveryStatus = String(row.delivery_status ?? "").trim().toLowerCase().replace(/^🔥\s*/, "");
  if (deliveryStatus !== "sent" || !String(row.sent_at ?? "").trim()) {
    fail({ message: `อัปเดต ${upsertKey} แล้วแต่ตรวจค่ากลับไม่ครบ — ไม่ซ่อนรายการจากคิว` });
  }
  return row;
}

export type StockProduct = { id: number; sku: string; label: string; thName: string; emoji: string; category: string; price: number | null; stockQty: number; stockStatus: string | null; status: string | null; adminAvailability: string | null; outOfStockJoke: string | null; stockNotice: string | null; inventoryId: number | string | null };

export async function readStockProducts(): Promise<StockProduct[]> {
  const api = getOrderInventoryClient();
  // The inventory panel must read every catalog row; LED-only availability
  // filtering belongs at the ticker consumer, never in this shared reader.
  const { data: products, error } = await api.from("🛒product_master")
    .select("id,master_sku,th_name,name_standard,master_display_for_packer,display_for_packer,emoji,category,unit_price,stock_qty,stock_status,status,admin_availability")
    .order("master_sku")
    .limit(500);
  if (error) fail(error);
  return (products ?? []).map((p: any) => {
    const sku = String(p.master_sku ?? p.sku ?? "").trim();
    const stockQty = num(p.stock_qty) ?? 0;
    return {
      id: Number(p.id),
      sku,
      label: p.master_display_for_packer ?? p.display_for_packer ?? p.name_standard ?? p.th_name ?? sku,
      thName: p.th_name ?? p.name_standard ?? "",
      emoji: p.emoji ?? "📦",
      category: String(p.category ?? ""),
      price: num(p.unit_price),
      stockQty,
      stockStatus: p.stock_status ?? null,
      status: p.status ?? null,
      adminAvailability: p.admin_availability ?? null,
      outOfStockJoke: null,
      stockNotice: null,
      inventoryId: null,
    };
  });
}

export async function setInventoryAvailability(input: { productId: number; sku: string; available: boolean | null }) {
  const api = getOrderInventoryClient();
  const adminAvailability = input.available == null ? null : input.available ? "IN_STOCK" : "OUT_OF_STOCK";
  const { data, error } = await api.from("🛒product_master")
    .update({ admin_availability: adminAvailability })
    .eq("id", input.productId)
    .eq("master_sku", input.sku)
    .select("id,master_sku,stock_qty,stock_status,admin_availability");
  if (error) fail(error);
  if (!data?.length) fail({ message: `อัปเดต ${input.sku} ไม่สำเร็จ: ไม่พบรายการหรือไม่มีสิทธิ์แก้ไขใน ROOM 04` });
  return { ...input, stockQty: num(data[0].stock_qty) ?? 0, stockStatus: String(data[0].stock_status ?? ""), adminAvailability: data[0].admin_availability ?? null };
}

export async function setInventoryStockQuantity(input: { productId: number; sku: string; quantity: number }) {
  if (!Number.isInteger(input.quantity) || input.quantity < 0) {
    fail({ message: "จำนวนสต๊อกต้องเป็นเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป" });
  }
  const api = getOrderInventoryClient();
  const { data, error } = await api.from("🛒product_master")
    .update({ stock_qty: input.quantity })
    .eq("id", input.productId)
    .eq("master_sku", input.sku)
    .select("id,master_sku,stock_qty,stock_status,admin_availability");
  if (error) fail(error);
  if (!data?.length) fail({ message: `บันทึกจำนวน ${input.sku} ไม่สำเร็จ: ไม่พบรายการหรือไม่มีสิทธิ์แก้ไขใน ROOM 04` });
  if (data.length > 1) fail({ message: `บันทึกจำนวน ${input.sku} ไม่สำเร็จ: พบ SKU ซ้ำ ${data.length} แถว` });
  return {
    ...input,
    stockQty: num(data[0].stock_qty) ?? input.quantity,
    stockStatus: String(data[0].stock_status ?? ""),
    adminAvailability: data[0].admin_availability ?? null,
  };
}

// GENESIS uses the same exact send-view contract as ROOM 01.
// Do not request legacy product fields such as sku or telegram_product_display.
const GENESIS_HISTORY_COLUMNS = ROOM_01_ORDER_COLUMNS;

export async function readGenesisOrderHistory(date?: string) {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from("🌟GENESIS_xXx_HISTORY")
    .select(GENESIS_HISTORY_COLUMNS)
    .order("order_time_display", { ascending: false })
    .limit(ORDER_OPERATIONAL_LIMIT);
  if (error) fail(error);
  const isSent = (row: any) => String(row.delivery_status ?? row.telegram_status ?? "").trim().toUpperCase().replace(/^🔥\s*/, "") === "SENT"
    || Boolean(String(row.sent_at ?? row.telegram_sent_at ?? "").trim());
  const match = date?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const prefixes = match ? new Set([date!, `${match[3]}/${match[2]}/${match[1]}`, `${match[3]}/${match[2]}/${String(Number(match[1]) + 543)}`, `${match[3]}/${match[2]}/${String(Number(match[1]) - 1957).padStart(2, "0")}`]) : null;
  const orders = (data ?? []).filter((row: any) => isSent(row) && (!prefixes || Array.from(prefixes).some(prefix => String(row.order_time_display ?? "").startsWith(prefix))));
  return { orders, total: orders.length, sourceView: "🌟GENESIS_xXx_HISTORY", fetchedAt: new Date().toISOString() };
}

export async function readDailyTrackingHistory(date: string) {
  const api = getSupabase("parcel");
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบ TRACKING/PARCEL ที่ /secret-gallery" });
  const { data, error } = await api.from("📓DEAD_xXx_NOTE").select("*").limit(2000);
  if (error) fail(error);
  const dayKey = (value: unknown) => {
    const raw = String(value ?? "").trim();
    if (!raw) return "";
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime())
      ? raw.slice(0, 10)
      : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(parsed);
  };
  const orders = (data ?? []).filter((row: any) => [
    row.facebook_tracking_sent_at,
    row.sent_at,
    row.pickup_date,
    row.order_time,
    row.order_time_display,
  ].some(value => dayKey(value) === date));
  return { orders, total: orders.length, sourceView: "📓DEAD_xXx_NOTE", fetchedAt: new Date().toISOString() };
}
export async function readTelegramSentHistory(search = "") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from("🌌MULTIVERSE_xXx_NEXUS")
    .select(ROOM_01_ORDER_COLUMNS)
    .order("order_time_display", { ascending: false })
    .limit(ORDER_OPERATIONAL_LIMIT);
  if (error) fail(error);
  const isSent = (row: any) => String(row.delivery_status ?? row.telegram_status ?? "").trim().toUpperCase().replace(/^🔥\s*/, "") === "SENT" || Boolean(String(row.sent_at ?? row.telegram_sent_at ?? "").trim());
  const needle = search.trim().toLocaleLowerCase();
  const orders = (data ?? []).filter(isSent).filter((row: Record<string, any>) => !needle || [row.upsert_key, row.order_number, row.order_number_display, row.customer_name, row.facebook_name, row.phone, row.extracted_phone].some((value) => asText(value).toLocaleLowerCase().includes(needle)));
  return { orders, total: orders.length, sourceView: "🌌MULTIVERSE_xXx_NEXUS", fetchedAt: new Date().toISOString() };
}

const STOCK_AUTO_ORDER_COLUMNS = [
  "upsert_key", "sku", "order_time_display", "order_number", "order_number_display",
  "page_id", "threadId", "order_fibo_product", "display_for_packer", "manus_for_packer",
  "qty_display_th", "customer_change_summary",
  "customer_product_previous", "customer_product_current", "customer_quantity_previous",
  "customer_quantity_current", "telegram_status",
].join(",");

export async function readGenesisStockPreviewHistory() {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });

  // Read both base sources directly: the current MULTIVERSE/GENESIS projection
  // can omit SINGULARITY rows, and GENESIS is a view rather than a trigger target.
  const sourceTables = ["🗝️HERMES_ARCHIVE", "🌀SINGULARITY_xXx_EXCHANGE"] as const;
  const results = await Promise.all(sourceTables.map(async (source_table) => {
    const { data, error } = await api.from(source_table)
      .select(STOCK_AUTO_ORDER_COLUMNS)
      .order("order_time_display", { ascending: false, nullsFirst: false })
      .limit(500);
    if (error) fail(error);
    return (data ?? []).map((row: Record<string, unknown>) => ({ ...row, source_table }));
  }));
  const orders = results.flat()
    .sort((a, b) => orderTimeSortKey(b.order_time_display) - orderTimeSortKey(a.order_time_display));
  return { orders, total: orders.length, sourceView: sourceTables.join(" + "), fetchedAt: new Date().toISOString() };
}

export type StockAutoDeductionState = {
  source_table: string;
  upsert_key: string;
  order_number: string | null;
  sku: string | null;
  quantity: number | null;
  status: "DEDUCTED" | "RESTORED" | "REVIEW";
  reason: string | null;
  qty_display_th: string | null;
  page_id: string | null;
  thread_id: string | null;
  order_time_display: string | null;
  updated_at: string;
};

export async function readStockAutoDeductionStates(): Promise<{ states: StockAutoDeductionState[]; migrationReady: boolean; message: string | null }> {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const columns = "source_table,upsert_key,order_number,sku,quantity,status,reason,qty_display_th,page_id,thread_id,order_time_display,updated_at";
  const { data, error } = await api.from("stock_auto_deduction_state")
    .select(columns)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) {
    const message = String(error.message ?? "");
    if (/PGRST205|42P01|stock_auto_deduction_state.*(not found|does not exist)|could not find the table/i.test(message)) {
      return { states: [], migrationReady: false, message: "ยังไม่ได้ติดตั้ง SQL trigger/ledger สำหรับหักสต๊อกอัตโนมัติ" };
    }
    fail(error);
  }
  return { states: (data ?? []) as StockAutoDeductionState[], migrationReady: true, message: null };
}

export type RecentStockMovement = {
  id: number;
  sku: string;
  label: string;
  eventType: "DEDUCT" | "RESTORE";
  quantityDelta: number;
  stockBefore: number;
  stockAfter: number;
  createdAt: string;
};

export async function readRecentStockMovements(limit = 15): Promise<RecentStockMovement[]> {
  const api = getOrderInventoryClient();
  const safeLimit = Math.max(1, Math.min(15, Math.floor(limit) || 15));
  const { data: movements, error } = await api.from("stock_auto_deduction_ledger")
    .select("id,sku,event_type,quantity_delta,stock_before,stock_after,created_at")
    .order("created_at", { ascending: false })
    .limit(safeLimit);
  if (error) fail(error);
  const rows = (movements ?? []) as Array<Record<string, unknown>>;
  const skus = Array.from(new Set(rows.map(row => String(row.sku ?? "").trim()).filter(Boolean)));
  if (!skus.length) return [];

  const { data: products, error: productError } = await api.from("🛒product_master")
    .select("master_sku,master_display_for_packer,display_for_packer,name_standard,th_name")
    .in("master_sku", skus);
  if (productError) fail(productError);
  const labels = new Map((products ?? []).map((product: Record<string, unknown>) => {
    const sku = String(product.master_sku ?? "").trim();
    return [sku.toLocaleUpperCase("en-US"), String(product.master_display_for_packer || product.display_for_packer || product.name_standard || product.th_name || sku)];
  }));
  return rows.map(row => {
    const sku = String(row.sku ?? "").trim();
    return {
      id: Number(row.id),
      sku,
      label: labels.get(sku.toLocaleUpperCase("en-US")) || sku,
      eventType: String(row.event_type) === "RESTORE" ? "RESTORE" : "DEDUCT",
      quantityDelta: Number(row.quantity_delta) || 0,
      stockBefore: Number(row.stock_before) || 0,
      stockAfter: Number(row.stock_after) || 0,
      createdAt: String(row.created_at ?? ""),
    };
  });
}

export type BestSellerPeriod = "today" | "week" | "month";
export type BestSellerProduct = {
  period: BestSellerPeriod;
  rank: number;
  sku: string;
  display_for_packer: string;
  th_name: string | null;
  total_quantity: number;
  order_count: number;
};

export async function readBestSellers(period: BestSellerPeriod): Promise<BestSellerProduct[]> {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /secret-gallery" });
  const { data, error } = await api.from("stock_best_sellers_live")
    .select("period,rank,sku,display_for_packer,th_name,total_quantity,order_count")
    .eq("period", period)
    .order("rank", { ascending: true })
    .limit(15);
  if (error) {
    const message = String(error.message ?? "");
    if (/PGRST205|42P01|stock_best_sellers_live.*(not found|does not exist)|could not find the table/i.test(message)) {
      throw new Error("ยังไม่ได้ติดตั้งวิวสินค้าขายดี · ให้รันไฟล์ sql/stock_best_sellers_live.sql ใน Supabase SQL Editor ก่อน");
    }
    fail(error);
  }
  return (data ?? []) as BestSellerProduct[];
}

export async function readDailyParcels(date: string, search = "") {
  const api = getSupabase("parcel");
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบ TRACKING/PARCEL ที่ /secret-gallery" });
  const parsedDate = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parsedDate) return { parcels: [], total: 0, sourceTable: "parcels", fetchedAt: new Date().toISOString() };
  const todayKey = isoDateKey(new Date().toISOString());
  const earliestKey = isoDateKey(new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString());
  if (date < earliestKey || date > todayKey) return { parcels: [], total: 0, sourceTable: "parcels", fetchedAt: new Date().toISOString() };
  const [, year, month, day] = parsedDate;
  const yearNumber = Number(year);
  const thaiYearShort = String((yearNumber - 1957) % 100).padStart(2, "0");
  const thaiYear = String(yearNumber + 543);
  const prefixes = Array.from(new Set([
    `${year}-${month}-${day}`,
    `${day}/${month}/${thaiYearShort}`,
    `${Number(day)}/${Number(month)}/${thaiYearShort}`,
    `${day}/${month}/${year}`,
    `${Number(day)}/${Number(month)}/${year}`,
    `${day}/${month}/${thaiYear}`,
    `${Number(day)}/${Number(month)}/${thaiYear}`,
  ]));
  const dateFilter = prefixes.map(prefix => `pickup_date.ilike.${prefix}%`).join(",");
  const { data, error } = await api.from("parcels")
    .select("id,pickup_date,tracking_number,consignee,phone_number,address,cod_amount,order_phone,order_number,delivery_status,sent_at")
    .or(dateFilter)
    .order("pickup_date", { ascending: false })
    .limit(2000);
  if (error) fail(error);
  const query = search.trim().toLowerCase();
  const toDateKey = (value: unknown) => {
    const raw = String(value ?? "").trim();
    const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
    const thai = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
    if (thai) {
      let year = Number(thai[3]);
      if (year < 100) year += 1957;
      else if (year > 2400) year -= 543;
      return `${year}-${thai[2].padStart(2, "0")}-${thai[1].padStart(2, "0")}`;
    }
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? "" : isoDateKey(parsed.toISOString());
  };
  const parcels = (data ?? []).filter((row: any) => {
    if (toDateKey(row.pickup_date) !== date) return false;
    return !query || JSON.stringify(row).toLowerCase().includes(query);
  });
  return { parcels, total: parcels.length, sourceTable: "parcels", fetchedAt: new Date().toISOString() };
}
function chatSourceRowDedupKey(row: any) {
  // Cust and Pg are separate source-of-truth lanes. A provider id can
  // legitimately appear in both lanes, so never dedupe across the tables.
  const source = asText(row?._source_table).trim() || "chat";
  const messageId = asText(row?.message_id).trim();
  if (messageId && !/^(null|undefined)$/i.test(messageId)) return `${source}:message:${messageId}`;
  const dedupeKey = asText(row?.dedupe_key).trim();
  if (dedupeKey && !/^(null|undefined)$/i.test(dedupeKey)) return `${source}:dedupe:${dedupeKey}`;
  return "";
}
function dedupeChatSourceRows(sourceRows: any[]) {
  const output: any[] = [];
  const indexByKey = new Map<string, number>();
  const score = (row: any) =>
    ([row?.customer_message_text, row?.page_message_text].some(value => asText(value).trim()) ? 2 : 0)
    + (hasChatAttachment(row) ? 1 : 0)
    + (asText(row?.occurred_at ?? row?.time).trim() ? 1 : 0);

  for (const row of sourceRows) {
    const key = chatSourceRowDedupKey(row);
    if (!key || !indexByKey.has(key)) {
      if (key) indexByKey.set(key, output.length);
      output.push(row);
      continue;
    }
    const index = indexByKey.get(key)!;
    const current = output[index];
    const preferred = score(row) > score(current) ? row : current;
    const fallback = preferred === row ? current : row;
    const merged = { ...fallback, ...preferred };
    for (const [field, value] of Object.entries(fallback)) {
      if (merged[field] == null || String(merged[field]).trim() === "") merged[field] = value;
    }
    merged._source_table = preferred._source_table ?? fallback._source_table;
    output[index] = merged;
  }
  return output;
}
function normalizeChatReadRows(sourceRows: any[]) {
  const sourceRowsDeduped = dedupeChatSourceRows(sourceRows).filter(row => {
    // ห้องจริงต้องมี page_id และ thread_id; กันแถว metadata/แถวว่างไม่ให้กลายเป็นห้อง
    return Boolean(String(row?.page_id ?? "").trim() && String(row?.thread_id ?? row?.threadId ?? "").trim());
  });
  const speakerFor = (row: any): "customer" | "page" | "system" => {
    const explicit = String(row?.speaker ?? row?.speaker_type ?? "").trim().toLowerCase();
    if (explicit === "system") return "system";
    if (row?._source_table === "Pg_Chat⭐BINARY_xXx_STAR") return "page";
    if (row?._source_table === "Cust_Chat⭐BINARY_xXx_STAR") return "customer";
    if (["page", "admin", "agent", "staff"].includes(explicit)) return "page";
    return "customer";
  };
  const normalizeOne = (row: any, speaker: "customer" | "page" | "system", text: unknown, occurredOverride?: unknown) => {
    const isPageSpeaker = speaker === "page";
    const threadId = String(row.thread_id ?? row.threadId ?? "").trim();
    return {
      ...row,
      _bubble_id: `${String(row._source_table ?? "chat")}:${String(row.id ?? row.message_row_id ?? row.message_id ?? row.dedupe_key ?? `${threadId}:${row.occurred_at ?? ""}`)}:${speaker}`,
      _speaker: speaker,
      _side: isPageSpeaker ? "right" : "left",
      _name: isPageSpeaker ? row.page_name : row.facebook_name,
      _text: asText(text).trim(),
      _thread: threadId,
      _occurred: occurredOverride ?? row.occurred_at ?? null,
      time_th: row.time_th ?? null,
      _hasAttachment: hasChatAttachment(row),
    };
  };

  return sourceRowsDeduped.flatMap(row => {
    // Compatibility adapter only: current server selects never request these
    // legacy fields, but old tests/ROOM integrations may still pass snapshots.
    if (row._source_table === "Pg_Chat⭐BINARY_xXx_STAR" && ![row.preview, row.customer_message_text, row.page_message_text].some(value => asText(value).trim())) {
      const customerLatest = asText(row.customer_latest_message).trim();
      const pageLatest = asText(row.page_latest_message).trim();
      if (customerLatest || pageLatest) {
        const snapshotId = `${String(row._source_table ?? "chat")}:${String(row.id ?? row.message_row_id ?? row.message_id ?? row.dedupe_key ?? row.thread_id ?? "chat")}`;
        return [
          ...(customerLatest ? [{ ...normalizeOne(row, "customer", customerLatest), _bubble_id: `${snapshotId}:customer_latest` }] : []),
          ...(pageLatest ? [{ ...normalizeOne(row, "page", pageLatest), _bubble_id: `${snapshotId}:page_latest` }] : []),
        ];
      }
    }
    const speaker = speakerFor(row);
    const isPage = speaker === "page";
    const text = speaker === "system"
      ? row.message_text || row.customer_message_text || row.page_message_text || row.preview || row.text || row.message
      : isPage
        ? row.page_message_text || row.message_text || row.preview || row.page_latest_message || row.text || row.message
        : row.customer_message_text || row.message_text || row.preview || row.text || row.message;
    if (!asText(text).trim() && !hasChatAttachment(row)) return [];
    return [normalizeOne(row, speaker, text)];
  }).sort((a, b) => {
    const timeDifference = (chatDateMs(a._occurred) ?? 0) - (chatDateMs(b._occurred) ?? 0);
    if (timeDifference) return timeDifference;
    const firstSequence = chatRowSequence(a);
    const secondSequence = chatRowSequence(b);
    if (!firstSequence || !secondSequence) return 0;
    try {
      const first = BigInt(firstSequence);
      const second = BigInt(secondSequence);
      return first < second ? -1 : first > second ? 1 : 0;
    } catch { return 0; }
  });
}

function chatRowSequence(row: any): string {
  const value = String(row?.message_row_id ?? row?.id ?? "").trim();
  return /^\d+$/.test(value) ? value : "";
}
function isChatRowNewer(row: any, currentTimeMs: number | null, currentSequence: string): boolean {
  const candidateTimeMs = chatDateMs(row?._occurred);
  if (candidateTimeMs !== null && currentTimeMs !== null && candidateTimeMs !== currentTimeMs) {
    return candidateTimeMs > currentTimeMs;
  }
  if (candidateTimeMs !== null && currentTimeMs === null) return true;
  if (candidateTimeMs === null && currentTimeMs !== null) return false;
  const candidateSequence = chatRowSequence(row);
  if (!candidateSequence || !currentSequence) return false;
  try { return BigInt(candidateSequence) > BigInt(currentSequence); }
  catch { return false; }
}
function chatCustomerNameCandidate(row: any) {
  const value = String(row.facebook_name ?? "").trim();
  return value ? { value, priority: 1 } : null;
}
function canonicalChatLinkKey(row: any) {
  const pageId = String(row?.page_id ?? "").trim();
  const threadId = String(row?.thread_id ?? "").trim();
  const value = String(row?.chat_link_key ?? "").trim();
  return /^\d+_t_\d+$/.test(value) ? value : (pageId && threadId ? `${pageId}_t_${threadId}` : value || null);
}
function chatOrderKey(row: any) {
  return String(row.upsert_key ?? row.order_number_display ?? row.order_number ?? "").trim();
}
function chatOrderRow(row: any) {
  return {
    ...row,
    order_number: row.order_number_display || row.order_number || chatOrderKey(row),
    customer_name: row.customer_name || row.facebook_name || "",
    phone: row.phone || row.extracted_phone || "",
    full_address: row.full_address || row.final_address_for_bill || row.address_display_packer || "",
    lab_product_display_text: row.order_fibo_product || row.display_for_packer || row.manus_for_packer || "",
  };
}
export function mapChatRowsToThreads(sourceRows: any[], now = new Date()) {
  const rows = normalizeChatReadRows(sourceRows);
  const map = new Map<string, any>();
  const customerThreadKeys = new Set(
    rows
      .filter(row => row._speaker === "customer" && (row._text || row._hasAttachment))
      .map(row => `${String(row.page_id ?? "").trim()}:${String(row._thread ?? "").trim()}`),
  );
  for (const row of rows) {
    const pageId = String(row.page_id ?? "").trim();
    const threadId = String(row._thread ?? "").trim();
    const key = `${pageId}:${threadId}`;
    const nameCandidate = chatCustomerNameCandidate(row);
    const current = map.get(key) ?? {
      key, pageId, threadId, portalKey: row.portal_key || null, chatLinkKey: canonicalChatLinkKey(row),
      timeSlotLabel: String(row.time_slot_label ?? "").trim() || null,
      customerId: row.customer_id || row.recipient_id || null, customerPhone: row.phone || null, pageName: row.page_name || "ไม่ระบุเพจ",
      customerName: nameCandidate?.value || "", profilePictureUrl: row.profile_picture_url || null, _customerNamePriority: nameCandidate?.priority ?? -1,
      latestAt: row._occurred ?? null,
      message_time_display: row.message_time_display ?? null,
      _latestSortAtMs: chatDateMs(row._occurred),
      _latestSortRowId: chatRowSequence(row),
      preview: row._text || (row._hasAttachment ? "[ไฟล์แนบ]" : ""), unread: false, messageCount: 0,
      customerMessageCount: 0, latestCustomerMessageAt: null, latestCustomerMessage: null, latestCustomerMessageId: null, chatTimeline: [],
      _latestCustomerAtMs: null, _latestCustomerRowId: "", _latestPageAtMs: null, _latestPageRowId: "",
      customerLatestMessage: null, customerMessageTimeTh: null,
      pageLatestMessage: null, pageMessageTimeTh: null,
      pagerMessageTimeTh: row.pager_message_time_th || null,
      upsert_key: row.upsert_key || null, order_number: row.order_number || null,
      orderCount: 0, orders: [], orderSignalCountToday: 0,
      orderSignalFormatsToday: { compact: false, summary: false, closed: false },
      _searchTokens: "",
      is_sent: row.is_sent === true || row.is_sent === "true",
      order_number_display: row.order_number_display || null, currentThreadTotalBills: row.currentThreadTotalBills ?? null,
      order_time: row.order_time || null, order_time_display: row.order_time_display || null, cod_amount: row.cod_amount ?? null,
      facebook_name: row.facebook_name || null, manus_for_packer: row.manus_for_packer || null,
      parcel_status_emoji: row.parcel_status_emoji || null,
      delivery_status: row.delivery_status || null,
      facebook_tracking_status: row.facebook_tracking_status || null,
      telegram_status: row.telegram_status || null,
      telegram_sent_at: row.telegram_sent_at || null,
      order_status_source: row.order_status_source || null,
      tracking_ready: row.tracking_ready === true,
      tracking_source: row.tracking_source || null,
      tracking_validated_at: row.tracking_validated_at || null,
      orderTodayActive: false,
      trackingAgeMs: null,
      _trackingSourceTimeMs: null,
    };
    if (isChatRowNewer(row, current._latestSortAtMs, current._latestSortRowId)) {
      current._latestSortAtMs = chatDateMs(row._occurred);
      current._latestSortRowId = chatRowSequence(row);
      current.latestAt = row._occurred ?? current.latestAt;
      current.preview = row._text || (row._hasAttachment ? "[ไฟล์แนบ]" : current.preview);
    }
    if (String(row.time_slot_label ?? "").trim()) current.timeSlotLabel = String(row.time_slot_label).trim();
    current.customerId ||= row.customer_id || row.recipient_id || null;
    current.profilePictureUrl ||= row.profile_picture_url || row.profile_pic || row.picture || null;
    current.customerPhone ||= row.phone || null;
    current.portalKey ||= row.portal_key || null;
    current.chatLinkKey ||= canonicalChatLinkKey(row);
    if (nameCandidate && nameCandidate.priority >= current._customerNamePriority) {
      current.customerName = nameCandidate.value;
      current._customerNamePriority = nameCandidate.priority;
    }
    current.is_sent ||= row.is_sent === true || row.is_sent === "true";
    const rowOrderKey = chatOrderKey(row);
    const rowBillCount = Number(row.currentThreadTotalBills ?? 0);
    if (Number.isFinite(rowBillCount) && rowBillCount > 0) current.orderCount = Math.max(current.orderCount ?? 0, rowBillCount);
    if (row._speaker === "page") {
      const signal = detectOrderSignal(row._text);
      const signalIsToday = signal.detected && (signal.orderTimeDisplay
        ? isCurrentBangkokBusinessDay(signal.orderTimeDisplay, now)
        : isTimestampInCurrentBangkokBusinessDay(row._occurred, now));
      if (signal.detected && signalIsToday) {
        current.orderSignalCountToday = 1;
        current.orderSignalFormatsToday[signal.format] = true;
      }
    }
    const hasOrderPayload = rowBillCount > 0 || Boolean(String(row.order_number_display ?? row.order_number ?? "").trim());
    if (hasOrderPayload && rowOrderKey && !current.orders.some((order: any) => chatOrderKey(order) === rowOrderKey)) current.orders.push(chatOrderRow(row));
    for (const [source, target] of [
      ["pager_message_time_th", "pagerMessageTimeTh"], ["upsert_key", "upsert_key"], ["order_number", "order_number"],
      ["order_number_display", "order_number_display"], ["currentThreadTotalBills", "currentThreadTotalBills"], ["order_time", "order_time"], ["order_time_display", "order_time_display"],
      ["message_time_display", "message_time_display"], ["cod_amount", "cod_amount"], ["facebook_name", "facebook_name"], ["manus_for_packer", "manus_for_packer"],
      ["parcel_status_emoji", "parcel_status_emoji"], ["phone", "phone"],
      ["delivery_status", "delivery_status"], ["sent_at", "sent_at"],
      ["telegram_status", "telegram_status"], ["telegram_sent_at", "telegram_sent_at"],
      ["order_status_source", "order_status_source"],
      ["tracking_ready", "tracking_ready"], ["tracking_source", "tracking_source"], ["tracking_validated_at", "tracking_validated_at"],
    ]) {
      const value = row[source];
      if (source === "tracking_ready") {
        if (value === true) current.tracking_ready = true;
        continue;
      }
      if (value != null && String(value).trim()) current[target] = value;
    }
    current.messageCount += 1;
    if (row._speaker === "customer" && (row._text || row._hasAttachment)) {
      current.customerMessageCount += 1;
      if (isChatRowNewer(row, current._latestCustomerAtMs, current._latestCustomerRowId)) {
        current._latestCustomerAtMs = chatDateMs(row._occurred);
        current._latestCustomerRowId = chatRowSequence(row);
        current.latestCustomerMessageAt = row._occurred || null;
        current.latestCustomerMessage = row._text || "[ไฟล์แนบ]";
        current.latestCustomerMessageId = row.message_id || row.dedupe_key || null;
        current.customerLatestMessage = row._text || "[ไฟล์แนบ]";
        current.customerMessageTimeTh = row.customer_message_time_th ?? null;
      }
    } else if (row._speaker === "page" && (row._text || row._hasAttachment)) {
      if (isChatRowNewer(row, current._latestPageAtMs, current._latestPageRowId)) {
        current._latestPageAtMs = chatDateMs(row._occurred);
        current._latestPageRowId = chatRowSequence(row);
        current.pageLatestMessage = row._text || "[ไฟล์แนบ]";
        current.pageMessageTimeTh = row.page_message_time_th ?? null;
      }
    }
    const timelineSpeakerLabel = row._speaker === "page" ? "[เพจ]" : row._speaker === "system" ? "[ระบบ]" : "[ลูกค้า]";
    current.chatTimeline.push(`${timelineSpeakerLabel} ${row._text || (row._hasAttachment ? "[ไฟล์แนบ]" : "")}`);
    // Tracking fields must move as one bundle. A room can contain several old
    // orders; copying fields independently lets an old number/message leak into
    // the current order. order_time_display is the primary clock for choosing
    // the newest parcel candidate, with tracking timestamps as a fallback.
    const trackingNumber = String(row.tracking_number ?? "").trim();
    const darksideTrackingMessage = String(row.drakside_tracking_message ?? "").trim();
    const facebookTrackingMessage = String(row.facebook_tracking_message ?? "").trim();
    if (trackingNumber || darksideTrackingMessage || facebookTrackingMessage) {
      const trackingSourceTime = [
        row.order_time_display, row.tracking_created_at, row.tracking_number_created_at,
        row.tracking_time, row.tracking_at, row.tracking_sent_at,
        row.facebook_tracking_sent_at, row.sent_at, row.pickup_date, row._occurred,
      ].map(chatDateMs).find((value): value is number => value !== null) ?? null;
      const currentTrackingTime = current._trackingSourceTimeMs as number | null;
      const isNewerTracking = currentTrackingTime === null
        || (trackingSourceTime !== null && trackingSourceTime >= currentTrackingTime);
      if (isNewerTracking) {
        for (const field of ["tracking_number", "facebook_tracking_message", "drakside_tracking_message", "tracking_created_at", "tracking_number_created_at", "tracking_time", "tracking_at", "tracking_sent_at", "facebook_tracking_sent_at", "sent_at", "pickup_date", "delivery_status", "facebook_tracking_status", "parcel_status_emoji", "shipping_carrier", "source_lane"]) {
          current[field] = row[field] ?? null;
        }
        current._trackingSourceTimeMs = trackingSourceTime;
      }
    }
    current._searchTokens = [
      current._searchTokens,
      row.phone,
      row.customer_id,
      row.recipient_id,
      row.order_number,
      row.order_number_display,
      row.upsert_key,
      row.chat_link_key,
      row.tracking_number, row.tracking_ready, row.tracking_source, row.tracking_validated_at,
      row.drakside_tracking_message, row.facebook_tracking_message,
      row.address_display_packer,
      row.parcel_address,
      row.address,
      row.addressclean,
      row.finalAddress,
      row.postal_code,
      row.shipping_zipcode,
      row.hasshipping_zipcode,
    ].filter(Boolean).join(" ");

    const hasOrderNumber = Boolean(String(current.order_number_display ?? current.order_number ?? "").trim());
    const orderTimeDisplay = current.order_time_display ?? row.order_time_display;
    current.orderTodayActive = current.orderTodayActive || (hasOrderNumber && isCurrentBangkokBusinessDay(orderTimeDisplay));
    if (current.tracking_number) {
      const trackingTime = [
        current.tracking_created_at, current.tracking_number_created_at, current.tracking_time,
        current.tracking_at, current.tracking_sent_at, current.facebook_tracking_sent_at,
        current.sent_at, current.pickup_date, current.order_time_display, current.order_time,
        current.latestAt,
      ].find(value => String(value ?? "").trim());
      const timestamp = chatDateMs(trackingTime);
      if (timestamp != null) current.trackingAgeMs = Date.now() - timestamp;
    }

    map.set(key, current);
  }
  const isChatHubSnapshot = rows.some(row => row._source_table === "🌠BINARY_xXx_CHAT_HUB");
  return Array.from(map.values()).filter(thread => isChatHubSnapshot || customerThreadKeys.has(thread.key)).map(({ _customerNamePriority, _searchTokens, _latestSortAtMs, _latestSortRowId, _latestCustomerAtMs, _latestCustomerRowId, _latestPageAtMs, _latestPageRowId, _trackingSourceTimeMs, ...thread }) => {
    // If the newest order in this room is newer than the parcel candidate, do
    // not expose the old parcel to the compose button. It is safer to require a
    // fresh mapping than to risk staging/sending a previous customer's number.
    const latestOrderTimeMs = chatDateMs(thread.order_time_display);
    const trackingIsOlderThanOrder = latestOrderTimeMs !== null && _trackingSourceTimeMs !== null && _trackingSourceTimeMs < latestOrderTimeMs;
    if (trackingIsOlderThanOrder) {
      for (const field of ["tracking_number", "facebook_tracking_message", "drakside_tracking_message", "tracking_created_at", "tracking_number_created_at", "tracking_time", "tracking_at", "tracking_sent_at", "facebook_tracking_sent_at", "sent_at", "pickup_date"]) delete thread[field];
    }
    return {
      ...thread,
      ...(trackingIsOlderThanOrder ? { trackingAgeMs: null } : {}),
    customerPhone: thread.phone || thread.customerPhone || null,
    latestOrderNumber: thread.order_number_display || thread.order_number || "",
      searchText: [thread.customerName, thread.customerPhone, thread.customerId, thread.chatLinkKey, thread.upsert_key, thread.order_number, thread.order_number_display, thread.tracking_number, thread.drakside_tracking_message, thread.facebook_tracking_message, thread.tracking_ready ? "เลขพัสดุถูกต้องแล้ว tracking ready" : "", _searchTokens, thread.preview].filter(Boolean).join(" "),
    };
  }).sort((a, b) => (chatDateMs(b.latestAt) ?? 0) - (chatDateMs(a.latestAt) ?? 0));
}
export async function readChatThreads(surface: "web" | "mobile" = "web") {
  const sourceRows = await projectApi.chat.threads.query({ surface });
  return mapChatRowsToThreads(sourceRows);
}
export function mapChatRowsToMessages(sourceRows: any[]) {
  return normalizeChatReadRows(sourceRows).map((row: any) => ({
    // บางโต๊ะแชทไม่มี id ของแถว; ห้ามปล่อย undefined ซ้ำทุก bubble
    id: row._bubble_id ?? row.id ?? row.message_id ?? row.dedupe_key ?? `${row._thread}:${row._occurred}:${row._speaker}:${row._text}`,
    // Keep canonical read metadata so React Query structural sharing can merge
    // mapped bubbles by room and source-row identity after a refetch.
    page_id: row.page_id,
    thread_id: row._thread,
    _source_table: row._source_table ?? row.source_table,
    message_row_id: row.message_row_id,
    message_id: row.message_id,
    dedupe_key: row.dedupe_key,
    speaker: row._speaker,
    occurred_at: row._occurred,
    time: row.time ?? null,
    text: row._text,
    message_text: row._text,
    customer_message_text: row.customer_message_text,
    page_message_text: row.page_message_text,
    direction: row._speaker === "page" ? "outbound" : "inbound",
    senderType: row._speaker,
    sourceTable: row._source_table ?? row.source_table,
    messageRowId: row.message_row_id,
    source_lane: row.source_lane,
    senderName: row._name,
    side: row._side,
    occurredAt: row._occurred,
    messageId: row.message_id,
    dedupeKey: row.dedupe_key,
    isSent: row.is_sent,
    // Display-only timestamp: Facebook-style; never use this field for sorting.
    messageTimeDisplay: row.message_time_display ?? null,
    timeTh: row.time_th ?? null,
    customerLatestMessage: row._speaker === "customer" ? row._text : null,
    customerMessageTimeTh: row._speaker === "customer" ? row.customer_message_time_th ?? null : null,
    pageLatestMessage: row._speaker === "page" ? row._text : null,
    pageMessageTimeTh: row._speaker === "page" ? row.page_message_time_th ?? null : null,
    attachmentsJson: chatAttachmentPayload(row),
    imageUrls: extractChatImageUrls(chatAttachmentPayload(row)),
  }));
}
export function reconcileOptimisticMessages(optimistic: any[], persisted: any[]) {
  const persistedMessages = persisted
    .filter(message => {
      if (message.direction !== "outbound") return false;
      const visibleText = [message.text, message.message_text, message.page_message_text, message.customer_message_text]
        .some(value => String(value ?? "").trim());
      const imageUrls = Array.isArray(message.imageUrls)
        ? message.imageUrls
        : extractChatImageUrls(message.attachmentsJson ?? message.attachment_urls ?? message.attachment_url);
      return visibleText || imageUrls.length > 0;
    })
    .map(message => ({
      id: String(message.messageId ?? "").trim(),
      pageId: String(message.page_id ?? "").trim(),
      threadId: String(message.thread_id ?? "").trim(),
    }))
    .filter(message => message.id);
  if (!persistedMessages.length) return optimistic;
  const remaining = optimistic.filter(message => {
    const messageId = String(message.messageId ?? "").trim();
    if (!messageId) return true;
    const pageId = String(message.page_id ?? "").trim();
    const threadId = String(message.thread_id ?? "").trim();
    return !persistedMessages.some(persistedMessage => {
      if (persistedMessage.id !== messageId) return false;
      if (pageId && persistedMessage.pageId && pageId !== persistedMessage.pageId) return false;
      if (threadId && persistedMessage.threadId && threadId !== persistedMessage.threadId) return false;
      return true;
    });
  });
  return remaining.length === optimistic.length ? optimistic : remaining;
}
export type CloseJobCase = { id: string; page_id: string; page_name: string; conversation_key: string; customer_id: string; customer_name: string; speaker_type: string; occurred_at: string; customer_message_text: string; page_message_text: string; message_text: string; facebook_tracking_message: string; drakside_tracking_message: string; case_type: string; case_label: string; area: string; branch: string; carrier_employee: string; tracking_number: string; order_number: string; order_number_display: string; upsert_key: string; chat_link_key: string; facebook_tracking_status: string; delivery_status: string; telegram_status: string; telegram_sent_at: string };
export async function readCloseJobCases(limit = 10000): Promise<CloseJobCase[]> {
  const api = getSupabase("chat");
  if (!api) return [];
  const { data, error } = await api.from("🌓VAGABOND_xXx_DISMISS")
    .select("id,page_id,page_name,conversation_key,customer_id,customer_name,speaker_type,occurred_at,customer_message_text,page_message_text,facebook_tracking_message,drakside_tracking_message,message_text,tracking_number,order_number,order_number_display,upsert_key,chat_link_key,case_type,case_label,area,branch,carrier_employee,facebook_tracking_status,delivery_status,telegram_status,telegram_sent_at")
    .order("occurred_at", { ascending: false })
    .limit(Math.max(1, Math.min(limit, 10000)));
  if (error) fail(error);
  return (data ?? []).map((row: any) => ({
    id: String(row.id ?? row.message_id ?? row.order_number ?? ""),
    page_id: String(row.page_id ?? ""),
    page_name: String(row.page_name ?? ""),
    conversation_key: String(row.conversation_key ?? row.thread_id ?? ""),
    customer_id: String(row.customer_id ?? ""),
    customer_name: String(row.customer_name ?? row.facebook_name ?? ""),
    speaker_type: String(row.speaker_type ?? "customer"),
    occurred_at: String(row.occurred_at ?? row.created_at ?? ""),
    customer_message_text: String(row.customer_message_text ?? ""),
    page_message_text: String(row.page_message_text ?? ""),
    facebook_tracking_message: String(row.facebook_tracking_message ?? ""),
    drakside_tracking_message: String(row.drakside_tracking_message ?? ""),
    message_text: String(row.message_text ?? row.customer_message_text ?? row.page_message_text ?? ""),
    case_type: String(row.case_type ?? ""),
    case_label: String(row.case_label ?? ""),
    area: String(row.area ?? ""),
    branch: String(row.branch ?? ""),
    carrier_employee: String(row.carrier_employee ?? ""),
    tracking_number: String(row.tracking_number ?? ""),
    order_number: String(row.order_number ?? ""),
    order_number_display: String(row.order_number_display ?? ""),
    upsert_key: String(row.upsert_key ?? ""),
    chat_link_key: String(row.chat_link_key ?? ""),
    facebook_tracking_status: String(row.facebook_tracking_status ?? ""),
    delivery_status: String(row.delivery_status ?? ""),
    telegram_status: String(row.telegram_status ?? ""),
    telegram_sent_at: String(row.telegram_sent_at ?? ""),
  }));
}
export async function saveCloseJobCaseFields(input: { caseId: string; branch: string; carrierEmployee: string; area: string }) {
  void input;
  return { ok: false, readOnly: true };
}
export async function readParcelMappingQueue(status: "all" | "sent" = "all", limit = 300, offset = 0) {
  const api = getSupabase("parcel");
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบ TRACKING/PARCEL ที่ /secret-gallery" });
  const safeLimit = Math.max(1, Math.min(limit, 5000));
  const safeOffset = Math.max(0, Math.min(Math.trunc(offset), 100_000));
  const rogueSelect = [
    "upsert_key", "parcel_row_id", "chat_link_key", "express_send_route", "facebook_name", "thread_id", "time_th",
    "customer_id", "order_date", "order_time", "order_time_display", "page_id", "page_name", "order_number", "phone",
    "phone_number", "extracted_phone", "consignee", "message_id", "customer_message_time_th", "customer_message_text",
    "page_message_time_th", "page_message_text", "cod_amount", "parcel_address",
    "parcel_status_emoji", "facebook_tracking_status", "facebook_tracking_sent_at", "facebook_tracking_message",
    "drakside_tracking_message", "tracking_number", "pickup_date",
  ].join(",");
  const activeData = status === "sent" ? { data: [], error: null } : (await api.from("🦅ROGUE_xXx_SHIPPINGz").select(rogueSelect).range(safeOffset, safeOffset + safeLimit - 1));
  if ("error" in activeData && activeData.error) fail(activeData.error);
  const sent = status === "sent"
    ? await api.from("📓DEAD_xXx_NOTE").select("*")
      .order("facebook_tracking_sent_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("upsert_key", { ascending: true })
      .range(safeOffset, safeOffset + safeLimit - 1)
    : { data: [], error: null };
  if (sent.error) fail(sent.error);
  // SQL already maps Room 3 rows; return the selected view rows unchanged.
  return status === "sent" ? sent.data ?? [] : activeData.data ?? [];
}

export async function readParcelByTrackingNumber(trackingNumber: string) {
  const api = getSupabase("parcel");
  if (!api) fail({ message: "ยังไม่ได้เชื่อมสาย Parcel: ไปที่ /secret-gallery แล้วบันทึก URL กับ Anon/Publishable Key" });
  const exact = String(trackingNumber ?? "").trim().toUpperCase();
  if (!exact) return [];
  const { data, error } = await api.from("parcels").select("*").eq("tracking_number", exact).limit(20);
  if (error) fail(error);
  return data ?? [];
}
export type PostalMasterMatch = { district: string | null; amphoe: string | null; province: string | null; zipcode: string | null };
export async function searchThailandPostalMaster(raw: string): Promise<PostalMasterMatch[]> {
  const api = getSupabase("vault");
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ROOM 04 · PRIVATE VAULT ฝั่ง Server" });
  const input = String(raw ?? "").normalize("NFC").trim().slice(0, 160);
  if (!input) return [];
  const postalCode = input.match(/(?:^|\D)(\d{5})(?!\d)/)?.[1] ?? "";
  const text = input.replace(/[,;|\n]+/g, " ");
  const stops = "(?:ตำบล|ต\\.|แขวง|อำเภอ|อ\\.|เขต|จังหวัด|จ\\.|รหัสไปรษณีย์|รหัสปณ)";
  const capture = (labels: string) => {
    const match = text.match(new RegExp(`(?:${labels})\\s*([^,;|]*?)(?=\\s*${stops}|\\d{5}|$)`, "i"));
    return String(match?.[1] ?? "").replace(/\d+/g, " ").replace(/[%_*(),]/g, " ").replace(/[^A-Za-z0-9\u0E00-\u0E7F\s.-]/g, " ").replace(/\s+/g, " ").trim();
  };
  const district = capture("ตำบล|ต\\.|แขวง");
  const amphoe = capture("อำเภอ|อ\\.|เขต");
  let province = capture("จังหวัด|จ\\.");
  if (/^(กรุงเทพฯ?|กทม)$/i.test(province.replace(/[.\s]/g, ""))) province = "กรุงเทพมหานคร";
  const cleanSearch = text.replace(/\d+/g, " ").replace(/(?:หมู่บ้าน|หมู่ที่|หมู่|บ้านเลขที่|เลขที่|ตำบล|ต\.|อำเภอ|อ\.|จังหวัด|จ\.|แขวง|เขต)/gi, " ").replace(/[^A-Za-z0-9\u0E00-\u0E7F\s]/g, " ").replace(/\s+/g, " ").trim();
  let data: any[] = [];
  if (postalCode || district || amphoe || province) {
    let request = api.from("thailand_address_master").select("district,amphoe,province,zipcode").limit(50);
    if (postalCode) request = request.eq("zipcode", postalCode);
    else {
      if (district) request = request.ilike("district", `%${district}%`);
      if (amphoe) request = request.ilike("amphoe", `%${amphoe}%`);
      if (province) request = request.ilike("province", `%${province}%`);
    }
    const result = await request.order("province").order("amphoe").order("district");
    if (result.error) fail(result.error);
    data = result.data ?? [];
  } else {
    // No ต./อ./จ. labels? Search each place word across all three columns,
    // then keep the rows that match the greatest number of words.
    const tokens = Array.from(new Set(cleanSearch.split(/\s+/).map((token) => token.trim()).filter((token) => token.length >= 2))).slice(0, 8);
    if (!tokens.length) return [];
    const orFilter = tokens.flatMap((token) => ["district", "amphoe", "province"].map((column) => `${column}.ilike.%${token}%`)).join(",");
    const result = await api.from("thailand_address_master").select("district,amphoe,province,zipcode").or(orFilter).limit(200);
    if (result.error) fail(result.error);
    const rows = result.data ?? [];
    const score = (row: any) => {
      const fields = [row.district, row.amphoe, row.province].map((value) => String(value ?? "").toLowerCase());
      return tokens.filter((token) => fields.some((field) => field.includes(token.toLowerCase()))).length;
    };
    const bestScore = rows.reduce((best, row) => Math.max(best, score(row)), 0);
    data = rows.filter((row) => score(row) === bestScore).sort((a, b) => score(b) - score(a));
  }
  const seen = new Set<string>();
  return data.filter((row: any) => {
    const key = [row.district, row.amphoe, row.province, row.zipcode].map((part) => String(part ?? "").trim()).join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }) as PostalMasterMatch[];
}
