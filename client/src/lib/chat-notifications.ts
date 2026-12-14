import { getSupabase } from "./canonical";

export type ChatNotificationKind = "message" | "order" | "tracking";

export type ChatNotification = {
  key: string;
  threadKey: string;
  pageId: string;
  threadId: string;
  pageName: string;
  customerName: string;
  message: string;
  messageId: string | null;
  messageAt: string | null;
  orderNumber?: string | null;
  count: number;
  updatedAt: number;
  kind?: ChatNotificationKind;
};

export type ChatNotificationState = {
  version: 2;
  initialized: boolean;
  cursorRowId: string | null;
  seenMessageKeys: string[];
  pending: ChatNotification[];
  businessDay?: string;
  orderBaselineBusinessDay?: string;
};

// v3 resets cursors created by the old Cust/Pg message-row polling contract.
// inbox_alerts has its own alert_id sequence; reusing the old cursor can skip
// every new alert whose alert_id is below the stale message_row_id.
export const CHAT_NOTIFICATION_STATE_KEY = "bb-chat-notification-state-v3";
export const CHAT_NOTIFICATION_EVENT = "bb-chat-notifications-updated";
export const CHAT_NOTIFICATION_SETTINGS_EVENT = "bb-chat-notification-settings-updated";
export const CHAT_NOTIFICATION_PAGE_SETTINGS_KEY = "bb-chat-notification-page-settings-v1";
export const CHAT_NOTIFICATION_PAGE_SOUNDS_KEY = "bb-chat-notification-page-sounds-v1";
export const INBOX_ORDER_PAGE_SOUNDS_KEY = "bb-mobile-inbox-order-page-sounds-v1";
export const CHAT_SOUND_KEY = "nightops-chat-sound-v1";
const ALERTS_TABLE = "inbox_alerts";

function stateStorageKey(projectUrl?: string): string {
  const project = projectUrl?.trim().replace(/\/+$/, "").toLowerCase() || "default";
  return `${CHAT_NOTIFICATION_STATE_KEY}:${encodeURIComponent(project)}`;
}

function pageSettingsStorageKey(projectUrl?: string): string {
  const project = projectUrl?.trim().replace(/\/+$/, "").toLowerCase() || "default";
  return `${CHAT_NOTIFICATION_PAGE_SETTINGS_KEY}:${encodeURIComponent(project)}`;
}

function pageSoundsStorageKey(projectUrl?: string): string {
  const project = projectUrl?.trim().replace(/\/+$/, "").toLowerCase() || "default";
  return `${CHAT_NOTIFICATION_PAGE_SOUNDS_KEY}:${encodeURIComponent(project)}`;
}

export function readChatNotificationPageSettings(projectUrl?: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(pageSettingsStorageKey(projectUrl)) || "{}");
    if (!isRecord(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, boolean] => typeof entry[0] === "string" && typeof entry[1] === "boolean"));
  } catch {
    return {};
  }
}

export function readChatNotificationPageSounds(projectUrl?: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(pageSoundsStorageKey(projectUrl)) || "{}");
    if (!isRecord(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[0] === "string" && typeof entry[1] === "string" && entry[1].trim().length > 0));
  } catch { return {}; }
}

export function resolveChatNotificationSoundKey(pageId: string, pageSounds: Record<string, string>, fallbackSoundKey?: string): string | undefined {
  return pageSounds[pageId] || fallbackSoundKey;
}

export function setChatNotificationPageSound(pageId: string, soundKey: string | null, projectUrl?: string): void {
  const id = pageId.trim();
  if (typeof window === "undefined" || !id) return;
  try {
    const settings = readChatNotificationPageSounds(projectUrl);
    if (soundKey) settings[id] = soundKey;
    else delete settings[id];
    window.localStorage.setItem(pageSoundsStorageKey(projectUrl), JSON.stringify(settings));
    window.dispatchEvent(new Event(CHAT_NOTIFICATION_SETTINGS_EVENT));
  } catch { /* Keep settings usable when browser storage is unavailable. */ }
}

export function readInboxOrderPageSounds(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(INBOX_ORDER_PAGE_SOUNDS_KEY) || "{}");
    if (!isRecord(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[0] === "string" && typeof entry[1] === "string" && entry[1].trim().length > 0));
  } catch { return {}; }
}

export function resolveInboxOrderSoundKey(pageId: string, pageSounds: Record<string, string>, fallbackSoundKey?: string): string | undefined {
  return pageSounds[pageId] || fallbackSoundKey;
}

