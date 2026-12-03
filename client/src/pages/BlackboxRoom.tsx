import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readBlackboxRoom } from "@/lib/canonical";
import { AlertTriangle, ArrowUpRight, Bot, CheckCircle2, Database, ExternalLink, FileSearch, Fingerprint, Inbox, RefreshCw, Search, ShieldAlert, Skull, Sparkles, Waypoints, XCircle, Zap } from "lucide-react";
import { useEffect, useState } from "react";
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
  // Route is dynamic output from n8n node 1. Read the contract field first;
  // legacy aliases are only a compatibility fallback for older rows.
  return text(row.express_send_route || row.bb_express_send_route || row.ST_express_send_route || row.route_reason_emoji || row.source_gate_color, "ไม่ระบุ");
}

function pairRouteValue(row: any) {
  return text(row.pair_route || row.pairRoute || row.pair_status, "ไม่ระบุ");
}

function pairSummary(row: any) {
  const pairRoute = pairRouteValue(row);
  const size = Number(row.pair_group_size ?? row.pairGroupSize ?? row.currentThreadTotalBills ?? 0);
  const position = text(row.pair_position || row.pairPosition, "");
  if (/SINGLE/i.test(pairRoute) || size === 1) return "💔 ใบเดียว";
  if (/PAIRED/i.test(pairRoute) || size > 1) return `💞 มีกลุ่ม · ${size > 1 ? `${size} ใบ` : "รอตำแหน่ง"}${position ? ` · ใบที่ ${position}` : ""}`;
  return "ไม่ระบุคู่";
}

function sentSummary(row: any) {
  const status = String(row.delivery_status || row.sent_status || row.telegram_status || "").trim().toUpperCase().replace(/^🔥\s*/, "");
  return status === "SENT" || row.sent_at || row.telegram_sent_at ? `SENT${row.sent_at || row.telegram_sent_at ? ` · ${row.sent_at || row.telegram_sent_at}` : ""}` : "ยังไม่ SENT";
}

function targetRoomValue(row: any) {
  return text(row.target_room || row.targetRoom || row.node2_target_room, "ไม่ระบุ");
}

function hasRouteConflict(row: any) {
  const route = routeValue(row);
  const target = targetRoomValue(row).toUpperCase();
  return Boolean(target && target !== "ไม่ระบุ" && ((route === "⚪" && target !== "WHITE_ROOM") || (route === "⚫" && target === "WHITE_ROOM")));
}

