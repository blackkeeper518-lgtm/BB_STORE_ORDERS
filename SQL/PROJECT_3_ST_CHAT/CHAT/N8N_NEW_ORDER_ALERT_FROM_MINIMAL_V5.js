// ROOM2 · n8n Code node
// NEW ORDER ALERT · compatible with CHAT MINIMAL V5
//
// V5 ไม่มี time_th แล้ว:
// - ใช้ occurred_at เป็นเวลาหลักสำหรับ sort/filter/order_number
// - ใช้ message_time_display เป็นข้อความเวลาแสดงผล
// - รองรับ time_th เก่าชั่วคราวเพื่อไม่ให้ข้อมูลจากแถว legacy หาย

function text(value) {
  return String(value ?? "").trim();
}

function parseLegacyThaiTime(value) {
  const match = text(value).match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})/
  );
  if (!match) return null;

  const [, day, month, buddhistYear, hour, minute, second] = match;
  const year = Number(buddhistYear) - 543;
  // Bangkok is UTC+07:00. Convert legacy Thai wall-clock to an ISO instant.
  const utcMs = Date.UTC(year, Number(month) - 1, Number(day), Number(hour) - 7, Number(minute), Number(second));
  return Number.isFinite(utcMs) ? new Date(utcMs) : null;
}

function eventDate(row) {
  const occurred = new Date(text(row.occurred_at));
  if (Number.isFinite(occurred.getTime())) return occurred;
  return parseLegacyThaiTime(row.time_th);
}

function bangkokParts(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, part.value]));
  return values;
}

function displayTime(row, date) {
  const supplied = text(row.message_time_display);
  if (supplied) return supplied;
  const parts = bangkokParts(date);
  return parts ? `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}:${parts.second}` : null;
}

function orderNumber(date) {
  const parts = bangkokParts(date);
  if (!parts) return null;
  return `ORD_${parts.year}${parts.month}${parts.day}-${parts.hour}${parts.minute}${parts.second}`;
}

return $input.all()
  .filter(item => {
    const row = item.json ?? {};
    if (text(row.speaker).toLowerCase() !== "page") return false;
    const message = text(row.page_message_text);
    return message.startsWith("🚨") || message.startsWith("🍁") || /^COD\b/i.test(message);
  })
  .flatMap(item => {
    const row = item.json ?? {};
    const message = text(row.page_message_text);
    const date = eventDate(row);
    const number = orderNumber(date);
    if (!date || !number) return [];

    return [{
      json: {
        dedupe_key: `order|${text(row.page_id)}|${text(row.thread_id)}|${number}`,
        alert_type: "new_order",
        page_id: row.page_id ?? null,
        page_name: row.page_name ?? null,
        thread_id: row.thread_id ?? null,
        facebook_name: row.facebook_name ?? row.customer_name ?? null,
        preview: message.slice(0, 120),
        order_number: number,
        occurred_at: date.toISOString(),
        alert_time_display: displayTime(row, date),
      },
    }];
  });
