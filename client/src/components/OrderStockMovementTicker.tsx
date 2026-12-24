import { useEffect, useState } from "react";
import { getStockTickerIndicator } from "@/lib/stock-availability";
import { readRecentStockMovements, type RecentStockMovement } from "@/lib/canonical";

const STOCK_TICKER_REFRESH_MS = 10_000;

export default function OrderStockMovementTicker() {
  const [movements, setMovements] = useState<RecentStockMovement[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const latest = await readRecentStockMovements(15);
        if (!cancelled) {
          setMovements(latest);
          setLoadError(false);
        }
      } catch {
        // A stock-feed outage must never stop order entry or order reads.
        if (!cancelled) setLoadError(true);
      }
    };

    void refresh();
    const timer = window.setInterval(() => void refresh(), STOCK_TICKER_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const tickerMovements = movements.length ? [...movements, ...movements] : [];

  return (
    <section className="mobile-inbox-stock-ticker order-stock-ticker" aria-label="รายการเคลื่อนไหวสต๊อกล่าสุด">
      <span className="mobile-inbox-stock-ticker-label">
        STOCK MOVEMENT LIVE · 15 รายการล่าสุด · อัปเดตทุก 10 วินาที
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
            <b>{loadError ? "⚠️ อ่านรายการสต๊อกไม่สำเร็จ" : "📡 ยังไม่มีรายการขยับสต๊อก"}</b>
            <em>{loadError ? "ระบบออเดอร์ยังทำงานต่อได้ตามปกติ" : "รอ DEDUCT / RESTORE ล่าสุด"}</em>
          </span>
        )}
      </div>
    </section>
  );
}
