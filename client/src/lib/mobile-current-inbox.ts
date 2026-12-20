import { isCurrentBangkokBusinessDay, isTimestampInCurrentBangkokBusinessDay, orderDisplayTimestamp } from "./business-day";

export type MobileCurrentInboxRow = Record<string, unknown>;
export type MobileCurrentInboxFilter = "order" | "tracking";

const text = (value: unknown) => String(value ?? "").trim();
const truthy = (value: unknown) => value === true || String(value ?? "").trim().toLowerCase() === "true";

/** The SQL contract is page_id || '_' || thread_id (thread_id may already start with `t_`). */
export function currentInboxChatLinkKey(row: MobileCurrentInboxRow): string {
  const supplied = text(row.chat_link_key);
  if (supplied) return supplied;
  const pageId = text(row.page_id);
  const threadId = text(row.thread_id ?? row.threadId);
  return pageId && threadId ? `${pageId}_${threadId}` : "";
}

export function currentInboxRoomIdentity(row: MobileCurrentInboxRow): { key: string; pageId: string; threadId: string; chatLinkKey: string } | null {
  const pageId = text(row.page_id);
  const threadId = text(row.thread_id ?? row.threadId);
  if (!pageId || !threadId) return null;
  return { key: `${pageId}:${threadId}`, pageId, threadId, chatLinkKey: currentInboxChatLinkKey(row) };
}

/** Normalize a Thai phone for validation/matching; this is not a room-key fallback. */
export function normalizeCurrentInboxPhone(value: unknown): string | null {
  const digits = text(value).replace(/\D/g, "");
  const thai = digits.startsWith("66") && digits.length === 11 ? `0${digits.slice(2)}` : digits;
  return /^0\d{9}$/.test(thai) ? thai : null;
}

export function hasCurrentOrderSignal(row: MobileCurrentInboxRow): boolean {
  return hasCurrentOrderNumber(row);
}

export function hasCurrentOrderNumber(row: MobileCurrentInboxRow): boolean {
  return Boolean(text(row.order_number) || text(row.order_number_display));
}

export function hasCurrentTrackingSignal(row: MobileCurrentInboxRow): boolean {
  return Boolean(text(row.tracking_number) || text(row.drakside_tracking_message) || text(row.facebook_tracking_message));
}

/** Use the same explicit Facebook-send marker as Parcel Mapping; a number alone is not proof of sending. */
export function isCurrentTrackingSent(row: MobileCurrentInboxRow): boolean {
  const status = text(row.facebook_tracking_status || row.parcel_status_emoji).toUpperCase();
  const message = text(row.facebook_tracking_message || row.drakside_tracking_message);
  return status.includes("⚡SENT") || /^📌📣/.test(message);
}

/** Count unsent parcel numbers; sent rows stay available in the tracking list but do not inflate its badge. */
export function countMobilePendingTracking(
  rows: MobileCurrentInboxRow[],
  pageFilter = "all",
  search = "",
  isSent: (row: MobileCurrentInboxRow) => boolean = isCurrentTrackingSent,
): number {
  const query = search.trim().toLowerCase();
  const digits = search.replace(/\D/g, "");
  const normalizedQueryPhone = normalizeCurrentInboxPhone(search);
  const pending = new Set<string>();
  for (const row of rows) {
    if (!currentInboxChatLinkKey(row) || truthy(row.is_archived) || !hasCurrentTrackingSignal(row) || isSent(row)) continue;
    if (pageFilter !== "all" && text(row.page_id) !== pageFilter) continue;
    if (query) {
      const searchable = [row.page_name, row.facebook_name, row.preview, row.order_number, row.order_number_display,
        row.phone, row.tracking_number, row.drakside_tracking_message, row.facebook_tracking_message]
        .map(text).join(" ").toLowerCase();
      const phone = normalizeCurrentInboxPhone(row.phone);
      const phoneMatch = phone !== null && (normalizedQueryPhone === phone || (digits.length >= 4 && phone.includes(digits)));
      if (!searchable.includes(query) && !phoneMatch) continue;
    }
    const trackingNumber = text(row.tracking_number);
    const fallbackId = text(row.dedupe_key || row.order_inbox_id) || currentInboxChatLinkKey(row);
    pending.add(`${text(row.page_id)}:${trackingNumber || fallbackId}`);
  }
  return pending.size;
}

function currentBusinessDayMatch(row: MobileCurrentInboxRow, now: Date): boolean {
  const display = text(row.order_time_display);
  if (orderDisplayTimestamp(display) !== null) return isCurrentBangkokBusinessDay(display, now);
  for (const candidate of [row.order_time, row.occurred_at]) {
    const value = text(candidate);
    if (value && Number.isFinite(Date.parse(value))) return isTimestampInCurrentBangkokBusinessDay(value, now);
  }
  return false;
}

function currentRoomSortTime(row: MobileCurrentInboxRow): number {
  const display = orderDisplayTimestamp(row.order_time_display);
  if (display !== null) return display;
  for (const candidate of [row.order_time, row.occurred_at]) {
    const value = text(candidate);
    const parsed = value ? Date.parse(value) : Number.NaN;
    if (Number.isFinite(parsed)) return parsed + 7 * 60 * 60 * 1000;
  }
  return 0;
}

