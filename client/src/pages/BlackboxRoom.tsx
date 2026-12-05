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
  // This is the only route contract field from n8n node 1.
  return text(row.express_send_route, "ไม่ระบุ");
}

// Legacy red-route rows may still carry the real telegram_status. Keep reading
// those rows, but do not expose the old 🟥 route as a UI filter/status.
const BLACKBOX_ROUTES = new Set(["⚫", "⬛", "🟥", "💔", "💞"]);
type BlackboxFilter = "ALL" | "🟢" | "🟡" | "💔" | "💞" | "⚫" | "⬛" | "🔥SENT";

function isBlackboxRoute(row: any) {
  return BLACKBOX_ROUTES.has(routeValue(row));
}

function matchesBlackboxFilter(row: any, filter: BlackboxFilter) {
  if (filter === "ALL") return true;
  if (filter === "🟢") return orderVerdict(row).tone === "signal";
  if (filter === "🟡") return orderVerdict(row).tone === "review";
  if (filter === "💔") return pairSummary(row).startsWith("💔");
  if (filter === "💞") return pairSummary(row).startsWith("💞");
  if (filter === "🔥SENT") return isTelegramSent(row);
  return routeValue(row) === filter;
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
  const status = String(row.telegram_status || "").trim().toUpperCase().replace(/^🔥\s*/, "");
  return isTelegramSent(row) ? `🔥 SENT${row.telegram_sent_at ? ` · ${row.telegram_sent_at}` : ""}` : status ? `⏳ ${status}` : "⏳ ยังไม่ส่ง";
}

function isTelegramSent(row: any) {
  const status = String(row.telegram_status || "").trim().toUpperCase().replace(/^🔥\s*/, "");
  return ["SENT", "DELIVERED", "SENT_TO_TELEGRAM"].includes(status) || Boolean(String(row.telegram_sent_at ?? "").trim());
}

function telegramCardStatus(row: any) {
  return isTelegramSent(row)
    ? { label: "🔥 ส่งแล้ว", tone: "sent" }
    : { label: "⏳ ยังไม่ส่ง", tone: "pending" };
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
    "💔": "ใบเดียว",
    "💞": "มีกลุ่ม",
  };
  return labels[route] || route;
}

function routeBucket(row: any) {
  const route = routeValue(row);
  if (route === "⬛") return "final";
  if (route === "⚫") return "switch1";
  return "other";
}

function orderGroupKey(row: any) {
  return text(row.T_id || row.t_id || row.thread_id || row.threadId || row.chat_link_key || `${row.page_id || "page"}:${row.facebook_name || row.customer_name || row.recipient_id || row.id}`, "unknown");
}