export function setInboxOrderPageSound(pageId: string, soundKey: string | null): void {
  const id = pageId.trim();
  if (typeof window === "undefined" || !id) return;
  try {
    const settings = readInboxOrderPageSounds();
    if (soundKey) settings[id] = soundKey;
    else delete settings[id];
    window.localStorage.setItem(INBOX_ORDER_PAGE_SOUNDS_KEY, JSON.stringify(settings));
    window.dispatchEvent(new Event(CHAT_NOTIFICATION_SETTINGS_EVENT));
  } catch { /* Keep settings usable when browser storage is unavailable. */ }
}

export function isChatNotificationPageEnabled(pageId: string, settings: Record<string, boolean>): boolean {
  return settings[pageId] !== false;
}

export function filterChatNotificationsForEnabledPages<T extends Pick<ChatNotification, "pageId">>(items: T[], settings: Record<string, boolean>): T[] {
  return items.filter(item => isChatNotificationPageEnabled(item.pageId, settings));
}

function emptyState(): ChatNotificationState {
  return {
    version: 2,
    initialized: false,
    cursorRowId: null,
    seenMessageKeys: [],
    pending: [],
    businessDay: bangkokBusinessDay(),
  };
}

function bangkokBusinessDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function getChatNotificationBusinessDay(now = new Date()): string {
  return bangkokBusinessDay(now);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function readChatNotificationState(projectUrl?: string): ChatNotificationState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = window.localStorage.getItem(stateStorageKey(projectUrl));
    if (!raw) return emptyState();
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value)) return emptyState();
    const cursorRowId = typeof value.cursorRowId === "string" && /^\d+$/.test(value.cursorRowId)
      ? value.cursorRowId
      : null;
    const seenMessageKeys = Array.isArray(value.seenMessageKeys)
      ? value.seenMessageKeys.filter((item): item is string => typeof item === "string").slice(-5000)
      : [];
    const pending = Array.isArray(value.pending)
      ? value.pending.filter((item): item is ChatNotification =>
          isRecord(item) && typeof item.threadKey === "string" && Number(item.count) > 0,
        )
      : [];
    return {
      version: 2,
      initialized: value.initialized === true && cursorRowId !== null,
      cursorRowId,
      seenMessageKeys,
      pending,
      businessDay: typeof value.businessDay === "string" ? value.businessDay : undefined,
      orderBaselineBusinessDay: typeof value.orderBaselineBusinessDay === "string" ? value.orderBaselineBusinessDay : undefined,
    };
  } catch {
    return emptyState();
  }
}

export function writeChatNotificationState(state: ChatNotificationState, projectUrl?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(stateStorageKey(projectUrl), JSON.stringify(state));
    window.dispatchEvent(new Event(CHAT_NOTIFICATION_EVENT));
  } catch {
    // Notifications continue in memory if storage is unavailable or full.
  }
}

export function setChatNotificationPageEnabled(pageId: string, enabled: boolean, projectUrl?: string): void {
  const id = pageId.trim();
  if (typeof window === "undefined" || !id) return;
  try {
    const settings = readChatNotificationPageSettings(projectUrl);
    settings[id] = enabled;
    window.localStorage.setItem(pageSettingsStorageKey(projectUrl), JSON.stringify(settings));
    if (!enabled) {
      const state = readChatNotificationState(projectUrl);
      writeChatNotificationState({ ...state, pending: state.pending.filter(item => item.pageId !== id) }, projectUrl);
    }
    window.dispatchEvent(new Event(CHAT_NOTIFICATION_SETTINGS_EVENT));
  } catch {
    // Keep the UI responsive even when browser storage is unavailable.
  }
}

function usableIdentifier(value: unknown): string {
  const raw = String(value ?? "").trim();
  return /^(?:null|undefined)$/i.test(raw) ? "" : raw;
}

