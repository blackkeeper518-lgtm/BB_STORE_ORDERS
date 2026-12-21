// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// ⭐⭐⭐V13 · REAL IMAGE LOAD METER
// ต่อจาก V12: แสดงเวลาโหลดรูปจริงแบบ neon โดยไม่บล็อกการส่ง URL WebP
// ใช้ URL รูป WebP จาก blocks_json ส่งตรงเข้า Meta
// แยกการแสดง thumbnail ออกจากการเตรียม/ส่งรูป ไม่รอโหลดภาพก่อนส่ง
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { extractChatImageUrls, getSupabase, mapChatRowsToMessages, mapChatRowsToThreads, readRecentStockMovements, reconcileOptimisticMessages, type RecentStockMovement } from "@/lib/canonical";
import { getStockTickerIndicator } from "@/lib/stock-availability";
import { shouldAutoScrollTimeline } from "@/lib/mobile-inbox-scroll";
import { getChatBubbleMetadata } from "@/lib/chat-bubble-meta";
import { buildChatTimelineItems } from "@/lib/chat-timeline";
import { getChatHistoryViewState } from "@/lib/chat-history-state";
import { findChangedChatHubRows, mergeChatHistoryRows, promoteChatHubRoomSnapshot, promoteSentChatHubRoom } from "@/lib/chat-activity";
import { CHAT_HUB_INITIAL_ROOM_COUNT, CHAT_HUB_LATEST_REFRESH_INTERVAL_MS, CHAT_HUB_MAX_ROOM_COUNT, CHAT_HUB_STAGE_BATCH_SIZE, CHAT_HUB_STAGE_FIRST_DELAY_MS, CHAT_HUB_STAGE_INTERVAL_MS, CHAT_HUB_STAGE_RETRY_DELAY_MS, nextChatHubStageBatchSize } from "@/lib/chat-room-stage";
import { uploadChatImageToVault } from "@/lib/chat-image-upload";
import { getSelectedOrderMessageText } from "@/lib/order-deck-context";
import { applySharedDeckHighlights, selectFeaturedDeckImageProducts } from "@/lib/order-deck-product-index";
import { useChatProductHighlights } from "@/hooks/useChatProductHighlights";
import { CYBER_FRAME_EVENT, CYBER_FRAME_OPTIONS, readCyberFrame, readCyberFrameRooms, saveCyberFrame, saveCyberFrameRoom } from "@/lib/cyber-frame";
import { CYBER_THEME_KEY, CYBER_THEME_PRESETS, readCyberTheme, saveCyberTheme, type CyberTheme } from "@/lib/theme-lab";
import { CHAT_NOTIFICATION_EVENT, countUnreadChatMessages, getChatNotificationBusinessDay, getPendingChatNotificationRooms, isChatNotificationSoundEnabled, markChatNotificationsRead, playChatNotificationSound, playInboxOrderNotificationSound, readChatNotificationState, readInboxOrderPageSounds, reconcileChatNotificationRows, setChatNotificationSound, setChatNotificationSoundEnabled, setInboxOrderPageSound, unlockChatNotificationAudio, writeChatNotificationState, type ChatNotification } from "@/lib/chat-notifications";
import { countMobileCurrentOrders, countMobilePendingTracking, currentInboxChatLinkKey, currentInboxRoomIdentity, filterMobileCurrentInboxRows, filterMobileEclipseOrderRows, hasCurrentOrderNumber, hasCurrentTrackingSignal, isCurrentTrackingSent, type MobileCurrentInboxRow } from "@/lib/mobile-current-inbox";
import { metaTransientSendNotice } from "@/lib/meta-send-notice";
import { buildMetaConversationUrl } from "@/lib/meta-inbox";
import { trpc } from "@/lib/trpc";
import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";
import { ORDER_CONTROL_LED_MODE_STORAGE_KEY, readOrderControlLedMode } from "@/components/OrderControlHero";
import { OrderDeckFrame } from "@/components/chat/OrderDeckFrame";
import { ImageLoadMeter } from "@/components/chat/ImageLoadMeter";
import { HyperWarpSync } from "@/components/chat/HyperWarpSync";
import { ChatFrameAccent, ProgressCapsule } from "@/components/chat/ProgressCapsule";
import { ChatReplyScriptPicker } from "@/components/chat/ChatReplyScriptPicker";
import { MobileInboxProductDock } from "@/components/chat/MobileInboxProductDock";
import { BBNeonCircuitLogo } from "@/components/BBNeonCircuitLogo";
import MobileStockPanel from "@/components/chat/MobileStockPanel";
import { ArrowLeft, Bell, Boxes, Brush, Check, Clipboard, ClipboardList, Copy, Download, ExternalLink, Facebook, ImagePlus, LoaderCircle, Menu, MessageCircle, MessagesSquare, PackageSearch, Palette, Paperclip, RefreshCw, Search, Send, Smile, TrendingUp, Volume2, VolumeX, X } from "lucide-react";
import { type ClipboardEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import "@/styles/cyber-frames.css";
import LineChat from "@/pages/LineChat";

const SELECTED_ROOM_KEY = "bb-orders-mobile-inbox-selected-v1";

type Thread = ReturnType<typeof mapChatRowsToThreads>[number];
type ChatHubRow = Record<string, unknown>;
const CHAT_HUB_SOURCE = "🌠BINARY_xXx_CHAT_HUB";
function isCanonicalChatHubRow(row: ChatHubRow) { return String(row._source_table ?? row.source_table ?? "").trim() === CHAT_HUB_SOURCE; }
function chatHubRoomKey(row: ChatHubRow) { return `${String(row.page_id ?? "").trim()}:${String(row.thread_id ?? "").trim()}`; }
function chatHubRowTime(row: ChatHubRow) { const value = Date.parse(String(row.__activityOccurredAt ?? row.occurred_at ?? row.time ?? "")); return Number.isFinite(value) ? value : 0; }
function chatHubRowSignature(row: ChatHubRow) { return `${String(row.source_table ?? row._source_table ?? "")}:${String(row.message_row_id ?? row.message_id ?? row.dedupe_key ?? "")}`; }
function mergeChatHubRows(existing: ChatHubRow[], incoming: ChatHubRow[], max = CHAT_HUB_MAX_ROOM_COUNT) {
  const merged = new Map<string, ChatHubRow>();
  [...existing, ...incoming].forEach(row => {
    const key = chatHubRoomKey(row);
    if (key === ":") return;
    const previous = merged.get(key);
    if (!previous) { merged.set(key, row); return; }
    const rowIsNewer = chatHubRowTime(row) >= chatHubRowTime(previous);
    const latest = rowIsNewer ? row : previous;
    const fallback = rowIsNewer ? previous : row;
    const combined = { ...fallback, ...latest };
    Object.keys(fallback).forEach(field => {
      if (String(latest[field] ?? "").trim() === "") combined[field] = fallback[field];
    });
    combined.__activitySignature = latest.__activitySignature || chatHubRowSignature(latest);
    combined.__activityOccurredAt = latest.__activityOccurredAt ?? latest.occurred_at ?? latest.time ?? null;
    merged.set(key, combined);
  });
  return Array.from(merged.values()).sort((a, b) => chatHubRowTime(b) - chatHubRowTime(a)).slice(0, max);
}
type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type ParcelSearchRow = Record<string, unknown>;

function currentInboxFallbackThread(row: MobileCurrentInboxRow): Thread | null {
  const identity = currentInboxRoomIdentity(row);
  if (!identity) return null;
  return {
    key: identity.key,
    pageId: identity.pageId,
    threadId: identity.threadId,
    chatLinkKey: identity.chatLinkKey,
    pageName: String(row.page_name ?? "ไม่ระบุเพจ").trim(),
    customerName: String(row.facebook_name ?? "ลูกค้า").trim(),
    facebook_name: String(row.facebook_name ?? "").trim(),
    customerId: String(row.customer_id ?? row.recipient_id ?? "").trim() || null,
    recipientId: String(row.recipient_id ?? row.customer_id ?? "").trim() || null,
    customerPhone: String(row.phone ?? "").trim() || null,
    phone: String(row.phone ?? "").trim() || null,
    profilePictureUrl: String(row.profile_picture_url ?? "").trim() || null,
    portalKey: String(row.portal_key ?? "").trim() || null,
    preview: String(row.preview ?? "").trim() || "เปิดประวัติห้องจาก current inbox",
    message_time_display: "",
    latestAt: null,
    tracking_number: row.tracking_number ?? null,
    drakside_tracking_message: row.drakside_tracking_message ?? null,
    facebook_tracking_message: row.facebook_tracking_message ?? null,
    facebook_tracking_status: row.facebook_tracking_status ?? null,
    tracking_ready: row.tracking_ready === true,
  } as unknown as Thread;
}

function CurrentInboxRoomCard({ row, thread, mode, onOpen, onCopyMessage, copiedMessage }: { row: MobileCurrentInboxRow; thread?: Thread; mode: "order" | "tracking"; onOpen: (thread: Thread, temporary?: boolean) => void; onCopyMessage: (value: string) => void; copiedMessage: string }) {
  const room = thread ?? currentInboxFallbackThread(row);
  const name = String(row.facebook_name ?? row.consignee ?? room?.customerName ?? "ลูกค้า").trim();
  const page = String(row.page_name ?? room?.pageName ?? "").trim();
  const tracking = String(row.tracking_number ?? "").trim();
  const consignee = String(row.consignee ?? row.facebook_name ?? room?.customerName ?? "").trim();
  const phone = String(row.phone_number ?? row.phone ?? room?.customerPhone ?? room?.phone ?? "").trim();
  const cod = String(row.cod_amount ?? "").trim();
  const orderTime = String(row.order_time_display ?? "").trim();
  const pickupDate = String(row.pickup_date ?? "").trim();
  const message = String(row.drakside_tracking_message ?? row.facebook_tracking_message ?? "").trim();
  const hasTrackingSignal = Boolean(tracking || message || row.facebook_tracking_message || room?.tracking_number || room?.drakside_tracking_message);
  const iconState = trackingIconState(room);
  const detailLines = [
    [page && `🛒 ${page}`, tracking && `· ⚡ ${tracking}`].filter(Boolean).join(" "),
    [consignee && `👤 ${consignee}`, phone && `· ${phone}`].filter(Boolean).join(" "),
    cod && `💰 COD ${cod} บาท`,
    [orderTime && `⏰ สั่ง ${orderTime}`, pickupDate && `· 📆 รับ ${pickupDate}`].filter(Boolean).join(" "),
  ].filter(Boolean);
  const body = <>
    <span className="mobile-inbox-avatar">{room?.profilePictureUrl ? profileAvatar(room) : name.slice(0, 1)}</span>
    <span className="mobile-inbox-thread-body">
      <span className="mobile-inbox-thread-top"><strong>{room?.customerName || name}</strong><span className="mobile-inbox-thread-side"><time>{room?.message_time_display ?? ""}</time></span></span>
      <span className="mobile-inbox-thread-preview">{thread?.preview || String(row.preview ?? "").trim() || (mode === "order" ? "ข้อมูลออเดอร์ปัจจุบัน" : tracking || "มีข้อมูลเลขพัสดุ")}</span>
      {detailLines.length ? <span className="mobile-inbox-current-room-details">{detailLines.map((line, index) => <span key={`${tracking}-${index}`}>{line}</span>)}</span> : null}
      <span className="mobile-inbox-thread-tags"><span className="mobile-inbox-thread-source"><span className="mobile-inbox-platform-badge" aria-label="Facebook"><Facebook /> FB</span><span className="mobile-inbox-thread-page-separator" aria-hidden="true">•</span><span className="mobile-inbox-thread-page-name">{room?.pageName || page || "ไม่ระบุเพจ"}</span></span>{hasTrackingSignal ? <b className={`mobile-inbox-tracking-neon-badge mobile-inbox-tracking-room-icon is-${iconState}`} title={iconState === "sent" ? "⚡ ส่งแล้ว · กดเข้าห้องเพื่อดูเลข" : "จ่อเลข · กดเข้าห้องเพื่อเตรียมส่ง"} aria-label={iconState === "sent" ? "ส่งเลขแล้ว" : "มีเลขรอจ่อ"}>{iconState === "sent" ? "⚡" : <PackageSearch />}</b> : null}{room?.tracking_ready ? <b className="mobile-inbox-tracking-neon-badge">เลขถูกต้องแล้ว</b> : null}</span>
      {!thread ? <small className="mobile-inbox-current-room-unlinked">แถว current inbox นี้ไม่มี page_id/thread_id สำหรับเปิดประวัติ</small> : null}
    </span>
  </>;
  return room ? <article className="mobile-inbox-thread mobile-inbox-current-room-card" onClick={() => onOpen(room, !thread)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(room, !thread); } }} role="button" tabIndex={0}>
    {body}
    {message ? <button type="button" className="mobile-inbox-current-room-copy" onClick={event => { event.stopPropagation(); onCopyMessage(message); }} aria-label="คัดลอกข้อความแจ้งลูกค้า" title="คัดลอกข้อความแจ้งลูกค้า">{copiedMessage === message ? <Check /> : <Copy />}</button> : null}
  </article> : <article className="mobile-inbox-thread mobile-inbox-current-room-card is-unlinked">{body}</article>;
}

const DISPLAY_PALETTE_STORAGE_KEY = "bb-mobile-inbox-display-palette-v1";
const DISPLAY_PALETTE_CHANGE_EVENT = "bb-mobile-inbox-display-palette-change";
type DisplayPaletteSource = "mobile" | "custom";
type DisplayPaletteSettings = { source: DisplayPaletteSource; primary: string; accent: string };

function readDisplayPalette(theme: CyberTheme): DisplayPaletteSettings {
  const fallback: DisplayPaletteSettings = { source: "mobile", primary: theme.primary, accent: theme.accent };
  if (typeof window === "undefined") return fallback;
  try {
    const value = JSON.parse(window.localStorage.getItem(DISPLAY_PALETTE_STORAGE_KEY) || "null") as { source?: string; primary?: unknown; accent?: unknown } | null;
    if (!value) return fallback;
    // The old "website" option is intentionally retired; migrate it to mobile.
    const source: DisplayPaletteSource = value.source === "custom" ? "custom" : "mobile";
    const color = (input: unknown, defaultColor: string) => typeof input === "string" && /^#[\da-f]{6}$/i.test(input) ? input : defaultColor;
    return { source, primary: color(value.primary, theme.primary), accent: color(value.accent, theme.accent) };
  } catch {
    return fallback;
  }
}

function saveDisplayPalette(settings: DisplayPaletteSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISPLAY_PALETTE_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Keep the live choice usable if storage is unavailable.
  }
  window.dispatchEvent(new CustomEvent(DISPLAY_PALETTE_CHANGE_EVENT, { detail: settings }));
}

function timeLabel(value: string | null | undefined) {
  return value ?? "";
}
function imageUrls(value: string | null | undefined) {
  return extractChatImageUrls(value);
}
function messageText(message: Record<string, any> | null | undefined) {
  if (!message || typeof message !== "object") return "";
  return String(message.text ?? (imageUrls(message.attachmentsJson).length ? "ส่งรูปภาพ" : ""));
}
function profileAvatar(thread: Thread) { return thread.profilePictureUrl ? <img src={thread.profilePictureUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : (thread.customerName || "").slice(0, 1); }
function MobileInboxStockMovementTicker({ movements }: { movements: RecentStockMovement[] }) {
  const tickerMovements = movements.length ? [...movements, ...movements] : [];
  return (
    <div className="mobile-inbox-stock-ticker" aria-label="15 การเคลื่อนไหวสต๊อกล่าสุด">
      <span className="mobile-inbox-stock-ticker-label">LED DOT MATRIX · 15 รายการขยับสต๊อกล่าสุด · อัปเดตทุก 10 วิ</span>
      <div className="mobile-inbox-stock-ticker-track">
        {tickerMovements.length ? tickerMovements.map((movement, index) => {
          const indicator = getStockTickerIndicator(movement.stockAfter);
          const quantity = `${movement.eventType === "DEDUCT" ? "−" : "+"}${Math.abs(movement.quantityDelta)}`;
          return <span key={`${movement.id}-${index}`} className={`mobile-inbox-stock-item is-${indicator.level}`}>
            <b>{movement.label || movement.sku}</b>
            <em>{movement.eventType} {quantity} · {indicator.label}</em>
          </span>;
        }) : <span className="mobile-inbox-stock-item is-empty"><b>📡 ยังไม่มีรายการขยับสต๊อก</b><em>รอ DEDUCT / RESTORE ล่าสุด</em></span>}
      </div>
    </div>
  );
}
function isPhoneSearchTerm(value: string) {
  const compact = value.trim().replace(/[\s()-]/g, "");
  return /^(?:0\d{8,14}|\+?66\d{8,14})$/.test(compact);
}
function isTrackingSearchTerm(value: string) { return /^TH[A-Z0-9-]{6,40}$/i.test(value.trim()); }
function isParcelSearchTerm(value: string) {
  const term = value.trim();
  return isPhoneSearchTerm(term) || isTrackingSearchTerm(term) || term.length >= 2;
}
function phoneDigits(value: unknown) { return String(value ?? "").replace(/\D/g, ""); }
function parcelTracking(row: ParcelSearchRow | null | undefined) { return String(row?.tracking_number ?? "").trim(); }
function trackingIconState(thread: Thread) {
  const status = String(thread.facebook_tracking_status ?? thread.parcel_status_emoji ?? "").trim().toUpperCase();
  return status.includes("SENT") ? "sent" : "pending";
}
function hasChatOrder(thread: Thread) {
  return Number(thread.orderCount ?? thread.currentThreadTotalBills ?? 0) > 0
    || Boolean(String(thread.order_number_display ?? thread.order_number ?? "").trim())
    || Boolean((thread.orders as unknown[] | undefined)?.length)
    || thread.orderTodayActive === true
    || /สรุปรายการสั่งซื้อ/u.test(String(thread.preview ?? ""));
}
function MobileInboxThreadCard({ thread, currentInboxRow, selected, showOrderIcon, onOpen }: {
  thread: Thread;
  currentInboxRow?: MobileCurrentInboxRow;
  selected: boolean;
  showOrderIcon: boolean;
  onOpen: (thread: Thread) => void;
}) {
  const trackingThread = {
    ...thread,
    facebook_tracking_status: currentInboxRow?.facebook_tracking_status || thread.facebook_tracking_status,
    parcel_status_emoji: currentInboxRow?.parcel_status_emoji || thread.parcel_status_emoji,
  } as Thread;
  const trackingState = trackingIconState(trackingThread);
  const hasOrder = hasChatOrder(thread) || hasCurrentOrderNumber(currentInboxRow ?? {});
  const hasTracking = hasCurrentTrackingSignal(currentInboxRow ?? {})
    || Boolean(String(thread.tracking_number ?? "").trim() || String(thread.drakside_tracking_message ?? "").trim() || String(thread.facebook_tracking_message ?? "").trim());
  return <button type="button" onClick={() => onOpen(thread)} className={`mobile-inbox-thread ${selected ? "is-selected" : ""}`}>
    <span className="mobile-inbox-avatar">{profileAvatar(thread)}</span>
    <span className="mobile-inbox-thread-body">
      <span className="mobile-inbox-thread-top"><strong>{thread.customerName || ""}</strong><span className="mobile-inbox-thread-side"><time>{thread.message_time_display ?? ""}</time></span></span>
      <span className="mobile-inbox-thread-preview">{thread.preview || "ยังไม่มีข้อความ"}</span>
      <span className="mobile-inbox-thread-tags">
        <span className="mobile-inbox-thread-source"><span className="mobile-inbox-platform-badge" aria-label="Facebook"><Facebook /> FB</span><span className="mobile-inbox-thread-page-separator" aria-hidden="true">•</span><span className="mobile-inbox-thread-page-name">{thread.pageName || "ไม่ระบุเพจ"}</span></span>
        {showOrderIcon && hasOrder ? <b className="mobile-inbox-order-neon-badge mobile-inbox-order-room-icon" title="ห้องนี้มีออเดอร์" aria-label="มีออเดอร์"><ClipboardList /></b> : null}
        {hasTracking ? <b className={`mobile-inbox-tracking-neon-badge mobile-inbox-tracking-room-icon is-${trackingState}`} title={trackingState === "sent" ? "⚡ ส่งแล้ว · กดเข้าห้องเพื่อดูเลข" : "จ่อเลข · กดเข้าห้องเพื่อเตรียมส่ง"} aria-label={trackingState === "sent" ? "ส่งเลขแล้ว" : "มีเลขรอจ่อ"}>{trackingState === "sent" ? "⚡" : <PackageSearch />}</b> : null}
        {thread.tracking_ready ? <b className="mobile-inbox-tracking-neon-badge">เลขถูกต้องแล้ว</b> : null}
      </span>
    </span>
  </button>;
}
function displayValue(value: unknown) {
  const result = String(value ?? "").trim();
  return result;
}

function SearchOrderCard({ row, thread, copied, onCopy, onOpen }: { row: MobileCurrentInboxRow; thread?: Thread; copied: string; onCopy: (value: string) => void; onOpen: (thread: Thread, temporary?: boolean) => void }) {
  const room = thread ?? currentInboxFallbackThread(row);
  const orderNumber = displayValue(row.order_number_display ?? row.order_number ?? thread?.latestOrderNumber);
  const orderTime = displayValue(row.order_time_display ?? row.order_time ?? thread?.order_time_display);
  const page = displayValue(row.page_name ?? room?.pageName ?? thread?.pageName);
  const customer = displayValue(row.facebook_name ?? row.customer_name ?? room?.customerName ?? thread?.customerName);
  const phone = displayValue(row.phone ?? row.extracted_phone ?? row.phone_number ?? room?.customerPhone ?? room?.phone);
  const codValue = displayValue(row.cod_amount ?? row.cod_value ?? row.expected_cod ?? row.final_order_price);
  const product = displayValue(row.final_display_for_packer ?? row.for_packer_bb_display ?? row.for_packer_st_display ?? row.product_display_dynamic ?? row.product_display ?? row.product_name);
  const copyMessage = displayValue(row.telegram_message_web);
  const details = [
    orderTime ? `⏰ สั่งซื้อ: ${orderTime}` : "",
    [page && `🛒 ${page}`, orderNumber && `· ${orderNumber}`].filter(Boolean).join(" "),
    [customer && `👤 ${customer}`, phone && `· ${phone}`, codValue && `· 💰 ${codValue} บาท`].filter(Boolean).join(" "),
    product ? `· ${product}` : "",
  ].filter(Boolean);
  return <article className="mobile-inbox-search-card mobile-inbox-search-card--order" onClick={() => room && onOpen(room, !thread)} role={room ? "button" : undefined} tabIndex={room ? 0 : undefined} onKeyDown={event => { if (room && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); onOpen(room, !thread); } }}>
    {details.map((line, index) => <p key={`${orderNumber}-${index}`} className={index === details.length - 1 ? "mobile-inbox-search-card-product" : undefined}>{line}</p>)}
    {copyMessage ? <button type="button" className="mobile-inbox-search-card-copy" onClick={event => { event.stopPropagation(); onCopy(copyMessage); }} aria-label="คัดลอกข้อความ Telegram ของออเดอร์" title="คัดลอกข้อความ Telegram ของออเดอร์">{copied === copyMessage ? <Check /> : <Copy />}</button> : null}
  </article>;
}

