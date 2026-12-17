import { describe, expect, it } from "vitest";
import { classifyStockAvailability, getStockTickerIndicator, shouldShowStockTickerProduct } from "./stock-availability";

describe("shouldShowStockTickerProduct", () => {
  it("allows products marked instock", () => {
    expect(shouldShowStockTickerProduct("✅ INSTOCK", "INACTIVE")).toBe(true);
  });

  it("allows active products", () => {
    expect(shouldShowStockTickerProduct("❌ OUT_OF_STOCK", "ACTIVE")).toBe(true);
  });

  it("does not allow products outside either ticker condition", () => {
    expect(shouldShowStockTickerProduct("❌ OUT_OF_STOCK", "INACTIVE")).toBe(false);
  });
});

describe("getStockTickerIndicator", () => {
  it("keeps healthy stock in the normal state", () => {
    expect(getStockTickerIndicator(100)).toEqual({ level: "normal", label: "เหลือ 100 คอต" });
  });

  it("marks ten or fewer as low stock", () => {
    expect(getStockTickerIndicator(10)).toEqual({ level: "low", label: "⚠️ ใกล้หมด · เหลือ 10 คอต" });
  });

  it("raises a stronger warning at five or fewer", () => {
    expect(getStockTickerIndicator(5)).toEqual({ level: "critical", label: "🔥 เหลือ 5 คอตสุดท้าย" });
  });

  it("highlights the final carton", () => {
    expect(getStockTickerIndicator(1)).toEqual({ level: "last", label: "🚨 คอตสุดท้าย · เหลือ 1 คอต" });
  });

  it("shows an out-of-stock state at zero or below", () => {
    expect(getStockTickerIndicator(0)).toEqual({ level: "out", label: "หมดแล้ว · 0 คอต" });
    expect(getStockTickerIndicator(-3)).toEqual({ level: "out", label: "หมดแล้ว · 0 คอต" });
  });
});

describe("classifyStockAvailability", () => {
  it("maps the current product-master instock token to available", () => {
    expect(classifyStockAvailability("✅ INSTOCK", 999)).toBe("in");
  });

  it("maps the trigger's out-of-stock token to unavailable", () => {
    expect(classifyStockAvailability("❌ OUT_OF_STOCK", 0)).toBe("out");
  });

  it("falls back to actual quantity only when status is absent", () => {
    expect(classifyStockAvailability(null, 12)).toBe("in");
    expect(classifyStockAvailability(null, 0)).toBe("out");
  });

  it("does not treat product status ACTIVE as stock availability", () => {
    expect(classifyStockAvailability("ACTIVE", null)).toBe("unknown");
  });

  it("lets the real quantity override stale product and admin availability labels", () => {
    expect(classifyStockAvailability("❌ OUT_OF_STOCK", 1, "OUT_OF_STOCK")).toBe("in");
    expect(classifyStockAvailability("✅ INSTOCK", 0, "IN_STOCK")).toBe("out");
    expect(classifyStockAvailability("OUT_OF_STOCK", 87, null)).toBe("in");
  });

  it("uses admin or stored status only when the real quantity is missing", () => {
    expect(classifyStockAvailability("✅ INSTOCK", null, "OUT_OF_STOCK")).toBe("out");
    expect(classifyStockAvailability("❌ OUT_OF_STOCK", null, "IN_STOCK")).toBe("in");
    expect(classifyStockAvailability("✅ INSTOCK", null, null)).toBe("in");
    expect(classifyStockAvailability("❌ OUT_OF_STOCK", null, null)).toBe("out");
  });
});
