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

export default function BlackboxRoom() {
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const query = useQuery({ queryKey: ["blackbox-room", search], queryFn: () => readBlackboxRoom(search), refetchInterval: 30_000 });
  const rows = query.data ?? [];
  const signalCount = rows.filter((row: any) => orderVerdict(row).tone !== "review").length;
  const reviewCount = rows.length - signalCount;
  const reasonCount = rows.filter((row: any) => reasonText(row) !== "ไม่พบเหตุผลจาก n8n").length;
  const duplicateCount = rows.filter((row: any) => Number(row.duplicate_signature_count) > 1).length;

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
      </header>

      <div className="blackbox-v2-toolbar">
        <div className="blackbox-v2-toolbar-copy"><p>THANATOS LOG / SWITCH 1 OUTPUT</p><span>{rows.length.toLocaleString("th-TH")} รายการถูกส่งเข้าบัญชีดำ · {duplicateCount} รายการมีลายเซ็นซ้ำ</span></div>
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

function BlackboxSignal({ row }: { row: any }) {
  const route = routeValue(row);
  const verdict = orderVerdict(row);
  const VerdictIcon = verdict.icon;
  const target = String(row.order_number || row.upsert_key || row.id || "");
  const search = encodeURIComponent(target);
  const evidence = evidenceText(row);
  return <article className="blackbox-v2-signal">
    <div className="blackbox-v2-signal-top"><div className="blackbox-v2-status"><span className={`blackbox-v2-status-icon status-${verdict.tone}`}><VerdictIcon className="h-4 w-4" /></span><div><Badge className={`blackbox-v2-badge badge-${verdict.tone}`}>SWITCH 1 · {verdict.label}</Badge><p className="blackbox-v2-signal-id">REJECTED SIGNAL #{String(row.id ?? row.upsert_key ?? "—").slice(0, 16)}</p></div></div><div className="blackbox-v2-route"><span>ROUTE</span><strong>{route}</strong><small>{routeLabel(route)}</small></div></div>
    <div className="blackbox-v2-signal-grid">
      <div className="blackbox-v2-identity"><p className="blackbox-v2-label">ORDER ID</p><h3>{target || "ไม่ระบุออเดอร์"}</h3><p className="blackbox-v2-person">{text(row.page_name, "ไม่ระบุเพจ")} · {text(row.customer_name || row.facebook_name, "ไม่ระบุชื่อลูกค้า")}</p><p className="blackbox-v2-muted">เบอร์ {text(row.phone || row.extracted_phone, "ไม่พบ")} · {shortTime(row.order_time_display)}</p></div>
      <div className="blackbox-v2-reason"><p className="blackbox-v2-label"><AlertTriangle className="mr-1 inline h-3.5 w-3.5" />เหตุผลจาก n8n</p><p>{reasonText(row)}</p><span>{text(row.darkside_completeness_status || row.source_gate_status, "ไม่ระบุสถานะ")}</span></div>
      <div className="blackbox-v2-cod"><p className="blackbox-v2-label">COD / TRACE</p><strong>{money(row.cod_amount ?? row.cod_value ?? row.expected_cod ?? row.final_order_price)}</strong><p>{text(row.chat_message_count, "0")} ข้อความในเส้นทาง</p><p>{Number(row.duplicate_signature_count) > 1 ? `ลายเซ็นซ้ำ ${row.duplicate_signature_count} รายการ` : "ไม่พบลายเซ็นซ้ำ"}</p></div>
    </div>
    <div className="blackbox-v2-signal-actions"><details><summary><FileSearch className="mr-1.5 inline h-3.5 w-3.5" />เปิดหลักฐานต้นทาง</summary><pre>{evidence || "ไม่มีข้อความต้นทางในแถวนี้"}</pre></details><div className="blackbox-v2-actions"><Link href={`/telegram-delivery?room=queue&search=${search}`}><Button size="sm" variant="outline"><ArrowUpRight className="mr-1.5 h-3.5 w-3.5" />เปิดคิวส่ง</Button></Link><Link href={`/telegram-delivery?room=queue&search=${search}`}><Button size="sm" variant="outline"><ExternalLink className="mr-1.5 h-3.5 w-3.5" />เปิดหลักฐาน</Button></Link></div></div>
  </article>;
}