function compareRowIds(left: string, right: string): number {
  if (/^\d+$/.test(left) && /^\d+$/.test(right)) {
    const a = BigInt(left);
    const b = BigInt(right);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  return left.localeCompare(right, undefined, { numeric: true });
}

function eventTimeMs(value: unknown): number | null {
  const parsed = Date.parse(String(value ?? "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function formatNotificationEventTime(occurredAt: unknown, fallback: unknown): string | null {
  const timestamp = eventTimeMs(occurredAt);
  if (timestamp === null) {
    const legacy = String(fallback ?? "").trim();
    return legacy || null;
  }
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(timestamp));
}

export function reconcileChatNotificationRows(
  state: ChatNotificationState,
  rows: Array<Record<string, unknown>>,
  now = Date.now(),
  observedCursorRowId?: string | null,
): { state: ChatNotificationState; newMessageCount: number; changed: ChatNotification[] } {
  const currentBusinessDay = bangkokBusinessDay(new Date(now));
  const sameBusinessDay = !state.businessDay || state.businessDay === currentBusinessDay;
  const pending = sameBusinessDay ? [...state.pending] : [];
  const changed: ChatNotification[] = [];
  let newMessageCount = 0;
  let nextCursorRowId = state.cursorRowId ?? "0";
  const seenMessageKeys = new Set(state.seenMessageKeys);

  for (const row of rows) {
    const isAlertRow = String(row._source_table ?? "") === ALERTS_TABLE;
    if (!isAlertRow) continue;
    const isBaselineOrder = row._baseline_order === true;
    const rowId = usableIdentifier(row.alert_id);
    if (!isBaselineOrder && /^\d+$/.test(rowId) && compareRowIds(rowId, nextCursorRowId) > 0) nextCursorRowId = rowId;
    const text = String(row.preview ?? "").trim();
    const orderNumber = usableIdentifier(row.order_number) || null;
    const alertType = String(row.alert_type ?? "").trim().toLowerCase();
    const kind: ChatNotificationKind | null = alertType === "new_order"
        ? "order"
        : alertType === "new_message"
        ? "message"
        : alertType === "tracking" || alertType === "new_tracking"
          ? "tracking"
        : null;
    if (!kind) continue;
    const pageId = String(row.page_id ?? "").trim();
    const threadId = String(row.thread_id ?? row.threadId ?? "").trim();
    if (!pageId || !threadId) continue;

    const hasAttachment = Boolean(row.has_attachment || row.attachment_url || row.attachment_urls || row.attachments_raw);
    if (!text && !hasAttachment && !orderNumber && kind !== "order") continue;

    const messageId = usableIdentifier(row.dedupe_key) || rowId || null;
    const seenKey = `${pageId}:${threadId}:${messageId || rowId}`;
    if (seenMessageKeys.has(seenKey)) continue;
    seenMessageKeys.add(seenKey);
    if (!state.initialized && !(isBaselineOrder && kind === "order")) continue;

    const threadKey = `${pageId}:${threadId}`;
    const existingIndex = pending.findIndex(item => {
      if (item.threadKey !== threadKey || (item.kind ?? "message") !== kind) return false;
      return kind !== "order" || item.messageId === messageId;
    });
    const existing = existingIndex >= 0 ? pending[existingIndex] : null;
    const occurredAt = String(row.occurred_at ?? "").trim();
    const eventTimestamp = eventTimeMs(occurredAt);
    const notification: ChatNotification = {
      key: existing?.key ?? (kind === "order" ? `${threadKey}:order:${messageId || rowId}` : `${threadKey}:${now}`),
      threadKey,
      pageId,
      threadId,
      pageName: String(row.page_name ?? "ไม่ระบุเพจ"),
      customerName: String(row.facebook_name ?? "").trim(),
      message: text || (orderNumber ? `ออเดอร์ ${orderNumber}` : kind === "order" ? "มีออเดอร์ใหม่" : "ส่งไฟล์แนบ"),
      messageId,
      // occurred_at is the canonical event time. alert_time_display is only a
      // fallback because it can be stale after an alert is retried.
      messageAt: formatNotificationEventTime(occurredAt, row.alert_time_display),
      orderNumber,
      count: (existing?.count ?? 0) + 1,
      // Sort and hydrate by the event time, not by the polling time.
      updatedAt: eventTimestamp ?? now,
      kind,
    };
    if (existingIndex >= 0) pending[existingIndex] = notification;
    else pending.push(notification);
    if (!isBaselineOrder) {
      changed.push(notification);
      newMessageCount += 1;
    }
  }

  const responseCursor = usableIdentifier(observedCursorRowId);
  if (/^\d+$/.test(responseCursor) && compareRowIds(responseCursor, nextCursorRowId) > 0) nextCursorRowId = responseCursor;
  pending.sort((a, b) => b.updatedAt - a.updatedAt);
  const nextState: ChatNotificationState = {
    version: 2,
    initialized: true,
    cursorRowId: nextCursorRowId,
    seenMessageKeys: Array.from(seenMessageKeys).slice(-5000),
    pending: pending.slice(0, 500),
    businessDay: currentBusinessDay,
    orderBaselineBusinessDay: state.orderBaselineBusinessDay,
  };
  return { state: nextState, newMessageCount, changed };
}

export function getPendingChatNotificationRooms(
  notifications: ChatNotification[],
  existingRoomKeys: ReadonlySet<string>,
  attemptedRoomUpdatedAt: ReadonlyMap<string, number>,
  limit = 20,
): ChatNotification[] {
  const latestByRoom = new Map<string, ChatNotification>();
  for (const item of notifications) {
    if (existingRoomKeys.has(item.threadKey)) continue;
    const attemptedAt = attemptedRoomUpdatedAt.get(item.threadKey);
    if (attemptedAt !== undefined && attemptedAt >= item.updatedAt) continue;
    const previous = latestByRoom.get(item.threadKey);
    if (!previous || item.updatedAt >= previous.updatedAt) latestByRoom.set(item.threadKey, item);
  }
  return Array.from(latestByRoom.values())
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(0, Math.max(0, Math.floor(limit)));
}

export function markChatNotificationsRead(state: ChatNotificationState, threadKey?: string): ChatNotificationState {
  return {
    ...state,
    pending: state.pending.filter(item => item.kind === "order" || (threadKey ? item.threadKey !== threadKey : false)),
  };
}

export function countUnreadChatMessages(state: ChatNotificationState): number {
  return state.pending.filter(item => (item.kind ?? "message") === "message").reduce((total, item) => total + Math.max(0, Number(item.count) || 0), 0);
}

export function countUnreadChatEvents(state: ChatNotificationState, kind: Exclude<ChatNotificationKind, "message">): number {
  return state.pending.filter(item => item.kind === kind).reduce((total, item) => total + Math.max(0, Number(item.count) || 0), 0);
}

function readSoundSettings(): { enabled: boolean; volume: number; tone?: string; soundKey?: string } {
  if (typeof window === "undefined") return { enabled: true, volume: 0.35 };
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(CHAT_SOUND_KEY) || "{}");
    if (!isRecord(value)) return { enabled: true, volume: 0.35 };
    const volume = Number(value.volume);
    return {
      enabled: value.enabled !== false,
      volume: Number.isFinite(volume) ? Math.min(1, Math.max(0.02, volume)) : 0.35,
      tone: typeof value.tone === "string" ? value.tone : undefined,
      soundKey: typeof value.soundKey === "string" ? value.soundKey : undefined,
    };
  } catch {
    return { enabled: true, volume: 0.35 };
  }
}

