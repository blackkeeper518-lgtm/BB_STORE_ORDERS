import { describe, expect, it } from "vitest";
import { getChatBubbleMetadata } from "./chat-bubble-meta";

describe("getChatBubbleMetadata", () => {
  it("shows the selected page identity on outgoing bubbles without repeating customer names", () => {
    expect(getChatBubbleMetadata({
      direction: "outbound",
      senderType: "page",
      senderName: "ชื่อเดิมจากแถว",
      messageTimeDisplay: "11:08",
      pageMessageTimeTh: "12/12/2569 11:08:00",
    }, "เจ๊บี", "ชื่อลูกค้า")).toEqual({
      senderLabel: "🛒ร้าน:เจ๊บี",
      timeLabel: "11:08",
    });
  });

  it("shows the authenticated responder when available, alongside the page", () => {
    expect(getChatBubbleMetadata({
      direction: "outbound",
      senderType: "page",
      sentBy: "แอดมินเอ",
      pageMessageTimeTh: "12/12/2569 11:08:00",
    }, "เจ๊บี")).toEqual({
      senderLabel: "ส่งโดย:แอดมินเอ · 🛒ร้าน:เจ๊บี",
      timeLabel: "12/12/2569 11:08:00",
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

  it("hides incoming customer names on the bubble", () => {
    expect(getChatBubbleMetadata({
      direction: "inbound",
      senderName: "พงศกร จัดการ",
      customerMessageTimeTh: "12/12/2569 11:07:00",
    }, "เจ๊บี", "พงศกร จัดการ")).toEqual({
      senderLabel: "",
      timeLabel: "12/12/2569 11:07:00",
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
      timeLabel: "",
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
