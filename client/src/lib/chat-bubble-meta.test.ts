import { describe, expect, it } from "vitest";
import { getChatBubbleMetadata } from "./chat-bubble-meta";

describe("getChatBubbleMetadata", () => {
  it("uses the selected ROOM2 page name and message_time_display for outgoing bubbles", () => {
    expect(getChatBubbleMetadata({
      direction: "outbound",
      senderType: "page",
      senderName: "ชื่อเดิมจากแถว",
      messageTimeDisplay: "11:08",
      pageMessageTimeTh: "12/12/2569 11:08:00",
    }, "เจ๊บี")).toEqual({
      senderLabel: "🛒ร้าน:เจ๊บี",
      timeLabel: "11:08",
    });
  });

  it("falls back to the speaker-specific ROOM2 Thai timestamp", () => {
    expect(getChatBubbleMetadata({
      direction: "outbound",
      pageMessageTimeTh: "12/12/2569 11:08:00",
      timeTh: "12/12/2569 11:09:00",
    }, "เจ๊บี")).toEqual({
      senderLabel: "🛒ร้าน:เจ๊บี",
      timeLabel: "12/12/2569 11:08:00",
    });
  });

  it("uses the customer-specific ROOM2 Thai timestamp for incoming bubbles", () => {
    expect(getChatBubbleMetadata({
      direction: "inbound",
      customerMessageTimeTh: "12/12/2569 11:07:00",
      timeTh: "12/12/2569 11:08:00",
    }, "เจ๊บี")).toEqual({
      senderLabel: "ลูกค้า",
      timeLabel: "12/12/2569 11:07:00",
    });
  });

  it("uses time_th only when the speaker-specific ROOM2 value is absent", () => {
    expect(getChatBubbleMetadata({
      direction: "inbound",
      senderName: "พงศกร จัดการ",
      timeTh: "12/12/2569 11:08:00",
    }, "เจ๊บี")).toEqual({
      senderLabel: "พงศกร จัดการ",
      timeLabel: "12/12/2569 11:08:00",
    });
  });

  it("does not fabricate a timestamp from created_at or a client clock", () => {
    expect(getChatBubbleMetadata({
      direction: "outbound",
      senderType: "page",
      messageTimeDisplay: "",
      pageMessageTimeTh: null,
      timeTh: null,
      isPending: false,
      created_at: "2026-12-12T04:26:00.000Z",
    } as any, "เจ๊บี")).toEqual({
      senderLabel: "🛒ร้าน:เจ๊บี",
      timeLabel: "เวลาไม่ระบุ",
    });
  });

  it("marks an optimistic outgoing message as pending without showing a browser timestamp", () => {
    expect(getChatBubbleMetadata({
      direction: "outbound",
      senderType: "page",
      isPending: true,
    }, "เจ๊บี")).toEqual({
      senderLabel: "🛒ร้าน:เจ๊บี",
      timeLabel: "กำลังส่ง…",
    });
  });
});
