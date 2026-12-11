import { describe, expect, it } from "vitest";
import { getOrderFilterRoomKeys } from "./chat-room-filters";

describe("getOrderFilterRoomKeys", () => {
  it("keeps a real order room in the Orders filter when its alert is new_message", () => {
    const keys = getOrderFilterRoomKeys([
      { threadKey: "p1:t1", pageId: "p1", kind: "message", orderNumber: "ORD-123" },
      { threadKey: "p1:t2", pageId: "p1", kind: "message", orderNumber: null },
    ]);

    expect([...keys]).toEqual(["p1:t1"]);
  });

  it("keeps new_order rooms and respects the selected page", () => {
    const keys = getOrderFilterRoomKeys([
      { threadKey: "p1:t1", pageId: "p1", kind: "order" },
      { threadKey: "p2:t2", pageId: "p2", kind: "order" },
      { threadKey: "p1:t3", pageId: "p1", kind: "message" },
    ], "p2");

    expect([...keys]).toEqual(["p2:t2"]);
  });
});
