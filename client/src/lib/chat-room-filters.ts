export type ChatOrderFilterNotification = {
  threadKey: string;
  pageId: string;
  kind?: string | null;
  orderNumber?: string | null;
};

/**
 * Only new_order events may add a room to the transient Orders alert set.
 * Legacy message alerts that happen to carry an order number must not leak into
 * the order filter or its event count.
 */
export function getOrderFilterRoomKeys(
  notifications: ChatOrderFilterNotification[],
  pageFilter = "all",
): Set<string> {
  return new Set(
    notifications
      .filter((item) => item.kind === "order" && (pageFilter === "all" || item.pageId === pageFilter))
      .map((item) => item.threadKey)
      .filter(Boolean),
  );
}
