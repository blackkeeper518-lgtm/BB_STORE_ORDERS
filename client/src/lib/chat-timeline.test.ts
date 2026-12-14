import { describe, expect, it } from "vitest";
import { buildChatTimelineItems, getRoom2Timestamp, sortChatMessagesChronologically } from "./chat-timeline";

describe("ROOM2 chat timeline timestamps", () => {
  it("uses n8n message_time_display for the bubble and speaker time for the separator", () => {
    const message = {
      id: "pg-1",
      direction: "outbound",
      pageMessageTimeTh: "12/12/2569 11:08:35",
      timeTh: "12/12/2569 11:08:35",
      messageTimeDisplay: "11:08",
    };

    expect(getRoom2Timestamp(message)).toEqual({
      tooltip: "11:08",
      separatorKey: "2569-12-12",
      separatorLabel: "12 ธ.ค. 2569 11:08",
    });
  });

  it("preserves n8n's dynamic date-and-time display for older messages", () => {
    expect(getRoom2Timestamp({
      direction: "outbound",
      pageMessageTimeTh: "12/12/2569 08:40:00",
      occurredAt: "2026-12-12T01:40:00.000Z",
      messageTimeDisplay: "12/12/2569 08:40:00",
    })).toEqual({
      tooltip: "12/12/2569 08:40:00",
      separatorKey: "2569-12-12",
      separatorLabel: "12 ธ.ค. 2569 08:40",
    });
  });

  it("creates one centered date/time separator per ROOM2 day and keeps individual hover times", () => {
    const items = buildChatTimelineItems([
      { id: "m1", direction: "inbound", customerMessageTimeTh: "12/12/2569 10:00:00" },
      { id: "m2", direction: "outbound", pageMessageTimeTh: "12/12/2569 10:03:25" },
      { id: "m3", direction: "inbound", customerMessageTimeTh: "13/12/2569 08:21:00" },
    ]);

    expect(items.filter(item => item.kind === "separator")).toEqual([
      { kind: "separator", key: "time-2569-12-12-m1", label: "12 ธ.ค. 2569 10:00" },
      { kind: "separator", key: "time-2569-12-13-m3", label: "13 ธ.ค. 2569 08:21" },
    ]);
    expect(items.filter(item => item.kind === "message").map(item => item.kind === "message" ? item.tooltip : "")).toEqual([
      "12/12/2569 10:00:00",
      "12/12/2569 10:03:25",
      "13/12/2569 08:21:00",
    ]);
  });

  it("formats ROOM2 occurred_at in Bangkok when Thai full-time fields are absent", () => {
    const timestamp = getRoom2Timestamp({ occurredAt: "2026-12-12T04:08:35.000Z" });
    expect(timestamp.separatorKey).toBe("2026-12-12");
    expect(timestamp.tooltip).toContain("12 ธันวาคม 2569");
    expect(timestamp.separatorLabel).toContain("12 ธันวาคม 2569");
  });

  it("never derives a timestamp from created_at or the browser clock", () => {
    expect(getRoom2Timestamp({ created_at: "2026-12-12T04:08:35.000Z" } as any)).toEqual({
      tooltip: "",
      separatorKey: "",
      separatorLabel: "",
    });
  });

  it("sorts late-fetched older messages above newer messages and keeps unsent optimistic bubbles last", () => {
    const sorted = sortChatMessagesChronologically([
      { id: "latest", occurredAt: "2026-12-12T12:00:00.000Z" },
      { id: "fetched-old", occurredAt: "2026-12-12T10:00:00.000Z" },
      { id: "pending", isPending: true },
    ]);

    expect(sorted.map(message => message.id)).toEqual(["fetched-old", "latest", "pending"]);
  });

  it("sorts timestamp ties by ascending ROOM2 message_row_id", () => {
    const sorted = sortChatMessagesChronologically([
      { id: "row-12", occurred_at: "2026-12-12T10:00:00.000Z", message_row_id: 12 },
      { id: "row-11", occurred_at: "2026-12-12T10:00:00.000Z", message_row_id: 11 },
    ]);

    expect(sorted.map(message => message.id)).toEqual(["row-11", "row-12"]);
  });

  it("sorts by occurred_at even if the secondary time field disagrees", () => {
    const sorted = sortChatMessagesChronologically([
      { id: "event-first", occurred_at: "2026-12-12T10:00:00.000Z", time: "2026-12-12T12:00:00.000Z" },
      { id: "event-second", occurred_at: "2026-12-12T11:00:00.000Z", time: "2026-12-12T09:00:00.000Z" },
    ]);

    expect(sorted.map(message => message.id)).toEqual(["event-first", "event-second"]);
  });
});