function routeLabel(route: string) {
  const labels: Record<string, string> = {
    "⚫": "ดำจากสวิชแรก",
    "⬛": "ดำที่แพ้ในกลุ่ม T_id",
    "🟥": "ขอเลขไม่เกิน 48 ชม.",
    "💔": "ใบเดียว",
    "💞": "มีกลุ่ม",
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
  // Schema from the payload before Switch 1: this is the address field for
  // Blackbox. Do not reconstruct it from other address fragments.
  return readableField(row.address_display_packer);
}

function productField(row: any) {
  const packer = packerObject(row);
  // These are the product fields present in the pre-Switch payload. Keep the
  // direct field first; packer_obj is only used after it has been parsed.
  const candidates = [row.for_packer_st_display, row.manus_for_packer, row.google_for_packer, row.sku, row.orderItems, packer.for_packer_st_display, packer.packer_tag_display, packer.sku];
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
  const address = text(row.address_display_packer, "");
  return Boolean(phone && !/^DATA_MISSING$/i.test(phone) && address && !/^DATA_MISSING$/i.test(address) && !/^🔴?\s*รอเช็ค/i.test(address) && Number(row.cod_amount ?? row.expected_cod ?? 0) > 0);
}

export default function BlackboxRoom() {
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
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
    <div className="cosmic-stage order-control-room order-visual-scope blackbox-v2-room min-h-full space-y-3 p-2 text-white sm:p-3 lg:p-4">
      <span className="cosmic-corner tl" /><span className="cosmic-corner br" />
      <header className="blackbox-hero cyber-glow relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-fuchsia-400/20 p-4 sm:p-5">
        <div className="hero-scanline" />
        <div className="relative z-10 max-w-3xl">
          <p className="orbit-kicker flex items-center gap-2 text-cyan-200/80"><Database className="h-3.5 w-3.5 text-cyan-300" /> ⚫ ห้องดำ · ออเดอร์ต้องตรวจ</p>
          <h1 className="cyber-title mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">⚫ ห้องดำ <span className="text-cyan-300">✦</span> BLACKBOX</h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-300/75">ดูออเดอร์ที่ต้องตรวจ · อ่านชื่อ เบอร์ COD ที่อยู่ และสินค้าได้ในใบเดียว</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><span className="live-chip"><span className="live-dot" /> LIVE · อัปเดตทุก 30 วิ</span><span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300/70">ข้อมูลจาก n8n · อ่านอย่างเดียว</span></div>
        </div>
        <div className="central-clock hero-clock relative z-10"><span className="central-clock-label">เวลารายการ · กรุงเทพฯ</span><strong>{clock.toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</strong><span className="central-clock-date">{clock.toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><small>เวลาอ้างอิงจากข้อมูลออเดอร์</small></div>
        <div className="blackbox-v2-heading-row relative z-10 w-full">
          <Button type="button" variant="outline" onClick={() => query.refetch()} className="blackbox-v2-refresh"><RefreshCw className={query.isFetching ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"} />สแกนข้อมูลใหม่</Button>
        </div>
        <div className="blackbox-v2-stats">
          <Metric icon={<Skull />} label="⚫ ทั้งหมด" value={rows.length} hint="ออเดอร์ในห้องดำ" tone="danger" />
          <Metric icon={<Fingerprint />} label="🟢 ข้อมูลครบ" value={signalCount} hint="อ่านต่อได้" tone="signal" />
          <Metric icon={<AlertTriangle />} label="🟡 ต้องตรวจ" value={reviewCount} hint="เปิดดูรายละเอียด" tone="review" />
          <Metric icon={<Sparkles />} label="🟣 มีเหตุผล" value={reasonCount} hint="มีข้อความกำกับ" tone="accent" />
        </div>
        <div className="blackbox-v2-flow"><FlowCount label="⚫ ดำสวิชแรก" value={routeCounts.switch1 || 0} hint="แพ้ด่านแรก" tone="switch1" /><FlowCount label="⬛ แพ้ในกลุ่ม" value={routeCounts.final || 0} hint="แพ้ใน T_id" tone="final" /><FlowCount label="🟥 ขอเลข" value={routeCounts.red48 || 0} hint="ไม่เกิน 48 ชม." tone="red48" /><FlowCount label="💞 มีกลุ่ม" value={replayGroupCount} hint="หลายใบใน T_id" tone="group" /></div>
      </header>

      <div className="room-context-bar rounded-xl" aria-label="บริบทของ BLACKBOX · DEATH NOTE">
        <strong className="room-context-label">⚫ ห้องดำ</strong>
        <div className="room-context-marquee" aria-label="หน้าที่ของ BLACKBOX · DEATH NOTE"><span>ออเดอร์ที่ต้องตรวจ · ดูที่อยู่จริง สินค้าจริง COD และสถานะในใบเดียว · </span></div>
        <span className="room-context-guide"><Skull className="h-3.5 w-3.5" /> อ่านข้อมูลออเดอร์ <Zap className="h-3 w-3 opacity-70" /></span>
      </div>

      <div className="blackbox-v2-toolbar">
        <div className="blackbox-v2-toolbar-copy"><p>⚫ รายการออเดอร์ห้องดำ</p><span>{rows.length.toLocaleString("th-TH")} รายการในห้องดำ · {duplicateCount} รายการมีลายเซ็นซ้ำ · ไม่รวมใบหลักในห้องปลายทาง</span></div>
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
          <div className="blackbox-v2-rail-head"><div><p>💬 รายชื่อกลุ่ม</p><h2>ออเดอร์ที่อยู่กลุ่มเดียวกัน</h2></div><Waypoints className="h-5 w-5" /></div>
          {groupSummary.length ? <div className="blackbox-v2-group-list">{groupSummary.map(([key, group]) => <div className="blackbox-v2-group order-list-card" key={key}><div className="flex items-center justify-between gap-2"><strong>{group.name}</strong><span className="rounded-full border border-cyan-300/25 px-2 py-0.5 text-[10px] text-cyan-100">{group.count} ใบ</span></div><div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300"><span className="font-mono">{key.slice(0, 28)}</span>{[...group.routes].map(route => <b key={route} className="rounded-full border border-white/15 px-1.5 py-0.5 font-normal">{route}</b>)}</div></div>)}</div> : <p className="blackbox-v2-empty py-8">ยังไม่มีกลุ่ม</p>}
          <div className="blackbox-v2-legend"><div><span className="legend-dot dot-danger" />⚫ ดำสวิชแรก</div><div><span className="legend-dot dot-signal" />⬛ แพ้ในกลุ่ม T_id</div><div><span className="legend-dot dot-review" />💔 ใบเดียว · ห้ามตกหล่น</div></div>
          <div className="blackbox-v2-note"><Bot className="h-4 w-4" /><span>รายชื่อและจำนวนอ่านตรงจาก n8n</span></div>
          <div className="blackbox-v2-rail-foot"><Zap className="h-4 w-4" /><span>หน้าอัปเดตเองทุก 30 วินาที</span></div>
        </aside>
      </section>
    </div>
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
  return <article className="blackbox-v2-signal order-list-card">
    <div className="blackbox-v2-signal-top"><div className="blackbox-v2-status"><span className={`blackbox-v2-status-icon status-${verdict.tone}`}><VerdictIcon className="h-4 w-4" /></span><div><Badge className={`blackbox-v2-badge badge-${verdict.tone}`}>SWITCH 1 · {verdict.label}</Badge><p className="blackbox-v2-signal-id">REJECTED SIGNAL #{String(row.id ?? row.upsert_key ?? "—").slice(0, 16)}</p></div></div><div className="blackbox-v2-route"><span>ROUTE</span><strong>{route}</strong><small>{routeLabel(route)}</small></div></div>
    <div className="blackbox-v2-signal-grid">
      <div className="blackbox-v2-identity"><p className="blackbox-v2-label">ORDER ID</p><h3>{target || "ไม่ระบุออเดอร์"}</h3><p className="blackbox-v2-person">{text(row.page_name, "ไม่ระบุเพจ")} · {text(row.customer_name || row.facebook_name, "ไม่ระบุชื่อลูกค้า")}</p><p className="blackbox-v2-muted">เบอร์ {text(packer.phone_number || row.phone || row.extracted_phone, "ไม่พบ")} · {shortTime(row.order_time_display)}</p><div className="blackbox-v2-tags"><span>GROUP · {group.slice(0, 24)}</span><span className="blackbox-v2-pair-chip">{pairRoute} · {pairSummary(row)}</span><span>SENT · {sentSummary(row)}</span><span>TARGET · {targetRoomValue(row)}</span><span>PACKER_OBJ · {packerComplete ? "COMPLETE" : "INCOMPLETE"}</span>{hasRouteConflict(row) ? <b className="blackbox-v2-conflict">TARGET CONFLICT · อ่าน route จาก n8n เป็นหลัก</b> : null}{validOrderBlock ? <b>ORDER BLOCK VALID · 🚨 → #BB_ORDER✅</b> : null}{falseReject ? <b>FALSE REJECT · ข้อมูลครบแต่ถูกคัด</b> : null}{trueReject ? <b>TRUE REJECT · ฟิวด์หลักไม่ครบ</b> : null}{productParserMismatch ? <b>ตรวจพบ · แชทมีสินค้า แต่ฟิวด์ parser ไม่ผ่าน</b> : null}{addressParserMismatch ? <b>ตรวจพบ · address parser รอตรวจ/ข้อความปน</b> : null}{is48h ? <b>RED · ตรวจเลขภายใน 48H</b> : null}</div></div>
      <div className="blackbox-v2-reason"><p className="blackbox-v2-label"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />เหตุผลจาก n8n</p><p>{reasonText(row)}</p><span>{text(row.darkside_completeness_status || row.source_gate_status, "ไม่ระบุสถานะ")}</span></div>
      <div className="blackbox-v2-cod"><p className="blackbox-v2-label">COD / TRACE</p><strong>{money(row.cod_amount ?? row.cod_value ?? row.expected_cod ?? row.final_order_price)}</strong><p>{text(row.chat_message_count, "0")} ข้อความในเส้นทาง</p><p>{Number(row.duplicate_signature_count) > 1 ? `ลายเซ็นซ้ำ ${row.duplicate_signature_count} รายการ` : "ไม่พบลายเซ็นซ้ำ"}</p></div>
    </div>
    <div className="blackbox-v2-audit-fields"><div><p className="blackbox-v2-label">เบอร์โทร · FIELD SNAPSHOT</p><strong>{readableField(row.phone || row.extracted_phone || packer.phone_number)}</strong></div><div><p className="blackbox-v2-label">ที่อยู่ · FIELD SNAPSHOT</p><strong>{addressField(row)}</strong></div><div><p className="blackbox-v2-label">สินค้า · FIELD SNAPSHOT</p><strong>{productField(row)}</strong></div></div>
    <div className="blackbox-v2-signal-actions"><details><summary><FileSearch className="mr-1.5 inline h-3.5 w-3.5" />เปิด SOURCE TRUTH / ข้อความต้นทางเต็ม</summary><div className="blackbox-v2-source-truth"><div><b>ที่อยู่จาก source</b><p>{chatAddressEvidence(row)}</p></div><div><b>สินค้าจาก source</b><p>{chatProductEvidence(row)}</p></div></div><pre>{evidence || "ไม่มีข้อความต้นทางในแถวนี้"}</pre></details><div className="blackbox-v2-actions"><Link href={`/telegram-delivery?room=queue&search=${search}`}><Button size="sm" variant="outline"><ArrowUpRight className="mr-1.5 h-3.5 w-3.5" />เปิดคิวส่ง</Button></Link><Link href={`/telegram-delivery?room=queue&search=${search}`}><Button size="sm" variant="outline"><ExternalLink className="mr-1.5 h-3.5 w-3.5" />เปิดหลักฐาน</Button></Link></div></div>
  </article>;
}