function ParcelSearchCard({ row, thread, copied, onCopy, onOpen, trackingNumberOnly = false }: { row: ParcelSearchRow; thread?: Thread; copied: string; onCopy: (value: string) => void; onOpen: (thread: Thread, temporary?: boolean) => void; trackingNumberOnly?: boolean }) {
  const tracking = parcelTracking(row);
  const recipient = displayValue(row.recipient_name ?? row.consignee ?? row.facebook_name ?? thread?.customerName);
  const phone = displayValue(row.phone_number ?? row.phone ?? row.extracted_phone ?? thread?.customerPhone ?? thread?.phone);
  const page = displayValue(row.page_name ?? thread?.pageName);
  const orderNumber = displayValue(row.order_number_display ?? row.order_number ?? thread?.latestOrderNumber);
  const orderTime = displayValue(row.order_time_display ?? row.order_time ?? thread?.order_time_display);
  const pickup = displayValue(row.pickup_date ?? row.received_at ?? row.parcel_received_at ?? row.parcel_received_at_display);
  const cod = displayValue(row.cod_amount ?? row.cod_value ?? row.expected_cod ?? row.final_order_price);
  const product = displayValue(row.final_display_for_packer ?? row.for_packer_bb_display ?? row.for_packer_st_display ?? row.product_display_dynamic ?? row.product_display ?? row.product_name);
  const copyMessage = displayValue(row.drakside_tracking_message ?? row.facebook_tracking_message ?? thread?.drakside_tracking_message ?? thread?.facebook_tracking_message);
  const cardLines = trackingNumberOnly
    ? [`⚡ ${tracking || "ไม่พบเลขพัสดุ"}`]
    : [
      [page && `🛒 ${page}`, tracking && `· ⚡ ${tracking}`].filter(Boolean).join(" "),
      [recipient && `👤 ${recipient}`, phone && `· ${phone}`].filter(Boolean).join(" "),
      [cod && `💰 COD ${cod} บาท`, product && `· ${product}`].filter(Boolean).join(" "),
      [orderTime && `⏰ สั่ง ${orderTime}`, pickup && `· 📆 รับ ${pickup}`].filter(Boolean).join(" "),
    ].filter(Boolean);
  return <article className={`mobile-inbox-search-card mobile-inbox-search-card--parcel${trackingNumberOnly ? " is-tracking-only" : ""}`}>
    {cardLines.map((line, index) => <p key={`${tracking}-${index}`} className={index === 0 ? "mobile-inbox-search-card-primary" : undefined}>{line}</p>)}
    {copyMessage ? <button type="button" className="mobile-inbox-search-card-copy" onClick={event => { event.stopPropagation(); onCopy(copyMessage); }} aria-label="คัดลอกข้อความแจ้งลูกค้า" title="คัดลอกข้อความแจ้งลูกค้า">{copied === copyMessage ? <Check /> : <Copy />}</button> : null}
    {!trackingNumberOnly && thread ? <button type="button" className="mobile-inbox-search-card-open" onClick={() => onOpen(thread, false)}>เปิดห้องแชท</button> : null}
  </article>;
}

function isAppleMobileDevice() {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function BangkokInboxClock({ isFetching, onRefresh }: { isFetching: boolean; onRefresh: () => void }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  const time = now.toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  const date = now.toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return <button type="button" onClick={onRefresh} className={`mobile-inbox-clock-refresh${isFetching ? " is-fetching" : ""}`} aria-busy={isFetching} aria-label={`เวลาไทย ${time} ${date} · รีเฟรชรายการแชท`}>
    <span className="mobile-inbox-clock" role="timer"><strong>{time}</strong></span>
    <time className="mobile-inbox-clock-date" dateTime={now.toISOString()}>{date}</time>
  </button>;
}

type MobileInboxHeroHeaderProps = {
  isFetching: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  unreadCount: number;
  notificationLabel: string;
  onToggleNotifications: () => void;
  appUpdateReady: boolean;
  appUpdateBusy: boolean;
  appInstalled: boolean;
  onUpdate: () => void;
  onInstall: () => void;
  theme: CyberTheme;
};

function MobileInboxHeroHeader({ isFetching, isRefreshing, onRefresh, unreadCount, notificationLabel, onToggleNotifications, appUpdateReady, appUpdateBusy, appInstalled, onUpdate, onInstall, theme }: MobileInboxHeroHeaderProps) {
  const [ledMode, setLedMode] = useState(readOrderControlLedMode);
  const [displayPalette, setDisplayPalette] = useState(() => readDisplayPalette(readCyberTheme()));

  useEffect(() => {
    const syncDisplayMode = (event: StorageEvent) => {
      if (event.key === null || event.key === ORDER_CONTROL_LED_MODE_STORAGE_KEY) setLedMode(readOrderControlLedMode());
    };
    window.addEventListener("storage", syncDisplayMode);
    return () => window.removeEventListener("storage", syncDisplayMode);
  }, []);

  useEffect(() => {
    const syncDisplayPalette = (event: Event) => {
      const detail = (event as CustomEvent<DisplayPaletteSettings>).detail;
      setDisplayPalette(detail ?? readDisplayPalette(readCyberTheme()));
    };
    const syncStoredPalette = (event: StorageEvent) => {
      if (event.key === null || event.key === DISPLAY_PALETTE_STORAGE_KEY) setDisplayPalette(readDisplayPalette(readCyberTheme()));
    };
    window.addEventListener(DISPLAY_PALETTE_CHANGE_EVENT, syncDisplayPalette);
    window.addEventListener("storage", syncStoredPalette);
    return () => {
      window.removeEventListener(DISPLAY_PALETTE_CHANGE_EVENT, syncDisplayPalette);
      window.removeEventListener("storage", syncStoredPalette);
    };
  }, []);

  return <div className="mobile-inbox-header-scope order-control-room">
    <header className="mobile-inbox-header mobile-inbox-hero-banner order-led-banner" data-led-mode={ledMode} data-led-palette-source={displayPalette.source} style={{ "--led-primary": displayPalette.source === "custom" ? displayPalette.primary : theme.primary, "--led-accent": displayPalette.source === "custom" ? displayPalette.accent : theme.accent } as React.CSSProperties}>
      {isRefreshing ? <span className="mobile-inbox-refresh-beam" aria-hidden="true" /> : null}
      <div className="mobile-inbox-hero-copy relative z-10">
        <span className="mobile-inbox-brand-mark" aria-hidden="true"><BBNeonCircuitLogo /></span>
        <p className="mobile-inbox-kicker">BB STORE</p>
        <BangkokInboxClock isFetching={isFetching} onRefresh={onRefresh} />
      </div>
      <div className="mobile-inbox-header-actions relative z-10">
        {appUpdateReady || appUpdateBusy ? <button type="button" aria-label={appUpdateBusy ? "กำลังอัปเดตแอป BB STORE Inbox" : "อัปเดตแอป BB STORE Inbox"} title={appUpdateBusy ? "กำลังอัปเดต" : "มีเวอร์ชันใหม่ · กดเพื่ออัปเดต"} disabled={appUpdateBusy} onClick={onUpdate} className="mobile-inbox-install-button mobile-inbox-update-button">{appUpdateBusy ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}<span>{appUpdateBusy ? "กำลังอัปเดต" : "อัปเดต"}</span></button> : !appInstalled ? <button type="button" aria-label="ติดตั้งแอป BB STORE Inbox" onClick={onInstall} className="mobile-inbox-install-button mobile-inbox-download-button"><Download /><span>{isAppleMobileDevice() ? "เพิ่มหน้าจอหลัก" : "ติดตั้งแอป"}</span></button> : null}
        <button type="button" aria-label={notificationLabel} className="mobile-inbox-bell-button" onClick={onToggleNotifications}><Bell /><span>{unreadCount}</span></button>
      </div>
      <div className="order-led-scene" aria-hidden="true" />
      <div className="order-led-vignette" aria-hidden="true" />
    </header>
  </div>;
}

function MobileInboxRoomLoader() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setProgress(previous => previous >= 90 ? previous : Math.min(90, previous + (previous < 50 ? 15 : 5)));
    }, 150);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="mobile-inbox-room-loader">
    <ProgressCapsule active label="กำลังโหลดข้อความในห้อง" percent={progress} className="mobile-inbox-room-progress" />
    <span>กำลังเชื่อมต่อบทสนทนา · ข้อความจะปรากฏเมื่อพร้อม</span>
  </div>;
}

function ArcReactorGauge({ isLoading, theme }: { isLoading: boolean; theme: CyberTheme }) {
  return <HyperWarpSync isLoading={isLoading} theme={theme} />;
}

function MobileInboxDisplayPaletteControl({ palette, onChange }: { palette: DisplayPaletteSettings; onChange: (patch: Partial<DisplayPaletteSettings>) => void }) {
  const options: Array<{ source: DisplayPaletteSource; label: string }> = [
    { source: "mobile", label: "ธีมมือถือ" },
    { source: "custom", label: "ปรับเอง" },
  ];
  return <div className="mobile-inbox-display-palette">
    <div className="mobile-inbox-display-palette-heading"><strong>สีฉาก DISPLAY</strong><small>ซิงก์สีตามธีมมือถือ หรือกำหนดเอง</small></div>
    <div className="mobile-inbox-display-palette-options" role="group" aria-label="แหล่งสีฉาก DISPLAY">
      {options.map(option => <button key={option.source} type="button" aria-pressed={palette.source === option.source} onClick={() => onChange({ source: option.source })}>{option.label}</button>)}
    </div>
    {palette.source === "custom" ? <div className="mobile-inbox-display-palette-colors">
      <label>สีหลัก<input aria-label="สีหลักของฉาก DISPLAY" type="color" value={palette.primary} onChange={event => onChange({ primary: event.target.value })} /></label>
      <label>สีรอง<input aria-label="สีรองของฉาก DISPLAY" type="color" value={palette.accent} onChange={event => onChange({ accent: event.target.value })} /></label>
    </div> : null}
  </div>;
}

