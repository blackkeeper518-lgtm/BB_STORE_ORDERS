// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// 🎯 BB OrderControl : DATA ROUTE RULES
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

export type Camp = "ST";
export type SupabaseProject = "main" | "tracking" | "parcel" | "vault" | "chat";
const DEPLOYMENT_CAMP: Camp = "ST";
export type SupabaseConfig = { url: string; anonKey: string; orderTable?: string };
export function getActiveCamp(): Camp { return DEPLOYMENT_CAMP; }
export function setActiveCamp(_camp: Camp) {}
export function getSupabaseConfig(camp: Camp = getActiveCamp(), project: SupabaseProject = "main"): SupabaseConfig | null {
  void camp;
  const status = getCachedServerProjectStatus();
  const configured = project === "vault" ? status?.vault : project === "chat" ? status?.chat : project === "tracking" || project === "parcel" ? status?.trackingParcel : status?.order;
  return configured ? { url: "server-only", anonKey: "server-only", orderTable: project === "main" ? defaultOrderView(getActiveCamp()) : undefined } : null;
}
export function saveSupabaseConfig(config: SupabaseConfig, camp: Camp = getActiveCamp(), project: SupabaseProject = "main") {
  void config; void camp; void project;
  throw new Error("การเชื่อมต่อ Supabase ต้องตั้งค่าเฉพาะบน Server ไม่สามารถบันทึก credential ใน browser ได้");
}
export function clearSupabaseConfig(camp: Camp = getActiveCamp(), project: SupabaseProject = "main") {
  void camp; void project;
  clearLegacyBrowserSupabaseSettings();
}
export function getSupabase(project: SupabaseProject = "main") {
  return createServerSupabaseClient(project);
}
function getStockRoomClient() {
  return createServerSupabaseClient("vault");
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
  // Chat tables have existed with several attachment column names over time.
  // Normalize all of them here so an image row is not discarded before render.
  for (const value of [
    row?.attachments_raw,
    row?.attachments_json,
    row?.attachments,
    row?.image_urls,
    row?.image_url,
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
const ORDER_SOURCE_TABLE_BY_CAMP: Record<Camp, string> = { ST: "🧿BB_xXx_ORDERCONTROL" };
// Order screens load at most 1,000 rows per explicit refresh.
const ORDER_OPERATIONAL_LIMIT = 1000;
function defaultOrderView(camp: Camp) { return ORDER_SOURCE_TABLE_BY_CAMP[camp]; }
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
const HERMES_WEB_ORDER_COLUMNS = [
  "upsert_key",
  "express_send_route",
  "currentThreadTotalBills",
  "duplicate_count_th",
  "sniperAuthorClass",
  "facebook_name",
  "threadId",
  "time_th",
  "customer_id",
  "tracking_request_same_thai_date",
  "tracking_request_route_hint",
  "order_date",
  "order_time",
  "order_time_display",
  "day_of_week",
  "order_time_source",
  "page_id",
  "page_name",
  "order_number",
  "cod_amount",
  "customer_name",
  "phone",
  "extracted_phone",
  "phone_type",
  "phone_status",
  "phone_candidates",
  "rejected_phone_candidates",
  "address_display_packer",
  "addressclean",
  "finalAddress",
  "short_address",
  "district",
  "amphoe",
  "province",
  "zipcode",
  "order_source_type",
  "chat_timeline",
  "cod_check_status",
  "shipping_carrier",
  "assigned_agent",
  "assigned_hashtag",
  "original",
  "orderItems",
  "for_packer_st_display",
  "sku",
  "google_for_packer",
  "manus_for_packer",
  "final_order_qty",
  "extracted_text_qty",
  "qty_display_th",
  "darksideBillDataComplete",
  "darkside_completeness_status",
  "darkside_missing_reasons",
  "bill_data_reason",
  "bill_signal_source",
  "bill_quantity_is_blocker",
  "route_reason_emoji",
  "route_reason_color",
  "route_reason_label",
  "packer_obj",
  "extracted_text_price",
  "is_salty_gold",
  "fibo_score",
  "fibo_tier",
  "fibo_badge",
  "mathematically_price",
  "final_order_price",
  "is_vip",
  "vip_tag",
  "order_time_ms_reference",
  "order_time_thai_date",
  "order_time_thai_clock",
  "order_time_thai_label",
  "order_time_contract_locked",
  "tracking_request_48h",
  "tracking_request_48h_event",
  "node2_tracking_request_detected",
  "node2_tracking_request_48h",
  "node2_tracking_request_event",
  "node2_tracking_request_route_hint",
  "product_items_v5",
  "product_map_sku_list",
  "product_map_master_sku_list",
  "order_fibo_product",
  "packer_tag_display",
  "final_product",
  "final_display_for_packer",
  "telegram_product_display",
  "telegram_message_web",
  "telegram_change_alert_web",
  "telegram_message",
  "customer_change_diff_json",
  "customer_change_admin_footer",
  "customer_change_admin_footer_text",
  "customer_change_audit_group_key",
  "customer_change_audit_is_current",
  "customer_change_current_time",
  "customer_change_current_upsert_key",
  "customer_change_previous_time",
  "customer_change_previous_upsert_key",
  "pre_save_change_group_key",
  "pre_save_change_selected",
  "customer_address_current",
  "customer_address_previous",
  "customer_name_current",
  "customer_name_previous",
  "customer_phone_current",
  "customer_phone_previous",
  "customer_product_current",
  "customer_product_previous",
  "source_table",
  "stock_notice",
  "order_number_display",
  "full_address",
  "final_address_for_bill",
  "address_fibo_selected_clean",
  "send_eligible",
  "telegram_bill_send_eligible",
  "delivery_status",
  "sent_at",
  "telegram_status",
  "telegram_sent_at",
  "life_status",
  "status_color",
  "routing_tag",
  "product_mapping_status",
  "customer_change_summary",
  "raw_text",
  "recipient_id",
  "expected_cod",
  "telegram_bill_header"
].join(",");

// HERMES_ARCHIVE stores the three aliased view fields with their original names.
const HERMES_DIRECT_ORDER_COLUMNS = HERMES_WEB_ORDER_COLUMNS
  .replace(/order_time_display/g, "order_time_display");

// Only fields used by TelegramDeliveryRoom; avoid returning all 330 view columns.
const TELEGRAM_WEB_ORDER_COLUMNS = [
  // PIONEER and ANDROMEDA share the operational order number, but ANDROMEDA
  // does not expose the optional order_number_display column.
  "upsert_key", "source_table", "order_time_display", "order_number",
  "telegram_product_display", "final_display_for_packer", "order_fibo_product", "for_packer_st_display", "manus_for_packer", "google_for_packer", "packer_tag_display", "packer_obj",
  "address_fibo_selected_clean", "address_display_packer", "full_address", "province", "zipcode", "phone", "extracted_phone",
  "cod_amount", "customer_name", "facebook_name", "page_name", "shipping_carrier", "sku",
  "delivery_status", "sent_at",
  "telegram_message_web", "telegram_change_alert_web", "telegram_message", "telegram_change_alert",
  "raw_text", "original"
].join(",");

function firstText(...values: unknown[]): string {
  return values.map(value => String(value ?? "").trim()).find(Boolean) ?? "";
}
function asBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true;
  return ["true", "t", "1", "yes", "ใช่"].includes(String(value ?? "").trim().toLowerCase());
}

export async function readCanonicalOrders(search = "") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });

  // n8n owns parsing, mapping, canonical selection and deduplication.
  // Read the live HERMES row shape instead of naming retired columns one by one.
  // This keeps order control and notification polling compatible with schema pruning.
  const ordersResult = await api.from("🗝️HERMES_ARCHIVE")
    .select(HERMES_WEB_ORDER_COLUMNS)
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
  return { orders, itemError: null, sourceTable: "🗝️HERMES_ARCHIVE", fetchedAt: new Date().toISOString(), since: null };
}

