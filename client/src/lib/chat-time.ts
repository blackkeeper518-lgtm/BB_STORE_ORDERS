const BANGKOK_TIME_ZONE = "Asia/Bangkok";

type BangkokParts = { year: number; month: string; day: string; hour: string; minute: string; second: string };

function bangkokParts(value: Date): BangkokParts | null {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BANGKOK_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(value);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const year = Number(get("year"));
  if (!year || !get("month") || !get("day") || !get("hour") || !get("minute") || !get("second")) return null;
  return { year, month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

function parseChatDate(value: string): Date | null {
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  const display = value.trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!display) return null;
  let year = Number(display[3]);
  if (year > 2400) year -= 543;
  if (year < 100) year += 1957;
  return new Date(Date.UTC(year, Number(display[2]) - 1, Number(display[1]), Number(display[4] ?? 0), Number(display[5] ?? 0), Number(display[6] ?? 0)) - 7 * 60 * 60 * 1000);
}

/** Facebook-style chat timestamp: time only today, Thai date + time for older messages. */
export function formatChatMessageTime(value: string | Date | null | undefined, now = new Date()): string {
  if (!value) return "";
  const date = value instanceof Date ? value : parseChatDate(value);
  if (!date || Number.isNaN(date.getTime())) return String(value);
  const message = bangkokParts(date);
  const current = bangkokParts(now);
  if (!message || !current) return String(value);
  if (message.year === current.year && message.month === current.month && message.day === current.day) {
    return `${message.hour}:${message.minute}`;
  }
  return `${message.day}/${message.month}/${message.year + 543} ${message.hour}:${message.minute}:${message.second}`;
}
