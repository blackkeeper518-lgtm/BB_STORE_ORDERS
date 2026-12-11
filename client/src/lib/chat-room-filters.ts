export type ChatOrderFilterNotification = {
  threadKey: string;
  pageId: string;
  kind?: string | null;
  orderNumber?: string | null;
};

/**
 * An order-number-bearing alert can identify a real order room for the Orders
 * filter even when the alert itself is a message event. Badge counts must still
 * use the notification kind (`new_order`) separately.
 */
export function getOrderFilterRoomKeys(
  notifications: ChatOrderFilterNotification[],
  pageFilter = "all",
): Set<string> {
  return new Set(
    notifications
      .filter((item) =>
        (item.kind === "order" || Boolean(String(item.orderNumber ?? "").trim()))
        && (pageFilter === "all" || item.pageId === pageFilter),
      )
      .map((item) => item.threadKey)
      .filter(Boolean),
  );
}