const ORDER_NOTIFICATION_COLUMNS = [
  "upsert_key",
  "order_number_display",
  "order_number",
  "final_display_for_packer",
  "final_product",
  "order_fibo_product",
  "telegram_product_display",
  "order_time_display",
  "order_time",
].join(",");

function isOrderProjectionSchemaError(error: unknown) {
  const message = String((error as any)?.message ?? error ?? "");
  return /PGRST204|42703|schema cache|column.+(?:does not exist|not found)/i.test(message);
}

export async function readCanonicalOrderNotifications() {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });

  let result = await api.from("🗝️HERMES_ARCHIVE").select(ORDER_NOTIFICATION_COLUMNS).limit(ORDER_OPERATIONAL_LIMIT);
  // HERMES schemas can be pruned; retain the previous wildcard read when an optional field is absent.
  if (result.error && isOrderProjectionSchemaError(result.error)) {
    result = await api.from("🗝️HERMES_ARCHIVE").select("*").limit(ORDER_OPERATIONAL_LIMIT);
  }
  if (result.error) fail(result.error);

  const orders = (result.data ?? []).sort((a: any, b: any) => orderTimeSortKey(b.order_time_display) - orderTimeSortKey(a.order_time_display)) as CanonicalOrder[];
  return { orders, itemError: null, sourceTable: "🗝️HERMES_ARCHIVE", fetchedAt: new Date().toISOString(), since: null };
}