/** Count distinct actual order numbers in the current business day, not distinct rooms. */
export function countMobileCurrentOrders(
  rows: MobileCurrentInboxRow[],
  pageFilter = "all",
  search = "",
  now = new Date(),
): number {
  const query = search.trim().toLowerCase();
  const digits = search.replace(/\D/g, "");
  const normalizedQueryPhone = normalizeCurrentInboxPhone(search);
  const orderKeys = new Set<string>();
  for (const row of rows) {
    if (!currentInboxChatLinkKey(row) || truthy(row.is_archived) || !hasCurrentOrderNumber(row)) continue;
    if (pageFilter !== "all" && text(row.page_id) !== pageFilter) continue;
    if (!currentBusinessDayMatch(row, now)) continue;
    if (query) {
      const searchable = [row.page_name, row.facebook_name, row.preview, row.order_number, row.order_number_display,
        row.phone, row.tracking_number, row.drakside_tracking_message, row.facebook_tracking_message]
        .map(text).join(" ").toLowerCase();
      const phone = normalizeCurrentInboxPhone(row.phone);
      const phoneMatch = phone !== null && (normalizedQueryPhone === phone || (digits.length >= 4 && phone.includes(digits)));
      if (!searchable.includes(query) && !phoneMatch) continue;
    }
    const orderNumber = text(row.order_number || row.order_number_display);
    const fallbackId = text(row.dedupe_key || row.order_inbox_id) || currentInboxChatLinkKey(row);
    orderKeys.add(`${text(row.page_id)}:${orderNumber || fallbackId}`);
  }
  return orderKeys.size;
}

/** Filter ECLIPSE's order-event rows by distinct order number, not chat room. */
export function filterMobileEclipseOrderRows(
  rows: MobileCurrentInboxRow[],
  pageFilter = "all",
  search = "",
  now = new Date(),
): MobileCurrentInboxRow[] {
  const query = search.trim().toLowerCase();
  const digits = search.replace(/\D/g, "");
  const normalizedQueryPhone = normalizeCurrentInboxPhone(search);
  const unique = new Map<string, MobileCurrentInboxRow>();
  for (const row of rows) {
    if (!currentInboxChatLinkKey(row) || truthy(row.is_archived) || !hasCurrentOrderNumber(row)) continue;
    if (pageFilter !== "all" && text(row.page_id) !== pageFilter) continue;
    if (!currentBusinessDayMatch(row, now)) continue;
    if (query) {
      const searchable = [row.page_name, row.facebook_name, row.preview, row.order_number, row.order_number_display,
        row.phone, row.tracking_number, row.drakside_tracking_message, row.facebook_tracking_message]
        .map(text).join(" ").toLowerCase();
      const phone = normalizeCurrentInboxPhone(row.phone);
      const phoneMatch = phone !== null && (normalizedQueryPhone === phone || (digits.length >= 4 && phone.includes(digits)));
      if (!searchable.includes(query) && !phoneMatch) continue;
    }
    const orderNumber = text(row.order_number || row.order_number_display);
    const key = `${text(row.page_id)}:${orderNumber}`;
    if (!unique.has(key)) unique.set(key, row);
  }
  return Array.from(unique.values()).sort((a, b) => currentRoomSortTime(b) - currentRoomSortTime(a));
}

/** Filter the one-row-per-chat_link_key current table; alerts and CHAT_HUB are not inputs. */
export function filterMobileCurrentInboxRows(
  rows: MobileCurrentInboxRow[],
  filter: MobileCurrentInboxFilter,
  pageFilter = "all",
  search = "",
  now = new Date(),
): MobileCurrentInboxRow[] {
  const unique = new Map<string, MobileCurrentInboxRow>();
  for (const row of rows) {
    const roomKey = currentInboxChatLinkKey(row);
    if (!roomKey || truthy(row.is_archived)) continue;
    if (!unique.has(roomKey)) unique.set(roomKey, row);
  }
  const query = search.trim().toLowerCase();
  const digits = search.replace(/\D/g, "");
  const normalizedQueryPhone = normalizeCurrentInboxPhone(search);
  return Array.from(unique.values())
    .filter(row => pageFilter === "all" || text(row.page_id) === pageFilter)
    .filter(row => filter === "order"
      ? hasCurrentOrderSignal(row) && currentBusinessDayMatch(row, now)
      : hasCurrentTrackingSignal(row))
    .filter(row => {
      if (!query) return true;
      const searchable = [row.page_name, row.facebook_name, row.preview, row.order_number, row.order_number_display,
        row.phone, row.tracking_number, row.drakside_tracking_message, row.facebook_tracking_message]
        .map(text).join(" ").toLowerCase();
      const phone = normalizeCurrentInboxPhone(row.phone);
      const phoneMatch = phone !== null && (normalizedQueryPhone === phone || (digits.length >= 4 && phone.includes(digits)));
      return searchable.includes(query) || phoneMatch;
    })
    .sort((a, b) => currentRoomSortTime(b) - currentRoomSortTime(a));
}
