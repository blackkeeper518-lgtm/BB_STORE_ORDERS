// 🧪 FORCE MARKER · SENT → DEAD NOTE
// โหนดเฉพาะกิจ ใช้กับรายการที่เลือกเข้ามาเท่านั้น
// แม้ facebook_tracking_status / parcel_status_emoji เป็น ⚡SENT ก็ยังปั้มได้
// โหนดนี้ไม่ส่ง Facebook API
// ต่อ HTTP PATCH/POST ไปยังโต๊ะหลักหลังโหนดนี้ตามต้องการ

const FORCE_MARKER = '📣📌';

function stampVisibleMarker(message) {
  const value = String(message ?? '')
    .replace(/\r\n/g, '\n')
    .trim();

  if (!value) return value;

  // ล้าง marker หัวเดิมเฉพาะหัวแจ้งเลข แล้วปั้ม marker แดงใหม่
  return value.replace(
    /^\s*(?:(?:📌📣)|(?:📣📌))?\s*แจ้งเลขพัสดุจัดส่ง/,
    `${FORCE_MARKER}แจ้งเลขพัสดุจัดส่ง`,
  );
}
const output = [];
const rejected = [];

for (const item of $input.all()) {
  const row = item.json ?? {};
  const upsertKey = String(row.upsert_key ?? '').trim();
  const trackingNumber = String(row.tracking_number ?? '').trim();
  const chatLinkKey = String(row.chat_link_key ?? '').trim();

  if (!upsertKey && !trackingNumber && !chatLinkKey) {
    rejected.push({
      reason: 'MISSING_TARGET_KEY',
      row,
    });
    continue;
  }

  output.push({
    json: {
      ...row,

      // marker สำหรับให้ DEAD NOTE รับไปเก็บ
      tracking_message_marker: FORCE_MARKER,
      pre_send_lock_status: FORCE_MARKER,
      facebook_tracking_message: stampVisibleMarker(
        row.facebook_tracking_message,
      ),

      // audit เฉพาะกิจใน output ของ node
      force_marker: FORCE_MARKER,
      force_marker_reason: 'MANUAL_SENT_TO_DEAD_NOTE',
      force_marker_target_key:
        upsertKey || trackingNumber || chatLinkKey,
      force_marker_at: new Date().toISOString(),

      // ย้ำว่าไม่ใช่คำสั่งส่ง Facebook
      force_marker_no_facebook_send: true,
    },
  });
}

return output.map((item) => ({
  ...item,
  json: {
    ...item.json,
    force_marker_ready_count: output.length,
    force_marker_rejected_count: rejected.length,
  },
}));
