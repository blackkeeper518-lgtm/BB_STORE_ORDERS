// 🔒 PARCEL DISPATCH LOCK · ANTI-DUPE
// วางก่อน Facebook API
// ใช้ customer_message_time_th เป็นเวลาหลักสำหรับคำนวณสี

const MARKER = '📌📣';
const RED_MARKER = '📣📌';
const BASE_MARKER = '📌 แจ้งเลขพัสดุจัดส่ง';
const FINAL_MARKER_TEXT = '📌📣 แจ้งเลขพัสดุจัดส่ง';

function text(value) {
  return String(value ?? '').trim();
}

function normalizeTracking(value) {
  return text(value).toUpperCase().replace(/\s+/g, '');
}

function normalizeMessage(value) {
  return text(value).replace(/\r\n/g, '\n').trim();
}

function parseThaiDate(value) {
  const raw = text(value);
  if (!raw) return null;

  const iso = new Date(raw);
  if (!Number.isNaN(iso.getTime()) && raw.includes('T')) {
    return iso;
  }

  const match = raw.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/,
  );

  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  let year = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || 0);

  if (year < 100) year += 2500;
  if (year >= 2400) year -= 543;

  // ค่า customer_message_time_th เป็นเวลาไทย จึงแปลงกลับเป็น UTC
  return new Date(Date.UTC(year, month - 1, day, hour - 7, minute, second));
}

function getCustomerMessageAt(row) {
  return parseThaiDate(row.customer_message_time_th);
}

function getColorFromCustomerTime(row) {
  const customerAt = getCustomerMessageAt(row);
  if (!customerAt) return '⚪';

  const ageHours = (Date.now() - customerAt.getTime()) / 3600000;

  if (ageHours <= 24) return '🟢';
  if (ageHours <= 48) return '🟡';
  return '🔴';
}

function hasRealMarker(row) {
  return (
    [MARKER, RED_MARKER].includes(text(row.tracking_message_marker)) ||
    [MARKER, RED_MARKER].includes(text(row.pre_send_lock_status)) ||
    text(row.facebook_tracking_status) === '⚡SENT' ||
    text(row.parcel_status_emoji) === '⚡SENT' ||
    text(row.facebook_tracking_sent_at) !== ''
  );
}

function addMarker(message) {
  const value = normalizeMessage(message);
  if (!value) return '';
  if (value.includes(MARKER)) return value;

  if (value.includes(BASE_MARKER)) {
    return value.replace(BASE_MARKER, FINAL_MARKER_TEXT);
  }

  const flexibleHeader = /📌\s*แจ้งเลขพัสดุจัดส่ง/;
  return flexibleHeader.test(value)
    ? value.replace(flexibleHeader, FINAL_MARKER_TEXT)
    : value;
}

function buildSourceKey(row) {
  return text(row.chat_link_key);
}

const seen = new Set();
const output = [];
const rejected = [];

for (const item of $input.all()) {
  const row = item.json ?? {};
  const tracking = normalizeTracking(row.tracking_number);
  const upsertKey = text(row.upsert_key);
  const pageId = text(row.page_id);
  const recipientId = text(row.recipient_id);
  const sourceKey = buildSourceKey(row);
  const fbMsg = addMarker(row.facebook_tracking_message);

  if (!tracking || !upsertKey || !pageId || !recipientId || !sourceKey) {
    rejected.push({
      reason: 'MISSING_CORE_DISPATCH_IDENTITY',
      tracking_number: tracking,
      upsert_key: upsertKey,
      page_id: pageId,
      recipient_id: recipientId,
    });
    continue;
  }

  if (hasRealMarker(row)) {
    rejected.push({
      reason: 'PRE_SEND_MARKER_BLOCKED',
      source_key: sourceKey,
      tracking_number: tracking,
      upsert_key: upsertKey,
      page_id: pageId,
      recipient_id: recipientId,
    });
    continue;
  }

  if (seen.has(sourceKey)) {
    rejected.push({
      reason: 'DUPLICATE_IN_SAME_BATCH',
      source_key: sourceKey,
      tracking_number: tracking,
    });
    continue;
  }
  seen.add(sourceKey);

  if (!fbMsg) {
    rejected.push({
      reason: 'MISSING_FACEBOOK_TRACKING_MESSAGE',
      source_key: sourceKey,
      tracking_number: tracking,
    });
    continue;
  }

  const color = text(row.parcel_status_emoji);
  if (!['🟢', '🟡', '🔴'].includes(color)) {
    rejected.push({
      reason: 'MISSING_DISPATCH_COLOR_FROM_FLASH',
      source_key: sourceKey,
      tracking_number: tracking,
      parcel_status_emoji: color,
    });
    continue;
  }

  if (color === '🔴') {
    rejected.push({
      reason: 'RED_CUSTOMER_MESSAGE_AGE',
      source_key: sourceKey,
      tracking_number: tracking,
      customer_message_time_th: text(row.customer_message_time_th),
    });
    continue;
  }

  const now = new Date().toISOString();
  const lockKey = `DISPATCH:${sourceKey}:${pageId}:${recipientId}`;

  output.push({
    json: {
      ...row,
      tracking_number: tracking,
      page_id: pageId,
      recipient_id: recipientId,
      source_key: sourceKey,
      tracking_lock_key: lockKey,
      parcel_color: color,
      parcel_lane: color === '🟢' ? 'GREEN' : 'YELLOW',
      facebook_tracking_message: fbMsg,
      send_page_id: pageId,
      send_recipient_id: recipientId,
      send_text: fbMsg,
      tracking_message_marker: MARKER,
      pre_send_lock_status: MARKER,
      pre_send_lock_at: now,
      pre_send_state: 'PRE_SEND_LOCKED',
      dispatch_marker_owner: '🔒 PARCEL DISPATCH LOCK · ANTI-DUPE',
    },
  });
}

const laneCounts = output.reduce((result, item) => {
  const lane = item.json.parcel_lane || 'UNKNOWN';
  result[lane] = (result[lane] || 0) + 1;
  return result;
}, {});

return output.map((item) => ({
  ...item,
  json: {
    ...item.json,
    dispatch_status: 'READY_FOR_FACEBOOK',
    dispatch_ready_count: output.length,
    dispatch_rejected_count: rejected.length,
    dispatch_lane_counts: laneCounts,
  },
}));
