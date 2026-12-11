// ROOM2 · n8n Code node
// MASTER PURE PASS-THROUGH CHAT ENGINE · MINIMAL V5
//
// เป้าหมาย:
// - รับข้อมูลจาก Facebook/Meta ที่ workflow ป้อนเข้ามาแล้วส่งต่อเฉพาะข้อความในช่วงเวลา
// - ไม่อ่าน Supabase และไม่ยิง token/API จาก Code node นี้
// - กรอง cutoff ก่อน sort/คำนวณ เพื่อลด CPU และลด output
// - ให้ dedupe_key เป็นตัวกันซ้ำข้าม execution ที่ขั้นตอน upsert
//
// สำคัญ: workflow ต้องตั้ง concurrency = 1 และไม่เริ่ม execution ใหม่
// ถ้ารอบก่อนยัง Running อยู่

const DAYS_LOOKBACK = 2;
const PAGE_CONFIG = [
  { page_id: "103411062505149", page_name: "🎀BBεїзเบอร์หนึ่งสโตร์", portal_key: "BB_01" },
  { page_id: "113923148350742", page_name: "🎶BB ↠ STORE", portal_key: "BB_02" },
  { page_id: "111414924711459", page_name: "🍇BBสโตร์.", portal_key: "BB_03" },
  { page_id: "1047257891810878", page_name: "💗Bb store๐", portal_key: "BB_04" },
  { page_id: "1064404466767377", page_name: "เจ๊บี 🅱🅱", portal_key: "BB_05" },
  { page_id: "1235719106287717", page_name: "🛒ร้าน:เจ๊บี", portal_key: "BB_06" },
  { page_id: "1032290633303246", page_name: "💬ร้าน:เจ๊ B", portal_key: "BB_07" },
  { page_id: "759648453900693", page_name: "♻️BB Thailand V.5", portal_key: "BB_08" },
  { page_id: "1601308569722066", page_name: "🍄BBεїзเบอร์หนึ่งสโตร์", portal_key: "BB_09" },
];
const PAGE_MAP = new Map(PAGE_CONFIG.map(page => [page.page_id, page]));

function text(value) {
  return String(value ?? "").replace(/[\u200B-\u200D\uFEFF]/gu, "").trim();
}

function firstText(...values) {
  for (const value of values) {
    const result = text(value);
    if (result) return result;
  }
  return "";
}

function messageTime(message) {
  const raw = message?.created_time ?? message?.time ?? message?.timestamp;
  const ms = raw instanceof Date ? raw.getTime() : Date.parse(String(raw ?? ""));
  return Number.isFinite(ms) ? ms : null;
}

function thaiDisplay(ms) {
  if (!Number.isFinite(ms)) return "";
  const date = new Date(ms);
  const now = new Date();
  const options = { timeZone: "Asia/Bangkok", hour12: false };
  const clock = date.toLocaleTimeString("en-GB", options).slice(0, 5);
  const sameDay = date.toLocaleDateString("en-US", options) === now.toLocaleDateString("en-US", options);
  if (sameDay) return clock;
  const day = date.toLocaleDateString("en-US", { ...options, day: "2-digit" });
  const month = date.toLocaleDateString("en-US", { ...options, month: "2-digit" });
  return `${day}/${month} ${clock}`;
}

