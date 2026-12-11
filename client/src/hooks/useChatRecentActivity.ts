import { trpc } from "@/lib/trpc";
import { useEffect, useRef } from "react";

export type ChatRecentActivityRow = Record<string, unknown>;
type ChatRecentActivityCursors = {
  afterCustomerRowId: string | null;
  afterPageRowId: string | null;
};

const INITIAL_CURSORS: ChatRecentActivityCursors = {
  afterCustomerRowId: null,
  afterPageRowId: null,
};

/** Poll bounded chat activity without re-fetching or sorting the full room snapshot. */
export function useChatRecentActivity(
  enabled: boolean,
  onRows: (rows: ChatRecentActivityRow[]) => void,
) {
  const trpcUtils = trpc.useUtils();
  const fetchRef = useRef(trpcUtils.chat.recentActivity.fetch);
  fetchRef.current = trpcUtils.chat.recentActivity.fetch;
  const onRowsRef = useRef(onRows);
  onRowsRef.current = onRows;
  const cursorsRef = useRef<ChatRecentActivityCursors>(INITIAL_CURSORS);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer: number | null = null;
    let consecutiveFailures = 0;

    const poll = async () => {
      if (inFlightRef.current) {
        if (!cancelled) timer = window.setTimeout(() => void poll(), 1_000);
        return;
      }
      inFlightRef.current = true;
      try {
        const response = await fetchRef.current(cursorsRef.current);
        if (cancelled) return;
        if (response.rows.length) onRowsRef.current(response.rows as ChatRecentActivityRow[]);
        cursorsRef.current = response.cursors;
        consecutiveFailures = 0;
      } catch (error) {
        consecutiveFailures = Math.min(consecutiveFailures + 1, 4);
        console.warn("[chat-hub] recent activity failed; keeping existing cards and cursor", error);
      } finally {
        inFlightRef.current = false;
        if (!cancelled) {
          const delay = consecutiveFailures === 0
            ? 8_000
            : Math.min(60_000, 15_000 * 2 ** (consecutiveFailures - 1));
          timer = window.setTimeout(() => void poll(), delay);
        }
      }
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [enabled]);
}
