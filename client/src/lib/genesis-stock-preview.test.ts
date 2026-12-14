import { describe, expect, it } from "vitest";
import { buildGenesisStockPreview } from "./genesis-stock-preview";

describe("buildGenesisStockPreview", () => {
  it("excludes a sent-history row explicitly marked as unselected and archive-only", () => {
    const row = buildGenesisStockPreview({
      upsert_key: "order-old",
      order_number: "ORD-OLD",
      sku: "MOND_GREEN",
      telegram_sent: "true",
      sent_at: "2026-11-26T14:36:15Z",
      pre_save_change_selected: "false",
      telegram_message: "🟩 MOND_GREEN x 2 คอต\n⚠️ ใบนี้ไม่ถูกเลือก เก็บเป็นประวัติเท่านั้น และไม่ใช้ส่งซ้ำ",
    });

    expect(row.status).toBe("ARCHIVE_ONLY");
    expect(row.reason).toContain("ไม่นับเป็นยอดออก");
  });

  it("excludes the previous order from the real CHANGE AUDIT archive marker", () => {
    const row = buildGenesisStockPreview({
      upsert_key: "ORD-281126-204003",
      order_number: "ORD-281126-204003",
      sku: "MOND_GREEN",
      customer_product_current: "🟩 CAVALLO_GREEN x 1 คอต 🟩 MOND_GREEN x 1 คอต",
      telegram_change_alert: "⚠️ ใบเดิมเก็บประวัติ CHRONOS_TARTARUS และไม่ใช้ส่งซ้ำ",
      telegram_sent: "true",
      sent_at: "2026-11-28T13:40:03Z",
    });

    expect(row.status).toBe("ARCHIVE_ONLY");
    expect(row.reason).toContain("ไม่นับเป็นยอดออก");
  });

  it("shows candidate fields without calculating a stock deduction", () => {
    const row = buildGenesisStockPreview({
      upsert_key: "order-current",
      order_number: "ORD-CURRENT",
      order_time_display: "26/11/69 21:36:15",
      sku: "MOND_GREEN",
      final_display_for_packer: "🟩 MOND_GREEN (ม่อนเขียว) x 2 คอต",
      final_order_qty: "1",
      qty_display_th: "🔢 จำนวน 2 คอต",
      packer_obj: { sku: "MOND_GREEN", final_order_qty: 2 },
      orderItems: [{ sku: "MOND_GREEN", quantity: 2 }],
      manus_for_packer: "MOND_GREEN x 2 คอต",
      product_items_v5: [{ sku: "MOND_GREEN", quantity: 99 }],
      telegram_sent: "true",
      sent_at: "2026-11-26T14:36:15Z",
      pre_save_change_selected: "true",
    });

    expect(row.status).toBe("WAITING_FOR_QUANTITY");
    expect(row.sku).toBe("MOND_GREEN");
    expect(row.quantityFields).toContain("final_order_qty=1");
    expect(row.quantityFields).toContain("qty_display_th=");
    expect(row.qtyDisplayTh).toContain("จำนวน 2 คอต");
    expect(row.packerObj).toMatch(/"final_order_qty"\s*:\s*2/);
    expect(row.orderItems).toMatch(/"quantity"\s*:\s*2/);
    expect(row.manusForPacker).toContain("MOND_GREEN x 2 คอต");
    expect(row.quantityFields).not.toContain("product_items_v5");
  });

  it("flags missing selection or sent evidence for review", () => {
    const row = buildGenesisStockPreview({ sku: "MOND_GREEN" });
    expect(row.status).toBe("REVIEW");
  });
});