function thaiFullDisplay(ms) {
  if (!Number.isFinite(ms)) return "";
  const date = new Date(ms);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${value.day}/${value.month}/${Number(value.year) + 543} ${value.hour}:${value.minute}:${value.second}`;
}

function profileUrl(value) {
  if (!value || typeof value !== "object") return "";
  const row = value;
  const direct = [row.profile_picture_url, row.profile_pic, row.avatar_url, row.picture_url]
    .map(text)
    .find(value => /^https?:\/\//i.test(value));
  if (direct) return direct;
  const nested = row.picture?.data?.url ?? row.picture?.url;
  return /^https?:\/\//i.test(text(nested)) ? text(nested) : "";
}

function attachments(message) {
  const rawAttachments = message?.attachments?.data ?? message?.attachments ?? [];
  const rawShares = message?.shares?.data ?? message?.shares ?? [];
  const rawSticker = message?.sticker ?? null;
  const urls = [];
  const raw = [];
  let type = null;

  for (const attachment of Array.isArray(rawAttachments) ? rawAttachments : []) {
    const url = firstText(
      attachment?.image_data?.url,
      attachment?.image_data?.preview_url,
      attachment?.file_url,
      attachment?.payload?.url,
      attachment?.url,
      attachment?.media?.image?.url,
    );
    const attachmentType = firstText(attachment?.mime_type, attachment?.type) || "image";
    type = attachmentType;
    if (url) urls.push(url);
    raw.push({ type: attachmentType, url: url || null, name: text(attachment?.name) || null, id: text(attachment?.id) || null });
  }

  for (const share of Array.isArray(rawShares) ? rawShares : []) {
    const url = firstText(share?.link, share?.url, share?.media?.image?.url);
    if (url) urls.push(url);
    raw.push({ type: "share", url: url || null, name: text(share?.title) || null, id: text(share?.id) || null });
    type = type || "share";
  }

  if (rawSticker) {
    const url = firstText(rawSticker?.image_data?.url, rawSticker?.url, rawSticker?.sticker_url);
    if (url) urls.push(url);
    raw.push({ type: "sticker", url: url || null, name: null, id: text(rawSticker?.id) || null });
    type = "sticker";
  }

  return {
    has: raw.length > 0 || urls.length > 0,
    type: type || null,
    urls: [...new Set(urls)],
    raw,
  };
}

function conversationList(payload) {
  if (Array.isArray(payload?.data)) return payload.data;
  if (payload?.id && payload?.messages) return [payload];
  return Array.isArray(payload) ? payload : [];
}

function participantInfo(conversation, page) {
  const participants = conversation?.participants?.data ?? conversation?.participants ?? [];
  const customer = participants.find(person => text(person?.id) && text(person?.id) !== page.page_id) ?? {};
  return {
    customer,
    customerId: text(customer?.id) || text(conversation?.customer_id) || text(conversation?.recipient_id),
    customerName: firstText(customer?.name, conversation?.customer_name, conversation?.facebook_name) || "ไม่ระบุชื่อ",
    profilePictureUrl: profileUrl(customer) || profileUrl(conversation),
  };
}

const cutoffMs = Date.now() - DAYS_LOOKBACK * 24 * 60 * 60 * 1000;
const output = [];
const seen = new Set();

for (const item of $input.all()) {
  const payload = item.json ?? {};
  for (const conversation of conversationList(payload)) {
    const conversationId = text(conversation?.id ?? conversation?.thread_id);
    if (!conversationId) continue;

    const participants = conversation?.participants?.data ?? conversation?.participants ?? [];
    const page = participants
      .map(participant => PAGE_MAP.get(text(participant?.id)))
      .find(Boolean);
    if (!page) continue;

    // กรองก่อน sort และก่อนสร้าง output เพื่อลด CPU ของ Code node
    const recentMessages = (Array.isArray(conversation?.messages?.data)
      ? conversation.messages.data
      : Array.isArray(conversation?.messages) ? conversation.messages : [])
      .map((message, index) => ({ message, index, ms: messageTime(message) }))
      .filter(entry => entry.ms !== null && entry.ms >= cutoffMs)
      .sort((a, b) => (b.ms - a.ms) || (b.index - a.index));

    if (!recentMessages.length) continue;

    const person = participantInfo(conversation, page);
    const customerName = person.customerName;
    const phone = firstText(conversation?.phone, payload?.phone, person.customer?.phone);
    const trackingNumber = firstText(conversation?.tracking_number, payload?.tracking_number);
    const trackingMessage = firstText(conversation?.drakside_tracking_message, payload?.drakside_tracking_message);
    // Four Signal เป็นเจ้าของสถานะพัสดุแล้ว ห้ามเดาจากอายุข้อความแชท
    const parcelStatusEmoji = firstText(conversation?.parcel_status_emoji, payload?.parcel_status_emoji) || null;

    for (const entry of recentMessages) {
      const message = entry.message;
      const senderId = text(message?.from?.id);
      const isPage = senderId === page.page_id || message?.is_echo === true;
      const messageId = firstText(message?.message_id, message?.id) || `generated:${page.page_id}:${conversationId}:${entry.ms}:${entry.index}`;
      const dedupeKey = `${page.page_id}|${conversationId}|${messageId}`;
      const seenKey = `${page.page_id}|${conversationId}|${dedupeKey}`;
      if (seen.has(seenKey)) continue;
      seen.add(seenKey);

      const media = attachments(message);
      const messageText = firstText(message?.message, message?.text);
      const displayText = messageText || (media.type === "sticker" ? "[สติกเกอร์]" : media.has ? "[รูปภาพ]" : "");
      const chatLinkKey = `${page.page_id}_${conversationId}`;
      const occurredAt = new Date(entry.ms).toISOString();
      const timeTh = thaiFullDisplay(entry.ms);
      const row = {
        page_id: page.page_id,
        page_name: page.page_name,
        portal_key: page.portal_key,
        thread_id: conversationId,
        customer_id: person.customerId || null,
        customer_name: customerName,
        recipient_id: person.customerId || null,
        facebook_name: customerName,
        profile_picture_url: person.profilePictureUrl || null,
        phone: phone || null,
        message_id: messageId,
        dedupe_key: dedupeKey,
        chat_link_key: chatLinkKey,
        tracking_number: trackingNumber || null,
        drakside_tracking_message: trackingMessage || null,
        parcel_status_emoji: parcelStatusEmoji,
        speaker: isPage ? "page" : "customer",
        is_sent: isPage,
        // ROOM2 time contract: all values come from the Facebook message event.
        time: occurredAt,
        occurred_at: occurredAt,
        time_th: timeTh,
        message_time_display: thaiDisplay(entry.ms),
        has_attachment: media.has,
        attachment_type: media.type,
        attachment_url: media.urls[0] || null,
        // Postgres node ต้องรับ JSONB เป็น JSON string ไม่ใช่ JavaScript array
        attachment_urls: JSON.stringify(media.urls),
        attachments_raw: JSON.stringify(media.raw),
        ...(isPage
          ? { page_message_text: displayText, page_message_time_th: timeTh }
          : { customer_message_text: displayText, customer_message_time_th: timeTh }),
        source_lane: "🌌BB_CHAT",
        sync_status: "READY_TO_SAVE",
      };
      output.push({ json: row });
    }
  }
}

return output;
