import { describe, expect, it } from "vitest";
import { buildGenesisStockPreview, parseQtyDisplayTh } from "./genesis-stock-preview";

describe("buildGenesisStockPreview", () => {
  it("excludes a sent-history row explicitly marked as unselected and archive-only", () => {
    const row = buildGenesisStockPreview({
      upsert_key: "order-old",
      order_number: "ORD-OLD",
      sku: "MOND_GREEN",
      telegram_status: "🔥SENT",
      pre_save_change_selected: "false",
      telegram_message: "🟩 MOND_GREEN x 2 คอต\n⚠️ ใบนี้ไม่ถูกเลือก เก็บเป็นประวัติเท่านั้น และไม่ใช้ส่งซ้ำ",
      qty_display_th: "🔢 จำนวน 2 คอต",
    });

    expect(row.status).toBe("ARCHIVE_ONLY");
    expect(row.reason).toContain("ไม่นับเป็นยอดออก");
  });

  it("reads mapped SKU from the source column and quantity only from qty_display_th", () => {
    const row = buildGenesisStockPreview({
      source_table: "🗝️HERMES_ARCHIVE",
      upsert_key: "order-current",
      order_number: "ORD-CURRENT",
      order_time_display: "26/11/69 21:36:15",
      sku: "CAVALLO_GREEN",
      order_fibo_product: "🟩 CAVALLO_GREEN (คาวาโล่เขียว) x 2 คอต",
      final_order_qty: "1",
      extracted_text_qty: "99",
      qty_display_th: "🔢 จำนวน 2 คอต",
      telegram_status: "🔥SENT",
    });

    expect(row.status).toBe("READY_FOR_AUTOMATION");
    expect(row.sourceTable).toBe("🗝️HERMES_ARCHIVE");
    expect(row.sku).toBe("CAVALLO_GREEN");
    expect(row.quantity).toBe(2);
    expect(row.quantityFields).toContain("qty_display_th=");
    expect(row.quantityFields).not.toContain("final_order_qty");
    expect(row.quantityFields).not.toContain("extracted_text_qty");
  });

  it("does not use delivery status, sent timestamps, or legacy quantity fields as confirmation inputs", () => {
    const row = buildGenesisStockPreview({
      sku: "MOND_GREEN",
      final_order_qty: "3",
      extracted_text_qty: "3",
      delivery_status: "SENT",
      sent_at: "2026-11-26T14:36:15Z",
      telegram_sent_at: "2026-11-26T14:36:15Z",
    });

    expect(row.status).toBe("REVIEW");
    expect(row.quantity).toBeNull();
    expect(row.reason).toContain("Telegram SENT");
    expect(row.reason).toContain("qty_display_th");
  });

  it("requires one unambiguous positive quantity expressed in คอต", () => {
    expect(parseQtyDisplayTh("🔢 จำนวน 2 คอต")).toBe(2);
    expect(parseQtyDisplayTh("จำนวน 1,200 คอต")).toBe(1200);
    expect(parseQtyDisplayTh("จำนวน 2 คอต + 1 คอต")).toBeNull();
    expect(parseQtyDisplayTh("จำนวน 0 คอต")).toBeNull();
    expect(parseQtyDisplayTh("จำนวน 2 ชิ้น")).toBeNull();
    expect(parseQtyDisplayTh("—")).toBeNull();
  });

  it("flags missing mapped SKU or SENT evidence for review", () => {
    const noSku = buildGenesisStockPreview({
      telegram_status: "SENT",
      qty_display_th: "จำนวน 1 คอต",
    });
    const noSent = buildGenesisStockPreview({
      sku: "MOND_GREEN",
      qty_display_th: "จำนวน 1 คอต",
    });

    expect(noSku.status).toBe("REVIEW");
    expect(noSku.reason).toContain("SKU");
    expect(noSent.status).toBe("REVIEW");
    expect(noSent.reason).toContain("SENT");
  });
});