export default function MobileInbox() {
  const [, setLocation] = useLocation();
  const { themes: globalThemes } = useGlobalThemeRuntime();
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  // Authoritative rows for All/Unread. The legacy working set below may be enriched
  // for other tabs, but must never determine main-room cards or their order.
  const [chatHubSnapshotRows, setChatHubSnapshotRows] = useState<ChatHubRow[]>([]);
  const chatHubSnapshotRowsRef = useRef<ChatHubRow[]>([]);
  const commitChatHubSnapshotRows = useCallback((incoming: ChatHubRow[]) => {
    const next = mergeChatHubRows(chatHubSnapshotRowsRef.current, incoming, CHAT_HUB_MAX_ROOM_COUNT);
    chatHubSnapshotRowsRef.current = next;
    setChatHubSnapshotRows(next);
    return next;
  }, []);
  const [chatHubRows, setChatHubRows] = useState<ChatHubRow[]>([]);
  const chatHubRowsRef = useRef<ChatHubRow[]>([]);
  const commitChatHubRows = useCallback((update: (current: ChatHubRow[]) => ChatHubRow[]) => {
    const next = update(chatHubRowsRef.current);
    chatHubRowsRef.current = next;
    setChatHubRows(next);
  }, []);
  const [visibleThreadCount, setVisibleThreadCount] = useState(CHAT_HUB_INITIAL_ROOM_COUNT);
  const [chatStatusLine, setChatStatusLine] = useState("อัตโนมัติ: รอรีเฟรช 50 ห้อง / 9 วินาที");
  const chatHubFetchInFlightRef = useRef(false);
  const chatHubStageCursorRef = useRef<string | null>(null);
  const chatHubStageLoadedRef = useRef(CHAT_HUB_INITIAL_ROOM_COUNT);
  const chatHubStageStartedRef = useRef(false);
  const chatHubStageTimerRef = useRef<number | null>(null);
  const inFlightRooms = useRef(new Set<string>());
  const queuedRooms = useRef(new Set<string>());
  const lastRefreshAt = useRef(new Map<string, number>());
  const chatActivityCursorsRef = useRef<{ afterCustomerRowId: string | null; afterPageRowId: string | null } | null>(null);
  const pendingRoomHydrationRef = useRef(new Map<string, number>());
  const autoHydratedRoomsRef = useRef(new Set<string>());
  const [loadingMoreThreads, setLoadingMoreThreads] = useState(false);
  const loadingMoreThreadsRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(() => typeof window === "undefined" ? null : localStorage.getItem(SELECTED_ROOM_KEY));
  const [notificationRoom, setNotificationRoom] = useState<Thread | null>(null);
  const [timelineScrollRequest, setTimelineScrollRequest] = useState(0);
  const [pageFilter, setPageFilter] = useState("all");
  const [platform, setPlatform] = useState<"facebook" | "line">(() => {
    if (typeof window === "undefined") return "facebook";
    return new URLSearchParams(window.location.search).get("platform") === "line" ? "line" : "facebook";
  });
  const [filter, setFilter] = useState<"all" | "order" | "tracking" | "unread">("all");
  const [openRoom, setOpenRoom] = useState(false);
  const [roomSearchOpen, setRoomSearchOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const replyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const roomSearchInputRef = useRef<HTMLInputElement>(null);
  const [replyImages, setReplyImages] = useState<Array<{ url: string; sendUrl: string; name: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [notice, setNotice] = useState("");
  const [copiedParcelTracking, setCopiedParcelTracking] = useState("");
  const [copiedTrackingMessage, setCopiedTrackingMessage] = useState("");
  const [copiedMessageId, setCopiedMessageId] = useState("");
  const [optimisticMessages, setOptimisticMessages] = useState<any[]>([]);
  const [sentByMessageId, setSentByMessageId] = useState<Record<string, string>>({});
  const [olderMessages, setOlderMessages] = useState<any[]>([]);
  const olderHistoryCursorRef = useRef<{ roomKey: string; customer: string; page: string } | null>(null);
  const olderHistoryInFlightRef = useRef(false);
  const selectedHistoryRoomKeyRef = useRef("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [customPanel, setCustomPanel] = useState<"theme" | "frame" | "sound" | "stock" | null>(null);
  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("open") === "menu") {
      setDrawerOpen(true);
    }
  }, []);
  const [cyberTheme, setCyberTheme] = useState<CyberTheme>(() => readCyberTheme());
  const [displayPalette, setDisplayPalette] = useState<DisplayPaletteSettings>(() => readDisplayPalette(cyberTheme));
  const [themeOptions, setThemeOptions] = useState<CyberTheme[]>(CYBER_THEME_PRESETS);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [appUpdateReady, setAppUpdateReady] = useState(false);
  const [appUpdateBusy, setAppUpdateBusy] = useState(false);
  const [appInstalled, setAppInstalled] = useState(() => typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)));
  const updateRequestedRef = useRef(false);
  const appVersionRef = useRef("");
  const pendingAppVersionRef = useRef("");
  const [cyberFrame, setCyberFrame] = useState(() => readCyberFrame());
  const [cyberFrameRooms, setCyberFrameRooms] = useState(() => readCyberFrameRooms());
  const [frameOptions, setFrameOptions] = useState<Array<{ id: string; name: string }>>(CYBER_FRAME_OPTIONS.map(option => ({ id: option.id, name: option.name })));
  const [soundOptions, setSoundOptions] = useState<Array<{ key: string; name: string; volume: number; eventType: string }>>([]);
  const [orderPageSounds, setOrderPageSounds] = useState<Record<string, string>>(() => readInboxOrderPageSounds());
  const [selectedSoundKey, setSelectedSoundKey] = useState(() => { try { return typeof window === "undefined" ? "" : JSON.parse(window.localStorage.getItem("nightops-chat-sound-v1") || "{}").soundKey || ""; } catch { return ""; } });
  const [framePickerOpen, setFramePickerOpen] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [recentStockMovements, setRecentStockMovements] = useState<RecentStockMovement[]>([]);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationTab, setNotificationTab] = useState<"message" | "order">("message");
  const [notificationSoundEnabled, setNotificationSoundEnabled] = useState(() => isChatNotificationSoundEnabled());
  const [chatNotificationItems, setChatNotificationItems] = useState<ChatNotification[]>([]);
  const [manualRefreshActive, setManualRefreshActive] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryText, setSummaryText] = useState("");
  const [summaryProduct, setSummaryProduct] = useState("");
  const [orderSummary, setOrderSummary] = useState<{ orderNumber: string; customerName: string; phone: string; address: string; product: string; cod: string; copyText: string } | null>(null);
  const [orderDeckOpen, setOrderDeckOpen] = useState(false);
  const [selectedOrderMessage, setSelectedOrderMessage] = useState<{ id: string; threadKey: string; text: string } | null>(null);
  const [deckImageProducts, setDeckImageProducts] = useState<Array<{ product: string; terms: string[]; imageUrls: string[]; featured: boolean }>>([]);
  const [productDockVisible, setProductDockVisible] = useState(false);
  const [productDockCollapsed, setProductDockCollapsed] = useState(false);
  const [productImagesRequest, setProductImagesRequest] = useState<{ id: number; product: string } | null>(null);
  const [loadingProduct, setLoadingProduct] = useState<string | null>(null);
  const isPhoneSearch = isPhoneSearchTerm(search);
  const productImagesRequestIdRef = useRef(0);
  const orderDeckDialogRef = useRef<HTMLDivElement>(null);
  const orderDeckFocusReturnRef = useRef<HTMLElement | null>(null);
  const manualRefreshRequestIdRef = useRef(0);
  useLayoutEffect(() => {
    const field = replyTextareaRef.current;
    if (!field) return;
    const maxHeight = 10 * 24 + 16;
    field.style.height = "auto";
    const contentHeight = field.scrollHeight;
    field.style.height = `${Math.min(maxHeight, Math.max(38, contentHeight))}px`;
    field.style.overflowY = contentHeight > maxHeight ? "auto" : "hidden";
  }, [replyText]);
  useEffect(() => {
    if (!orderDeckOpen) return;
    const previousOverflow = document.body.style.overflow;
    const dialog = orderDeckDialogRef.current;
    if (!dialog) return;
    document.body.style.overflow = "hidden";
    const focusableSelector = "button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),select:not([disabled]),iframe,[tabindex]:not([tabindex='-1'])";
    const getFocusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
    const focusFirst = () => (getFocusable()[0] ?? dialog).focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setOrderDeckOpen(false); return; }
      if (event.key !== "Tab") return;
      const focusable = getFocusable();
      if (!focusable.length) { event.preventDefault(); dialog.focus(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (active === last || !dialog.contains(active))) { event.preventDefault(); first.focus(); }
    };
    focusFirst();
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown, true);
      const focusReturn = orderDeckFocusReturnRef.current;
      if (focusReturn?.isConnected) focusReturn.focus();
      orderDeckFocusReturnRef.current = null;
    };
  }, [orderDeckOpen]);
  const fileRef = useRef<HTMLInputElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const stickTimelineToBottomRef = useRef(true);
  const previousTimelineLengthRef = useRef(0);
  const menuTouchStartXRef = useRef<number | null>(null);
  const roomHistoryRef = useRef(false);
  useEffect(() => {
    const sync = () => {
      const state = readChatNotificationState();
      setChatUnreadCount(countUnreadChatMessages(state));
      setChatNotificationItems(state.pending);
    };
    sync();
    window.addEventListener(CHAT_NOTIFICATION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(CHAT_NOTIFICATION_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  useEffect(() => {
    const refreshTheme = (event: StorageEvent) => { if (event.key === CYBER_THEME_KEY || event.key === null) setCyberTheme(readCyberTheme()); };
    window.addEventListener("storage", refreshTheme);
    return () => window.removeEventListener("storage", refreshTheme);
  }, []);
  useEffect(() => { if (globalThemes.length) setThemeOptions(globalThemes); }, [globalThemes]);
  useEffect(() => {
    const refreshFrames = () => { setCyberFrame(readCyberFrame()); setCyberFrameRooms(readCyberFrameRooms()); };
    window.addEventListener("storage", refreshFrames);
    window.addEventListener(CYBER_FRAME_EVENT, refreshFrames);
    return () => { window.removeEventListener("storage", refreshFrames); window.removeEventListener(CYBER_FRAME_EVENT, refreshFrames); };
  }, []);
  useEffect(() => {
    let cancelled = false;
    const loadFrames = async () => {
      const api = getSupabase("vault");
      if (!api) return;
      const result = await api.from("app_chat_frames").select("frame_key,name,is_enabled,sort_order").eq("is_enabled", true).order("sort_order", { ascending: true });
      if (cancelled || result.error || !Array.isArray(result.data) || !result.data.length) return;
      const databaseFrames = result.data.map(row => { const raw = String(row.frame_key ?? "").trim().toLowerCase(); const match = raw.match(/^f(\d+)$/); return { id: match ? `f${match[1].padStart(2, "0")}` : raw, name: String(row.name ?? raw) }; }).filter(option => option.id);
      const databaseKeys = new Set(databaseFrames.map(option => option.id));
      const missingFrames = CYBER_FRAME_OPTIONS.filter(option => !databaseKeys.has(option.id)).map(option => ({ frame_key: option.id, name: option.name, description: option.description, base_frame_key: option.id, is_enabled: true, sort_order: option.number }));
      if (missingFrames.length) await api.from("app_chat_frames").upsert(missingFrames, { onConflict: "frame_key" });
      const merged = new Map<string, { id: string; name: string }>(databaseFrames.map(option => [option.id, option]));
      missingFrames.forEach(option => merged.set(option.frame_key, { id: option.frame_key, name: option.name }));
      setFrameOptions(Array.from(merged.values()));
    };
    void loadFrames();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    let cancelled = false;
    const loadSounds = async () => {
      const api = getSupabase("vault");
      if (!api) return;
      const result = await api.from("app_sounds").select("sound_key,name,volume,is_enabled,event_type").eq("is_enabled", true).order("sort_order", { ascending: true });
      if (cancelled || result.error || !Array.isArray(result.data)) return;
      setSoundOptions(result.data.map(row => ({ key: String(row.sound_key ?? ""), name: String(row.name ?? row.sound_key ?? "เสียงแจ้งเตือน"), volume: Number(row.volume) || 0.35, eventType: String(row.event_type ?? "custom") })).filter(row => row.key));
    };
    void loadSounds();
    return () => { cancelled = true; };
  }, []);
  useLayoutEffect(() => {
    const captureInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
      setInstallGuideOpen(false);
    };
    const markInstalled = () => { setAppInstalled(true); setInstallPrompt(null); setInstallGuideOpen(false); };
    window.addEventListener("beforeinstallprompt", captureInstall);
    window.addEventListener("appinstalled", markInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", captureInstall);
      window.removeEventListener("appinstalled", markInstalled);
    };
  }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const serviceWorker = navigator.serviceWorker;
    const hadController = Boolean(serviceWorker.controller);
    const registrationPromise = serviceWorker.register("/sw.js", { scope: "/" });
    const refreshAfterUpdate = () => { if (hadController && updateRequestedRef.current) window.location.reload(); };
    const watchRegistration = (registration: ServiceWorkerRegistration) => {
      const markReady = () => { if (registration.waiting && (hadController || serviceWorker.controller)) setAppUpdateReady(true); };
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        installing?.addEventListener("statechange", () => {
          if (installing.state === "installed") markReady();
        });
      });
      markReady();
      window.setTimeout(markReady, 250);
    };
    serviceWorker.addEventListener("controllerchange", refreshAfterUpdate);
    void registrationPromise.then(async registration => {
      watchRegistration(registration);
      await registration.update();
      watchRegistration(registration);
    }).catch(() => undefined);
    return () => serviceWorker.removeEventListener("controllerchange", refreshAfterUpdate);
  }, []);
  useEffect(() => {
    let cancelled = false;
    const checkDeployment = async () => {
      try {
        const response = await fetch(`/api/app-version?ts=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json() as { version?: string };
        const version = String(payload.version ?? "").trim();
        if (cancelled || !version) return;
        appVersionRef.current = version;
        const stored = window.localStorage.getItem("bb-app-deploy-version-v1");
        if (!stored) {
          window.localStorage.setItem("bb-app-deploy-version-v1", version);
        } else if (stored !== version) {
          pendingAppVersionRef.current = version;
          setAppUpdateReady(true);
        }
      } catch {
        // A version check must never block the inbox.
      }
    };
    void checkDeployment();
    const interval = window.setInterval(() => void checkDeployment(), 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void checkDeployment(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { cancelled = true; window.clearInterval(interval); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  useEffect(() => {
    const handlePopState = () => {
      if (!roomHistoryRef.current) return;
      roomHistoryRef.current = false;
      setOpenRoom(false);
      setNotificationRoom(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);
  const chatConfiguredQuery = trpc.chat.configured.useQuery(undefined, { staleTime: 60_000, retry: false });
  const hasConfig = Boolean(chatConfiguredQuery.data?.configured);
  const trpcUtils = trpc.useUtils();
  const threadsQuery = trpc.chat.threadsPage.useQuery({ surface: "mobile", limit: CHAT_HUB_INITIAL_ROOM_COUNT }, { enabled: hasConfig && platform === "facebook", staleTime: 2_000, refetchInterval: false, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: false });
  const currentInboxQuery = trpc.chat.currentInbox.useQuery(undefined, { enabled: hasConfig && platform === "facebook", staleTime: 10_000, refetchInterval: 15_000, refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: false });
  const eclipseOrderQuery = trpc.orders.mobileEclipseInbox.useQuery(undefined, { enabled: hasConfig && platform === "facebook", staleTime: 10_000, refetchInterval: 30_000, refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnReconnect: true, retry: false });
  const baseChatRows = chatHubRows;
  useEffect(() => {
    const rows = threadsQuery.data?.rows as ChatHubRow[] | undefined;
    if (!rows?.length) return;
    const canonicalRows = rows.filter(isCanonicalChatHubRow);
    if (canonicalRows.length) commitChatHubSnapshotRows(canonicalRows);
    if (!chatHubStageStartedRef.current) chatHubStageLoadedRef.current = chatHubSnapshotRowsRef.current.length;
    commitChatHubRows(current => mergeChatHubRows(current, rows, CHAT_HUB_MAX_ROOM_COUNT));
    setVisibleThreadCount(current => Math.max(CHAT_HUB_INITIAL_ROOM_COUNT, Math.min(CHAT_HUB_MAX_ROOM_COUNT, current)));
    if (!chatHubStageStartedRef.current) {
      const oldest = rows[rows.length - 1];
      chatHubStageCursorRef.current = oldest ? String(oldest.occurred_at ?? "").trim() || null : null;
    }
    setChatStatusLine(`เริ่มต้น: ขอ ${CHAT_HUB_INITIAL_ROOM_COUNT} · รับ ${rows.length} รายการ`);
  }, [threadsQuery.data?.rows, commitChatHubRows, commitChatHubSnapshotRows]);
  const threads = useMemo(() => mapChatRowsToThreads(baseChatRows), [baseChatRows]);
  const chatHubThreads = useMemo(() => mapChatRowsToThreads(chatHubSnapshotRows), [chatHubSnapshotRows]);
  const filteredSourceThreads = filter === "all" || filter === "unread" ? chatHubThreads : [];
  const nextChatOffsetForMore = null;
  const [debouncedParcelSearch, setDebouncedParcelSearch] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedParcelSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const isParcelSearch = isParcelSearchTerm(debouncedParcelSearch);
  const parcelSearchQuery = trpc.parcels.mobileSearch.useQuery({ term: debouncedParcelSearch }, { enabled: hasConfig && platform === "facebook" && isParcelSearch, staleTime: 10_000, refetchOnWindowFocus: false, retry: false });
  const lineConversationsQuery = trpc.line.conversations.useQuery({ surface: "mobile" }, { enabled: hasConfig && platform === "line", staleTime: 60_000, refetchInterval: false, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: false });
  const pollNotificationsMutation = trpc.chat.pollNotifications.useMutation();
  const pollNotifications = pollNotificationsMutation.mutateAsync;
  const refreshRoomOnce = useCallback(async (pageId: string, threadId: string): Promise<ChatHubRow[]> => {
    const roomKey = `${pageId}:${threadId}`;
    if (!pageId || !threadId) return [];
    if (inFlightRooms.current.has(roomKey)) { queuedRooms.current.add(roomKey); return []; }
    const previous = lastRefreshAt.current.get(roomKey) ?? 0;
    if (Date.now() - previous < 1_200) { queuedRooms.current.add(roomKey); return []; }
    inFlightRooms.current.add(roomKey);
    lastRefreshAt.current.set(roomKey, Date.now());
    try {
      const rows = await trpcUtils.chat.messages.fetch({ pageId, threadId, surface: "mobile" });
      const latest = [...(rows as ChatHubRow[])].sort((a, b) => chatHubRowTime(b) - chatHubRowTime(a))[0];
      if (latest) {
        commitChatHubRows(current => mergeChatHubRows(current, [latest], CHAT_HUB_MAX_ROOM_COUNT));
        setVisibleThreadCount(current => Math.max(current, Math.min(CHAT_HUB_MAX_ROOM_COUNT, chatHubRowsRef.current.length)));
      } else {
        const snapshot = await trpcUtils.chat.roomSnapshot.fetch({ pageId, threadId });
        if (snapshot) {
          commitChatHubRows(current => mergeChatHubRows(current, [snapshot as ChatHubRow], CHAT_HUB_MAX_ROOM_COUNT));
          setVisibleThreadCount(current => Math.max(current, Math.min(CHAT_HUB_MAX_ROOM_COUNT, chatHubRowsRef.current.length)));
          trpcUtils.chat.messages.setData({ pageId, threadId, surface: "mobile" }, old => mergeChatHistoryRows(old as ChatHubRow[] | undefined, rows as ChatHubRow[], 300, roomKey));
          return [snapshot as ChatHubRow];
        }
      }
      trpcUtils.chat.messages.setData({ pageId, threadId, surface: "mobile" }, old => mergeChatHistoryRows(old as ChatHubRow[] | undefined, rows as ChatHubRow[], 300, roomKey));
      return rows as ChatHubRow[];
    } catch (error) {
      console.warn("[mobile-inbox] room refresh failed", { roomKey, error });
      return [];
    } finally {
      inFlightRooms.current.delete(roomKey);
      if (queuedRooms.current.delete(roomKey)) {
        window.setTimeout(() => void refreshRoomOnce(pageId, threadId), 1_200);
      }
    }
  }, [trpcUtils, commitChatHubRows]);
  useEffect(() => {
    const rows = chatHubRows;
    if (!rows?.length || !hasConfig || platform !== "facebook") return;
    const rooms = rows
      .map(row => ({ pageId: String(row.page_id ?? "").trim(), threadId: String(row.thread_id ?? "").trim() }))
      .filter(room => room.pageId && room.threadId)
      .filter(room => !autoHydratedRoomsRef.current.has(`${room.pageId}:${room.threadId}`))
      .slice(0, CHAT_HUB_STAGE_BATCH_SIZE);
    if (!rooms.length) {
      setChatStatusLine("ประวัติ: ไม่มีห้องที่รออ่านเพิ่ม");
      return;
    }
    let cancelled = false;
    const hydrate = async () => {
      let attempted = 0;
      setChatStatusLine(`ประวัติ: กำลังอ่าน ${rooms.length} ห้อง`);
      for (const room of rooms) {
        if (cancelled) return;
        const roomKey = `${room.pageId}:${room.threadId}`;
        autoHydratedRoomsRef.current.add(roomKey);
        await refreshRoomOnce(room.pageId, room.threadId);
        attempted += 1;
        if (!cancelled) setChatStatusLine(`ประวัติ: อ่านแล้ว ${attempted}/${rooms.length} ห้อง`);
      }
      if (!cancelled) setChatStatusLine(`ประวัติจบรอบ · ${attempted}/${rooms.length} ห้อง`);
    };
    void hydrate();
    return () => { cancelled = true; };
  }, [chatHubRows, hasConfig, platform, refreshRoomOnce]);
  useEffect(() => {
    if (!hasConfig) return;
    let cancelled = false;
    let timer: number | null = null;
    let consecutiveFailures = 0;
    const poll = async () => {
      try {
        const current = readChatNotificationState();
        const businessDay = getChatNotificationBusinessDay();
        const includeOrderBaseline = current.orderBaselineBusinessDay !== businessDay;
        const response = await pollNotifications({ afterRowId: current.cursorRowId, includeOrderBaseline });
        if (cancelled) return;
        const cursorWasReset = "cursorReset" in response && response.cursorReset === true;
        const reconciliationState = cursorWasReset ? {
          ...current,
          initialized: true,
          cursorRowId: "0",
          seenMessageKeys: [],
          pending: [],
          businessDay,
        } : current;
        const pageNameById = new Map(chatHubRowsRef.current
          .map(row => [String(row.page_id ?? "").trim(), String(row.page_name ?? "").trim()] as const)
          .filter(([pageId, pageName]) => pageId && pageName));
        const notificationRows = (response.rows as Array<Record<string, unknown>>).map(row => {
          const pageId = String(row.page_id ?? "").trim();
          return { ...row, page_name: String(row.page_name ?? "").trim() || pageNameById.get(pageId) || pageId || "ไม่ระบุเพจ" };
        });
        const result = reconcileChatNotificationRows(reconciliationState, notificationRows, Date.now(), response.cursorRowId);
        const nextState = {
          ...result.state,
          orderBaselineBusinessDay: response.orderBaselineIncluded ? businessDay : reconciliationState.orderBaselineBusinessDay,
        };
        writeChatNotificationState(nextState);
        setChatNotificationItems(nextState.pending);
        const changedForPage = pageFilter === "all" ? result.changed : result.changed.filter(item => item.pageId === pageFilter);
        if (changedForPage.length) {
          const orderAlert = changedForPage.find(item => item.kind === "order");
          if (orderAlert) playInboxOrderNotificationSound(orderAlert.pageId);
          else playChatNotificationSound();
          void showChatNotifications(changedForPage);
        }
        const rooms = new Map(result.changed.map(item => [item.threadKey, item]));
        for (const item of rooms.values()) {
          // Keep the alert preview confined to the legacy enrichment set. All/Unread
          // render only CHAT_HUB snapshot rows and cannot be moved by this event.
          commitChatHubRows(current => promoteChatHubRoomSnapshot(current, {
            page_id: item.pageId,
            thread_id: item.threadId,
            occurred_at: new Date(item.updatedAt).toISOString(),
            preview: item.message,
            page_name: item.pageName,
            facebook_name: item.customerName,
            source_table: "inbox_alerts",
          }, CHAT_HUB_MAX_ROOM_COUNT) as ChatHubRow[]);
          void refreshRoomOnce(item.pageId, item.threadId);
        }
        consecutiveFailures = 0;
      } catch {
        consecutiveFailures = Math.min(consecutiveFailures + 1, 4);
      } finally {
        if (!cancelled) {
          const delay = consecutiveFailures === 0 ? 8_000 : Math.min(60_000, 15_000 * 2 ** (consecutiveFailures - 1));
          timer = window.setTimeout(() => { void poll(); }, delay);
        }
      }
    };
    void poll();
    return () => { cancelled = true; if (timer !== null) window.clearTimeout(timer); };
  }, [hasConfig, pageFilter, pollNotifications, refreshRoomOnce, commitChatHubRows]);
  useEffect(() => {
    if (!hasConfig || platform !== "facebook") return;
    let cancelled = false;
    let inFlight = false;
    let timer: number | null = null;
    let consecutiveFailures = 0;
    const schedule = (delay: number) => {
      if (!cancelled) timer = window.setTimeout(() => { void poll(); }, delay);
    };
    const poll = async () => {
      if (cancelled || inFlight) return;
      if (document.visibilityState !== "visible") {
        schedule(8_000);
        return;
      }
      inFlight = true;
      try {
        const previousCursors = chatActivityCursorsRef.current;
        const response = await trpcUtils.chat.recentActivity.fetch(previousCursors ?? {
          afterCustomerRowId: null,
          afterPageRowId: null,
        });
        if (cancelled) return;
        chatActivityCursorsRef.current = response.cursors;
        if (previousCursors && response.rows.length) {
          const latestByRoom = new Map<string, Record<string, unknown>>();
          for (const row of response.rows as Array<Record<string, unknown>>) {
            const pageId = String(row.page_id ?? "").trim();
            const threadId = String(row.thread_id ?? "").trim();
            if (!pageId || !threadId) continue;
            const key = `${pageId}:${threadId}`;
            const previous = latestByRoom.get(key);
            if (!previous || chatHubRowTime(row) >= chatHubRowTime(previous)) latestByRoom.set(key, row);
          }
          const snapshots: Array<Record<string, unknown>> = Array.from(latestByRoom.values()).map((row): Record<string, unknown> => {
            const sourceTable = String(row._source_table ?? row.source_table ?? "chat");
            const messageId = String(row.message_row_id ?? row.message_id ?? row.dedupe_key ?? "");
            const occurredAt = row.occurred_at ?? row.time ?? null;
            const sourceText = sourceTable === "Pg_Chat⭐BINARY_xXx_STAR"
              ? row.page_message_text
              : sourceTable === "Cust_Chat⭐BINARY_xXx_STAR" ? row.customer_message_text : undefined;
            const attachmentPresent = row.has_attachment === true || row.has_attachment === "true"
              || [row.attachment_url, row.attachment_urls, row.attachments_raw, row.sticker_url].some(value => {
                if (Array.isArray(value)) return value.length > 0;
                if (typeof value === "string") return Boolean(value.trim() && value.trim() !== "[]");
                return Boolean(value);
              });
            const preview = typeof sourceText === "string" && sourceText.trim()
              ? sourceText
              : attachmentPresent ? "[ไฟล์แนบ]" : sourceText;
            return {
              ...row,
              source_table: CHAT_HUB_SOURCE,
              _source_table: sourceTable,
              preview,
              __activityOccurredAt: occurredAt,
              __activitySignature: `${sourceTable}:${messageId}`,
            };
          });
          if (snapshots.length) {
            commitChatHubSnapshotRows(snapshots);
            for (const row of snapshots) {
              void trpcUtils.chat.messages.invalidate({
                pageId: String(row.page_id ?? "").trim(),
                threadId: String(row.thread_id ?? "").trim(),
                surface: "mobile",
              });
            }
          }
        }
        consecutiveFailures = 0;
      } catch {
        consecutiveFailures = Math.min(consecutiveFailures + 1, 4);
      } finally {
        inFlight = false;
        if (!cancelled) {
          const delay = consecutiveFailures === 0 ? 2_000 : Math.min(30_000, 2_000 * 2 ** consecutiveFailures);
          schedule(delay);
        }
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (timer !== null) window.clearTimeout(timer);
        void poll();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    void poll();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [hasConfig, platform, trpcUtils, commitChatHubSnapshotRows]);
  useEffect(() => {
    if (!hasConfig || platform !== "facebook" || chatNotificationItems.length === 0) return;
    let cancelled = false;
    const existingRoomKeys = new Set(mapChatRowsToThreads(chatHubRowsRef.current).map(thread => thread.key));
    const candidates = getPendingChatNotificationRooms(chatNotificationItems, existingRoomKeys, pendingRoomHydrationRef.current, 20);
    const hydrate = async () => {
      for (const item of candidates) {
        if (cancelled) return;
        pendingRoomHydrationRef.current.set(item.threadKey, item.updatedAt);
        try {
          await refreshRoomOnce(item.pageId, item.threadId);
        } catch {
          // The alert card still carries the detail; opening it can retry the exact room later.
        }
      }
    };
    void hydrate();
    return () => { cancelled = true; };
  }, [chatNotificationItems, chatHubRows, hasConfig, platform, refreshRoomOnce]);
  // ROOM 02 ไม่อ่าน HERMES เพื่อทำตัวนับออเดอร์; ลดการอ่านข้าม Room และ polling ซ้ำ
  useEffect(() => {
    let cancelled = false;
    const loadRecentStockMovements = async () => {
      try {
        const movements = await readRecentStockMovements(15);
        if (!cancelled) setRecentStockMovements(movements);
      } catch {
        // The ticker is best effort; the inbox remains usable if either source is unavailable.
      }
    };
    void loadRecentStockMovements();
    const timer = window.setInterval(() => void loadRecentStockMovements(), 10_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);
  const availablePages = useMemo(() => {
    return Array.from(new Map(chatHubThreads.filter(thread => thread.pageId && thread.pageName && thread.pageName !== "ไม่ระบุเพจ").map(thread => [thread.pageId, thread.pageName])).entries());
  }, [chatHubThreads]);
  const currentInboxRows = (currentInboxQuery.data ?? []) as MobileCurrentInboxRow[];
  const eclipseOrderRows = (eclipseOrderQuery.data ?? []) as MobileCurrentInboxRow[];
  const searchOrderRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [] as MobileCurrentInboxRow[];
    const digits = phoneDigits(search);
    const unique = new Map<string, MobileCurrentInboxRow>();
    for (const row of eclipseOrderRows) {
      const searchable = [row.page_name, row.facebook_name, row.customer_name, row.consignee, row.order_number, row.order_number_display, row.phone, row.extracted_phone, row.phone_number, row.tracking_number, row.sku, row.display_for_packer, row.manus_for_packer, row.telegram_message_web].map(value => String(value ?? "")).join(" ").toLowerCase();
      const phone = phoneDigits(row.phone ?? row.extracted_phone ?? row.phone_number);
      if (!searchable.includes(query) && !(digits.length >= 4 && phone.includes(digits))) continue;
      const key = String(row.upsert_key ?? row.order_number ?? row.order_number_display ?? `${row.page_id ?? ""}:${row.phone ?? ""}:${row.order_time_display ?? ""}`);
      if (!unique.has(key)) unique.set(key, row);
    }
    return Array.from(unique.values()).slice(0, 8);
  }, [eclipseOrderRows, search]);
  const normalCurrentOrderRows = useMemo(() => filterMobileEclipseOrderRows(eclipseOrderRows, pageFilter), [eclipseOrderRows, pageFilter]);
  const normalCurrentTrackingRows = useMemo(() => filterMobileCurrentInboxRows(currentInboxRows, "tracking", pageFilter), [currentInboxRows, pageFilter]);
  const currentOrderCount = useMemo(() => countMobileCurrentOrders(eclipseOrderRows, pageFilter), [eclipseOrderRows, pageFilter]);
  const currentInboxByRoomKey = useMemo(() => {
    const map = new Map<string, MobileCurrentInboxRow>();
    for (const row of currentInboxRows) {
      if (String(row.is_archived ?? "").trim().toLowerCase() === "true") continue;
      const key = currentInboxChatLinkKey(row);
      if (key && !map.has(key)) map.set(key, row);
    }
    return map;
  }, [currentInboxRows]);
  const availableOrderSoundPages = useMemo(() => {
    const pages = new Map(availablePages);
    filterMobileEclipseOrderRows(eclipseOrderRows).forEach(row => {
      const pageId = String(row.page_id ?? "").trim();
      const pageName = String(row.page_name ?? "").trim();
      if (pageId) pages.set(pageId, pageName || pageId);
    });
    chatNotificationItems.filter(item => item.kind === "order").forEach(item => pages.set(item.pageId, item.pageName || item.pageId));
    return Array.from(pages.entries());
  }, [availablePages, eclipseOrderRows, chatNotificationItems]);
  const visibleCurrentRows = filter === "order" ? normalCurrentOrderRows : filter === "tracking" ? normalCurrentTrackingRows : [];
  const threadByCurrentRoomKey = useMemo(() => new Map(chatHubThreads.map(thread => [thread.chatLinkKey || `${thread.pageId}_${thread.threadId}`, thread])), [chatHubThreads]);
  const trackingRoomCount = countMobilePendingTracking(currentInboxRows, pageFilter, "", row => {
    const linkedThread = threadByCurrentRoomKey.get(currentInboxChatLinkKey(row));
    return isCurrentTrackingSent({ ...row, facebook_tracking_status: row.facebook_tracking_status || linkedThread?.facebook_tracking_status });
  });
  const unreadThreadKeys = useMemo(() => new Set(chatNotificationItems.filter(item => (item.kind ?? "message") === "message").map(item => item.threadKey)), [chatNotificationItems]);
  const chatHubRoomKeys = useMemo(() => new Set(chatHubThreads.map(thread => thread.key)), [chatHubThreads]);
  const filteredThreads = useMemo(() => {
    const query = search.trim().toLowerCase();
    const phoneQuery = phoneDigits(search);
    return filteredSourceThreads.filter(thread => {
      const text = [thread.customerName, thread.pageName, thread.preview, thread.searchText, thread.latestOrderNumber].join(" ").toLowerCase();
      const trackingSearch = isTrackingSearchTerm(search);
      const textMatch = !trackingSearch && text.includes(query);
      const phoneMatch = isPhoneSearch && phoneQuery.length >= 9 && [thread.customerPhone, thread.phone].some(value => phoneDigits(value) === phoneQuery || phoneDigits(value).endsWith(phoneQuery));
      const isUnread = unreadThreadKeys.has(thread.key);
      const matchesFilter = filter === "all" || filter === "order" || filter === "tracking" || isUnread;
      return (pageFilter === "all" || thread.pageId === pageFilter) && (!query || textMatch || phoneMatch) && matchesFilter;
    });
  }, [filteredSourceThreads, search, isPhoneSearch, filter, pageFilter, unreadThreadKeys]);
  const normalFilteredThreads = useMemo(() => filteredSourceThreads.filter(thread => {
    const isUnread = unreadThreadKeys.has(thread.key);
    const matchesFilter = filter === "all" || filter === "order" || filter === "tracking" || isUnread;
    return (pageFilter === "all" || thread.pageId === pageFilter) && matchesFilter;
  }), [filteredSourceThreads, filter, pageFilter, unreadThreadKeys]);
  const normalVisibleFilteredThreads = useMemo(() => normalFilteredThreads.slice(0, visibleThreadCount), [normalFilteredThreads, visibleThreadCount]);
  const visibleFilteredThreads = useMemo(() => filteredThreads.slice(0, visibleThreadCount), [filteredThreads, visibleThreadCount]);
  const canLoadMoreThreads = filteredThreads.length > visibleThreadCount || nextChatOffsetForMore !== null;
  const fetchChatHubStage = useCallback(async (limit: number, reason: string, afterOccurredAt?: string | null) => {
    const scheduleStageRetry = () => {
      if (!reason.startsWith("staged")) return;
      const retryLimit = nextChatHubStageBatchSize(chatHubStageLoadedRef.current);
      if (retryLimit <= 0) return;
      if (chatHubStageTimerRef.current !== null) window.clearTimeout(chatHubStageTimerRef.current);
      chatHubStageTimerRef.current = window.setTimeout(() => {
        chatHubStageTimerRef.current = null;
        void fetchChatHubStage(retryLimit, "staged retry", chatHubStageCursorRef.current);
      }, CHAT_HUB_STAGE_RETRY_DELAY_MS);
    };
    if (chatHubFetchInFlightRef.current) { scheduleStageRetry(); return false; }
    if (!hasConfig || platform !== "facebook") return false;
    chatHubFetchInFlightRef.current = true;
    const started = performance.now();
    const isLatestWindowRefresh = reason === "latest 50 refresh";
    const isManualRefresh = reason === "manual refresh";
    const operationLabel = reason.startsWith("staged") ? "เพิ่มห้องตามชุด" : reason === "manual" ? "โหลดเพิ่มด้วยปุ่ม" : isManualRefresh ? "รีเฟรชด้วยปุ่ม" : isLatestWindowRefresh ? "รีเฟรชอัตโนมัติ" : "ซิงก์ CHAT_HUB";
    if (isLatestWindowRefresh) setChatStatusLine("อัตโนมัติ: กำลังขอ 50 ห้องล่าสุด");
    else if (isManualRefresh) setChatStatusLine("ปุ่มรีเฟรช: กำลังขอ 20 ห้องล่าสุด");
    else setChatStatusLine(`${operationLabel}: กำลังขอ ${limit} ห้อง`);
    try {
      const result = await trpcUtils.chat.threadsPage.fetch({ surface: "mobile", limit, afterOccurredAt: afterOccurredAt ?? undefined });
      const rows = result.rows as ChatHubRow[];
      const canonicalRows = rows.filter(isCanonicalChatHubRow);
      const previousSnapshotCount = chatHubSnapshotRowsRef.current.length;
      const mergedSnapshotRows = canonicalRows.length ? commitChatHubSnapshotRows(canonicalRows) : chatHubSnapshotRowsRef.current;
      const addedSnapshotCount = Math.max(0, mergedSnapshotRows.length - previousSnapshotCount);
      const changedRows = reason === "manual refresh" || reason === "backup refresh"
        ? findChangedChatHubRows(chatHubRowsRef.current, rows)
        : [];
      commitChatHubRows(current => mergeChatHubRows(current, rows, CHAT_HUB_MAX_ROOM_COUNT));
      for (const row of changedRows) {
        const pageId = String(row.page_id ?? "").trim();
        const threadId = String(row.thread_id ?? row.threadId ?? "").trim();
        if (pageId && threadId) void refreshRoomOnce(pageId, threadId);
      }
      setVisibleThreadCount(current => Math.max(current, Math.min(CHAT_HUB_MAX_ROOM_COUNT, chatHubRowsRef.current.length)));
      if (reason.startsWith("staged")) {
        const oldest = result.rows[result.rows.length - 1] as ChatHubRow | undefined;
        chatHubStageCursorRef.current = oldest ? String(oldest.occurred_at ?? "").trim() || chatHubStageCursorRef.current : chatHubStageCursorRef.current;
        chatHubStageLoadedRef.current = chatHubSnapshotRowsRef.current.length;
        const nextLimit = nextChatHubStageBatchSize(chatHubStageLoadedRef.current);
        if (result.rows.length > 0 && nextLimit > 0 && chatHubStageCursorRef.current) {
          chatHubStageTimerRef.current = window.setTimeout(() => void fetchChatHubStage(nextLimit, `staged +${nextLimit} every 1 minute`, chatHubStageCursorRef.current), CHAT_HUB_STAGE_INTERVAL_MS);
        }
      }
      const elapsed = Math.round(performance.now() - started);
      console.info("[chat-hub] browser sync", { requestedLimit: limit, returnedRows: result.rows.length, elapsedMs: elapsed, telemetry: result.telemetry, source: result.telemetry?.source });
      const loadedCount = mergedSnapshotRows.length;
      const resultLabel = `${rows.length} รายการ · เพิ่มใหม่ ${addedSnapshotCount} · สะสม ${loadedCount}/${CHAT_HUB_MAX_ROOM_COUNT}`;
      if (isLatestWindowRefresh) setChatStatusLine(`อัตโนมัติ 50 ล่าสุด · ${resultLabel}`);
      else if (isManualRefresh) setChatStatusLine(`ปุ่มรีเฟรช 20 ล่าสุด · ${resultLabel}`);
      else setChatStatusLine(`${operationLabel}: รับ ${rows.length} · เพิ่มใหม่ ${addedSnapshotCount} · รวม ${loadedCount}/${CHAT_HUB_MAX_ROOM_COUNT}`);
      return true;
    } catch (error) {
      console.warn("[chat-hub] browser sync failed; keeping existing rooms", error);
      if (isLatestWindowRefresh) setChatStatusLine("อัตโนมัติล้มเหลว · คงรายการเดิมไว้");
      else if (isManualRefresh) setChatStatusLine("ปุ่มรีเฟรชล้มเหลว · คงรายการเดิมไว้");
      else setChatStatusLine(`${operationLabel} ล้มเหลว · คงรายการเดิมไว้`);
      scheduleStageRetry();
      return false;
    } finally { chatHubFetchInFlightRef.current = false; }
  }, [hasConfig, platform, trpcUtils, commitChatHubRows, commitChatHubSnapshotRows, refreshRoomOnce]);
  useEffect(() => {
    if (!hasConfig || platform !== "facebook") return;
    const timer = window.setInterval(() => {
      if (chatHubFetchInFlightRef.current) return;
      // This window is authoritative CHAT_HUB data: it refreshes room cards and
      // previews without polling inbox_alerts or repeatedly hydrating old rooms.
      void fetchChatHubStage(50, "latest 50 refresh");
    }, CHAT_HUB_LATEST_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [hasConfig, platform, fetchChatHubStage]);
  useEffect(() => {
    if (!threadsQuery.data?.rows?.length || chatHubStageStartedRef.current) return;
    chatHubStageStartedRef.current = true;
    const firstLimit = nextChatHubStageBatchSize(chatHubStageLoadedRef.current);
    if (firstLimit <= 0) return;
    chatHubStageTimerRef.current = window.setTimeout(() => { chatHubStageTimerRef.current = null; void fetchChatHubStage(firstLimit, `staged +${firstLimit} after 1 minute`, chatHubStageCursorRef.current); }, CHAT_HUB_STAGE_FIRST_DELAY_MS);
  }, [threadsQuery.data?.rows, fetchChatHubStage]);
  useEffect(() => () => {
    if (chatHubStageTimerRef.current !== null) window.clearTimeout(chatHubStageTimerRef.current);
  }, []);
  const loadMoreThreads = async () => { await fetchChatHubStage(100, "manual"); };
  const parcelSearchCards = useMemo(() => {
    if (!isParcelSearch) return [] as Array<{ row: ParcelSearchRow; thread?: Thread }>;
    const rows = Array.isArray(parcelSearchQuery.data) ? parcelSearchQuery.data as ParcelSearchRow[] : [];
    const searchPhone = phoneDigits(search);
    const searchTracking = search.trim().toUpperCase();
    const findThread = (row: ParcelSearchRow) => {
      const tracking = parcelTracking(row).toUpperCase();
      const rowPhone = phoneDigits(row.phone_number ?? row.phone);
      const rowChatLinkKey = String(row.chat_link_key ?? "").trim();
      const rowOrderNumber = String(row.order_number ?? row.order_number_display ?? "").trim();
      return threads.find(thread => {
        const threadPhone = phoneDigits(thread.customerPhone ?? thread.phone);
        const threadTracking = String(thread.tracking_number ?? "").trim().toUpperCase();
        const threadChatLinkKey = String(thread.chatLinkKey ?? "").trim();
        const threadOrderNumber = String(thread.latestOrderNumber ?? "").trim();
        return (rowChatLinkKey && threadChatLinkKey === rowChatLinkKey)
          || (rowOrderNumber && threadOrderNumber === rowOrderNumber)
          || (tracking && threadTracking === tracking)
          || (searchTracking && threadTracking.startsWith(searchTracking))
          || (rowPhone && (threadPhone === rowPhone || threadPhone.endsWith(rowPhone)))
          || (searchPhone && (threadPhone === searchPhone || threadPhone.endsWith(searchPhone)));
      });
    };
    const enrichWithOrderRow = (row: ParcelSearchRow): ParcelSearchRow => {
      const tracking = parcelTracking(row).toUpperCase();
      const phone = phoneDigits(row.phone_number ?? row.phone);
      const orderRow = searchOrderRows.find(candidate => {
        const candidateTracking = parcelTracking(candidate).toUpperCase();
        const candidatePhone = phoneDigits(candidate.phone_number ?? candidate.phone);
        return (tracking && candidateTracking === tracking) || (phone && candidatePhone && candidatePhone === phone);
      });
      if (!orderRow) return row;
      const merged = { ...orderRow } as ParcelSearchRow;
      for (const [key, value] of Object.entries(row)) {
        if (value !== null && value !== undefined && String(value).trim() !== "") merged[key as keyof ParcelSearchRow] = value as never;
      }
      return merged;
    };
    if (isTrackingSearchTerm(search)) {
      return rows
        .filter(row => parcelTracking(row).toUpperCase() === searchTracking)
        .slice(0, 1)
        .map(row => {
          const enrichedRow = enrichWithOrderRow(row);
          return { row: enrichedRow, thread: findThread(enrichedRow) };
        });
    }
    const cards: Array<{ row: ParcelSearchRow; thread?: Thread }> = rows.map(row => {
      const enrichedRow = enrichWithOrderRow(row);
      return { row: enrichedRow, thread: findThread(enrichedRow) };
    });
    const seenThreads = new Set(cards.map(card => card.thread?.key).filter(Boolean));
    for (const thread of threads) {
      const threadPhone = phoneDigits(thread.customerPhone ?? thread.phone);
      const threadTracking = String(thread.tracking_number ?? "").trim().toUpperCase();
      const matches = (isPhoneSearchTerm(search) && threadPhone.endsWith(searchPhone)) || (searchTracking && threadTracking.startsWith(searchTracking));
      if (!matches || seenThreads.has(thread.key)) continue;
      cards.push({ row: { tracking_number: thread.tracking_number, recipient_name: thread.customerName, phone_number: thread.customerPhone ?? thread.phone, pickup_date: thread.pickup_date, cod_amount: thread.cod_amount }, thread });
      seenThreads.add(thread.key);
    }
    return cards;
  }, [isParcelSearch, parcelSearchQuery.data, search, searchOrderRows, threads]);
  const unlinkedParcelRows = useMemo(() => {
    return parcelSearchCards.filter(card => !card.thread).map(card => card.row);
  }, [parcelSearchCards]);
  const notificationPageNames = useMemo(() => new Map(threads.filter(thread => thread.pageId && thread.pageName).map(thread => [thread.pageId, thread.pageName])), [threads]);
  const visibleChatNotifications = useMemo(() => {
    const pageItems = pageFilter === "all" ? chatNotificationItems : chatNotificationItems.filter(item => item.pageId === pageFilter);
    return pageItems.map(item => ({
      ...item,
      pageName: item.pageName && item.pageName !== "ไม่ระบุเพจ" ? item.pageName : notificationPageNames.get(item.pageId) || item.pageId || "ไม่ระบุเพจ",
    }));
  }, [chatNotificationItems, pageFilter, notificationPageNames]);
  const visibleChatUnreadCount = useMemo(() => visibleChatNotifications.filter(item => (item.kind ?? "message") === "message").reduce((total, item) => total + Math.max(0, Number(item.count) || 0), 0), [visibleChatNotifications]);
  const visibleOrderUnreadCount = useMemo(() => visibleChatNotifications.filter(item => item.kind === "order").reduce((total, item) => total + Math.max(0, Number(item.count) || 0), 0), [visibleChatNotifications]);
  const visibleOrderNotifications = useMemo(() => visibleChatNotifications.filter(item => item.kind === "order"), [visibleChatNotifications]);
  const notificationItemsForTab = useMemo(() => visibleChatNotifications.filter(item => notificationTab === "order" ? item.kind === "order" : item.kind !== "order"), [visibleChatNotifications, notificationTab]);
  const visibleUnreadRoomCount = useMemo(() => new Set(visibleChatNotifications.filter(item => (item.kind ?? "message") === "message" && chatHubRoomKeys.has(item.threadKey)).map(item => item.threadKey)).size, [visibleChatNotifications, chatHubRoomKeys]);
  const selected = (openRoom ? threads : filteredThreads).find(thread => thread.key === selectedKey)
    ?? (openRoom && notificationRoom?.key === selectedKey ? notificationRoom : openRoom && selectedKey ? undefined : filteredThreads[0]);
  const selectedPageId = selected?.pageId ?? "";
  const selectedThreadId = selected?.threadId ?? "";
  selectedHistoryRoomKeyRef.current = `${selectedPageId}:${selectedThreadId}`;
  const selectedMetaConversationUrl = buildMetaConversationUrl(selected?.chatLinkKey || (selectedPageId && selectedThreadId ? `${selectedPageId}_t_${selectedThreadId}` : ""));
  const selectedCustomerId = selected?.customerId ?? "";
  const selectedTrackingNumber = String(selected?.tracking_number ?? "").trim();
  const selectedTrackingMessage = String(selected?.drakside_tracking_message ?? "").trim()
    || selectedTrackingNumber;
  const messagesQuery = trpc.chat.messages.useQuery({ pageId: selectedPageId, threadId: selectedThreadId, surface: "mobile" }, { enabled: hasConfig && platform === "facebook" && openRoom && Boolean(selectedPageId && selectedThreadId), staleTime: 0, gcTime: 30 * 60_000, refetchOnMount: "always", refetchInterval: false, refetchOnWindowFocus: false, refetchOnReconnect: false, retry: false, select: mapChatRowsToMessages, structuralSharing: (oldData, newData) => Array.isArray(oldData) && Array.isArray(newData) ? mergeChatHistoryRows(oldData as ChatHubRow[], newData as ChatHubRow[], 300, `${selectedPageId}:${selectedThreadId}`) : newData });
  useEffect(() => {
    olderHistoryCursorRef.current = null;
    setOlderMessages([]);
  }, [selectedPageId, selectedThreadId]);
  const loadOlderHistory = async () => {
    const pageId = selectedPageId;
    const threadId = selectedThreadId;
    const roomKey = `${pageId}:${threadId}`;
    if (!openRoom || !pageId || !threadId || olderHistoryInFlightRef.current || selectedHistoryRoomKeyRef.current !== roomKey) return;
    let cursor = olderHistoryCursorRef.current;
    if (!cursor || cursor.roomKey !== roomKey) {
      const oldest = (table: string) => {
        const ids = (messagesQuery.data ?? []).filter(message => String(message.sourceTable ?? "") === table).map(message => String(message.messageRowId ?? "")).filter((id): id is string => /^\d+$/.test(id));
        return ids.length ? ids.reduce((min, id) => BigInt(id) < BigInt(min) ? id : min) : "0";
      };
      cursor = { roomKey, customer: oldest("Cust_Chat⭐BINARY_xXx_STAR"), page: oldest("Pg_Chat⭐BINARY_xXx_STAR") };
      olderHistoryCursorRef.current = cursor;
    }
    if (cursor.customer === "0" && cursor.page === "0") return;
    olderHistoryInFlightRef.current = true;
    const element = timelineRef.current;
    const oldHeight = element?.scrollHeight ?? 0;
    const oldTop = element?.scrollTop ?? 0;
    try {
      const result = await trpcUtils.chat.messagesOlder.fetch({ pageId, threadId, beforeCustomerRowId: cursor.customer, beforePageRowId: cursor.page });
      if (selectedHistoryRoomKeyRef.current !== roomKey) return;
      const mapped = mapChatRowsToMessages(result.rows as any[]);
      setOlderMessages(current => {
        const seen = new Set(current.map(message => String(message.id)));
        const merged = [...mapped.filter(message => !seen.has(String(message.id))), ...current];
        return merged.slice(-Math.max(0, 300 - (messagesQuery.data?.length ?? 0)));
      });
      olderHistoryCursorRef.current = { roomKey, customer: result.cursors.beforeCustomerRowId, page: result.cursors.beforePageRowId };
      requestAnimationFrame(() => {
        const node = timelineRef.current;
        if (node && selectedHistoryRoomKeyRef.current === roomKey) node.scrollTop = oldTop + node.scrollHeight - oldHeight;
      });
    } catch (error) {
      console.warn("[mobile-inbox] older history failed; keeping existing messages and cursor", error);
    } finally { olderHistoryInFlightRef.current = false; }
  };
  const runManualRefresh = (refresh: () => Promise<unknown>) => {
    const requestId = ++manualRefreshRequestIdRef.current;
    setManualRefreshActive(true);
    void refresh().catch(() => undefined).finally(() => {
      if (manualRefreshRequestIdRef.current === requestId) setManualRefreshActive(false);
    });
  };
  const refreshInbox = () => runManualRefresh(() => {
    const requests: Array<Promise<unknown>> = [fetchChatHubStage(20, "manual refresh")];
    if (openRoom && selectedPageId && selectedThreadId) requests.push(messagesQuery.refetch());
    if (isParcelSearch) requests.push(parcelSearchQuery.refetch());
    return Promise.all(requests);
  });
  const refreshLineInbox = () => runManualRefresh(() => lineConversationsQuery.refetch());
  const optimisticMessageIdRef = useRef<string | null>(null);
  const sendReply = trpc.chat.sendReply.useMutation({
    onMutate: () => setNotice("กำลังส่งไปยัง Facebook…"),
    onSuccess: (result, variables) => {
      if (!variables) return;
      const returnedMessageId = String(result.message_id ?? "").trim();
      const sentPageName = String(variables.pageName ?? selected?.pageName ?? "").trim();
      const sentBy = String(result.sentBy ?? "").trim();
      if (returnedMessageId && sentBy) setSentByMessageId(current => ({ ...current, [returnedMessageId]: sentBy }));
      const optimisticId = optimisticMessageIdRef.current;
      setOptimisticMessages(current => current.map(message => message.id === optimisticId ? {
        ...message,
        messageId: returnedMessageId,
        senderName: sentPageName || message.senderName,
        sentBy: sentBy || message.sentBy,
        occurredAt: result.occurred_at ?? null,
        time: result.time ?? null,
        timeTh: result.time_th ?? null,
        messageTimeDisplay: result.message_time_display ?? null,
        pageMessageTimeTh: result.page_message_time_th ?? null,
        isPending: false,
      } : message));
      optimisticMessageIdRef.current = null;
      if (replyImages.length > 0 || replyText.trim()) setProductDockCollapsed(true);
      setReplyText("");
      setReplyImages([]);
      setNotice(result.chatHistoryPersisted ? "ส่งแล้ว" : "ส่งแล้ว · ข้อความถึงลูกค้าแล้ว แต่ประวัติยัง sync ไม่สำเร็จ · คงข้อความไว้จนกว่าจะพบใน ROOM2");
      const occurredAt = String(result.occurred_at ?? "").trim();
      if (occurredAt) {
        commitChatHubRows(current => promoteSentChatHubRoom(current, {
          pageId: variables.pageId,
          threadId: variables.threadId,
          messageId: result.message_id,
          text: variables.text,
          hasAttachment: Boolean(variables.imageUrls?.length),
          occurredAt,
          time: result.time,
          timeTh: result.time_th,
          messageTimeDisplay: result.message_time_display,
          pageMessageTimeTh: result.page_message_time_th,
        }, CHAT_HUB_MAX_ROOM_COUNT) as ChatHubRow[]);
      }
      void refreshRoomOnce(variables.pageId, variables.threadId);
    },
    onError: error => {
      const failedId = optimisticMessageIdRef.current;
      if (failedId) setOptimisticMessages(current => current.filter(message => message.id !== failedId));
      optimisticMessageIdRef.current = null;
      const message = error.message || "ส่งไม่สำเร็จ";
      setNotice(metaTransientSendNotice(message) ?? message);
      void messagesQuery.refetch();
    },
  });
  const generateSummary = trpc.orders.generateSummary.useMutation({
    onSuccess: result => setOrderSummary(result),
    onError: error => setNotice(error.message || "สรุปออเดอร์ไม่สำเร็จ"),
  });
  useEffect(() => { if (!selectedKey && filteredThreads[0]) setSelectedKey(filteredThreads[0].key); }, [filteredThreads, selectedKey]);
  useEffect(() => { if (selectedKey) localStorage.setItem(SELECTED_ROOM_KEY, selectedKey); }, [selectedKey]);
  useEffect(() => { setSelectedOrderMessage(null); setOrderDeckOpen(false); }, [selectedPageId, selectedThreadId]);
  useEffect(() => {
    setDeckImageProducts([]);
    setProductDockVisible(false);
    setProductDockCollapsed(false);
    setProductImagesRequest(null);
    setLoadingProduct(null);
    if (!openRoom || !selectedPageId || !selectedThreadId) return;
    const timer = window.setTimeout(() => setProductDockVisible(true), 3000);
    return () => window.clearTimeout(timer);
  }, [openRoom, selectedPageId, selectedThreadId]);
  useEffect(() => {
    const persisted = messagesQuery.data ?? [];
    setSentByMessageId(current => {
      let next = current;
      for (const optimistic of optimisticMessages) {
        const messageId = String(optimistic.messageId ?? "").trim();
        const sentBy = String(optimistic.sentBy ?? "").trim();
        if (!messageId || !sentBy) continue;
        const confirmed = persisted.some(message =>
          String(message.messageId ?? "").trim() === messageId
          && String(message.direction ?? "") === "outbound"
          && String(message.page_id ?? "").trim() === String(optimistic.page_id ?? "").trim()
          && String(message.thread_id ?? "").trim() === String(optimistic.thread_id ?? "").trim(),
        );
        if (confirmed && current[messageId] !== sentBy) {
          if (next === current) next = { ...current };
          next[messageId] = sentBy;
        }
      }
      return next;
    });
    setOptimisticMessages(current => reconcileOptimisticMessages(current, persisted));
  }, [messagesQuery.data, optimisticMessages]);
  useEffect(() => {
    if (!openRoom || !timelineRef.current) return;
    stickTimelineToBottomRef.current = true;
    previousTimelineLengthRef.current = 0;
    requestAnimationFrame(() => {
      if (stickTimelineToBottomRef.current && timelineRef.current) timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
    });
  }, [openRoom, selectedKey]);
  useEffect(() => {
    const roomOptimisticCount = optimisticMessages.filter(message =>
      String(message.page_id ?? "").trim() === selectedPageId
      && String(message.thread_id ?? "").trim() === selectedThreadId,
    ).length;
    const length = (messagesQuery.data?.length ?? 0) + roomOptimisticCount;
    if (!openRoom || !timelineRef.current) return;
    previousTimelineLengthRef.current = length;
    if (!shouldAutoScrollTimeline(openRoom, stickTimelineToBottomRef.current)) return;
    requestAnimationFrame(() => {
      if (stickTimelineToBottomRef.current && timelineRef.current) timelineRef.current.scrollTop = timelineRef.current.scrollHeight;
    });
  }, [openRoom, selectedKey, timelineScrollRequest, messagesQuery.data, optimisticMessages.length]);
  const markThreadNotificationsRead = (threadKey: string) => {
    const state = readChatNotificationState();
    const next = markChatNotificationsRead(state, threadKey);
    writeChatNotificationState(next);
    setChatNotificationItems(next.pending);
  };
  const frameForRoom = (roomKey: string | null | undefined) => cyberFrameRooms[String(roomKey || "")] || cyberFrameRooms.__default__ || cyberFrame;
  const selectRoom = (thread: Thread, temporary = false) => {
    setNotificationRoom(temporary ? thread : null);
    markThreadNotificationsRead(thread.key);
    setSelectedKey(thread.key);
    setSelectedOrderMessage(null);
    setCyberFrame(frameForRoom(thread.key));
    setOpenRoom(true);
    setRoomSearchOpen(false);
    setNotice("");
    if (!roomHistoryRef.current) {
      window.history.pushState({ mobileInboxRoom: true }, "", window.location.href);
      roomHistoryRef.current = true;
    }
  };
  const openNotificationRoom = async (item: ChatNotification) => {
    setNotificationOpen(false);
    setPlatform("facebook");
    setSearch("");
    setFilter("all");
    stickTimelineToBottomRef.current = true;
    const existingRoom = threads.find(thread => thread.key === item.threadKey);
    if (existingRoom) {
      try {
        await refreshRoomOnce(item.pageId, item.threadId);
      } finally {
        selectRoom(existingRoom);
        setTimelineScrollRequest(request => request + 1);
      }
      return;
    }
    try {
      const rows = await refreshRoomOnce(item.pageId, item.threadId);
      const room = mapChatRowsToThreads(rows).find(thread => thread.key === item.threadKey);
      if (room) {
        selectRoom(room, true);
        setTimelineScrollRequest(request => request + 1);
      } else {
        setNotice("ดึงห้องจากกระดิ่งไม่สำเร็จ · ลองกดอีกครั้ง");
      }
    } catch {
      setNotice("โหลดห้องจากแจ้งเตือนไม่สำเร็จ · ฐานข้อมูลแชทอาจยังไม่ตอบ");
    }
  };
  const closeRoom = () => {
    setRoomSearchOpen(false);
    setSearch("");
    setNotificationRoom(null);
    if (roomHistoryRef.current) window.history.back();
    else setOpenRoom(false);
  };
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pageId = params.get("page");
    const threadId = params.get("thread");
    if (!pageId || !threadId) return;
    const room = threads.find(thread => thread.pageId === pageId && thread.threadId === threadId);
    if (!room) {
      void fetchChatHubStage(200, "notification deep link");
      return;
    }
    setPlatform("facebook");
    selectRoom(room);
    window.history.replaceState(window.history.state, "", "/mobile-inbox");
  }, [threads]);
  const handleComposerPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.items)
      .filter(item => item.kind === "file" && item.type.startsWith("image/"))
      .map(item => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    if (!files.length) return;
    event.preventDefault();
    void handleUpload(files);
  };
  const addEmoji = (emoji: string) => setReplyText(value => `${value}${value ? " " : ""}${emoji}`);
  const copyParcelTracking = async (value: string) => {
    const tracking = value.trim();
    if (!tracking) return;
    try {
      await navigator.clipboard.writeText(tracking);
      setCopiedParcelTracking(tracking);
      window.setTimeout(() => setCopiedParcelTracking(current => current === tracking ? "" : current), 1400);
    } catch {
      setNotice("คัดลอกเลขพัสดุไม่สำเร็จ · ลองกดค้างที่เลขเพื่อคัดลอก");
    }
  };
  const copyTrackingMessage = async (value: string) => {
    const message = value.trim();
    if (!message) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopiedTrackingMessage(message);
      window.setTimeout(() => setCopiedTrackingMessage(current => current === message ? "" : current), 1400);
    } catch {
      setNotice("คัดลอกข้อความแจ้งลูกค้าไม่สำเร็จ");
    }
  };
  const copyChatMessageText = async (messageId: string, value: string) => {
    const text = value.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(messageId);
      window.setTimeout(() => setCopiedMessageId(current => current === messageId ? "" : current), 1400);
    } catch {
      setNotice("คัดลอกข้อความไม่สำเร็จ · ลองเลือกข้อความแล้วคัดลอก");
    }
  };
  const stageTrackingNumber = () => {
    const mappedMessage = selectedTrackingMessage;
    if (!mappedMessage) { setNotice("ห้องนี้ยังไม่มีข้อความเลขพัสดุที่แมฟไว้ใน ROOM 2 ฝั่งเพจ"); return; }
    setReplyText(current => current.trim() ? `${current.trim()}\n${mappedMessage}` : mappedMessage);
    requestAnimationFrame(() => replyTextareaRef.current?.focus());
    setNotice("จ่อข้อความเลขจากคอลัมน์ ROOM 2 ลงช่องแชทแล้ว · ตรวจสอบและกดส่งเอง");
  };
  const handleUpload = async (input?: File | File[]) => {
    const files = (Array.isArray(input) ? input : input ? [input] : []).slice(0, 4 - replyImages.length);
    if (!files.length) { setNotice("แนบภาพได้สูงสุด 4 ภาพต่อข้อความ"); return; }
    const vault = getSupabase("vault");
    if (!vault) { setNotice("ยังไม่ได้ตั้งค่า PRIVATE VAULT สำหรับอัปโหลดภาพ"); return; }
    setUploading(true); setUploadProgress(0); setNotice(`กำลังอัปโหลด ${files.length} ภาพ…`);
    const uploaded: Array<{ url: string; sendUrl: string; name: string }> = [];
    try {
      for (const [fileIndex, file] of files.entries()) {
        const extension = file.type.split("/")[1] || "png";
        const normalizedFile = file.name ? file : new File([file], `pasted-image-${Date.now()}-${uploaded.length + 1}.${extension}`, { type: file.type });
        if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(normalizedFile.type) || normalizedFile.size > 6_000_000) continue;
        const result = await uploadChatImageToVault(vault, normalizedFile);
        uploaded.push({ url: result.url, sendUrl: result.url, name: normalizedFile.name });
        setUploadProgress(Math.round(((fileIndex + 1) / files.length) * 100));
      }
      setReplyImages(current => [...current, ...uploaded].slice(0, 4));
      if (uploaded.length) setNotice(`${uploaded.length} ภาพพร้อมส่ง · สูงสุด 4 ภาพต่อข้อความ`);
      else setNotice("รองรับ JPG, PNG, GIF หรือ WebP ขนาดไม่เกิน 6 MB ต่อภาพ");
    } catch (error) { setNotice(`อัปโหลดไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`); } finally { setUploading(false); setUploadProgress(0); }
  };
  const send = () => {
    const text = replyText.trim();
    if (sendReply.isPending || !selectedPageId || !selectedThreadId || (!text && replyImages.length === 0)) return;
    if (!selectedCustomerId) { setNotice("ห้องนี้ยังไม่มี Customer PSID"); return; }
    const optimisticId = `optimistic-${Date.now()}`;
    optimisticMessageIdRef.current = optimisticId;
    setOptimisticMessages(current => [...current, { id: optimisticId, page_id: selectedPageId, thread_id: selectedThreadId, text: text || "ส่งรูปภาพ", direction: "outbound", senderType: "page", side: "right", senderName: selected?.pageName ?? "", isPending: true, attachmentsJson: replyImages.length ? JSON.stringify(replyImages.map(image => ({ url: image.url }))) : "[]" }]);
    sendReply.mutate({ pageId: selectedPageId, pageName: selected?.pageName ?? undefined, facebookName: String(selected?.facebook_name ?? "").trim() || undefined, portalKey: selected?.portalKey ?? undefined, chatLinkKey: selected?.chatLinkKey ?? undefined, threadId: selectedThreadId, recipientId: selectedCustomerId, text: text || undefined, imageUrls: replyImages.map(image => image.sendUrl || image.url), surface: "mobile" });
  };
  const chooseTheme = (preset: CyberTheme) => {
    const next = { ...cyberTheme, ...preset, preset: preset.preset };
    setCyberTheme(next);
    saveCyberTheme(next);
    returnToInbox();
  };
  const updateDisplayPalette = (patch: Partial<DisplayPaletteSettings>) => {
    const next = { ...displayPalette, ...patch };
    setDisplayPalette(next);
    saveDisplayPalette(next);
  };
  const returnToInbox = () => {
    setDrawerOpen(false);
    setCustomPanel(null);
    setNotificationOpen(false);
    setOpenRoom(false);
    setNotificationRoom(null);
    roomHistoryRef.current = false;
  };
  const openDrawer = () => { setCustomPanel(null); setDrawerOpen(true); };
  const openCustomizer = (panel: "theme" | "frame" | "sound" | "stock") => { setCustomPanel(panel); setDrawerOpen(false); };
  const installApp = async () => {
    if (!installPrompt) {
      setInstallGuideOpen(true);
      return;
    }
    const prompt = installPrompt;
    setInstallPrompt(null);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") setAppInstalled(true);
    } catch {
      setInstallGuideOpen(true);
    }
  };
  const updateApp = async () => {
    if (appUpdateBusy) return;
    setAppUpdateBusy(true);
    setAppUpdateReady(false);
    updateRequestedRef.current = true;
    const versionToStore = pendingAppVersionRef.current || appVersionRef.current;
    if (versionToStore) window.localStorage.setItem("bb-app-deploy-version-v1", versionToStore);
    const clearRuntimeCaches = async () => {
      if (!("caches" in window)) return;
      const keys = await window.caches.keys();
      await Promise.all(keys.map(key => window.caches.delete(key)));
    };
    const serviceWorker = "serviceWorker" in navigator ? navigator.serviceWorker : null;
    const registration = serviceWorker ? await serviceWorker.ready.catch(() => null) : null;
    if (!registration) {
      await clearRuntimeCaches().catch(() => undefined);
      window.location.reload();
      return;
    }
    await registration.update().catch(() => undefined);
    const activateWaitingWorker = (worker: ServiceWorker | null) => {
      if (!worker) return false;
      worker.postMessage({ type: "SKIP_WAITING" });
      return true;
    };
    if (!activateWaitingWorker(registration.waiting)) {
      await new Promise<void>(resolve => {
        const installing = registration.installing;
        if (!installing) { resolve(); return; }
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed") { activateWaitingWorker(registration.waiting); resolve(); }
        }, { once: true });
        window.setTimeout(resolve, 5000);
      });
    }
    await clearRuntimeCaches().catch(() => undefined);
    window.setTimeout(() => window.location.reload(), 250);
  };
  const enableBrowserNotifications = async () => {
    if (!("Notification" in window) || Notification.permission !== "default") return;
    try { await Notification.requestPermission(); } catch { /* browser may require a separate settings action */ }
  };
  const showChatNotifications = async (items: ChatNotification[]) => {
    if (!items.length || !("Notification" in window) || Notification.permission !== "granted" || !navigator.serviceWorker) return;
    const registration = await navigator.serviceWorker.ready.catch(() => null);
    if (!registration) return;
    const item = items[0];
    const title = item.kind === "order" ? "ออเดอร์ใหม่" : "ข้อความใหม่";
    await registration.showNotification(`${title} · ${item.pageName || "Facebook"}`, { body: `${item.customerName || "ลูกค้า"}: ${item.message}`, tag: `bb-chat-${item.threadKey}`, icon: "/bb-app-icon-192.png", data: { url: `/mobile-inbox?page=${encodeURIComponent(item.pageId)}&thread=${encodeURIComponent(item.threadId)}` } });
  };
  const markAllNotificationsRead = () => {
    const state = readChatNotificationState();
    const next = markChatNotificationsRead(state);
    writeChatNotificationState(next);
    setChatNotificationItems(next.pending);
    setNotificationOpen(false);
  };
  const toggleNotificationSound = () => {
    const next = !notificationSoundEnabled;
    setChatNotificationSoundEnabled(next);
    setNotificationSoundEnabled(next);
  };
  const confirmedMessages = [...olderMessages, ...(messagesQuery.data ?? [])].map(message => ({
    ...message,
    sentBy: sentByMessageId[String(message.messageId ?? "").trim()] || message.sentBy,
  }));
  const roomOptimisticMessages = optimisticMessages
    .filter(message => String(message.page_id ?? "").trim() === selectedPageId && String(message.thread_id ?? "").trim() === selectedThreadId)
    .filter(message => !confirmedMessages.some(persisted =>
      String(message.messageId ?? "").trim()
      && String(message.messageId ?? "").trim() === String(persisted.messageId ?? "").trim()
      && String(message.page_id ?? "").trim() === String(persisted.page_id ?? "").trim()
      && String(message.thread_id ?? "").trim() === String(persisted.thread_id ?? "").trim(),
    ))
    .map(message => ({ ...message, sentBy: message.sentBy || sentByMessageId[String(message.messageId ?? "").trim()] }));
  const messages = [...confirmedMessages, ...roomOptimisticMessages].filter(message => messageText(message).trim());
  const timelineItems = buildChatTimelineItems(messages);
  const historyViewState = getChatHistoryViewState({ isLoading: messagesQuery.isLoading, isError: messagesQuery.isError, hasMessages: messages.length > 0 });
  const historyPlaceholder = historyViewState === "loading"
    ? <div className="mobile-inbox-empty"><LoaderCircle className="animate-spin" /><p>กำลังโหลดประวัติห้องนี้…</p></div>
    : historyViewState === "error"
      ? <div className="mobile-inbox-empty"><MessageCircle /><p>โหลดประวัติห้องนี้ไม่สำเร็จ</p><button type="button" onClick={() => { void messagesQuery.refetch(); }}>ลองโหลดอีกครั้ง</button></div>
      : <div className="mobile-inbox-empty"><MessageCircle /><p>ยังไม่พบข้อความในประวัติห้องนี้</p></div>;
  const selectedOrderMessageText = getSelectedOrderMessageText(selectedOrderMessage, selected?.key);
  const { settings: sharedProductHighlights, saveProductNames: saveSharedProductHighlights } = useChatProductHighlights();
  const featuredImageProducts = useMemo(() => selectFeaturedDeckImageProducts(applySharedDeckHighlights(deckImageProducts, sharedProductHighlights)), [deckImageProducts, sharedProductHighlights]);
  const requestProductImagesFromDeck = (product: string) => {
    productImagesRequestIdRef.current += 1;
    setLoadingProduct(product);
    setProductDockVisible(true);
    setProductImagesRequest({ id: productImagesRequestIdRef.current, product });
  };
  const openOrderDeck = () => {
    if (!selected) return;
    orderDeckFocusReturnRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSummaryOpen(false);
    setOrderSummary(null);
    setOrderDeckOpen(true);
  };
  const receiveProductSelected = ({ product, textVariants, productInfo }: { product: string; textVariants: string[]; productInfo: Record<string, unknown>; imageUrls: string[] }) => {
    const blocks = Array.isArray(productInfo.blocks) ? productInfo.blocks.map(block => {
      if (!block || typeof block !== "object") return "";
      const item = block as { title?: unknown; content?: unknown };
      return [item.title, item.content].filter(value => typeof value === "string" && value.trim()).join("\n");
    }).filter(Boolean) : [];
    const detail = [textVariants[0] || "", !textVariants.length ? String(productInfo.description || "").trim() : "", !textVariants.length && blocks.length ? blocks.join("\n\n") : "", !textVariants.length ? String(productInfo.price || "").trim() ? `ราคา: ${String(productInfo.price).trim()}` : "" : "", !textVariants.length && !blocks.length && !String(productInfo.description || "").trim() && !String(productInfo.price || "").trim() ? product : ""].filter(Boolean).join("\n").trim();
    setReplyText(current => current.trim() ? `${current.trim()}\n${detail}`.trim() : detail);
    setNotice(`เตรียมสินค้า ${product} ลงช่องรอส่งแล้ว · ${textVariants.length ? "เลือกข้อความแรกเป็นร่าง" : "ไม่มีรูปก็ใช้ได้"}`);
  };
  const receiveProductImages = async (urls: string[], productName?: string) => {
    const productLabel = productName ?? "สินค้า";
    const isAllowedProductImage = (url: string) => /^https?:\/\//i.test(url) || (url.length <= 8_100_000 && /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(url));
    const existing = new Set(replyImages.map(image => image.sendUrl || image.url));
    const candidates = [...new Set(urls.filter(isAllowedProductImage).filter(url => !existing.has(url)))].slice(0, Math.max(0, 4 - replyImages.length));
    if (!candidates.length) {
      setLoadingProduct(null);
      setNotice(replyImages.length >= 4 ? "แนบภาพสินค้าได้สูงสุด 4 ภาพต่อข้อความ · เอาภาพเก่าออกก่อน" : "ไม่พบภาพสินค้าที่แนบได้");
      return;
    }

    const additions: Array<{ url: string; sendUrl: string; name: string }> = [];
    const remoteCandidates = candidates.filter(url => /^https?:\/\//i.test(url));
    const embeddedCandidates = candidates.filter(url => !/^https?:\/\//i.test(url));
    for (const [index, url] of remoteCandidates.entries()) {
      const name = productName ? `${productName}${remoteCandidates.length > 1 ? `-${index + 1}` : ""}` : `ภาพสินค้า ${replyImages.length + index + 1}`;
      // URL WebP จาก Warp Drive ถูกปักหมุดไว้แล้ว ส่งตรงเข้า Meta ไม่ต้อง fetch หรืออัปโหลดซ้ำ
      additions.push({ url, sendUrl: url, name });
    }
    if (additions.length) {
      setReplyImages(current => {
        const next = [...current];
        const currentUrls = new Set(current.map(image => image.sendUrl || image.url));
        for (const image of additions) {
          if (next.length >= 4 || currentUrls.has(image.sendUrl)) continue;
          currentUrls.add(image.sendUrl);
          next.push(image);
        }
        return next;
      });
      setNotice(`ภาพ WebP ของ ${productLabel} พร้อมส่งแล้ว · กดส่งได้ทันที`);
    }
    if (!embeddedCandidates.length) {
      setLoadingProduct(null);
      return;
    }

    setLoadingProduct(productLabel);
    setUploading(true);
    setNotice(`กำลังอัปโหลดภาพฝังตัวของ ${productLabel}…`);
    try {
      const vault = getSupabase("vault");
      if (!vault) throw new Error("ยังไม่ได้ตั้งค่า Vault สำหรับเตรียมภาพสินค้า");
      for (const [index, url] of embeddedCandidates.entries()) {
        const name = productName ? `${productName}-${index + 1}` : `ภาพสินค้า ${replyImages.length + index + 1}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error("อ่านภาพสินค้าไม่สำเร็จ");
        const blob = await response.blob();
        if (!["image/jpeg", "image/png", "image/gif", "image/webp"].includes(blob.type) || blob.size > 6_000_000) {
          throw new Error("ภาพสินค้าต้องเป็น JPG, PNG, GIF หรือ WebP และไม่เกิน 6 MB");
        }
        const extension = blob.type.split("/")[1] === "jpeg" ? "jpg" : blob.type.split("/")[1];
        const file = new File([blob], `${name}.${extension}`, { type: blob.type });
        const uploadedImage = await uploadChatImageToVault(vault, file);
        additions.push({ url: uploadedImage.url, sendUrl: uploadedImage.url, name: file.name });
      }
      setReplyImages(current => {
        const next = [...current];
        const currentUrls = new Set(current.map(image => image.sendUrl || image.url));
        for (const image of additions) {
          if (next.length >= 4 || currentUrls.has(image.sendUrl)) continue;
          currentUrls.add(image.sendUrl);
          next.push(image);
        }
        return next;
      });
      setNotice(`เพิ่มภาพสินค้า ${additions.length} ภาพในกล่องข้อความแล้ว · ตรวจสอบก่อนกดส่ง`);
    } catch (error) {
      setNotice(`เตรียมภาพสินค้าไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setUploading(false);
      setLoadingProduct(null);
    }
  };
  const openOrderSummary = () => {
    setSummaryText(selectedOrderMessageText);
    setSummaryProduct("");
    setOrderSummary(null);
    setSummaryOpen(true);
  };

  const handlePagePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (notificationOpen && !(event.target as HTMLElement).closest(".mobile-inbox-notification-panel,.mobile-inbox-bell-button")) setNotificationOpen(false);
    void unlockChatNotificationAudio();
  };
  if (platform === "line") return <main onPointerDown={event => { handlePagePointerDown(event); void enableBrowserNotifications(); }} onTouchStart={event => { const touch = event.touches[0]; menuTouchStartXRef.current = touch && touch.clientX <= 28 ? touch.clientX : null; }} onTouchEnd={event => { const start = menuTouchStartXRef.current; const touch = event.changedTouches[0]; menuTouchStartXRef.current = null; if (start !== null && touch && touch.clientX - start > 72) openDrawer(); }} className="mobile-inbox-page chat-visual-scope mobile-inbox-themed" style={{ "--mobile-bg": cyberTheme.bg, "--mobile-surface": cyberTheme.surface, "--mobile-primary": cyberTheme.primary, "--mobile-accent": cyberTheme.accent, "--mobile-radius": `${cyberTheme.radius}px`, "--mobile-glow": `${cyberTheme.glow}px` } as React.CSSProperties}><MobileInboxHeroHeader isFetching={lineConversationsQuery.isFetching} isRefreshing={manualRefreshActive} onRefresh={refreshLineInbox} unreadCount={visibleChatUnreadCount + visibleOrderUnreadCount} notificationLabel={`การแจ้งเตือน · ${visibleChatUnreadCount + visibleOrderUnreadCount} ยังไม่อ่าน`} onToggleNotifications={() => setNotificationOpen(value => !value)} appUpdateReady={appUpdateReady} appUpdateBusy={appUpdateBusy} appInstalled={appInstalled} onUpdate={() => { void updateApp(); }} onInstall={() => { void installApp(); }} theme={cyberTheme} />{installGuideOpen ? <section className="mobile-inbox-install-guide"><div><strong>{isAppleMobileDevice() ? "เพิ่ม BB Inbox บนหน้าจอหลัก" : "ติดตั้ง BB Inbox"}</strong><small>{isAppleMobileDevice() ? "ใน Safari แตะ แชร์ → เพิ่มไปยังหน้าจอโฮม → เปิด “Open as Web App” → เพิ่ม" : "เปิดหน้านี้ด้วย Chrome หรือ Edge แล้วกด “ติดตั้งแอป” เพื่อเปิดหน้าต่างติดตั้งจากเบราว์เซอร์"}</small></div><button type="button" onClick={() => setInstallGuideOpen(false)} aria-label="ปิดคำแนะนำ">ปิด</button></section> : null}<div className="mobile-inbox-tabs"><button type="button" className="platform-facebook" onClick={() => setPlatform("facebook")}><Facebook /><span>FB</span><b className="mobile-inbox-tab-count">{visibleFilteredThreads.length}{canLoadMoreThreads ? "+" : ""}</b></button><button type="button" className="platform-line is-active"><MessageCircle /><span>LINE</span><b className="mobile-inbox-tab-count">{lineConversationsQuery.data?.length ?? 0}</b></button></div><ArcReactorGauge isLoading={chatConfiguredQuery.isLoading || (hasConfig && lineConversationsQuery.isLoading)} theme={cyberTheme} /><div className="mobile-line-embedded"><LineChat compact surface="mobile" /></div>
    {notificationOpen ? (
      <section className="mobile-inbox-notification-panel">
        <div className="mobile-inbox-notification-head"><strong>การแจ้งเตือน</strong><div className="mobile-inbox-notification-actions">{notificationTab === "message" ? <button type="button" className="mobile-inbox-notification-read" onClick={markAllNotificationsRead}><Check /><span>อ่านข้อความแล้ว</span></button> : null}<button type="button" className="mobile-inbox-notification-sound" onClick={toggleNotificationSound}>{notificationSoundEnabled ? <Volume2 /> : <VolumeX />}<span>{notificationSoundEnabled ? "เปิดเสียง" : "ปิดเสียง"}</span></button></div></div>
        <div className="mobile-inbox-notification-summary" role="group" aria-label="เลือกประเภทการแจ้งเตือน"><button type="button" aria-pressed={notificationTab === "message"} className={notificationTab === "message" ? "is-active" : ""} onClick={() => setNotificationTab("message")}>ข้อความใหม่ <b>{visibleChatUnreadCount}</b></button><button type="button" aria-pressed={notificationTab === "order"} className={notificationTab === "order" ? "is-active" : ""} onClick={() => setNotificationTab("order")}>ออเดอร์ใหม่ <b>{visibleOrderUnreadCount}</b></button></div>
        {notificationItemsForTab.length ? (
          <div className="mobile-inbox-notification-list">
            {notificationItemsForTab.slice(0, 20).map(item => (
              <button type="button" key={item.key} onClick={() => { void openNotificationRoom(item); }}>
                <strong>{item.kind === "order" ? "📦 " : ""}{item.customerName || "ลูกค้า"}</strong>
                <small><Facebook /> {item.pageName || item.pageId} · {timeLabel(item.messageAt)}</small>
                <small>{item.message}</small>
                {item.kind === "order" ? <small>เลขออเดอร์: {item.orderNumber || "ไม่ระบุ"}{item.count > 1 ? ` · รวม ${item.count} รายการ` : ""}</small> : null}
              </button>
            ))}
          </div>
        ) : <p className="mobile-inbox-notification-empty">{notificationTab === "order" ? "ยังไม่มีออเดอร์ใหม่สำหรับเพจนี้" : "ยังไม่มีข้อความใหม่สำหรับเพจนี้"}</p>}
      </section>
    ) : null}
    {drawerOpen && !customPanel ? <><button type="button" aria-label="ปิดเมนู" className="mobile-inbox-drawer-scrim" onClick={() => setDrawerOpen(false)} /><aside className="mobile-inbox-drawer"><div className="mobile-inbox-drawer-head"><strong>เมนูจัดการแชท</strong><button type="button" onClick={() => setDrawerOpen(false)}><X /></button></div><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-theme"); }}><Palette /><span>ธีม</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-background"); }}><ImagePlus /><span>พื้นหลัง · ROOM 04</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-stock"); }}><Boxes /><span>คลังสินค้า · Product Master</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/best-sellers"); }}><TrendingUp /><span>สินค้าขายดี · Bestseller</span></button></aside></> : null}
    {customPanel === "theme" ? <section className="mobile-inbox-custom-panel"><div className="mobile-inbox-theme-panel-head"><div><strong>ธีมแอป</strong><small>จาก app_themes · เลือกแล้วเห็นผลทันที</small></div><button type="button" onClick={() => setCustomPanel(null)}><X /></button></div><MobileInboxDisplayPaletteControl palette={displayPalette} onChange={updateDisplayPalette} /><div className="mobile-inbox-theme-grid">{themeOptions.map(preset => <button type="button" key={`${preset.name}-${preset.preset}`} className={`mobile-inbox-theme-swatch ${cyberTheme.name === preset.name ? "is-active" : ""}`} style={{ "--swatch-bg": preset.bg, "--swatch-primary": preset.primary, "--swatch-accent": preset.accent } as React.CSSProperties} onClick={() => chooseTheme(preset)}><span className="mobile-inbox-theme-swatch-light" /><span>{preset.name}</span>{cyberTheme.name === preset.name ? <Check /> : null}</button>)}</div></section> : null}
    {customPanel === "stock" ? <MobileStockPanel onClose={() => setCustomPanel(null)} /> : null}
    <nav className="mobile-inbox-bottom-nav"><button type="button" className="is-active" onClick={() => { setPlatform("line"); }}><MessagesSquare /><span>ข้อความ</span></button><button type="button" onClick={() => { document.querySelector<HTMLInputElement>(".line-mobile-search input")?.focus(); }}><Search /><span>ค้นหา</span></button><button type="button" onClick={openDrawer}><Menu /><span>เมนู</span></button></nav></main>
  return <main onPointerDown={handlePagePointerDown} className="mobile-inbox-page chat-visual-scope mobile-inbox-themed" style={{ "--mobile-bg": cyberTheme.bg, "--mobile-surface": cyberTheme.surface, "--mobile-primary": cyberTheme.primary, "--mobile-accent": cyberTheme.accent, "--mobile-radius": `${cyberTheme.radius}px`, "--mobile-glow": `${cyberTheme.glow}px` } as React.CSSProperties}>
    <ArcReactorGauge isLoading={chatConfiguredQuery.isLoading || (hasConfig && threadsQuery.isLoading)} theme={cyberTheme} />
    <section className="mobile-inbox-chat-sync-status" aria-label="สถานะการโหลดห้องแชท" aria-live="polite">
      <strong title="นับห้องไม่ซ้ำจาก page_id + thread_id · ไม่ใช่จำนวน records">CHAT_HUB · ห้องไม่ซ้ำ {chatHubSnapshotRows.length}/{CHAT_HUB_MAX_ROOM_COUNT}</strong>
      <span>{chatStatusLine}</span>
    </section>
    <MobileInboxHeroHeader isFetching={threadsQuery.isFetching} isRefreshing={manualRefreshActive} onRefresh={refreshInbox} unreadCount={visibleChatUnreadCount + visibleOrderUnreadCount} notificationLabel={`การแจ้งเตือน · ${visibleChatUnreadCount + visibleOrderUnreadCount} ยังไม่อ่าน`} onToggleNotifications={() => setNotificationOpen(value => !value)} appUpdateReady={appUpdateReady} appUpdateBusy={appUpdateBusy} appInstalled={appInstalled} onUpdate={() => { void updateApp(); }} onInstall={() => { void installApp(); }} theme={cyberTheme} />
    {notificationOpen ? (
      <section className="mobile-inbox-notification-panel">
        <div className="mobile-inbox-notification-head"><strong>การแจ้งเตือน · {visibleChatUnreadCount + visibleOrderUnreadCount} ยังไม่อ่าน</strong><div className="mobile-inbox-notification-actions">{notificationTab === "message" ? <button type="button" className="mobile-inbox-notification-read" onClick={markAllNotificationsRead}><Check /><span>อ่านข้อความแล้ว</span></button> : null}<button type="button" className="mobile-inbox-notification-sound" onClick={toggleNotificationSound}>{notificationSoundEnabled ? <Volume2 /> : <VolumeX />}<span>{notificationSoundEnabled ? "เปิดเสียง" : "ปิดเสียง"}</span></button></div></div>
        <div className="mobile-inbox-notification-summary" role="group" aria-label="เลือกประเภทการแจ้งเตือน"><button type="button" aria-pressed={notificationTab === "message"} className={notificationTab === "message" ? "is-active" : ""} onClick={() => setNotificationTab("message")}>ข้อความใหม่ <b>{visibleChatUnreadCount} ยังไม่อ่าน</b></button><button type="button" aria-pressed={notificationTab === "order"} className={notificationTab === "order" ? "is-active" : ""} onClick={() => setNotificationTab("order")}>ออเดอร์ใหม่ <b>{visibleOrderUnreadCount} ยังไม่อ่าน</b></button></div>
        {notificationItemsForTab.length ? (
          <div className="mobile-inbox-notification-list">
            {notificationItemsForTab.slice(0, 20).map(item => (
              <button type="button" key={item.key} onClick={() => { void openNotificationRoom(item); }}>
                <strong>ยังไม่อ่าน · {item.kind === "order" ? "📦 " : ""}{item.customerName || "ลูกค้า"}</strong>
                <small><Facebook /> {item.pageName || item.pageId} · {timeLabel(item.messageAt)}</small>
                <small>{item.message}</small>
                {item.kind === "order" ? <small>เลขออเดอร์: {item.orderNumber || "ไม่ระบุ"}{item.count > 1 ? ` · รวม ${item.count} รายการ` : ""}</small> : null}
              </button>
            ))}
          </div>
        ) : <p className="mobile-inbox-notification-empty">{notificationTab === "order" ? "ยังไม่มีออเดอร์ใหม่สำหรับเพจนี้" : "ยังไม่มีข้อความใหม่สำหรับเพจนี้"}</p>}
      </section>
    ) : null}
    {installGuideOpen ? <section className="mobile-inbox-install-guide"><div><strong>{isAppleMobileDevice() ? "เพิ่ม BB Inbox บนหน้าจอหลัก" : "ติดตั้ง BB Inbox"}</strong><small>{isAppleMobileDevice() ? "ใน Safari แตะ แชร์ → เพิ่มไปยังหน้าจอโฮม → เปิด “Open as Web App” → เพิ่ม" : "เปิดหน้านี้ด้วย Chrome หรือ Edge แล้วกด “ติดตั้งแอป” เพื่อเปิดหน้าต่างติดตั้งจากเบราว์เซอร์"}</small></div><button type="button" onClick={() => setInstallGuideOpen(false)} aria-label="ปิดคำแนะนำ">ปิด</button></section> : null}
    {drawerOpen && !customPanel ? <><button type="button" aria-label="ปิดเมนู" className="mobile-inbox-drawer-scrim" onClick={() => setDrawerOpen(false)} /><aside className="mobile-inbox-drawer"><div className="mobile-inbox-drawer-head"><strong>เมนูจัดการแชท</strong><button type="button" onClick={() => setDrawerOpen(false)}><X /></button></div><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-theme"); }}><Palette /><span>ธีม</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-background"); }}><ImagePlus /><span>พื้นหลัง · ROOM 04</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-stock"); }}><Boxes /><span>คลังสินค้า · Product Master</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/best-sellers"); }}><TrendingUp /><span>สินค้าขายดี · Bestseller</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-frame"); }}><MessagesSquare /><span>กรอบแชท</span></button><button type="button" onClick={() => { setDrawerOpen(false); setLocation("/mobile-sound"); }}><Volume2 /><span>เสียง</span></button><a className="mobile-inbox-drawer-link" href="https://bbstorefullv-1.vercel.app/" target="_blank" rel="noreferrer"><ExternalLink /><span>เช็คเลขพัสดุ</span><small>กรอกเบอร์โทรลูกค้า</small></a></aside></> : null}
    {customPanel === "theme" ? <section className="mobile-inbox-custom-panel"><div className="mobile-inbox-theme-panel-head"><div><strong>ธีมแอป</strong><small>จาก app_themes · เลือกแล้วเห็นผลทันที</small></div><button type="button" onClick={() => setCustomPanel(null)}><X /></button></div><MobileInboxDisplayPaletteControl palette={displayPalette} onChange={updateDisplayPalette} /><div className="mobile-inbox-theme-grid">{themeOptions.map(preset => <button type="button" key={`${preset.name}-${preset.preset}`} className={`mobile-inbox-theme-swatch ${cyberTheme.name === preset.name ? "is-active" : ""}`} style={{ "--swatch-bg": preset.bg, "--swatch-primary": preset.primary, "--swatch-accent": preset.accent } as React.CSSProperties} onClick={() => chooseTheme(preset)}><span className="mobile-inbox-theme-swatch-light" /><span>{preset.name}</span>{cyberTheme.name === preset.name ? <Check /> : null}</button>)}</div></section> : null}
    {customPanel === "frame" ? <section className="mobile-inbox-custom-panel"><div className="mobile-inbox-theme-panel-head"><div><strong>กรอบแชท</strong><small>พรีวิว · กดเพื่อใช้เป็นกรอบหลักทุกห้อง</small></div><button type="button" onClick={() => setCustomPanel(null)}><X /></button></div><div className="mobile-inbox-frame-grid">{frameOptions.map(option => <button type="button" key={option.id} onClick={() => { saveCyberFrame(option.id); saveCyberFrameRoom("__default__", option.id); setCyberFrame(option.id); setCyberFrameRooms(readCyberFrameRooms()); setCustomPanel(null); }} className={`mobile-inbox-frame-preview cyber-frame-card cyber-frame-${option.id} ${frameForRoom(selectedKey) === option.id ? "is-active" : ""}`}><strong>{option.name}</strong><small>{option.id.toUpperCase()}</small></button>)}</div></section> : null}
    {customPanel === "sound" ? <section className="mobile-inbox-custom-panel mobile-inbox-sound-panel"><div className="mobile-inbox-theme-panel-head"><div><strong>เสียงแจ้งเตือน</strong><small>เสียงจาก ROOM 04 · public.app_sounds</small></div><button type="button" onClick={() => setCustomPanel(null)}><X /></button></div><Volume2 className="mx-auto my-4 h-12 w-12 text-[var(--mobile-primary)]" /><p>เสียงสำรองสำหรับ Order (ระบบใหม่)</p><select className="mobile-inbox-sound-select" value={orderPageSounds.__default__ ?? ""} onChange={event => { setInboxOrderPageSound("__default__", event.target.value || null); setOrderPageSounds(readInboxOrderPageSounds()); }}><option value="">เสียงสังเคราะห์เริ่มต้น</option>{soundOptions.map(option => <option key={option.key} value={option.key}>{option.name} · {option.eventType}</option>)}</select>{availableOrderSoundPages.length ? <div className="mobile-inbox-order-sound-settings">{availableOrderSoundPages.map(([pageId, pageName]) => <label key={pageId}><span>{pageName}</span><select className="mobile-inbox-sound-select" value={orderPageSounds[pageId] ?? ""} onChange={event => { const value = event.target.value; setInboxOrderPageSound(pageId, value || null); setOrderPageSounds(readInboxOrderPageSounds()); }}><option value="">ใช้เสียงสำรอง</option>{soundOptions.map(option => <option key={option.key} value={option.key}>{option.name} · {option.eventType}</option>)}</select></label>)}</div> : <small>ยังไม่พบเพจที่ใช้ตั้งค่าเสียง</small>}<p className="mt-3">เสียงแจ้งเตือนข้อความทั่วไป</p><select className="mobile-inbox-sound-select" value={selectedSoundKey} onChange={event => { const option = soundOptions.find(item => item.key === event.target.value); setSelectedSoundKey(event.target.value); setChatNotificationSound(event.target.value, option?.volume); }}><option value="">เสียงสังเคราะห์เริ่มต้น</option>{soundOptions.map(option => <option key={option.key} value={option.key}>{option.name} · {option.eventType}</option>)}</select><button type="button" className="mobile-inbox-sound-test" onClick={() => { void unlockChatNotificationAudio(); playChatNotificationSound(); }}>ทดลองเล่นเสียงข้อความ</button></section> : null}
    {customPanel === "stock" ? <MobileStockPanel onClose={() => setCustomPanel(null)} /> : null}
    <div className={`mobile-inbox-tabs${searchOpen ? " is-searching" : ""}`}><button type="button" className="platform-facebook is-active" aria-label={`Facebook ${normalVisibleFilteredThreads.length}${canLoadMoreThreads ? "+" : ""} ห้อง`}><Facebook /><span>FB</span><b className="mobile-inbox-tab-count">{normalVisibleFilteredThreads.length}{canLoadMoreThreads ? "+" : ""}</b></button><button type="button" className="platform-line" onClick={() => setPlatform("line")} aria-label={`LINE ${lineConversationsQuery.data?.length ?? 0} ห้อง`}><MessageCircle /><span>LINE</span><b className="mobile-inbox-tab-count">{lineConversationsQuery.data?.length ?? 0}</b></button><div className="mobile-inbox-tab-search">{searchOpen ? <div className="mobile-inbox-search-slot"><div className={`mobile-inbox-search cyber-frame-card cyber-frame-${frameForRoom(selectedKey)}`}><Search /><Input ref={searchInputRef} autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="ชื่อ / เบอร์ / ORD / พัสดุ…" aria-label="ระบบค้นหาอัจฉริยะ: ค้นหาชื่อ เบอร์ เลขออเดอร์ เลขพัสดุ รหัสไปรษณีย์ หรือที่อยู่" /><button type="button" className="mobile-inbox-search-close" onClick={() => { setSearch(""); setSearchOpen(false); }} aria-label="ซ่อนระบบค้นหาอัจฉริยะ"><X /></button></div></div> : <div className="mobile-inbox-search-collapsed"><button type="button" className={`mobile-inbox-search-toggle${search.trim() ? " is-active" : ""}`} onClick={() => setSearchOpen(true)} aria-label="เปิดระบบค้นหาอัจฉริยะ" title="ระบบค้นหาอัจฉริยะ" aria-expanded="false"><Search /><span>ค้นหา</span>{search.trim() ? <span className="mobile-inbox-search-active-dot" aria-hidden="true" /> : null}</button></div>}</div></div>
    {filter === "order" && visibleOrderNotifications.length ? <section className="mobile-inbox-order-alerts" aria-live="polite" aria-label={`ออเดอร์ใหม่ ${visibleOrderUnreadCount} รายการยังไม่อ่าน`}><header><strong>ออเดอร์ใหม่ · {visibleOrderUnreadCount} ยังไม่อ่าน</strong><small>การแจ้งเตือนจาก inbox_alerts</small></header><div className="mobile-inbox-notification-list">{visibleOrderNotifications.slice(0, 5).map(item => <button type="button" key={item.key} onClick={() => { void openNotificationRoom(item); }}><strong>📦 {item.customerName || "ลูกค้า"}</strong><small><Facebook /> {item.pageName || item.pageId} · {timeLabel(item.messageAt)}</small><small>{item.message}</small><small>เลขออเดอร์: {item.orderNumber || "ไม่ระบุ"}{item.count > 1 ? ` · รวม ${item.count} รายการ` : ""}</small></button>)}</div></section> : null}
    <section className="mobile-inbox-list-panel">
      <section className={`mobile-inbox-led-hud${search.trim() ? " is-searching" : ""}`} key={search.trim() || "idle"} aria-live="polite">
        <div className="mobile-inbox-led-title"><span className="mobile-inbox-led-lamps" aria-hidden="true">● ● ● ● ● ●</span><strong>{search.trim() ? "ORDER RADAR // LOCK" : "BB STORE"}</strong><span className="mobile-inbox-led-live">{search.trim() ? `${filteredThreads.length} MATCH` : "LIVE"}</span></div>
        {search.trim() ? <div className="mobile-inbox-led-results" aria-label="ผลค้นหา ORDER RADAR">
          {parcelSearchCards.slice(0, 8).map((card, index) => <ParcelSearchCard key={`radar-parcel-${String(card.row.upsert_key ?? card.row.order_number ?? card.row.tracking_number ?? index)}`} row={card.row} thread={card.thread} copied={copiedTrackingMessage} onCopy={value => void copyTrackingMessage(value)} onOpen={selectRoom} trackingNumberOnly={false} />)}
          {searchOrderRows.slice(0, 8).map((row, index) => {
            const roomKey = currentInboxChatLinkKey(row);
            const thread = roomKey ? threadByCurrentRoomKey.get(roomKey) : undefined;
            return <SearchOrderCard key={`radar-order-${String(row.upsert_key ?? row.order_number ?? index)}`} row={row} thread={thread} copied={copiedTrackingMessage} onCopy={value => void copyTrackingMessage(value)} onOpen={selectRoom} />;
          })}
          {!parcelSearchCards.length && !searchOrderRows.length ? <p className="mobile-inbox-led-empty">ไม่พบออเดอร์หรือเลขพัสดุที่ตรงกับคำค้น</p> : null}
        </div> : <MobileInboxStockMovementTicker movements={recentStockMovements} />}
      </section>
      <div className="mobile-inbox-filters"><select aria-label="เลือกเพจ" value={pageFilter} onChange={event => setPageFilter(event.target.value)}><option value="all">ทุกเพจ</option>{availablePages.map(([pageId, pageName]) => <option key={pageId} value={pageId}>{pageName}</option>)}</select>{([ ["all", "ทั้งหมด"], ["order", "ออเดอร์"], ["tracking", "เลขพัสดุ"], ["unread", `ยังไม่อ่าน ${visibleUnreadRoomCount}`] ] as const).map(([value, label]) => <button key={value} type="button" className={filter === value ? "is-active" : ""} onClick={() => setFilter(value)}>{label}{value === "order" ? <span className="mobile-inbox-filter-count" aria-label={`${currentOrderCount} เลขออเดอร์ไม่ซ้ำในรอบธุรกิจ`}>{currentOrderCount}</span> : value === "tracking" ? <span className="mobile-inbox-filter-count" aria-label={`${trackingRoomCount} เลขพัสดุที่ยังไม่ส่ง`}>{trackingRoomCount}</span> : null}</button>)}</div>
        {chatConfiguredQuery.isLoading ? null : !hasConfig ? <div className="mobile-inbox-empty"><MessageCircle /><p>ยังไม่พบการเชื่อมต่อ Chat จาก Server</p><button type="button" onClick={() => setLocation("/secret-gallery")}>ตรวจการเชื่อมต่อ</button></div> : filter !== "order" && filter !== "tracking" && threadsQuery.isError && !threadsQuery.data ? <div className="mobile-inbox-empty"><MessageCircle /><p>โหลดห้องแชทไม่สำเร็จ</p><small>ฐานข้อมูลแชทตอบช้าหรือเชื่อมต่อไม่สำเร็จ</small><button type="button" onClick={() => void threadsQuery.refetch()}>ลองโหลดอีกครั้ง</button></div> : (filter === "order" && eclipseOrderQuery.isLoading) || (filter === "tracking" && currentInboxQuery.isLoading) ? null : isParcelSearch && parcelSearchQuery.isLoading ? null : filter !== "order" && filter !== "tracking" && threadsQuery.isLoading ? null : <>{isTrackingSearchTerm(search) && parcelSearchQuery.isError ? <div className="mobile-inbox-empty"><MessageCircle /><p>ค้นเลขจาก parcels ไม่สำเร็จ</p><button type="button" onClick={() => void parcelSearchQuery.refetch()}>ลองอีกครั้ง</button></div> : null}{(filter === "order" || filter === "tracking") ? (visibleCurrentRows.length === 0 ? <div className="mobile-inbox-empty"><MessageCircle /><p>{filter === "order" ? "ไม่พบออเดอร์" : "ไม่พบเลขพัสดุ"}</p></div> : <div className="mobile-inbox-threads mobile-inbox-current-threads">{visibleCurrentRows.map((row, index) => { const linkedThread = threadByCurrentRoomKey.get(currentInboxChatLinkKey(row)); return <CurrentInboxRoomCard key={currentInboxChatLinkKey(row) || String(row.order_inbox_id ?? index)} row={row} thread={linkedThread} mode={filter} onOpen={selectRoom} onCopyMessage={value => void copyTrackingMessage(value)} copiedMessage={copiedTrackingMessage} />; })}</div>) : (normalFilteredThreads.length === 0 ? <div className="mobile-inbox-empty"><MessageCircle /><p>{filter === "unread" ? "ไม่มีห้องที่ยังไม่อ่าน" : unlinkedParcelRows.length ? "พบพัสดุด้านบน แต่ยังไม่มีห้องแชท" : "ไม่พบห้องแชท"}</p></div> : <div className="mobile-inbox-threads">{normalVisibleFilteredThreads.map(thread => { const chatLinkKey = thread.chatLinkKey || `${thread.pageId}_${thread.threadId}`; return <MobileInboxThreadCard key={thread.key} thread={thread} currentInboxRow={currentInboxByRoomKey.get(chatLinkKey)} selected={selected?.key === thread.key} showOrderIcon={filter === "all"} onOpen={selectRoom} />; })}</div>)}</>}
      {canLoadMoreThreads ? <button type="button" onClick={() => void loadMoreThreads()} disabled={loadingMoreThreads} className="mx-auto my-4 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-black/30 px-5 text-sm text-white/80 disabled:opacity-50">{loadingMoreThreads ? <><LoaderCircle className="h-4 w-4 animate-spin" />กำลังโหลดห้องเพิ่ม…</> : <>โหลดอีก 50 ห้อง{filteredThreads.length > visibleThreadCount ? ` · ${Math.min(50, filteredThreads.length - visibleThreadCount)} พร้อมแสดง` : ""}</>}</button> : null}
    </section>
    <nav className="mobile-inbox-bottom-nav"><button type="button" className="is-active" onClick={returnToInbox}><MessagesSquare /><span>ข้อความ</span></button><button type="button" onClick={() => { returnToInbox(); setSearchOpen(true); requestAnimationFrame(() => searchInputRef.current?.focus()); }}><Search /><span>ค้นหา</span></button><button type="button" onClick={openDrawer}><Menu /><span>เมนู</span></button></nav>
    {openRoom && selected ? <div className="mobile-inbox-deck-bridge" aria-hidden="true">
      <OrderDeckFrame surface="mobile" pageId={selectedPageId} pageName={selected.pageName || "ไม่ระบุเพจ"} threadId={selectedThreadId} customerName={selected.customerName || "ลูกค้า"} customerPhone={String(selected.customerPhone || selected.phone || "")} selectedCustomerMessage={selectedOrderMessageText} onProductImagesSelected={receiveProductImages} onProductImagesResponse={(product, imageCount) => { if (imageCount === 0) setLoadingProduct(current => !product || current === product ? null : current); }} onProductIndexReady={setDeckImageProducts} sharedHighlights={sharedProductHighlights} onFeaturedProductsChange={saveSharedProductHighlights} productImagesRequest={productImagesRequest} onClose={() => {}} />
    </div> : null}
    {openRoom && selected ? <div className="mobile-inbox-conversation"><div className="mobile-inbox-conversation-shell"><header className="mobile-inbox-conversation-header"><button type="button" aria-label="กลับไปหน้ารวมแชท" onClick={closeRoom}><ArrowLeft /></button><span className="mobile-inbox-avatar">{profileAvatar(selected)}</span><div className="min-w-0 flex-1"><strong className="block truncate">{selected.customerName || ""}</strong><small>{selected.pageName || "ไม่ระบุเพจ"}</small></div><button type="button" className="mobile-inbox-room-search-button" aria-label="ค้นหาในแชท" title="ค้นหาในแชท" onClick={() => { setRoomSearchOpen(true); requestAnimationFrame(() => roomSearchInputRef.current?.focus()); }}><Search /></button>{selectedMetaConversationUrl ? <a href={selectedMetaConversationUrl} target="_blank" rel="noreferrer" className="mobile-inbox-meta-link-button" aria-label="เปิดห้องนี้ใน Meta Business Suite" title="เปิดห้องนี้ใน Meta Business Suite"><ExternalLink /><span>Meta</span></a> : null}<button type="button" onClick={openOrderDeck} className="mobile-inbox-order-summary-button" aria-label="เปิดหน้าสรุปบิล" title="เปิดหน้า DRΛKSIDE · ORDER DECK ทันที"><Clipboard /><span>🧾สรุปบิล</span></button></header>{roomSearchOpen ? <section className="mobile-inbox-room-search-panel" aria-label="ค้นหาห้องแชท"><div className="mobile-inbox-room-search-head"><Search /><Input ref={roomSearchInputRef} autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="ชื่อ / เบอร์ / ORD / พัสดุ…" aria-label="ค้นหาในห้องแชท" /><button type="button" aria-label="ปิดการค้นหา" onClick={() => { setRoomSearchOpen(false); setSearch(""); }}><X /></button></div><div className="mobile-inbox-room-search-results">{search.trim() && filteredThreads.slice(0, 8).map(thread => { const tracking = String(thread.tracking_number ?? "").trim(); return <div className="mobile-inbox-room-search-result" key={thread.key}><strong>{thread.customerName || "ลูกค้า"}</strong><span>{thread.pageName || "Facebook"} · {tracking || thread.customerPhone || thread.latestOrderNumber || "พบห้องแชท"}</span>{tracking ? <button type="button" aria-label={`คัดลอกเลข ${tracking}`} title="คัดลอกเลขพัสดุ" onClick={() => void copyParcelTracking(tracking)}>{copiedParcelTracking === tracking ? <Check /> : <Copy />}</button> : <small>ยังไม่มีเลขพัสดุ</small>}</div>; })}{search.trim() && isParcelSearch && parcelSearchCards.slice(0, 8).map((card, index) => { const tracking = String(card.row.tracking_number ?? "").trim(); return <div className="mobile-inbox-room-search-parcel" key={`room-parcel-${tracking || index}`}><strong>{tracking || "ไม่ระบุเลข"}</strong><span>{card.thread?.customerName || String(card.row.phone_number ?? "พบจากโต๊ะเลข")}</span>{tracking ? <button type="button" aria-label={`คัดลอกเลข ${tracking}`} title="คัดลอกเลขพัสดุ" onClick={() => void copyParcelTracking(tracking)}>{copiedParcelTracking === tracking ? <Check /> : <Copy />}</button> : <small>ยังไม่มีเลขพัสดุ</small>}</div>; })}{!search.trim() ? <small>พิมพ์ชื่อ เบอร์ เลขออเดอร์ หรือเลขพัสดุ</small> : null}{search.trim() && !filteredThreads.length && !parcelSearchCards.length ? <small>ไม่พบห้องหรือเลขพัสดุ</small> : null}</div></section> : null}<div ref={timelineRef} onScroll={event => { const node = event.currentTarget; if (node.scrollTop <= 56) void loadOlderHistory(); stickTimelineToBottomRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48; }} className="mobile-inbox-timeline">{messagesQuery.isLoading && messages.length === 0 ? <MobileInboxRoomLoader /> : messagesQuery.isError && messages.length === 0 ? <div className="mobile-inbox-empty"><MessageCircle /><p>โหลดประวัติจากตารางแชทไม่สำเร็จ</p><button type="button" onClick={() => void messagesQuery.refetch()}>ลองโหลดใหม่</button></div> : messages.length ? timelineItems.map(item => {
              if (item.kind === "separator") return <div key={item.key} className="mobile-inbox-time-separator"><time>{item.label}</time></div>;
              const message = item.message as any;
              const outgoing = message.direction === "outbound" || message.senderType === "page";
              const text = messageText(message);
              const images = imageUrls(message.attachmentsJson);
              const imageLabelText = text.trim().replace(/^(?:📷|📸|🖼️?)\s*/u, "").trim();
              const mediaOnly = images.length > 0 && (!imageLabelText || /^\[รูปภาพ\]$|^ส่งรูปภาพ$/iu.test(imageLabelText));
              const roomFrame = frameForRoom(selected.key);
              const bubbleMeta = getChatBubbleMetadata(message, selected.pageName, selected.customerName);
              const tooltipId = `mobile-inbox-time-${encodeURIComponent(String(message.id))}`;
              return (
                <div key={message.id} className={`mobile-inbox-message-row ${outgoing ? "is-outgoing" : ""}`}>
                  <div className={`mobile-inbox-message ${mediaOnly ? "is-media-only" : "chat-bubble-frame"} ${!mediaOnly && roomFrame ? `cyber-frame-card cyber-frame-${roomFrame}` : ""}`} aria-describedby={!mediaOnly && item.tooltip ? tooltipId : undefined}>
                    {!mediaOnly && text ? <p>{text}</p> : null}
                    {images.map(url => <img key={url} src={url} alt="รูปภาพจากแชท" />)}
                    {!mediaOnly && bubbleMeta.senderLabel ? <small className="mobile-inbox-message-meta"><strong>{bubbleMeta.senderLabel}</strong></small> : null}
                    {!mediaOnly && item.tooltip ? <div className="mobile-inbox-message-footer"><time id={tooltipId} className="mobile-inbox-message-time" title={item.tooltip}>{item.tooltip}</time>{text.trim() ? <button type="button" className="mobile-inbox-message-copy" aria-label="คัดลอกข้อความ" title={copiedMessageId === String(message.id) ? "คัดลอกแล้ว" : "คัดลอกข้อความ"} onClick={event => { event.stopPropagation(); void copyChatMessageText(String(message.id), text); }}>{copiedMessageId === String(message.id) ? <Check /> : <Copy />}</button> : null}</div> : null}
                    {!mediaOnly ? <ChatFrameAccent active={outgoing && (uploading || sendReply.isPending)} /> : null}
                  </div>
                </div>
              );
            }) : historyPlaceholder}</div><div className="mobile-inbox-composer"><MobileInboxProductDock products={featuredImageProducts} visible={productDockVisible || Boolean(loadingProduct)} collapsed={productDockCollapsed} disabled={uploading || sendReply.isPending || replyImages.length >= 4 || Boolean(loadingProduct)} loadingProduct={loadingProduct} onSelect={requestProductImagesFromDeck} onToggleCollapsed={() => setProductDockCollapsed(value => !value)} />{emojiOpen ? <div className="mobile-inbox-emoji">{["😊", "👍", "🙏", "❤️", "📦"].map(emoji => <button type="button" key={emoji} onClick={() => { addEmoji(emoji); setEmojiOpen(false); }}>{emoji}</button>)}</div> : null}{replyImages.length ? <div className="mobile-inbox-attachment">{replyImages.map((image, index) => <span key={image.url} className="relative inline-flex items-center gap-1"><ImageLoadMeter src={image.url} alt={`ภาพแนบ ${index + 1}`} loading="eager" fetchPriority="high" imgClassName="h-10 w-10 rounded-md object-cover" showHud={false} /><button type="button" aria-label={`เอาภาพที่ ${index + 1} ออก`} onClick={() => setReplyImages(current => current.filter((_, imageIndex) => imageIndex !== index))}><X /></button></span>)}<small>{replyImages.length}/4</small><button type="button" className="mobile-inbox-clear-attachments" aria-label="ล้างภาพที่แนบทั้งหมด" title="ล้างภาพที่แนบทั้งหมด" disabled={uploading || sendReply.isPending} onClick={() => setReplyImages([])}><Brush /></button></div> : null}<ProgressCapsule active={uploading || sendReply.isPending || Boolean(loadingProduct)} label={uploading ? "กำลังอัปโหลดรายการภาพ" : loadingProduct ? "กำลังเตรียมสินค้า" : "กำลังส่งข้อความ"} percent={uploading ? uploadProgress : 0} className="mobile-inbox-progress" />{notice ? <div className="mobile-inbox-notice">{notice}</div> : null}<div className="mobile-inbox-compose-row"><input ref={fileRef} hidden multiple type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={event => { void handleUpload(Array.from(event.target.files ?? [])); event.currentTarget.value = ""; }} /><button type="button" aria-label="แนบภาพ" onClick={() => fileRef.current?.click()} disabled={uploading || replyImages.length >= 4}><Paperclip /></button><button type="button" aria-label="จ่อเลขพัสดุเข้าช่องแชท" className={selectedTrackingMessage ? "mobile-inbox-tracking-ready" : undefined} onClick={stageTrackingNumber} disabled={!selectedTrackingMessage} title={selectedTrackingMessage ? "จ่อข้อความเลขจาก ROOM 2 ลงช่องแชท" : "ห้องนี้ยังไม่มีเลขพัสดุ"}><PackageSearch /></button><ChatReplyScriptPicker disabled={!selectedCustomerId} onSelect={(text, title) => { setReplyText(current => current.trim() ? `${current.trim()}\n${text}` : text); setNotice(`ใส่สคริปต์ “${title}” ลงช่องแล้ว · ตรวจและกดส่งเอง`); }} /><Textarea ref={replyTextareaRef} value={replyText} onChange={event => setReplyText(event.target.value)} placeholder="พิมพ์ข้อความ…" disabled={!selectedCustomerId} className="field-sizing-fixed min-h-[38px] max-h-[256px] resize-none overflow-y-auto leading-6" onPaste={handleComposerPaste} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} /><button type="button" aria-label="อีโมจิ" onClick={() => setEmojiOpen(value => !value)}><Smile /></button><Button type="button" aria-label="ส่งข้อความ" onClick={send} disabled={sendReply.isPending || uploading || !selectedCustomerId || (!replyText.trim() && replyImages.length === 0)}>{sendReply.isPending ? <LoaderCircle className="animate-spin" /> : <Send />}</Button></div></div></div></div> : null}
    {orderDeckOpen && selected && typeof document !== "undefined" ? createPortal(
      <div className="mobile-inbox-order-deck" role="presentation" onClick={() => setOrderDeckOpen(false)}>
        <div ref={orderDeckDialogRef} tabIndex={-1} className="mobile-inbox-order-deck-panel" role="dialog" aria-modal="true" aria-label={`สรุปออเดอร์ · ${selected.customerName || "ลูกค้า"}`} onClick={event => event.stopPropagation()}>
      <OrderDeckFrame surface="mobile" pageId={selected.pageId} pageName={selected.pageName || "ไม่ระบุเพจ"} threadId={selected.threadId} customerName={selected.customerName || "ลูกค้า"} customerPhone={String(selected.customerPhone || selected.phone || "")} selectedCustomerMessage={selectedOrderMessageText} onProductSelected={receiveProductSelected} onProductImagesSelected={receiveProductImages} onProductImagesResponse={(product, imageCount) => { if (imageCount === 0) setLoadingProduct(current => !product || current === product ? null : current); }} onProductIndexReady={setDeckImageProducts} sharedHighlights={sharedProductHighlights} onFeaturedProductsChange={saveSharedProductHighlights} onSummaryReady={summary => { setReplyText(summary); setOrderDeckOpen(false); setNotice("สรุปบิลใส่ช่องตอบกลับแล้ว · ตรวจสอบก่อนกดส่ง"); }} onClose={() => setOrderDeckOpen(false)} />
        </div>
      </div>,
      document.body,
    ) : null}
    {summaryOpen ? <div className="mobile-inbox-summary-overlay" role="dialog" aria-modal="true"><section className="mobile-inbox-summary-panel"><header><div><small>ADMIN ORDER SUMMARY</small><h2>สรุปออเดอร์จากข้อความที่เลือก</h2></div><button type="button" onClick={() => setSummaryOpen(false)} aria-label="ปิดสรุปออเดอร์"><X /></button></header><p className="mobile-inbox-summary-hint">เริ่มจากข้อความที่คุณเลือกเอง · แก้ไขหรือเติมข้อมูลได้ก่อนกดอ่าน</p><Textarea autoFocus value={summaryText} onChange={event => { setSummaryText(event.target.value); setOrderSummary(null); }} placeholder="ข้อความที่เลือกจากลูกค้า…" className="mobile-inbox-summary-input" /><Input value={summaryProduct} onChange={event => { setSummaryProduct(event.target.value); setOrderSummary(null); }} placeholder="สินค้า / ตัวย่อสินค้า เช่น SIERRA_GREEN 2 คอต" className="mobile-inbox-summary-product" />{orderSummary ? <div className="mobile-inbox-summary-result"><div><small>ชื่อ</small><strong>{orderSummary.customerName}</strong></div><div><small>เบอร์</small><strong>{orderSummary.phone || "ไม่ระบุ"}</strong></div><div className="wide"><small>ที่อยู่</small><strong>{orderSummary.address || "ไม่ระบุ"}</strong></div><div><small>สินค้า</small><strong>{orderSummary.product}</strong></div><div><small>COD</small><strong>{orderSummary.cod}</strong></div><pre>{orderSummary.copyText}</pre><Button type="button" onClick={() => { setReplyText(orderSummary.copyText); setSummaryOpen(false); setNotice("ใส่ข้อความสรุปลงช่องตอบกลับแล้ว · ตรวจสอบก่อนส่ง"); }} className="wide bg-gradient-to-r from-fuchsia-600 to-cyan-500"><Send className="mr-2 h-4 w-4" />ใส่ลงช่องตอบกลับ</Button></div> : null}<footer><Button type="button" variant="outline" onClick={() => setSummaryOpen(false)}>ยกเลิก</Button><Button type="button" onClick={() => generateSummary.mutate({ rawText: summaryText, customerName: selected?.customerName || undefined, product: summaryProduct || undefined })} disabled={!summaryText.trim() || generateSummary.isPending} className="bg-gradient-to-r from-fuchsia-600 via-violet-600 to-emerald-500">{generateSummary.isPending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Clipboard className="mr-2 h-4 w-4" />}อ่านและสรุป</Button></footer></section></div> : null}
  </main>;
}
