export type ChatBubbleMetadataInput = {
  direction?: string | null;
  senderType?: string | null;
  senderName?: string | null;
  messageTimeDisplay?: string | null;
  pageMessageTimeTh?: string | null;
  customerMessageTimeTh?: string | null;
  timeTh?: string | null;
  sentBy?: string | null;
  isPending?: boolean;
};

function value(input: unknown): string {
  return String(input ?? "").trim();
}

export function getChatBubbleMetadata(
  message: ChatBubbleMetadataInput,
  roomPageName?: string | null,
  _roomCustomerName?: string | null,
) {
  const isOutgoing = message.direction === "outbound" || message.senderType === "page";
  const senderName = value(roomPageName) || value(message.senderName) || "ไม่ระบุเพจ";
  const sentBy = value(message.sentBy);
  const senderLabel = isOutgoing
    ? sentBy ? `ส่งโดย:${sentBy} · 🛒ร้าน:${senderName}` : `🛒ร้าน:${senderName}`
    : "";
  const eventTime = value(message.messageTimeDisplay)
    || value(isOutgoing ? message.pageMessageTimeTh : message.customerMessageTimeTh)
    || value(message.timeTh);

  return { senderLabel, timeLabel: message.isPending ? "กำลังส่ง…" : eventTime || "" };
}
