export type GenesisStockPreviewStatus = "ARCHIVE_ONLY" | "READY_FOR_AUTOMATION" | "REVIEW";

export type GenesisStockPreview = {
  key: string;
  order: string;
  time: string;
  sourceTable: string;
  sku: string;
  product: string;
  quantity: number | null;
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
    row.telegram_change_alert_web,
  ].map(text).join("\n");
  return /ใบนี้ไม่ถูกเลือก|ไม่ถูกเลือก|ใบเดิมเก็บประวัติ|เก็บเป็นประวัติเท่านั้น|เก็บเป็นประวัติ|ไม่ใช้ส่งซ้ำ/u.test(auditText);
}

function isConfirmedSent(row: Record<string, unknown>): boolean {
  const status = text(row.telegram_status)
    .toUpperCase()
    .replace(/[🔥\s]/gu, "");
  return status === "SENT";
}

/** The sole quantity source for stock movement is qty_display_th. */
export function parseQtyDisplayTh(value: unknown): number | null {
  const raw = text(value);
  if (!raw) return null;
  const matches = [...raw.matchAll(/([0-9][0-9,]*)\s*คอต/giu)];
  if (matches.length !== 1) return null;
  const quantity = Number(matches[0][1].replaceAll(",", ""));
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : null;
}

export function buildGenesisStockPreview(row: Record<string, unknown>): GenesisStockPreview {
  const order = text(row.order_number_display) || text(row.order_number) || text(row.upsert_key) || "ไม่ทราบเลขออเดอร์";
  const key = text(row.upsert_key) || order;
  const time = text(row.order_time_display);
  // Both order source tables now expose the mapped SKU directly. Never infer it
  // from localized display/header text; the server trigger validates master_sku.
  const sku = text(row.sku).toUpperCase();
  const qtyDisplayTh = rawValue(row.qty_display_th);
  const quantity = parseQtyDisplayTh(row.qty_display_th);
  const product = text(row.customer_product_current)
    || text(row.order_fibo_product)
    || text(row.display_for_packer)
    || text(row.manus_for_packer)
    || sku
    || "ไม่พบชื่อสินค้า";
  const quantityFields = qtyDisplayTh ? `qty_display_th=${qtyDisplayTh}` : "ไม่พบ qty_display_th";
  const base = {
    key,
    order,
    time,
    sourceTable: text(row.source_table),
    sku,
    product,
    quantity,
    quantityFields,
    qtyDisplayTh,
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
        ? "ข้อความระบุว่าเป็นบิลเก็บประวัติ/ไม่ใช้ส่งซ้ำ จึงไม่นับเป็นยอดออก"
        : "pre_save_change_selected ระบุว่าไม่ได้เลือก จึงไม่นับเป็นยอดออก",
    };
  }

  const reasons = [
    !isConfirmedSent(row) ? "ยังไม่พบสถานะ Telegram SENT" : "",
    !sku ? "ไม่พบ SKU ในคอลัมน์บิล" : "",
    quantity === null ? "qty_display_th ว่างหรือแปลจำนวนคอตได้ไม่ชัดเจน" : "",
  ].filter(Boolean);
  if (reasons.length) return { ...base, status: "REVIEW", reason: reasons.join(" · ") };

  return {
    ...base,
    status: "READY_FOR_AUTOMATION",
    reason: "SENT แล้ว · SKU อ่านจากคอลัมน์ sku · จำนวนอ่านจาก qty_display_th เท่านั้น",
  };
}