export function isChatNotificationSoundEnabled(): boolean {
  return readSoundSettings().enabled;
}

export function setChatNotificationSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAT_SOUND_KEY, JSON.stringify({ ...readSoundSettings(), enabled }));
  } catch {
    // Keep the in-memory control usable when local storage is unavailable.
  }
}

export function setChatNotificationSound(soundKey: string, volume?: number): void {
  if (typeof window === "undefined") return;
  try {
    const current = readSoundSettings();
    window.localStorage.setItem(CHAT_SOUND_KEY, JSON.stringify({ ...current, soundKey, volume: volume ?? current.volume, enabled: true }));
    window.dispatchEvent(new StorageEvent("storage", { key: CHAT_SOUND_KEY }));
  } catch {
    // Keep the current sound when storage is unavailable.
  }
}

let customSoundUrl = "";
let customSoundKey = "";
let customSoundExpiresAt = 0;

async function playConfiguredSound(settings: ReturnType<typeof readSoundSettings>): Promise<boolean> {
  if (!settings.soundKey) return false;
  const api = getSupabase("vault");
  if (!api) return false;
  try {
    let url = customSoundKey === settings.soundKey && customSoundExpiresAt > Date.now() ? customSoundUrl : "";
    if (!url) {
      const result = await api.from("app_sounds").select("sound_key,storage_bucket,storage_path,volume").eq("sound_key", settings.soundKey).eq("is_enabled", true).maybeSingle();
      const row = result.data as { storage_bucket?: string | null; storage_path?: string | null; volume?: number | null } | null;
      if (result.error || !row?.storage_path) return false;
      const signed = await api.storage.from(row.storage_bucket || "chat-sounds").createSignedUrl(row.storage_path, 300);
      if (signed.error || !signed.data?.signedUrl) return false;
      url = signed.data.signedUrl;
      customSoundKey = settings.soundKey; customSoundUrl = url; customSoundExpiresAt = Date.now() + 240_000;
    }
    const audio = new Audio(url);
    audio.volume = settings.volume;
    await audio.play();
    return true;
  } catch { return false; }
}

let audioContext: AudioContext | null = null;
let activeThemeSoundProfile = "default";

