import { useQuery } from "@tanstack/react-query";
import { readRecentStockMovements } from "@/lib/canonical";
import { getStockTickerIndicator } from "@/lib/stock-availability";

const STOCK_TICKER_QUERY_KEY = ["recent-stock-movements", 15] as const;
const STOCK_TICKER_REFRESH_MS = 10_000;

type StockMovementTickerProps = { variant?: "mobile" | "orders" };

export default function StockMovementTicker({ variant = "mobile" }: StockMovementTickerProps) {
  const query = useQuery({
    queryKey: STOCK_TICKER_QUERY_KEY,
    queryFn: () => readRecentStockMovements(15),
    refetchInterval: STOCK_TICKER_REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const movements = query.data ?? [];
  const tickerMovements = movements.length ? [...movements, ...movements] : [];
  const loadError = query.isError;
  const tickerClassName = variant === "orders"
    ? "mobile-inbox-stock-ticker order-stock-ticker"
    : "mobile-inbox-stock-ticker";

  return (
    <section className={tickerClassName} aria-label="รายการเคลื่อนไหวสต๊อกล่าสุด">
      <span className="mobile-inbox-stock-ticker-label">
        {variant === "orders" ? "STOCK MOVEMENT LIVE · " : "LED DOT MATRIX · "}
        15 รายการล่าสุด · อัปเดตทุก 10 วินาที
        {loadError ? " · กำลังเชื่อมต่อใหม่" : ""}
      </span>
      <div className="mobile-inbox-stock-ticker-track">
        {tickerMovements.length ? tickerMovements.map((movement, index) => {
          const indicator = getStockTickerIndicator(movement.stockAfter);
          const quantity = `${movement.eventType === "DEDUCT" ? "−" : "+"}${Math.abs(movement.quantityDelta)}`;
          return (
            <span key={`${movement.id}-${index}`} className={`mobile-inbox-stock-item is-${indicator.level}`}>
              <b>{movement.label || movement.sku}</b>
              <em>{movement.eventType} {quantity} · {indicator.label}</em>
            </span>
          );
        }) : (
          <span className="mobile-inbox-stock-item is-empty">
            <b>{loadError ? "⚠️ อ่านรายการสต๊อกไม่สำเร็จ" : query.isLoading ? "⏳ กำลังโหลดรายการสต๊อก" : "📡 ยังไม่มีรายการขยับสต๊อก"}</b>
            <em>{loadError ? "ระบบออเดอร์ยังทำงานต่อได้ตามปกติ" : "รอ DEDUCT / RESTORE ล่าสุด"}</em>
          </span>
        )}
      </div>
    </section>
  );
}
