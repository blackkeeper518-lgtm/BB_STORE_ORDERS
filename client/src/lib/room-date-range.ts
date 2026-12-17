import { orderDisplayTimestamp } from "@/lib/business-day";
import type { DateTimeRange } from "@/components/TelegramSentRangeCard";

export function roomRangeMs(range: DateTimeRange) {
  const wall = (date: string, time: string, seconds = 0) => Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
    Number(time.slice(0, 2)),
    Number(time.slice(3, 5)),
    seconds,
  );
  return { fromMs: wall(range.fromDate, range.fromTime), toMs: wall(range.toDate, range.toTime, 59) };
}

export function roomTimestampMs(value: unknown): number | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const display = orderDisplayTimestamp(raw);
  if (display !== null) return display;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function inRoomDateRange(value: unknown, range: DateTimeRange) {
  const timestamp = roomTimestampMs(value);
  if (timestamp === null) return false;
  const { fromMs, toMs } = roomRangeMs(range);
  return timestamp >= fromMs && timestamp <= toMs;
}