export async function readTelegramDeliveryOrders(search = "", room: "queue" | "today" | "yesterday_after_14" | "sent" = "queue") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });

  // Telegram has one room with two views: live queue from PIONEER and
  // the final sent archive from GENESIS. ANDROMEDA is retired.
  const sourceTable = room === "sent" ? "🌟GENESIS_xXx_HISTORY" : "🛰️PIONEER_xXx_CAPSULE";
  const columns = room === "sent" ? GENESIS_HISTORY_COLUMNS : TELEGRAM_WEB_ORDER_COLUMNS;
  let request = api
    .from(sourceTable)
    .select(columns)
    .order("order_time_display", { ascending: false })
    .limit(ORDER_OPERATIONAL_LIMIT);
  const { data, error } = await request;
  if (error) fail(error);
  const query = search.trim().toLowerCase();
  const orders = (data ?? []).filter((row: any) => !query || JSON.stringify(row).toLowerCase().includes(query));
  return { orders, sourceTable, fetchedAt: new Date().toISOString(), room };
}

export async function readBbAlertRoom(search = "") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });
  const { data, error } = await api.from("🔸PARADOX_xXx_EXCHANGE").select("*").order("order_time_display", { ascending: false }).limit(2000);
  if (error) fail(error);
  const query = search.trim().toLowerCase();
  return (data ?? [])
    .filter((row: any) => !query || JSON.stringify(row).toLowerCase().includes(query))
    .sort((a: any, b: any) => displayOrderSortKey(b.order_time_display) - displayOrderSortKey(a.order_time_display));
}

// Blackbox is a read-only diagnostic card. Keep its projection explicit so a
// large original/chat_timeline column cannot cause the room to fetch unrelated
// Death Note columns on every refresh.
const BLACKBOX_ROOM_COLUMNS = [
  "upsert_key", "express_send_route", "currentThreadTotalBills", "facebook_name", "threadId", "chat_link_key",
  "order_time_display", "page_id", "page_name", "order_number", "cod_amount", "expected_cod", "final_order_price",
  "customer_name", "phone", "extracted_phone", "phone_status", "recipient_id", "address_display_packer",
  "chat_timeline", "original", "customer_latest_message", "customer_message_text", "page_latest_message", "page_message_text",
  "for_packer_st_display", "sku", "google_for_packer", "manus_for_packer", "packer_obj",
  "darksideBillDataComplete", "bill_data_complete", "darkside_completeness_status", "source_gate_status",
  "darkside_missing_reasons", "bill_data_reason", "route_reason_label", "duplicate_signature_count",
  "pair_route", "pair_position", "pair_group_size", "tracking_request_48h", "tracking_request_48h_event",
  "node2_tracking_request_48h", "node2_target_room", "delivery_status", "sent_at", "telegram_status", "telegram_sent_at"
].join(",");

export async function readBlackboxRoom(search = "") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });
  const { data, error } = await api.from("💀THANATOS_xXx_DEATH_NOTE").select(BLACKBOX_ROOM_COLUMNS).order("order_time_display", { ascending: false }).limit(2000);
  if (error) fail(error);
  const query = search.trim().toLowerCase();
  return (data ?? []).filter((row: any) => !query || JSON.stringify(row).toLowerCase().includes(query));
}

