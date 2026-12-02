export type OrderWarningSeverity = "BLOCK" | "REVIEW";
export type OrderWarning = {
  code: string;
  severity: OrderWarningSeverity;
  message: string;
};

const BILL_AUDIT_MARKER = "⚠️ BILL_AUDIT:";

type OrderRow = Record<string, unknown>;

function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value == null) return "";
  return String(value).trim();
}

/** Read-only display adapter for upstream n8n audit markers. */
export function getOrderWarnings(value: unknown): OrderWarning[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];

  const row = value as OrderRow;
  const warnings: OrderWarning[] = [];
  const notice = text(row.balloonnotice ?? row.balloonNotice);
  const markerIndex = notice.lastIndexOf(BILL_AUDIT_MARKER);
  if (markerIndex >= 0) {
    const payload = notice.slice(markerIndex + BILL_AUDIT_MARKER.length).trim();
    if (payload) warnings.push(...payload.split(/;\s*/u).map((part, index) => {
      const entry = part.trim();
      const match = entry.match(/^\[([A-Z0-9_]+)\]\s*(.*)$/u);
      return {
        code: match?.[1] ?? `N8N_BILL_AUDIT_${index + 1}`,
        severity: "REVIEW" as const,
        message: (match?.[2] || entry).trim(),
      };
    }).filter((warning) => Boolean(warning.message)));
  }

  const address = [row.final_address_for_bill, row.address_display_packer, row.address_fibo_selected_clean, row.telegram_primary_address, row.rescue_address_normalized, row.full_address, row.addressclean, row.short_address].map(text).filter(Boolean).join(" ");
  const postal = text(row.zipcode || row.postcode || row.postal_code || row.zip_code) || address.match(/\b\d{5}\b/u)?.[0] || "";
  const district = text(row.district || row.subdistrict || row.tambon);
  const amphoe = text(row.amphoe || row.amphoe_name || row.county);
  if (!address && !district && !amphoe && !postal) warnings.push({ code: "ADDRESS_MISSING", severity: "REVIEW", message: "ไม่พบข้อมูลที่อยู่สำหรับตรวจสอบ" });
  else {
    if (!postal) warnings.push({ code: "ADDRESS_MISSING_POSTCODE", severity: "REVIEW", message: "ที่อยู่ขาดรหัสไปรษณีย์ (ปณ.)" });
    if (!district && !/(?:ตำบล|ต\.)\s*\S+/u.test(address)) warnings.push({ code: "ADDRESS_MISSING_DISTRICT", severity: "REVIEW", message: "ที่อยู่ขาดตำบล" });
    if (!amphoe && !/(?:อำเภอ|อ\.)\s*\S+/u.test(address)) warnings.push({ code: "ADDRESS_MISSING_AMPHOE", severity: "REVIEW", message: "ที่อยู่ขาดอำเภอ" });
  }
  return warnings;
}

function normalize(value: unknown): string {
  return text(value).toLowerCase().replace(/\s+/gu, " ");
}

function rowKey(row: OrderRow): string {
  return text(row.upsert_key);
}

function orderNumber(row: OrderRow): string {
  return normalize(row.order_number_display || row.order_number);
}

function identity(row: OrderRow): string {
  return [normalize(row.customer_name || row.facebook_name), normalize(row.phone || row.extracted_phone)].filter(Boolean).join("|");
}

/**
 * Read-only integrity checks across the current HERMES projection.
 * These do not decide delivery state and never write to Supabase.
 */
export function getOrderIntegrityWarnings(values: unknown[]): Map<string, OrderWarning[]> {
  const rows = values.filter((value): value is OrderRow => Boolean(value) && typeof value === "object" && !Array.isArray(value));
  const warnings = new Map<string, OrderWarning[]>();
  const add = (key: string, warning: OrderWarning) => {
    if (!key) return;
    const current = warnings.get(key) ?? [];
    if (!current.some((item) => item.code === warning.code && item.message === warning.message)) current.push(warning);
    warnings.set(key, current);
  };

  const keyGroups = new Map<string, OrderRow[]>();
  const numberGroups = new Map<string, OrderRow[]>();
  rows.forEach((row) => {
    const key = rowKey(row);
    if (key) keyGroups.set(key, [...(keyGroups.get(key) ?? []), row]);
    const number = orderNumber(row);
    if (number) numberGroups.set(number, [...(numberGroups.get(number) ?? []), row]);
    const currentKey = text(row.customer_change_current_upsert_key);
    if (currentKey && currentKey !== key) add(key, { code: "IDENTITY_KEY_MISMATCH", severity: "REVIEW", message: "customer_change_current_upsert_key ไม่ตรงกับแถวออเดอร์นี้ · อาจมีการจับคู่ข้ามแถว" });
  });

  keyGroups.forEach((group, key) => {
    if (group.length < 2) return;
    group.forEach((row) => add(rowKey(row), { code: "DUPLICATE_UPSERT_KEY", severity: "REVIEW", message: `พบ upsert_key ซ้ำ ${group.length} แถว · ตรวจว่าออเดอร์อาจสลับตัวกัน` }));
  });

  numberGroups.forEach((group) => {
    const identities = new Set(group.map(identity).filter(Boolean));
    if (group.length < 2 || identities.size < 2) return;
    group.forEach((row) => add(rowKey(row), { code: "ORDER_IDENTITY_CONFLICT", severity: "REVIEW", message: "เลขออเดอร์เดียวกันผูกกับชื่อหรือเบอร์ต่างกัน · ตรวจการประกอบข้อมูลจาก n8n" }));
  });

  return warnings;
}
