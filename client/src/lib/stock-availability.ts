export type StockAvailability = "in" | "out" | "unknown";

export function shouldShowStockTickerProduct(stockStatus: string | null | undefined, productStatus: string | null | undefined): boolean {
  return String(stockStatus ?? "").trim().toUpperCase() === "✅ INSTOCK"
    || String(productStatus ?? "").trim().toUpperCase() === "ACTIVE";
}

export type StockTickerLevel = "normal" | "low" | "critical" | "last" | "out";

export function getStockTickerIndicator(stockQty: number): { level: StockTickerLevel; label: string } {
  const remaining = Number.isFinite(stockQty) ? Math.max(0, Math.floor(stockQty)) : 0;
  if (remaining === 0) return { level: "out", label: "หมดแล้ว · 0 คอต" };
  if (remaining === 1) return { level: "last", label: "🚨 คอตสุดท้าย · เหลือ 1 คอต" };
  if (remaining <= 5) return { level: "critical", label: `🔥 เหลือ ${remaining} คอตสุดท้าย` };
  if (remaining <= 10) return { level: "low", label: `⚠️ ใกล้หมด · เหลือ ${remaining} คอต` };
  return { level: "normal", label: `เหลือ ${remaining} คอต` };
}

export function classifyStockAvailability(stockStatus: string | null | undefined, stockQty: number | null | undefined, adminAvailability?: string | null): StockAvailability {
  // The persisted quantity is the real-stock source of truth. Stale labels and
  // admin flags must never mark a positive quantity as out of stock.
  if (typeof stockQty === "number" && Number.isFinite(stockQty)) return stockQty >= 1 ? "in" : "out";

  const adminRaw = String(adminAvailability ?? "").trim();
  const adminNormalized = adminRaw.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  if (adminNormalized.includes("OUT_OF_STOCK") || adminNormalized.includes("OUTOFSTOCK") || /หมด|ไม่มีของ/.test(adminRaw)) return "out";
  if (adminNormalized.includes("INSTOCK") || adminNormalized.includes("IN_STOCK") || /มีของ|พร้อมขาย/.test(adminRaw)) return "in";

  const raw = String(stockStatus ?? "").trim();
  const normalized = raw.toUpperCase().replace(/[^A-Z0-9]+/g, "_");

  if (normalized.includes("OUT_OF_STOCK") || normalized.includes("OUTOFSTOCK") || /หมด|ไม่มีของ/.test(raw)) return "out";
  if (normalized.includes("INSTOCK") || normalized.includes("IN_STOCK") || /มีของ|พร้อมขาย/.test(raw)) return "in";

  // Missing quantities may still use the stored labels as a fallback.
  return "unknown";
}
