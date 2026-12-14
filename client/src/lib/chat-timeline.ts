export type ChatTimelineTimestampInput = {
  direction?: string | null;
  senderType?: string | null;
  messageTimeDisplay?: string | null;
  pageMessageTimeTh?: string | null;
  customerMessageTimeTh?: string | null;
  timeTh?: string | null;
  time?: string | null;
  occurredAt?: string | null;
  occurred_at?: string | null;
  message_row_id?: string | number | null;
  isPending?: boolean;
};

export type ChatTimelineItem<T> =
  | { kind: "separator"; key: string; label: string }
  | { kind: "message"; key: string; message: T; tooltip: string };

function text(value: unknown): string {
  return String(value ?? "").trim();
}

function providerEventTimeMs(message: ChatTimelineTimestampInput): number | null {
  const iso = text(message.occurred_at) || text(message.occurredAt) || text(message.time);
  if (iso) {
    const parsed = new Date(iso).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  const outgoing = message.direction === "outbound" || message.senderType === "page" || message.senderType === "admin" || message.senderType === "agent";
  const display = text(outgoing ? message.pageMessageTimeTh : message.customerMessageTimeTh)
    || text(message.timeTh);
  const match = display.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (!match) return null;
  let year = Number(match[3]);
  if (year < 100) year += 2500;
  else if (year > 2400) year -= 543;
  const localAsUtc = Date.UTC(year, Number(match[2]) - 1, Number(match[1]), Number(match[4] ?? 0), Number(match[5] ?? 0), Number(match[6] ?? 0));
  return localAsUtc - 7 * 60 * 60 * 1000;
}

function rowSequence(message: ChatTimelineTimestampInput): bigint | null {
  const sequence = text(message.message_row_id);
  if (!/^\d+$/.test(sequence)) return null;
  try { return BigInt(sequence); } catch { return null; }
}

export function sortChatMessagesChronologically<T extends ChatTimelineTimestampInput>(messages: T[]): T[] {
  return messages
    .map((message, index) => ({ message, index, eventMs: providerEventTimeMs(message), sequence: rowSequence(message) }))
    .sort((a, b) => {
      if (a.eventMs !== null && b.eventMs !== null && a.eventMs !== b.eventMs) return a.eventMs - b.eventMs;
      if (a.eventMs === null && b.eventMs !== null && a.message.isPending) return 1;
      if (b.eventMs === null && a.eventMs !== null && b.message.isPending) return -1;
      if (a.sequence !== null && b.sequence !== null && a.sequence !== b.sequence) return a.sequence < b.sequence ? -1 : 1;
      return a.index - b.index;
    })
    .map(item => item.message);
}

function formatProviderIso(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    dateStyle: "long",
    timeStyle: "medium",
  }).format(date);
}

function dateKeyFromDisplay(value: string): string {
  const match = value.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/);
  if (!match) return "";
  let year = Number(match[3]);
  if (year < 100) year += 2500;
  return `${year}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

function formatDisplaySeparator(value: string): string {
  const match = value.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?/);
  if (!match) return value;
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  let year = Number(match[3]);
  if (year < 100) year += 2500;
  const day = Number(match[1]);
  const month = months[Number(match[2]) - 1];
  const time = match[4] && match[5] ? ` ${match[4].padStart(2, "0")}:${match[5]}` : "";
  return month ? `${day} ${month} ${year}${time}` : value;
}

export function getRoom2Timestamp(message: ChatTimelineTimestampInput) {
  const outgoing = message.direction === "outbound" || message.senderType === "page" || message.senderType === "admin" || message.senderType === "agent";
  const speakerTime = text(outgoing ? message.pageMessageTimeTh : message.customerMessageTimeTh);
  const thaiTime = speakerTime || text(message.timeTh);
  const providerIso = text(message.time) || text(message.occurredAt) || text(message.occurred_at);
  const displayTime = text(message.messageTimeDisplay);
  const source = displayTime || thaiTime || providerIso;
  if (!source) return { tooltip: "", separatorKey: "", separatorLabel: "" };

  if (thaiTime) {
    return {
      tooltip: displayTime || thaiTime,
      separatorKey: dateKeyFromDisplay(thaiTime),
      separatorLabel: formatDisplaySeparator(thaiTime),
    };
  }

  const formattedIso = providerIso ? formatProviderIso(providerIso) : "";
  const separatorKey = providerIso
    ? (() => {
      const date = new Date(providerIso);
      if (Number.isNaN(date.getTime())) return "";
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bangkok",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(date);
      const part = (type: string) => parts.find(item => item.type === type)?.value ?? "";
      return `${part("year")}-${part("month")}-${part("day")}`;
    })()
    : "";
  return {
    tooltip: displayTime || formattedIso,
    separatorKey,
    separatorLabel: formattedIso,
  };
}

export function buildChatTimelineItems<T extends ChatTimelineTimestampInput & { id?: string | number }>(messages: T[]): ChatTimelineItem<T>[] {
  const items: ChatTimelineItem<T>[] = [];
  let lastDateKey = "";
  sortChatMessagesChronologically(messages).forEach((message, index) => {
    const timestamp = getRoom2Timestamp(message);
    const messageKey = String(message.id ?? index);
    if (timestamp.separatorKey && timestamp.separatorKey !== lastDateKey) {
      items.push({
        kind: "separator",
        key: `time-${timestamp.separatorKey}-${messageKey}`,
        label: timestamp.separatorLabel,
      });
      lastDateKey = timestamp.separatorKey;
    }
    items.push({ kind: "message", key: messageKey, message, tooltip: timestamp.tooltip });
  });
  return items;
}
