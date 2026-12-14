export type GenesisStockPreviewStatus = "ARCHIVE_ONLY" | "WAITING_FOR_QUANTITY" | "REVIEW";

export type GenesisStockPreview = {
  key: string;
  order: string;
  time: string;
  sku: string;
  product: string;
  quantityFields: string;
  qtyDisplayTh: string;
  packerObj: string;
  orderItems: string;
  manusForPacker: string;
  productDisplayCandidates: string;
  changeSummary: string;
  changeLabel: string;
  productPrevious: string;
  productCurrent: string;
  quantityPrevious: string;
  carrierChangeDetected: string;
  status: GenesisStockPreviewStatus;
  reason: string;
};

function text(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function rawValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return "";
    try { return JSON.stringify(JSON.parse(raw), null, 2); } catch { return raw; }
  }
  try { return JSON.stringify(value, null, 2) ?? String(value); } catch { return String(value); }
}

function booleanFlag(value: unknown): boolean | null {
  const normalized = text(value).toLowerCase();
  if (["true", "t", "1", "yes", "selected"].includes(normalized)) return true;
  if (["false", "f", "0", "no", "not_selected"].includes(normalized)) return false;
  return null;
}

function hasHistoryOnlyMarker(row: Record<string, unknown>): boolean {
  const auditText = [
    row.telegram_message_for_send_final,
    row.telegram_message,
    row.telegram_change_alert,
    row.customer_change_admin_footer_text,
  ].map(text).join("\n");
  return /ใบนี้ไม่ถูกเลือก|ไม่ถูกเลือก|ใบเดิมเก็บประวัติ|เก็บเป็นประวัติเท่านั้น|เก็บเป็นประวัติ|ไม่ใช้ส่งซ้ำ/u.test(auditText);
}

function isConfirmedSent(row: Record<string, unknown>): boolean {
  const sentFlag = booleanFlag(row.telegram_sent);
  const status = text(row.telegram_status).toUpperCase().replace(/^🔥\s*/, "");
  const sentAt = text(row.telegram_sent_at) || text(row.sent_at);
  return Boolean(sentAt) && (sentFlag === true || ["SENT", "DELIVERED", "SENT_TO_TELEGRAM"].includes(status));
}

function quantityFieldSnapshot(row: Record<string, unknown>): string {
  return [
    ["final_order_qty", row.final_order_qty],
    ["extracted_text_qty", row.extracted_text_qty],
    ["qty_display_th", row.qty_display_th],
  ].filter(([, value]) => text(value)).map(([key, value]) => `${key}=${text(value)}`).join(" · ");
}

export function buildGenesisStockPreview(row: Record<string, unknown>): GenesisStockPreview {
  const order = text(row.order_number_display) || text(row.order_number) || text(row.upsert_key) || "ไม่ทราบเลขออเดอร์";
  const key = text(row.upsert_key) || order;
  const time = text(row.order_time_display);
  const sku = text(row.sku);
  const product = text(row.customer_product_current) || text(row.final_display_for_packer) || text(row.telegram_product_display) || text(row.final_product) || sku || "ไม่พบชื่อสินค้า";
  const quantityFields = quantityFieldSnapshot(row) || "ยังไม่พบฟิลด์จำนวน";
  const base = {
    key,
    order,
    time,
    sku,
    product,
    quantityFields,
    qtyDisplayTh: rawValue(row.qty_display_th),
    packerObj: rawValue(row.packer_obj),
    orderItems: rawValue(row.orderItems),
    manusForPacker: rawValue(row.manus_for_packer),
    productDisplayCandidates: rawValue(row.product_display_candidates),
    changeSummary: rawValue(row.customer_change_summary),
    changeLabel: rawValue(row.customer_product_change_label),
    productPrevious: rawValue(row.customer_product_previous),
    productCurrent: rawValue(row.customer_product_current),
    quantityPrevious: rawValue(row.customer_quantity_previous),
    carrierChangeDetected: rawValue(row.customer_carrier_change_detected),
  };
  const selected = booleanFlag(row.pre_save_change_selected);

  if (hasHistoryOnlyMarker(row) || selected === false) {
    return {
      ...base,
      status: "ARCHIVE_ONLY",
      reason: hasHistoryOnlyMarker(row)
        ? "ข้อความระบุว่าไม่ถูกเลือก/เก็บเป็นประวัติ/ไม่ใช้ส่งซ้ำ จึงไม่นับเป็นยอดออก"
        : "pre_save_change_selected ระบุว่าไม่ได้เลือก จึงไม่นับเป็นยอดออก",
    };
  }

  if (!isConfirmedSent(row) || selected !== true || !sku) {
    const reasons = [
      !isConfirmedSent(row) ? "ยังยืนยันสถานะ Telegram SENT ไม่ครบ" : "",
      selected !== true ? "ยังไม่ยืนยันว่าเป็นแถวที่เลือกจริง" : "",
      !sku ? "ไม่พบ SKU ที่แมปจาก GENESIS.sku" : "",
    ].filter(Boolean);
    return { ...base, status: "REVIEW", reason: reasons.join(" · ") };
  }

  return {
    ...base,
    status: "WAITING_FOR_QUANTITY",
    reason: "ส่งสำเร็จและมี SKU แล้ว แต่รอฟิลด์จำนวนต่อสินค้าก่อนคำนวณหรือตัดสต๊อก",
  };
}