export async function updateBbOrder(upsertKey: string | number, patch: Record<string, unknown>) {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });
  const { data, error } = await api.from(defaultOrderView("ST")).update(patch).eq("upsert_key", String(upsertKey)).select("upsert_key");
  if (error) fail(error);
  if (!data?.length) fail({ message: `ไม่พบออเดอร์ upsert_key=${upsertKey} หรือสิทธิ์ RLS ไม่อนุญาตให้อัปเดต` });
  if (data.length > 1) fail({ message: `พบออเดอร์ซ้ำ ${data.length} แถวด้วย upsert_key=${upsertKey}` });
  return data[0];
}
export async function updateBbOrderByKey(upsertKey: string, patch: Record<string, unknown>, sourceTable: "🗝️HERMES_ARCHIVE" | "🌀SINGULARITY_xXx_EXCHANGE" = "🗝️HERMES_ARCHIVE") {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });
  const { data, error } = await api.from(sourceTable).update(patch).eq("upsert_key", upsertKey).select("upsert_key");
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
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });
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

export type StockProduct = { id: number; sku: string; label: string; thName: string; emoji: string; category: string; price: number | null; stockQty: number; stockStatus: string | null; adminAvailability: string | null; outOfStockJoke: string | null; stockNotice: string | null; inventoryId: number | string | null };

export async function readStockProducts(): Promise<StockProduct[]> {
  const api = getStockRoomClient();
  // ROOM 04 holds the admin-facing stock view; physical quantity stays in stock_qty.
  const { data: products, error } = await api.from("🛒product_master")
    .select("id,master_sku,th_name,name_standard,master_display_for_packer,display_for_packer,emoji,category,unit_price,stock_qty,stock_status,admin_availability,stock_notice")
    .order("master_sku");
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
      adminAvailability: p.admin_availability ?? null,
      outOfStockJoke: null,
      stockNotice: p.stock_notice ?? null,
      inventoryId: null,
    };
  });
}

export async function setInventoryAvailability(input: { productId: number; sku: string; available: boolean | null }) {
  const api = getStockRoomClient();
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

// GENESIS stores the first-node Product Master mapping in `sku`; do not request a `master_sku` column.
const GENESIS_HISTORY_COLUMNS = [
  "upsert_key", "order_time_display", "order_number", "order_number_display",
  "page_id", "page_name", "threadId", "customer_name", "facebook_name",
  "phone", "extracted_phone", "full_address", "final_address_for_bill",
  "address_display_packer", "addressclean", "province", "zipcode", "sku",
  "final_product", "final_display_for_packer", "final_order_qty", "extracted_text_qty", "qty_display_th",
  "orderItems",
  "product_items_v5",
  "product_map_sku_list", "product_map_master_sku_list", "customer_product_current", "customer_product_previous",
  "customer_change_summary", "customer_change_audit_is_current", "customer_change_audit_group_key",
  "pre_save_change_group_key", "pre_save_change_selected", "customer_change_admin_footer_text",
  "order_fibo_product", "for_packer_st_display", "manus_for_packer",
  "google_for_packer", "packer_tag_display", "packer_obj", "telegram_product_display",
  "telegram_message", "telegram_message_for_send_final", "telegram_change_alert", "original",
  "cod_amount", "expected_cod", "shipping_carrier", "source_table", "telegram_status",
  "telegram_sent", "sent_at", "telegram_sent_at"
].join(",");

export async function readGenesisOrderHistory(date: string) {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });
  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return { orders: [], total: 0, sourceView: "🌟GENESIS_xXx_HISTORY", fetchedAt: new Date().toISOString() };

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const years = new Set([String(year), String(year + 543)]);
  if (year - 1957 >= 0 && year - 1957 <= 99) years.add(String(year - 1957).padStart(2, "0"));
  const days = new Set([String(day).padStart(2, "0"), String(day)]);
  const months = new Set([String(month).padStart(2, "0"), String(month)]);
  const prefixes = new Set<string>([date]);
  Array.from(days).forEach((d) => Array.from(months).forEach((m) => Array.from(years).forEach((y) => prefixes.add(`${d}/${m}/${y}`))));
  const dateFilter = Array.from(prefixes).map((prefix) => `order_time_display.ilike.${prefix}%`).join(",");

  const { data, error } = await api.from("🌟GENESIS_xXx_HISTORY")
    .select(GENESIS_HISTORY_COLUMNS)
    .or(dateFilter)
    .order("order_time_display", { ascending: false })
    .limit(1000);
  if (error) fail(error);

  const orders = (data ?? []).sort((a: any, b: any) => displayOrderSortKey(b.order_time_display) - displayOrderSortKey(a.order_time_display));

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
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });

  const { data, error } = await api.from("🌟GENESIS_xXx_HISTORY")
    .select(GENESIS_HISTORY_COLUMNS)
    .order("order_time_display", { ascending: false })
    .limit(1000);
  if (error) fail(error);

  const needle = search.trim().toLocaleLowerCase();
  const orders = (data ?? []).map((row: any) => ({
    ...row,
    source_view: "🌟GENESIS_xXx_HISTORY",
  })).filter((row: Record<string, any>) => !needle || [
    row.upsert_key, row.order_number, row.order_number_display, row.customer_name,
    row.facebook_name, row.phone, row.extracted_phone,
  ].some((value) => asText(value).toLocaleLowerCase().includes(needle)));

  return { orders, total: orders.length, sourceView: "🌟GENESIS_xXx_HISTORY", fetchedAt: new Date().toISOString() };
}

