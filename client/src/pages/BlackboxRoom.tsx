import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readBlackboxRoom } from "@/lib/canonical";
import { AlertTriangle, ArrowUpRight, Bot, CheckCircle2, ExternalLink, FileSearch, Fingerprint, Inbox, RefreshCw, Search, ShieldAlert, Skull, Sparkles, Waypoints, XCircle, Zap } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";

function text(value: unknown, fallback = "—") {
  const valueText = String(value ?? "").trim();
  return valueText || fallback;
}

function money(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? `${number.toLocaleString("th-TH", { maximumFractionDigits: 2 })} ฿` : "—";
}

function routeValue(row: any) {
  return text(row.bb_express_send_route || row.ST_express_send_route || row.route_reason_emoji || row.source_gate_color, "ไม่ระบุ");
}

function pairRouteValue(row: any) {
  return text(row.pair_route || row.pairRoute || row.pair_status, "ไม่ระบุ");
}

function routeLabel(route: string) {
  const labels: Record<string, string> = {
    "⚪": "ผ่านรอบ",
    "⚫": "ต้องตรวจ",
    "⬛": "ต้องตรวจ",
    "🔴": "ห้ามส่งซ้ำ",
    "🟥": "แดง 48 ชม.",
    "👻": "ตกรอบ",
  };
  return labels[route] || route;
}

function routeBucket(row: any) {
  const route = routeValue(row);
  const tracking48 = row.tracking_request_48h || row.tracking_request_48h_event || row.node2_tracking_request_48h;
  if (/🟥|48.?H|48.?ชม/i.test(`${route} ${String(tracking48 ?? "")}`)) return "red48";
  if (route === "⬛") return "final";
  if (route === "⚫") return "switch1";
  return "other";
}

function orderGroupKey(row: any) {
  return text(row.T_id || row.t_id || row.thread_id || row.threadId || row.chat_link_key || `${row.page_id || "page"}:${row.facebook_name || row.customer_name || row.recipient_id || row.id}`, "unknown");
}

function packerObject(row: any) {
  if (row.packer_obj && typeof row.packer_obj === "object") return row.packer_obj;
  if (typeof row.packer_obj === "string") {
    try { const parsed = JSON.parse(row.packer_obj); return parsed && typeof parsed === "object" ? parsed : {}; } catch { /* keep top-level fields */ }
  }
  return {};
}

function n8nDataComplete(row: any) {
  const packer = packerObject(row);
  return packer.darksideBillDataComplete === true || packer.bill_data_complete === true || /^(?:COMPLETE|WHITE_READY)$/i.test(String(packer.darkside_completeness_status || "")) || row.darksideBillDataComplete === true || row.bill_data_complete === true || /^(?:COMPLETE|WHITE_READY)$/i.test(String(row.darkside_completeness_status || row.source_gate_status || ""));
}

function orderVerdict(row: any) {
  if (row.darksideBillDataComplete === true || row.bill_data_complete === true || /^(?:COMPLETE|WHITE_READY)$/i.test(String(row.darkside_completeness_status || row.source_gate_status || ""))) {
    return { label: "ข้อมูลครบ", tone: "good", icon: CheckCircle2 };
  }
  if (row.phone_status === "OK" || row.phone || row.extracted_phone) {
    return { label: "พบสัญญาณออเดอร์", tone: "signal", icon: Inbox };
  }
  return { label: "ต้องตรวจข้อมูล", tone: "review", icon: AlertTriangle };
}

function missingReasonText(value: unknown) {
  if (Array.isArray(value)) return value.map(item => text(item, "")).filter(Boolean).join(" · ");
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(item => text(item, "")).filter(Boolean).join(" · ");
    if (parsed && typeof parsed === "object") return JSON.stringify(parsed);
  } catch {
    // n8n may persist this field as plain text.
  }
  return raw;
}

function reasonText(row: any) {
  const missing = missingReasonText(row.darkside_missing_reasons);
  return text(row.bill_data_reason || row.route_reason_label || row.alert_reason || row.reason || row.decision_reason || missing || row.last_chat_text, "ไม่พบเหตุผลจาก n8n");
}

function evidenceText(row: any) {
  return [
    row.customer_message_text || row.customer_latest_message,
    row.page_message_text || row.page_latest_message,
    row.original,
    Array.isArray(row.chat_timeline) ? row.chat_timeline.join("\n") : row.chat_timeline,
  ].filter(Boolean).join("\n\n");
}