function orderDomId(row: any) {
  return `blackbox-order-${String(row.id || row.upsert_key || row.order_number || "row").replace(/[^a-zA-Z0-9_-]/g, "-")}`;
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

function chatTimelineEntries(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function chatHistoryText(row: any) {
  const timelineEntries = chatTimelineEntries(row.chat_timeline);
  if (timelineEntries.length) {
    const timeline = timelineEntries
      .map((entry: any) => {
        if (entry && typeof entry === "object") {
          const speaker = text(entry.speaker || entry.actor || entry.direction, "แชท");
          const body = text(entry.text || entry.message || entry.message_text || entry.customer_message_text || entry.page_message_text, "");
          return body ? `[${speaker}] ${body}` : "";
        }
        return text(entry, "");
      })
      .filter(Boolean);
    if (timeline.length) return timeline.join("\n\n");
  }
  return [
    row.customer_message_text || row.customer_latest_message ? `[ลูกค้า] ${row.customer_message_text || row.customer_latest_message}` : "",
    row.page_message_text || row.page_latest_message ? `[เพจ] ${row.page_message_text || row.page_latest_message}` : "",
    row.original ? `[หลักฐานบิล] ${text(row.original, "")}` : "",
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
  // ห้องดำอ่านสินค้าจากฟิวด์จริงของ node 01 โดยตรงเท่านั้น
  // ไม่ใช้ orderItems ที่อาจเป็น REVIEW_NOT_MATCHED และไม่ fallback ไปฟิวด์อื่น
  return cleanProductDisplay(row.manus_for_packer);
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
  return source.startsWith("🚨") && /(?:#(?:BB|ST)_ORDER✅|✅#(?:BB|ST)_ORDER)\s*$/.test(source) && /รายการสินค้า|สินค้า/i.test(source);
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

const BLACKBOX_AUTO_REFRESH_MS = 30 * 60 * 1000;

export default function BlackboxRoom() {
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<BlackboxFilter>("ALL");
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const query = useQuery({ queryKey: ["blackbox-room", search], queryFn: () => readBlackboxRoom(search), refetchInterval: BLACKBOX_AUTO_REFRESH_MS });
  // Death Note may retain historical rows from before the route override.
  // Blackbox must only expose the five dark/review routes; ⚪/unknown rows stay out.
  const rows = (query.data ?? []).filter(isBlackboxRoute);
  const filteredRows = rows.filter((row: any) => matchesBlackboxFilter(row, activeFilter));
  const signalCount = rows.filter((row: any) => orderVerdict(row).tone !== "review").length;
  const reviewCount = rows.length - signalCount;
  const singleCount = rows.filter((row: any) => pairSummary(row).startsWith("💔")).length;
  const duplicateCount = rows.filter((row: any) => Number(row.duplicate_signature_count) > 1).length;
  const routeCounts = rows.reduce((counts: Record<string, number>, row: any) => { const bucket = routeBucket(row); counts[bucket] = (counts[bucket] || 0) + 1; return counts; }, {});
  const telegramSentCount = rows.filter(isTelegramSent).length;
  const replayGroups = new Map<string, number>();
  rows.forEach((row: any) => replayGroups.set(orderGroupKey(row), (replayGroups.get(orderGroupKey(row)) || 0) + 1));
  const replayGroupCount = [...replayGroups.values()].filter(count => count > 1).length;
  const groupDelivery = new Map<string, { total: number; sent: number }>();
  rows.forEach((row: any) => {
    const key = orderGroupKey(row);
    const current = groupDelivery.get(key) || { total: 0, sent: 0 };
    current.total += 1;
    if (isTelegramSent(row)) current.sent += 1;
    groupDelivery.set(key, current);
  });
  const groupSummary = [...filteredRows.reduce((groups: Map<string, { count: number; routes: Set<string>; name: string; rows: any[] }>, row: any) => {
    const key = orderGroupKey(row);
    const current = groups.get(key) || { count: 0, routes: new Set<string>(), name: text(row.facebook_name || row.customer_name || row.T_id || row.t_id, "ไม่ระบุกลุ่ม"), rows: [] };
    current.count += 1;
    current.routes.add(routeValue(row));
    current.rows.push(row);
    groups.set(key, current);
    return groups;
  }, new Map())];
  const activeGroupKey = selectedGroup && groupSummary.some(([key]) => key === selectedGroup) ? selectedGroup : (groupSummary[0]?.[0] ?? null);
  const activeGroup = groupSummary.find(([key]) => key === activeGroupKey)?.[1];

  function applyFilter(filter: BlackboxFilter) {
    setActiveFilter(filter);
    void query.refetch();
  }

  return (
    <div className="cosmic-stage order-control-room order-visual-scope blackbox-v2-room min-h-full space-y-3 p-2 text-white sm:p-3 lg:p-4">
      <span className="cosmic-corner tl" /><span className="cosmic-corner br" />
      <header className="blackbox-hero cyber-glow relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-fuchsia-400/20 p-4 sm:p-5">
        <div className="hero-scanline" />
        <div className="relative z-10 max-w-3xl">
          <p className="orbit-kicker flex items-center gap-2 text-cyan-200/80"><Database className="h-3.5 w-3.5 text-cyan-300" /> ⚫ ห้องดำ · ออเดอร์ต้องตรวจ</p>
          <h1 className="cyber-title mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">⚫ ห้องดำ <span className="text-cyan-300">✦</span> BLACKBOX</h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-300/75">ดูออเดอร์ที่ต้องตรวจ · อ่านชื่อ เบอร์ COD ที่อยู่ และสินค้าได้ในใบเดียว</p>
          <div className="mt-3 flex flex-wrap items-center gap-2"><span className="live-chip"><span className="live-dot" /> LIVE · อัปเดตทุก 30 นาที</span><span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300/70">ข้อมูลจาก n8n · อ่านอย่างเดียว</span></div>
        </div>
        <div className="central-clock hero-clock relative z-10"><span className="central-clock-label">เวลารายการ · กรุงเทพฯ</span><strong>{clock.toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</strong><span className="central-clock-date">{clock.toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><small>เวลาอ้างอิงจากข้อมูลออเดอร์</small></div>
        <div className="blackbox-v2-heading-row relative z-10 w-full">
        </div>
      </header>

      <div className="room-context-bar rounded-xl" aria-label="บริบทของ BLACKBOX · DEATH NOTE">
        <strong className="room-context-label">⚫ ห้องดำ</strong>
        <div className="room-context-marquee" aria-label="หน้าที่ของห้องดำ"><span>ออเดอร์ที่ต้องตรวจ · ดูที่อยู่จริง สินค้าจริง COD และสถานะในใบเดียว · </span></div>
        <span className="room-context-guide"><Skull className="h-3.5 w-3.5" /> อ่านข้อมูลออเดอร์ <Zap className="h-3 w-3 opacity-70" /></span>
      </div>

      <div className="blackbox-v2-stats">
        <Metric icon={<Skull />} label="⚫ ทั้งหมด" value={rows.length} hint="กดเพื่อกรอง · รีเฟรช" tone="danger" active={activeFilter === "ALL"} onClick={() => applyFilter("ALL")} />
        <Metric icon={<Fingerprint />} label="🟢 ข้อมูลครบ" value={signalCount} hint="กดเพื่อกรอง · รีเฟรช" tone="signal" active={activeFilter === "🟢"} onClick={() => applyFilter("🟢")} />
        <Metric icon={<AlertTriangle />} label="🟡 ต้องตรวจ" value={reviewCount} hint="กดเพื่อกรอง · รีเฟรช" tone="review" active={activeFilter === "🟡"} onClick={() => applyFilter("🟡")} />
        <Metric icon={<Sparkles />} label="💔 ใบเดียว" value={singleCount} hint="กดเพื่อกรอง · รีเฟรช" tone="accent" active={activeFilter === "💔"} onClick={() => applyFilter("💔")} />
      </div>
      <div className="blackbox-v2-flow"><FlowCount label="⚫ ดำสวิชแรก" value={routeCounts.switch1 || 0} hint="กดเพื่อกรอง · รีเฟรช" tone="switch1" active={activeFilter === "⚫"} onClick={() => applyFilter("⚫")} /><FlowCount label="⬛ แพ้ในกลุ่ม" value={routeCounts.final || 0} hint="กดเพื่อกรอง · รีเฟรช" tone="final" active={activeFilter === "⬛"} onClick={() => applyFilter("⬛")} /><FlowCount label="🔥 Telegram SENT" value={telegramSentCount} hint="กดเพื่อกรอง · รีเฟรช" tone="sent" active={activeFilter === "🔥SENT"} onClick={() => applyFilter("🔥SENT")} /><FlowCount label="💞 มีกลุ่ม" value={replayGroupCount} hint="กดเพื่อกรอง · รีเฟรช" tone="group" active={activeFilter === "💞"} onClick={() => applyFilter("💞")} /></div>

      <div className="blackbox-v2-toolbar">
        <div className="blackbox-v2-toolbar-copy"><p>⚫ รายการออเดอร์ห้องดำ</p><span>แสดง {filteredRows.length.toLocaleString("th-TH")} / {rows.length.toLocaleString("th-TH")} รายการ · {duplicateCount} รายการมีลายเซ็นซ้ำ · ไม่รวมใบหลักในห้องปลายทาง</span></div>
        <label className="blackbox-v2-search"><Search className="h-4 w-4" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นหาเพจ / ชื่อ / Order / COD" /><button type="button" onClick={() => setSearch("")} aria-label="ล้างคำค้น" className={search ? "blackbox-v2-clear" : "blackbox-v2-clear hidden"}><XCircle className="h-4 w-4" /></button></label>
      </div>

      {query.isError ? <div className="blackbox-v2-error"><ShieldAlert className="h-5 w-5" />อ่าน Blackbox ไม่สำเร็จ: {String(query.error)}</div> : null}
      <section className="blackbox-v2-layout">
        <div className="blackbox-v2-feed">
          {query.isLoading ? <div className="blackbox-v2-empty"><RefreshCw className="mb-3 h-7 w-7 animate-spin" /><p>กำลังอ่านสัญญาณจาก n8n…</p></div> : null}
          {!query.isLoading && !filteredRows.length ? <div className="blackbox-v2-empty"><FileSearch className="mb-3 h-8 w-8" /><p>ไม่พบรายการตามตัวกรองนี้</p><span>กดป้าย KPI หรืออีโมจิอื่นเพื่อเปลี่ยนมุมมอง</span></div> : null}
          {filteredRows.map((row: any, index: number) => <BlackboxSignal key={`${row.id}-${row.upsert_key}-${index}`} row={row} groupDelivery={groupDelivery} />)}
        </div>
        <aside className="blackbox-v2-rail">
          <div className="blackbox-v2-rail-head"><div><p>💬 รายชื่อกลุ่ม</p><h2>ออเดอร์ที่อยู่กลุ่มเดียวกัน</h2></div><Waypoints className="h-5 w-5" /></div>
          {groupSummary.length ? <>
            <div className="blackbox-v2-group-list">
              {groupSummary.map(([key, group]) => <button type="button" className={`blackbox-v2-group order-list-card ${activeGroupKey === key ? "is-active" : ""}`} key={key} onClick={() => setSelectedGroup(key)}>
                <div className="flex items-center justify-between gap-2"><strong>{group.name}</strong><span className="rounded-full border border-cyan-300/25 px-2 py-0.5 text-[10px] text-cyan-100">{group.count} ใบ</span></div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300"><span className="font-mono">{key.slice(0, 28)}</span>{[...group.routes].map(route => <b key={route} className="rounded-full border border-white/15 px-1.5 py-0.5 font-normal">{route}</b>)}</div>
              </button>)}
            </div>
            {activeGroup ? <div className="blackbox-v2-group-orders">
              <div className="blackbox-v2-group-orders-head"><span>กลุ่มที่เลือก</span><strong>{activeGroup.name}</strong><small>{activeGroup.count} ใบ</small></div>
              {activeGroup.rows.map((row: any, index: number) => <button type="button" className="blackbox-v2-group-order" key={`${row.id}-${index}`} onClick={() => document.getElementById(orderDomId(row))?.scrollIntoView({ behavior: "smooth", block: "center" })}>
                <span className="blackbox-v2-group-order-route">{routeValue(row)}</span><span className="blackbox-v2-group-order-main"><strong>{text(row.order_number || row.upsert_key || row.id, "ไม่ระบุออเดอร์")}</strong><small>{text(row.customer_name || row.facebook_name, "ไม่ระบุชื่อ")} · {money(row.cod_amount ?? row.cod_value ?? row.expected_cod ?? row.final_order_price)}</small></span><span className="blackbox-v2-group-order-arrow">↗</span>
              </button>)}
            </div> : null}
          </> : <p className="blackbox-v2-empty py-8">ยังไม่มีกลุ่ม</p>}
          <div className="blackbox-v2-legend"><div><span className="legend-dot dot-danger" />⚫ ดำสวิชแรก</div><div><span className="legend-dot dot-signal" />⬛ แพ้ในกลุ่ม T_id</div><div><span className="legend-dot dot-review" />💔 ใบเดียว · ห้ามตกหล่น</div></div>
          <div className="blackbox-v2-note"><Bot className="h-4 w-4" /><span>รายชื่อและจำนวนอ่านตรงจาก n8n</span></div>
          <div className="blackbox-v2-rail-foot"><Zap className="h-4 w-4" /><span>หน้าอัปเดตเองทุก 30 นาที · กดปุ่มสถานะเพื่อรีเฟรชทันที</span></div>
        </aside>
      </section>
    </div>
  );
}

function Metric({ icon, label, value, hint, tone, active, onClick }: { icon: React.ReactNode; label: string; value: number; hint: string; tone: string; active?: boolean; onClick?: () => void }) {
  return <button type="button" onClick={onClick} className={`blackbox-v2-metric tone-${tone} ${active ? "is-active" : ""}`} aria-pressed={active}>{icon ? <span className="blackbox-v2-metric-icon">{icon}</span> : null}<div><p>{label}</p><strong>{value.toLocaleString("th-TH")}</strong><small>{hint}</small></div></button>;
}

function FlowCount({ label, value, hint, tone, active, onClick }: { label: string; value: number; hint: string; tone: string; active?: boolean; onClick?: () => void }) {
  return <button type="button" onClick={onClick} className={`blackbox-v2-flow-count flow-${tone} ${active ? "is-active" : ""}`} aria-pressed={active}><strong>{value.toLocaleString("th-TH")}</strong><div><p>{label}</p><small>{hint}</small></div></button>;
}

function BlackboxSignal({ row, groupDelivery }: { row: any; groupDelivery: Map<string, { total: number; sent: number }> }) {
  const route = routeValue(row);
  const group = orderGroupKey(row);
  const packer = packerObject(row);
  const target = String(row.order_number || row.upsert_key || row.id || "");
  const chatHistory = chatHistoryText(row);
  const cardStatus = telegramCardStatus(row);
  const groupStatus = groupDelivery.get(group);
  const pairStatus = pairSummary(row).startsWith("💞") && groupStatus
    ? groupStatus.sent === groupStatus.total ? "🔥 คู่ส่งครบ" : groupStatus.sent ? `⚠️ คู่ส่งแล้ว ${groupStatus.sent}/${groupStatus.total}` : "⏳ คู่ยังไม่ส่ง"
    : "";
  return <article id={orderDomId(row)} className="blackbox-v2-signal order-list-card">
    <div className="blackbox-v2-signal-top"><div className="blackbox-v2-status"><span className="blackbox-v2-status-icon status-review"><AlertTriangle className="h-4 w-4" /></span><div><Badge className="blackbox-v2-badge badge-review">ต้องตรวจ</Badge><p className="blackbox-v2-signal-id">{route === "🟥" ? "Telegram status" : routeLabel(route)}</p></div></div><div className="blackbox-v2-route"><span>ROUTE</span><strong>{route === "🟥" ? text(row.telegram_status, "—") : route}</strong></div></div>
    <div className="blackbox-v2-card-split">
      <div className="blackbox-v2-card-main">
        <div className="blackbox-v2-identity"><p className="blackbox-v2-label">ORDER ID</p><h3>{target || "ไม่ระบุออเดอร์"}</h3><p className="blackbox-v2-person">{text(row.page_name, "ไม่ระบุเพจ")} · {text(row.customer_name || row.facebook_name, "ไม่ระบุชื่อลูกค้า")}</p><p className="blackbox-v2-muted">เบอร์ {text(packer.phone_number || row.phone || row.extracted_phone, "ไม่พบ")} · {shortTime(row.order_time_display)}</p><div className="blackbox-v2-tags"><span>กลุ่ม · {group.slice(0, 24)}</span><span className="blackbox-v2-pair-chip">{pairSummary(row)}</span><span className={`blackbox-v2-telegram-status status-${cardStatus.tone}`}>{cardStatus.label} · {sentSummary(row)}</span>{pairStatus ? <span className="blackbox-v2-pair-status">{pairStatus}</span> : null}</div></div>
        <div className="blackbox-v2-reason blackbox-v2-why"><p className="blackbox-v2-label"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />มาที่ห้องดำเพราะ</p><p>{reasonText(row)}</p></div>
        <div className="blackbox-v2-compact-data"><div><p className="blackbox-v2-label">COD</p><strong>{money(row.cod_amount ?? row.cod_value ?? row.expected_cod ?? row.final_order_price)}</strong></div><div><p className="blackbox-v2-label">เบอร์โทร</p><strong>{readableField(row.phone || row.extracted_phone || packer.phone_number)}</strong></div></div>
        <div className="blackbox-v2-audit-fields"><div><p className="blackbox-v2-label">ที่อยู่</p><strong>{addressField(row)}</strong></div><div><p className="blackbox-v2-label">สินค้า</p><strong>{productField(row)}</strong></div></div>
      </div>
      <div className="blackbox-v2-chat-history">
        <p className="blackbox-v2-label">ประวัติแชท</p>
        <pre>{chatHistory || "ไม่พบประวัติแชทในแถวนี้"}</pre>
      </div>
    </div>
  </article>;
}