export async function readGenesisStockPreviewHistory() {
  const api = getSupabase();
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบสถานะ project ที่ /connect" });

  const columns = [
    "upsert_key", "order_time_display", "order_number", "order_number_display", "sku",
    "final_product", "final_display_for_packer", "telegram_product_display",
    "final_order_qty", "extracted_text_qty", "qty_display_th", "orderItems",
    "product_display_candidates", "customer_change_summary", "customer_product_change_label",
    "customer_product_previous", "customer_product_current", "customer_quantity_previous", "customer_carrier_change_detected",
    "pre_save_change_group_key", "pre_save_change_selected",
    "customer_change_admin_footer_text", "customer_change_audit_group_key", "customer_change_audit_is_current",
    "manus_for_packer", "packer_obj",
    "telegram_message", "telegram_message_for_send_final", "telegram_change_alert",
    "telegram_status", "telegram_sent", "sent_at", "telegram_sent_at",
  ].join(",");
  const { data, error } = await api.from("🌟GENESIS_xXx_HISTORY")
    .select(columns)
    .order("order_time_display", { ascending: false })
    .limit(1000);
  if (error) fail(error);

  const orders = data ?? [];
  return { orders, total: orders.length, sourceView: "🌟GENESIS_xXx_HISTORY", fetchedAt: new Date().toISOString() };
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
    const speakerTime = speaker === "page" ? row.page_message_time_th : row.customer_message_time_th;
    return {
      ...row,
      _bubble_id: `${String(row._source_table ?? "chat")}:${String(row.id ?? row.message_row_id ?? row.message_id ?? row.dedupe_key ?? `${threadId}:${row.occurred_at ?? row.time ?? ""}`)}:${speaker}`,
      _speaker: speaker,
      _side: isPageSpeaker ? "right" : "left",
      _name: isPageSpeaker ? row.page_name : row.facebook_name,
      _text: asText(text).trim(),
      _thread: threadId,
      _occurred: occurredOverride || row.occurred_at || row.time || speakerTime || row.time_th,
      time_th: speakerTime || row.time_th || null,
      _hasAttachment: hasChatAttachment(row),
    };
  };

  return sourceRowsDeduped.flatMap(row => {
    const hasPerMessageText = [row.message_text, row.customer_message_text, row.page_message_text, row.text, row.message]
      .some(value => asText(value).trim());
    // Legacy n8n snapshots can contain only the last message from either or both sides.
    // Expand each populated side so a customer message is not lost when the Pg row is read.
    if (row._source_table === "Pg_Chat⭐BINARY_xXx_STAR" && !hasPerMessageText) {
      const customerLatest = asText(row.customer_latest_message).trim();
      const pageLatest = asText(row.page_latest_message).trim();
      if (customerLatest || pageLatest) {
        const snapshotId = `${String(row._source_table ?? "chat")}:${String(row.id ?? row.message_row_id ?? row.message_id ?? row.dedupe_key ?? row.thread_id ?? "chat")}`;
        const bubbles = [];
        if (customerLatest) bubbles.push({
          ...normalizeOne(row, "customer", customerLatest, row.customer_message_time_th || row.occurred_at || row.time),
          _bubble_id: `${snapshotId}:customer_latest`,
        });
        if (pageLatest) bubbles.push({
          ...normalizeOne(row, "page", pageLatest, row.page_message_time_th || row.occurred_at || row.time),
          _bubble_id: `${snapshotId}:page_latest`,
        });
        return bubbles;
      }
    }

    const speaker = speakerFor(row);
    const isPage = speaker === "page";
    const text = speaker === "system"
      ? row.message_text || row.customer_message_text || row.page_message_text || row.text || row.message
      : isPage
        ? row.page_message_text || row.message_text || row.page_latest_message || row.text || row.message
        : row.customer_message_text || row.message_text || row.text || row.message;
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
  const threadId = String(row?.thread_id ?? row?.threadId ?? "").trim();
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
    lab_product_display_text: row.final_display_for_packer || row.final_product || row.manus_for_packer || row.telegram_product_display || "",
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
      latestAt: row._occurred || row.occurred_at || null,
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
      telegram_status: row.telegram_status || null,
      telegram_sent_at: row.telegram_sent_at || null,
      order_status_source: row.order_status_source || null,
      tracking_ready: row.tracking_ready === true,
      tracking_source: row.tracking_source || null,
      tracking_validated_at: row.tracking_validated_at || null,
      four_signal_ready: row.four_signal_ready === true,
      four_signal_original: row.four_signal_original || null,
      four_signal_source: row.four_signal_source || null,
      four_signal_order_time_display: row.four_signal_order_time_display || null,
      orderTodayActive: false,
      trackingAgeMs: null,
      _trackingSourceTimeMs: null,
    };
    if (isChatRowNewer(row, current._latestSortAtMs, current._latestSortRowId)) {
      current._latestSortAtMs = chatDateMs(row._occurred);
      current._latestSortRowId = chatRowSequence(row);
      current.latestAt = row._occurred || row.occurred_at || current.latestAt;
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
      ["cod_amount", "cod_amount"], ["facebook_name", "facebook_name"], ["manus_for_packer", "manus_for_packer"],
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
      if (source === "four_signal_ready") {
        if (value === true) current.four_signal_ready = true;
        continue;
      }
      if (value != null && String(value).trim()) current[target] = value;
    }
    if (row.four_signal_ready === true && isCurrentBangkokBusinessDay(row.four_signal_order_time_display || row.order_time_display, now)) {
      current.orderSignalCountToday = 1;
      current.orderSignalFormatsToday.closed = true;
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
        current.customerMessageTimeTh = row.time_th || row.message_time_display || null;
      }
    } else if (row._speaker === "page" && (row._text || row._hasAttachment)) {
      if (isChatRowNewer(row, current._latestPageAtMs, current._latestPageRowId)) {
        current._latestPageAtMs = chatDateMs(row._occurred);
        current._latestPageRowId = chatRowSequence(row);
        current.pageLatestMessage = row._text || "[ไฟล์แนบ]";
        current.pageMessageTimeTh = row.time_th || row.message_time_display || null;
      }
    }
    const timelineSpeakerLabel = row._speaker === "page" ? "[เพจ]" : row._speaker === "system" ? "[ระบบ]" : "[ลูกค้า]";
    current.chatTimeline.push(`${timelineSpeakerLabel} ${row._text || (row._hasAttachment ? "[ไฟล์แนบ]" : "")}`);
    // Tracking fields must move as one bundle. A room can contain several old
    // orders; copying fields independently lets an old number/message leak into
    // the current order. order_time_display is the primary clock for choosing
    // the newest parcel candidate, with tracking timestamps as a fallback.
    const trackingNumber = String(row.tracking_number ?? "").trim();
    if (trackingNumber) {
      const trackingSourceTime = [
        row.order_time_display, row.tracking_created_at, row.tracking_number_created_at,
        row.tracking_time, row.tracking_at, row.tracking_sent_at,
        row.facebook_tracking_sent_at, row.sent_at, row.pickup_date, row._occurred,
      ].map(chatDateMs).find((value): value is number => value !== null) ?? null;
      const currentTrackingTime = current._trackingSourceTimeMs as number | null;
      const isNewerTracking = currentTrackingTime === null
        || (trackingSourceTime !== null && trackingSourceTime >= currentTrackingTime);
      if (isNewerTracking) {
        for (const field of ["tracking_number", "facebook_tracking_message", "drakside_tracking_message", "tracking_created_at", "tracking_number_created_at", "tracking_time", "tracking_at", "tracking_sent_at", "facebook_tracking_sent_at", "sent_at", "pickup_date", "delivery_status", "shipping_carrier", "source_lane"]) {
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
  return Array.from(map.values()).filter(thread => customerThreadKeys.has(thread.key)).map(({ _customerNamePriority, _searchTokens, _latestSortAtMs, _latestSortRowId, _latestCustomerAtMs, _latestCustomerRowId, _latestPageAtMs, _latestPageRowId, _trackingSourceTimeMs, ...thread }) => {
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
      searchText: [thread.customerName, thread.customerPhone, thread.customerId, thread.chatLinkKey, thread.upsert_key, thread.order_number, thread.order_number_display, thread.tracking_number, thread.tracking_ready ? "เลขพัสดุถูกต้องแล้ว tracking ready" : "", _searchTokens, thread.preview].filter(Boolean).join(" "),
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
    text: row._text,
    message_text: row._text,
    customer_message_text: row.customer_message_text,
    page_message_text: row.page_message_text,
    direction: row._speaker === "page" ? "outbound" : "inbound",
    senderType: row._speaker,
    source_lane: row.source_lane,
    senderName: row._name,
    side: row._side,
    occurredAt: row._occurred,
    messageId: row.message_id,
    dedupeKey: row.dedupe_key,
    isSent: row.is_sent,
    messageTimeDisplay: row.message_time_display,
    timeTh: row.time_th,
    customerLatestMessage: row._speaker === "customer" ? row._text : null,
    customerMessageTimeTh: row._speaker === "customer" ? row.time_th : null,
    pageLatestMessage: row._speaker === "page" ? row._text : null,
    pageMessageTimeTh: row._speaker === "page" ? row.time_th : null,
    attachmentsJson: chatAttachmentPayload(row),
    imageUrls: extractChatImageUrls(chatAttachmentPayload(row)),
  }));
}
export function reconcileOptimisticMessages(optimistic: any[], persisted: any[]) {
  const persistedIds = new Set(persisted
    .filter(message => message.direction === "outbound")
    .map(message => String(message.messageId ?? "").trim())
    .filter(Boolean));
  if (!persistedIds.size) return optimistic;
  const remaining = optimistic.filter(message => {
    const messageId = String(message.messageId ?? "").trim();
    return !messageId || !persistedIds.has(messageId);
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
export async function readParcelMappingQueue(status: "all" | "sent" = "all", limit = 300) {
  const api = getSupabase("parcel");
  if (!api) fail({ message: "ยังไม่ได้ตั้งค่า Supabase ฝั่ง Server: ตรวจสอบ TRACKING/PARCEL ที่ /secret-gallery" });
  const safeLimit = Math.max(1, Math.min(limit, 5000));
  const activeData = status === "sent" ? { data: [], error: null } : (await api.from("🦅ROGUE_xXx_SHIPPINGz").select("*").limit(safeLimit));
  if ("error" in activeData && activeData.error) fail(activeData.error);
  const sent = status === "all" || status === "sent" ? await api.from("📓DEAD_xXx_NOTE").select("*").limit(safeLimit) : { data: [], error: null };
  if (sent.error) fail(sent.error);
  // DEAD is the authoritative sent history. If the same parcel briefly exists
  // in both views while the source status is propagating, keep DEAD first so
  // the web never hides a sent row behind the waiting-queue copy.
  const rows = [
    ...(sent.data ?? []).map((row: any) => ({ ...row, parcel_queue_source: "DEAD" })),
    ...( "data" in activeData ? (activeData.data ?? []) : [] ).map((row: any) => ({ ...row, parcel_queue_source: "ROGUE" })),
  ];
  const seen = new Set<string>();
  return rows.map((row: any) => {
    const messageId = String(row.message_id ?? "").trim();
    const recipientId = String(row.recipient_id ?? "").trim();
    return {
      ...row,
      chat_key: messageId && recipientId ? `${messageId}:${recipientId}` : null,
      chat_key_valid: Boolean(messageId && recipientId),
    };
  }).filter((row: any) => {
    // ห้องแชทใช้คีย์คู่เท่านั้น; fallback นี้มีไว้แค่กันแถว parcel ที่ไม่มีข้อมูลแชทหายจากหน้าคิว
    const key = row.chat_key || `parcel:${String(row.id ?? row.tracking_number ?? row.order_number ?? "")}`;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, safeLimit);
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
