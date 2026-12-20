// ⚡ FLASH_xXx_DISPATCH
// วางติดกับโหนดปล่อยดาต้า / หลัง GET
// หน้าที่:
// 1. สร้างข้อความแจ้งเลขจากข้อมูลจริง
// 2. ใช้ COD จาก parcels เท่านั้น
// 3. อ่าน customer_message_time_th โดยตรง
// 4. ปั้ม 🟢 / 🟡 / 🔴 ลง parcel_status_emoji
// 5. ไม่ใช้ fallback ข้ามฟิลด์หรือข้ามโต๊ะ

function text(value) {
  return String(value ?? '').trim();
}

function parseThaiCustomerTime(value) {
  const raw = text(value);
  if (!raw) return null;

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

  // customer_message_time_th เป็นเวลาไทย UTC+7
  return new Date(
    Date.UTC(year, month - 1, day, hour - 7, minute, second),
  );
}

function calculateColor(customerTime) {
  const ageHours =
    (Date.now() - customerTime.getTime()) / 3600000;

  if (ageHours <= 24) return '🟢';
  if (ageHours <= 48) return '🟡';
  return '🔴';
}

function formatCod(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '';
  return number.toLocaleString('en-US', {
    maximumFractionDigits: 2,
  });
}

function buildFacebookMessage(row) {
  const tracking = text(row.tracking_number);
  const phone = text(row.phone_number);
  const orderTime = text(row.order_time_display);
  const pageName = text(row.page_name);
  const cod = formatCod(row.cod_amount);

  return [
    `📌 แจ้งเลขพัสดุจัดส่ง 🚚: ${tracking}`,
    `📱 เบอร์โทร: ${phone}`,
    '🙏 หนูขอแจ้งเลขให้นะคะพี่ ⚡FLASH EXPRESS',
    '',
    `🗓️ วันที่สั่งซื้อ: ${orderTime}`,
    `💰 ยอดเก็บเงินปลายทาง (COD): ${cod} บาท`,
    '',
    '⏰ (เลขพัสดุจะเริ่มเช็คสถานะการเดินทางได้ช่วงเย็นๆ นะคะพี่ 💕)',
    '',
    'เพื่อความสบายใจ พี่สามารถแกะก่อนรับได้นะคะ',
    'แต่ต้องถ่ายคลิปไว้นะคะ มีปัญหาร้านเรา รับผิดชอบให้ค่ะ',
    `ขอบพระคุณที่อุดหนุน ${pageName} ❤️ ค่ะพี่`,
  ].join('\n');
}

function buildDraksideMessage(row) {
  const pageName = text(row.page_name);
  const phone = text(row.phone_number);
  const tracking = text(row.tracking_number);
  const orderTime = text(row.order_time_display);
  const cod = formatCod(row.cod_amount);

  return [
    `╳╳ [        ${pageName}        ] ╳╳`,
    `📱 เบอร์โทร : ${phone}`,
    `🔢 เลขพัสดุ: ${tracking}`,
    `🗓️ ${orderTime}`,
    `💰 ยอดเก็บเงินปลายทาง : ${cod} บาท`,
    '╳╳ [  ⚡FLASH EXPRESS  ] ╳╳',
  ].join('\n');
}

const output = [];
const rejected = [];

for (const item of $input.all()) {
  const row = item.json ?? {};
  const chatLinkKey = text(row.chat_link_key);
  const customerTimeText = text(row.customer_message_time_th);
  const customerTime = parseThaiCustomerTime(customerTimeText);

  if (!chatLinkKey) {
    rejected.push({
      reason: 'MISSING_CHAT_LINK_KEY',
      upsert_key: text(row.upsert_key),
      tracking_number: text(row.tracking_number),
    });
    continue;
  }

  if (!customerTime) {
    rejected.push({
      reason: 'MISSING_CUSTOMER_MESSAGE_TIME',
      upsert_key: text(row.upsert_key),
      tracking_number: text(row.tracking_number),
      customer_message_time_th: customerTimeText,
    });
    continue;
  }

  if (!text(row.tracking_number)) {
    rejected.push({
      reason: 'MISSING_TRACKING_NUMBER',
      upsert_key: text(row.upsert_key),
    });
    continue;
  }

  if (row.cod_amount === null || row.cod_amount === undefined || text(row.cod_amount) === '') {
    rejected.push({
      reason: 'MISSING_PARCEL_COD_AMOUNT',
      upsert_key: text(row.upsert_key),
      tracking_number: text(row.tracking_number),
    });
    continue;
  }

  const existingFacebookStatus = text(row.facebook_tracking_status);
  const existingParcelStatus = text(row.parcel_status_emoji);
  const isAlreadySent =
    existingFacebookStatus === '⚡SENT' ||
    existingParcelStatus === '⚡SENT';

  const color = isAlreadySent
    ? '⚡SENT'
    : calculateColor(customerTime);

  output.push({
    json: {
      ...row,
      parcel_source_key: chatLinkKey,
      chat_link_key: chatLinkKey,
      parcel_status_emoji: color,
      parcel_color: color,
      parcel_lane:
        color === '🟢'
          ? 'GREEN'
          : color === '🟡'
            ? 'YELLOW'
            : color === '🔴'
              ? 'RED'
              : 'SENT',
      customer_message_at: customerTime.toISOString(),
      facebook_tracking_message: buildFacebookMessage(row),
      drakside_tracking_message: buildDraksideMessage(row),
      flash_dispatch_status: 'BILL_MESSAGE_AND_COLOR_STAMPED',
    },
  });
}

return output.map((item) => ({
  ...item,
  json: {
    ...item.json,
    flash_dispatch_rejected_count: rejected.length,
  },
}));