function shortTime(value: unknown) {
  return text(value, "—");
}

function readableField(value: unknown, fallback = "ไม่พบข้อมูล") {
  if (Array.isArray(value)) return value.map(item => readableField(item, "")).filter(Boolean).join(" · ") || fallback;
  if (value && typeof value === "object") return JSON.stringify(value);
  return text(value, fallback);
}

function cleanProductDisplay(value: unknown) {
  return readableField(value, "")
    .replace(/\*{2,}\s*โซนแดง/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function addressField(row: any) {
  const packer = packerObject(row);
  return readableField(packer.address || row.full_address || row.final_address_for_bill || row.address_display_packer || row.addressclean || row.finalAddress || [row.short_address, row.district, row.amphoe, row.province, row.zipcode].filter(Boolean).join(" "));
}

function productField(row: any) {
  const packer = packerObject(row);
  const candidates = [packer.for_packer_st_display, packer.packer_tag_display, packer.sku, row.orderItems, row.telegram_product_display, row.order_fibo_product, row.sku];
  const usable = candidates.find(value => {
    const cleaned = cleanProductDisplay(value);
    return cleaned && !isBotSummaryText(cleaned);
  });
  return cleanProductDisplay(usable);
}

function isBotSummaryText(value: unknown) {
  return /ยอดรวม|ถ้าถูกต้อง|พิมพ์\s*["“]?ตกลง|ยืนยัน.*ล็อก|ไม่มีค่าจัดส่ง|รอยืนยันออเดอร์/i.test(cleanProductDisplay(value));
}

function hasPollutedProductFields(row: any) {
  const packer = packerObject(row);
  return [packer.for_packer_st_display, packer.packer_tag_display, packer.sku, row.for_packer_st_display, row.sku, row.google_for_packer, row.manus_for_packer].some(value => isBotSummaryText(value));
}

function hasValidOrderBlock(row: any) {
  const source = String(row.original || row.page_latest_message || "").trim();
  return source.startsWith("🚨") && /(?:#BB_ORDER✅|✅#BB_ORDER)\s*$/.test(source) && /รายการสินค้า|สินค้า/i.test(source);
}

function chatProductEvidence(row: any) {
  return readableField(row.original || row.customer_latest_message || row.page_latest_message || (Array.isArray(row.chat_timeline) ? row.chat_timeline.slice(0, 2).join(" · ") : ""));
}

function chatAddressEvidence(row: any) {
  return readableField(row.original || row.page_latest_message || (Array.isArray(row.chat_timeline) ? row.chat_timeline.join(" · ") : ""));
}

function hasCoreOrderFields(row: any) {
  const packer = packerObject(row);
  const phone = text(packer.phone_number || row.phone || row.extracted_phone, "");
  const address = text(packer.address || row.full_address || row.final_address_for_bill || row.address_display_packer || row.addressclean || row.finalAddress, "");
  return Boolean(phone && !/^DATA_MISSING$/i.test(phone) && address && !/^DATA_MISSING$/i.test(address) && !/^🔴?\s*รอเช็ค/i.test(address) && Number(row.cod_amount ?? row.expected_cod ?? 0) > 0);
}

export default function BlackboxRoom() {
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const query = useQuery({ queryKey: ["blackbox-room", search], queryFn: () => readBlackboxRoom(search), refetchInterval: 30_000 });
  const rows = query.data ?? [];
  const signalCount = rows.filter((row: any) => orderVerdict(row).tone !== "review").length;
  const reviewCount = rows.length - signalCount;
  const reasonCount = rows.filter((row: any) => reasonText(row) !== "ไม่พบเหตุผลจาก n8n").length;
  const duplicateCount = rows.filter((row: any) => Number(row.duplicate_signature_count) > 1).length;
  const routeCounts = rows.reduce((counts: Record<string, number>, row: any) => { const bucket = routeBucket(row); counts[bucket] = (counts[bucket] || 0) + 1; return counts; }, {});
  const replayGroups = new Map<string, number>();
  rows.forEach((row: any) => replayGroups.set(orderGroupKey(row), (replayGroups.get(orderGroupKey(row)) || 0) + 1));
  const replayGroupCount = [...replayGroups.values()].filter(count => count > 1).length;
  const groupSummary = [...rows.reduce((groups: Map<string, { count: number; routes: Set<string>; name: string }>, row: any) => {
    const key = orderGroupKey(row);
    const current = groups.get(key) || { count: 0, routes: new Set<string>(), name: text(row.facebook_name || row.customer_name || row.T_id || row.t_id, "ไม่ระบุกลุ่ม") };
    current.count += 1;
    current.routes.add(routeValue(row));
    groups.set(key, current);
    return groups;
  }, new Map())].filter(([, group]) => group.count > 1).slice(0, 6);

  return (
    <main className="blackbox-v2-room min-h-full p-3 text-white sm:p-5 lg:p-7">
      <header className="blackbox-v2-hero">
        <div className="blackbox-v2-kicker"><span className="blackbox-v2-mark"><Skull className="h-4 w-4" /></span><span>SWITCH 1 REJECTED / THANATOS</span><span className="blackbox-v2-live"><span />LIVE MONITOR · 30S</span></div>
        <div className="blackbox-v2-heading-row">
          <div>
            <h1>รายการที่ถูกคัดออกจาก Switch แรก</h1>
            <p>บัญชีดำจากเส้นทาง n8n · เว็บแสดงหลักฐานเท่านั้น และไม่ตัดสินแทน workflow</p>
          </div>
          <Button type="button" variant="outline" onClick={() => query.refetch()} className="blackbox-v2-refresh"><RefreshCw className={query.isFetching ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"} />สแกนข้อมูลใหม่</Button>
        </div>
        <div className="blackbox-v2-stats">
          <Metric icon={<Skull />} label="ถูกคัดออก" value={rows.length} hint="ผลจาก Switch 1" tone="danger" />
          <Metric icon={<Fingerprint />} label="มีสัญญาณ" value={signalCount} hint="ข้อมูลที่เริ่มตรวจต่อได้" tone="signal" />
          <Metric icon={<AlertTriangle />} label="ต้องตรวจ" value={reviewCount} hint="ยังมีจุดให้เปิดหลักฐาน" tone="review" />
          <Metric icon={<Sparkles />} label="มีเหตุผล route" value={reasonCount} hint="เหตุผลที่อ่านจาก n8n ได้" tone="accent" />
        </div>
        <div className="blackbox-v2-flow"><FlowCount label="⚫ SWITCH 1" value={routeCounts.switch1 || 0} hint="คัดออกตั้งแต่ด่านแรก" tone="switch1" /><FlowCount label="⬛ SWITCH สุดท้าย" value={routeCounts.final || 0} hint="คัดออกช่วงท้าย" tone="final" /><FlowCount label="🟥 RED 48H" value={routeCounts.red48 || 0} hint="บอทสรุปไม่ผ่านมาตรฐาน" tone="red48" /><FlowCount label="กลุ่มบอททวน" value={replayGroupCount} hint="T_id / ห้องเดียวกันหลายใบ" tone="group" /></div>
        {groupSummary.length ? <div className="blackbox-v2-groups"><div className="blackbox-v2-groups-head"><span>BOT REPLAY GROUPS</span><small>ไม่ใช่ออเดอร์ซ้ำ · แสดงกลุ่มจาก T_id / identity ที่ n8n ส่งมา</small></div><div className="blackbox-v2-group-grid">{groupSummary.map(([key, group]) => <div className="blackbox-v2-group" key={key}><strong>{group.count} ใบ</strong><p>{group.name}</p><small>{key.slice(0, 28)} · {[...group.routes].join(" ")}</small></div>)}</div></div> : null}
      </header>

      <div className="blackbox-v2-toolbar">
        <div className="blackbox-v2-toolbar-copy"><p>THANATOS LOG / SWITCH OUTPUT</p><span>{rows.length.toLocaleString("th-TH")} รายการในห้องดำ · {duplicateCount} รายการมีลายเซ็นซ้ำ · ไม่รวมใบหลักในห้องปลายทาง</span></div>
        <label className="blackbox-v2-search"><Search className="h-4 w-4" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นหาเพจ / ชื่อ / Order / COD" /><button type="button" onClick={() => setSearch("")} aria-label="ล้างคำค้น" className={search ? "blackbox-v2-clear" : "blackbox-v2-clear hidden"}><XCircle className="h-4 w-4" /></button></label>
      </div>

      {query.isError ? <div className="blackbox-v2-error"><ShieldAlert className="h-5 w-5" />อ่าน Blackbox ไม่สำเร็จ: {String(query.error)}</div> : null}
      <section className="blackbox-v2-layout">
        <div className="blackbox-v2-feed">
          {query.isLoading ? <div className="blackbox-v2-empty"><RefreshCw className="mb-3 h-7 w-7 animate-spin" /><p>กำลังอ่านสัญญาณจาก n8n…</p></div> : null}
          {!query.isLoading && !rows.length ? <div className="blackbox-v2-empty"><FileSearch className="mb-3 h-8 w-8" /><p>ยังไม่พบรายการในห้องดำ</p><span>ลองค้นหาด้วยคำอื่น หรือรอรอบข้อมูลถัดไป</span></div> : null}
          {rows.map((row: any, index: number) => <BlackboxSignal key={`${row.id}-${row.upsert_key}-${index}`} row={row} />)}
        </div>
        <aside className="blackbox-v2-rail">
          <div className="blackbox-v2-rail-head"><div><p>SWITCH 1 / OUTPUT MAP</p><h2>อ่านห้องนี้อย่างไร</h2></div><Waypoints className="h-5 w-5" /></div>
          <div className="blackbox-v2-legend"><div><span className="legend-dot dot-danger" />ถูกคัดออกจาก Switch 1</div><div><span className="legend-dot dot-signal" />ข้อมูลพร้อมเปิดตรวจ</div><div><span className="legend-dot dot-review" />ข้อมูลยังไม่ครบ</div></div>
          <div className="blackbox-v2-note"><Bot className="h-4 w-4" /><span>เหตุผล, route และข้อความต้นทางเป็นผลจาก n8n โดยตรง เว็บไม่สร้างสถานะหรือคัดรายการซ้ำ</span></div>
          <div className="blackbox-v2-rail-foot"><Zap className="h-4 w-4" /><span>อัปเดตอัตโนมัติทุก 30 วินาที</span></div>
        </aside>
      </section>
    </main>
  );
}

function Metric({ icon, label, value, hint, tone }: { icon: React.ReactNode; label: string; value: number; hint: string; tone: string }) {
  return <div className={`blackbox-v2-metric tone-${tone}`}><span className="blackbox-v2-metric-icon">{icon}</span><div><p>{label}</p><strong>{value.toLocaleString("th-TH")}</strong><small>{hint}</small></div></div>;
}

function FlowCount({ label, value, hint, tone }: { label: string; value: number; hint: string; tone: string }) {
  return <div className={`blackbox-v2-flow-count flow-${tone}`}><strong>{value.toLocaleString("th-TH")}</strong><div><p>{label}</p><small>{hint}</small></div></div>;
}

function BlackboxSignal({ row }: { row: any }) {
  const route = routeValue(row);
  const pairRoute = pairRouteValue(row);
  const verdict = orderVerdict(row);
  const VerdictIcon = verdict.icon;
  const group = orderGroupKey(row);
  const falseReject = n8nDataComplete(row) && ["⚫", "⬛", "🟥"].includes(route);
  const is48h = routeBucket(row) === "red48";
  const trueReject = ["⚫", "⬛", "🟥"].includes(route) && !hasCoreOrderFields(row);
  const productParserMismatch = hasCoreOrderFields(row) && String(row.audit_flags || "").toUpperCase() === "PASS" && (/PRODUCT_MISSING_OR_INVALID/i.test(`${row.bill_data_reason || ""} ${missingReasonText(row.darkside_missing_reasons)}`) || hasPollutedProductFields(row)) && Boolean(row.customer_latest_message || row.page_latest_message || row.chat_timeline);
  const addressParserMismatch = Boolean(row.finalAddress && /รอเช็ค|DATA_MISSING/i.test(String(row.finalAddress))) && /ที่อยู่|อ\.|ต\.|จ\./i.test(chatAddressEvidence(row));
  const validOrderBlock = hasValidOrderBlock(row);
  const packerComplete = n8nDataComplete(row);
  const packer = packerObject(row);
  const target = String(row.order_number || row.upsert_key || row.id || "");
  const search = encodeURIComponent(target);
  const evidence = evidenceText(row);
  return <article className="blackbox-v2-signal">
    <div className="blackbox-v2-signal-top"><div className="blackbox-v2-status"><span className={`blackbox-v2-status-icon status-${verdict.tone}`}><VerdictIcon className="h-4 w-4" /></span><div><Badge className={`blackbox-v2-badge badge-${verdict.tone}`}>SWITCH 1 · {verdict.label}</Badge><p className="blackbox-v2-signal-id">REJECTED SIGNAL #{String(row.id ?? row.upsert_key ?? "—").slice(0, 16)}</p></div></div><div className="blackbox-v2-route"><span>ROUTE</span><strong>{route}</strong><small>{routeLabel(route)}</small></div></div>
    <div className="blackbox-v2-signal-grid">
      <div className="blackbox-v2-identity"><p className="blackbox-v2-label">ORDER ID</p><h3>{target || "ไม่ระบุออเดอร์"}</h3><p className="blackbox-v2-person">{text(row.page_name, "ไม่ระบุเพจ")} · {text(row.customer_name || row.facebook_name, "ไม่ระบุชื่อลูกค้า")}</p><p className="blackbox-v2-muted">เบอร์ {text(packer.phone_number || row.phone || row.extracted_phone, "ไม่พบ")} · {shortTime(row.order_time_display)}</p><div className="blackbox-v2-tags"><span>GROUP · {group.slice(0, 24)}</span><span>PAIR_ROUTE · {pairRoute}</span><span>PACKER_OBJ · {packerComplete ? "COMPLETE" : "INCOMPLETE"}</span>{validOrderBlock ? <b>ORDER BLOCK VALID · 🚨 → #BB_ORDER✅</b> : null}{falseReject ? <b>FALSE REJECT · ข้อมูลครบแต่ถูกคัด</b> : null}{trueReject ? <b>TRUE REJECT · ฟิวด์หลักไม่ครบ</b> : null}{productParserMismatch ? <b>ตรวจพบ · แชทมีสินค้า แต่ฟิวด์ parser ไม่ผ่าน</b> : null}{addressParserMismatch ? <b>ตรวจพบ · address parser รอตรวจ/ข้อความปน</b> : null}{is48h ? <b>RED · ตรวจเลขภายใน 48H</b> : null}</div></div>
      <div className="blackbox-v2-reason"><p className="blackbox-v2-label"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />เหตุผลจาก n8n</p><p>{reasonText(row)}</p><span>{text(row.darkside_completeness_status || row.source_gate_status, "ไม่ระบุสถานะ")}</span></div>
      <div className="blackbox-v2-cod"><p className="blackbox-v2-label">COD / TRACE</p><strong>{money(row.cod_amount ?? row.cod_value ?? row.expected_cod ?? row.final_order_price)}</strong><p>{text(row.chat_message_count, "0")} ข้อความในเส้นทาง</p><p>{Number(row.duplicate_signature_count) > 1 ? `ลายเซ็นซ้ำ ${row.duplicate_signature_count} รายการ` : "ไม่พบลายเซ็นซ้ำ"}</p></div>
    </div>
    <div className="blackbox-v2-audit-fields"><div><p className="blackbox-v2-label">เบอร์โทร</p><strong>{readableField(row.phone || row.extracted_phone)}</strong></div><div><p className="blackbox-v2-label">ที่อยู่ · ฟิวด์ n8n</p><strong>{addressField(row)}</strong><small className="blackbox-v2-source-evidence">ข้อความต้นทาง: {chatAddressEvidence(row)}</small></div><div><p className="blackbox-v2-label">สินค้า · ฟิวด์ n8n</p><strong>{productField(row)}</strong><small className="blackbox-v2-source-evidence">ข้อความจากแชท: {chatProductEvidence(row)}</small></div></div>
    <div className="blackbox-v2-signal-actions"><details><summary><FileSearch className="mr-1.5 inline h-3.5 w-3.5" />เปิดหลักฐานต้นทาง</summary><pre>{evidence || "ไม่มีข้อความต้นทางในแถวนี้"}</pre></details><div className="blackbox-v2-actions"><Link href={`/telegram-delivery?room=queue&search=${search}`}><Button size="sm" variant="outline"><ArrowUpRight className="mr-1.5 h-3.5 w-3.5" />เปิดคิวส่ง</Button></Link><Link href={`/telegram-delivery?room=queue&search=${search}`}><Button size="sm" variant="outline"><ExternalLink className="mr-1.5 h-3.5 w-3.5" />เปิดหลักฐาน</Button></Link></div></div>
  </article>;
}