function themeSoundProfile(themeKey = ""): string {
  const key = themeKey.toUpperCase();
  if (/BLACK|OBSIDIAN|VOID|PHANTOM|OPERATOR|DARKSIDE/.test(key)) return "dark";
  if (/CRIMSON|RED|EMBER|INFERNO|MARS|FIREWALL/.test(key)) return "hot";
  if (/GOLD|AMBER|COPPER|SANDSTORM/.test(key)) return "metal";
  if (/MINT|EMERALD|TOXIC|LIME|RADIOACTIVE|SIGNAL-GREEN/.test(key)) return "green";
  if (/ARCTIC|LUNAR|CYAN|DEEP-SEA|OCEAN|STEEL|BLUE/.test(key)) return "cold";
  if (/VIOLET|PLASMA|LASER|MAGENTA|ROYAL|ULTRAVIOLET|PINK/.test(key)) return "violet";
  return "default";
}

export function setThemeSoundProfile(themeKey: string): void {
  activeThemeSoundProfile = themeSoundProfile(themeKey);
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const browserWindow = window as Window & { webkitAudioContext?: typeof AudioContext };
  const AudioContextCtor = window.AudioContext ?? browserWindow.webkitAudioContext;
  if (!AudioContextCtor) return null;
  audioContext ??= new AudioContextCtor();
  return audioContext;
}

export function playThemeUiSound(kind: "click" | "switch" = "click", themeKey?: string): void {
  const settings = readSoundSettings();
  if (!settings.enabled) return;
  if (themeKey) setThemeSoundProfile(themeKey);
  const context = getAudioContext();
  if (!context) return;
  const play = () => {
    if (context.state !== "running") return;
    const base = activeThemeSoundProfile === "dark" ? 104 : activeThemeSoundProfile === "hot" ? 196 : activeThemeSoundProfile === "metal" ? 278 : activeThemeSoundProfile === "green" ? 392 : activeThemeSoundProfile === "cold" ? 520 : activeThemeSoundProfile === "violet" ? 660 : 330;
    const start = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = activeThemeSoundProfile === "dark" ? "triangle" : kind === "switch" ? "sine" : "square";
    oscillator.frequency.setValueAtTime(base, start);
    oscillator.frequency.exponentialRampToValueAtTime(kind === "switch" ? base * 1.8 : base * 1.12, start + (kind === "switch" ? 0.16 : 0.045));
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.min(0.08, settings.volume * (kind === "switch" ? 0.22 : 0.12)), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + (kind === "switch" ? 0.19 : 0.065));
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + (kind === "switch" ? 0.2 : 0.075));
  };
  if (context.state === "suspended") void context.resume().then(play).catch(() => undefined);
  else play();
}

export async function unlockChatNotificationAudio(): Promise<void> {
  const context = getAudioContext();
  if (!context || context.state === "running") return;
  try {
    await context.resume();
  } catch {
    // The browser may still require another direct user gesture.
  }
}

export function playChatNotificationSound(pageId?: string, projectUrl?: string): void {
  const settings = readSoundSettings();
  if (!settings.enabled) return;
  const pageSoundKey = pageId ? resolveChatNotificationSoundKey(pageId, readChatNotificationPageSounds(projectUrl), settings.soundKey) : settings.soundKey;
  const selectedSettings = { ...settings, soundKey: pageSoundKey };
  void playConfiguredSound(selectedSettings).then(played => { if (!played) playSynthNotificationSound(selectedSettings); });
}

export function playInboxOrderNotificationSound(pageId: string): void {
  const settings = readSoundSettings();
  if (!settings.enabled) return;
  const pageSounds = readInboxOrderPageSounds();
  const soundKey = resolveInboxOrderSoundKey(pageId, pageSounds, pageSounds.__default__);
  const selectedSettings = { ...settings, soundKey };
  void playConfiguredSound(selectedSettings).then(played => { if (!played) playSynthNotificationSound(selectedSettings); });
}

function playSynthNotificationSound(settings: ReturnType<typeof readSoundSettings>): void {
  const context = getAudioContext();
  if (!context) return;

  const play = () => {
    if (context.state !== "running") return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    const profileBase = activeThemeSoundProfile === "dark" ? 120 : activeThemeSoundProfile === "hot" ? 260 : activeThemeSoundProfile === "metal" ? 360 : activeThemeSoundProfile === "cold" ? 720 : 520;
    const frequency = settings.tone === "bell" ? profileBase * 1.5 : settings.tone === "pop" ? profileBase : profileBase * 1.25;
    oscillator.type = settings.tone === "pop" || activeThemeSoundProfile === "hot" ? "square" : "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(settings.volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.29);
  };

  if (context.state === "suspended") {
    void context.resume().then(play).catch(() => undefined);
  } else {
    play();
  }
}
