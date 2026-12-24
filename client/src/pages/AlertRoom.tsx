import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RiskHeaderOverride } from "@/components/RiskHeaderOverride";
import { Room1Header } from "@/components/Room1Header";
import { getCurrentBangkokBusinessRange, TelegramSentRangeCard, type DateTimeRange } from "@/components/TelegramSentRangeCard";
import { Input } from "@/components/ui/input";
import { readBbAlertRoom } from "@/lib/canonical";
import { inRoomDateRange } from "@/lib/room-date-range";
import { Activity, ArrowDownRight, ArrowRight, Bot, CalendarDays, ChevronRight, CircleDot, Clock3, ExternalLink, GitCompareArrows, History, MessageCircle, Radio, RefreshCw, Search, ShieldAlert, Sparkles, Waypoints, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";

function money(value: unknown) { const n = Number(value); return Number.isFinite(n) ? `${n.toLocaleString("th-TH", { maximumFractionDigits: 2 })} ฿` : "—"; }
function text(value: unknown, fallback = "—") { const valueText = String(value ?? "").trim(); return valueText || fallback; }
function first(row: any, ...keys: string[]) { return keys.map((key) => row?.[key]).find((value) => value !== null && value !== undefined && String(value).trim() !== ""); }
function statusTone(status: string) {
  if (status === "🟨") return "border-yellow-300/45 bg-yellow-500/15 text-yellow-100";
  if (status === "🟠") return "border-orange-300/45 bg-orange-500/15 text-orange-100";
  if (/SUMMARY|BOT/i.test(status)) return "border-pink-300/45 bg-pink-500/15 text-pink-100";
  if (/DUPLICATE/i.test(status)) return "border-fuchsia-300/45 bg-fuchsia-500/15 text-fuchsia-100";
  return "border-violet-200/20 bg-violet-500/10 text-violet-100/75";
}
function statusLabel(status: string) {
  if (/🟨/.test(status)) return "ใบเปลี่ยนล่าสุด · เข้าแพ็ก";
  if (/🟠/.test(status)) return "ใบเปลี่ยนเก่า · หลักฐาน";
  if (/SUMMARY|BOT/i.test(status)) return "บอทสรุป · ต้องเทียบ";
  if (/DUPLICATE/i.test(status)) return "ลายเซ็นซ้ำ · รอผ่า";
  return "ประวัติ · เฝ้าดู";
}
type ChangeItem = { field: string; icon: string; before: string; after: string; reason: string; changedAt: string };

function parseCustomerChangeSummary(row: any): ChangeItem[] {
  const summary = text(row.customer_change_summary, "");
  if (!summary) return [];
  const timeLine = summary.match(/เวลาใบก่อน:\s*(.*?)\s*→\s*ใบที่เลือก:\s*(.*)/)?.[0] ?? "ไม่ระบุเวลาเปลี่ยน";
  const productBlock = summary.match(/📦\s*สินค้า:\s*([\s\S]*?)\n\s*↓\s*\n([\s\S]*?)(?=\n🔢|$)/);
  const quantity = summary.match(/🔢\s*จำนวน:\s*(.*?)\s*→\s*(.*)/);
  const cod = summary.match(/💰\s*COD\s*([\d,.-]+)\s*→\s*([\d,.-]+)\s*บาท\s*\((.*?)\)/);
  const items: ChangeItem[] = [];
  if (productBlock) items.push({ field: "สินค้า", icon: "📦", before: productBlock[1].trim(), after: productBlock[2].trim(), reason: "ลูกค้าเปลี่ยนสินค้า", changedAt: timeLine });
  if (quantity) items.push({ field: "จำนวนสินค้า", icon: "🔢", before: quantity[1].trim(), after: quantity[2].trim(), reason: "ลูกค้าเปลี่ยนจำนวนสินค้า", changedAt: timeLine });
  if (cod) items.push({ field: "ยอด COD", icon: "💰", before: cod[1].trim(), after: cod[2].trim(), reason: cod[3].trim(), changedAt: timeLine });
  return items;
}

function parseChangeAudit(row: any): ChangeItem[] {
  const source = text(first(row, "telegram_change_alert_web", "change_audit_text", "original"), "");
  const auditStart = source.search(/CHANGE[_ ]AUDIT/i);
  if (auditStart < 0) return [];
  const audit = source.slice(auditStart).split(/⚠️\s*ใบนี้ไม่ถูกเลือก/i)[0];
  const sections = audit.split(/\n(?=(?:📦|🔢|💰|🏠|📞|👤|🚚)\s)/).slice(1);
  return sections.map((section) => {
    const lines = section.split(/\r?\n/).map((line: string) => line.trim()).filter(Boolean);
    const heading = lines[0] ?? "เปลี่ยนข้อมูล";
    const before = lines.find((line: string) => line.startsWith("◁"))?.replace(/^◁\s*/, "") ?? "ไม่พบข้อมูลเดิม";
    const after = lines.find((line: string) => line.startsWith("▷"))?.replace(/^▷\s*/, "") ?? "ไม่พบข้อมูลใหม่";
    const reason = lines.find((line: string) => /^เหตุผล\s*:/.test(line))?.replace(/^เหตุผล\s*:\s*/, "") ?? "ไม่ระบุเหตุผล";
    const changedAt = lines.find((line: string) => /^เวลาเปลี่ยน\s*:/.test(line))?.replace(/^เวลาเปลี่ยน\s*:\s*/, "") ?? "ไม่ระบุเวลา";
    return { icon: heading.slice(0, 2), field: heading.slice(2).trim(), before, after, reason, changedAt };
  }).filter((item) => item.before !== "ไม่พบข้อมูลเดิม" || item.after !== "ไม่พบข้อมูลใหม่");
}

function extractChange(row: any) {
  const customerChangeItems = parseCustomerChangeSummary(row);
  const auditItems = customerChangeItems.length ? customerChangeItems : parseChangeAudit(row);
  const decisionMinutes = row.change_decision_minutes || row.decision_minutes || row.change_elapsed_minutes;
  if (auditItems.length) return { items: auditItems, decisionMinutes };
  const from = row.changed_from || row.product_before || row.previous_product || row.original_product || row.node2_ghost_old_order;
  const to = row.changed_to || row.product_after || row.new_product || row.replacement_product || row.order_fibo_product || row.display_for_packer || row.manus_for_packer;
  return { items: [{ icon: "📦", field: "รายการสินค้า", before: text(from, "รอบแรก"), after: text(to, "รายการล่าสุด"), reason: "ข้อมูลเปลี่ยนจากต้นทาง", changedAt: text(row.changed_at || row.updated_at, "ไม่ระบุเวลา") }], decisionMinutes };
}
function shortTime(value: unknown) {
  return text(value, "—");
}

export default function AlertRoom() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "CUSTOMER CHANGE HISTORY · ประวัติเปลี่ยนสินค้า | BB STORE";
    return () => { document.title = previousTitle; };
  }, []);
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const [range, setRange] = useState<DateTimeRange>(getCurrentBangkokBusinessRange);
  const query = useQuery({ queryKey: ["bb-alert-room", search], queryFn: () => readBbAlertRoom(search), refetchInterval: 30_000 });
  const rows = (query.data ?? []).filter((row: any) => inRoomDateRange(row.order_time_display || row.order_time || row.order_date, range));
  const botCount = rows.filter((r: any) => r.is_bot_summary).length;
  const duplicateCount = rows.filter((r: any) => Number(r.duplicate_signature_count) > 1).length;
  const people = useMemo(() => new Set(rows.map((r: any) => r.person_key).filter(Boolean)).size, [rows]);
  const hotRows = rows.filter((r: any) => r.is_bot_summary || Number(r.duplicate_signature_count) > 1).slice(0, 5);

  return <div className="cosmic-stage order-control-room order-visual-scope telegram-alert-room blackbox-room min-h-full space-y-3 p-2 text-white sm:p-3 lg:p-4">
    <Room1Header
      room="ROOM 01 · CUSTOMER CHANGE HISTORY"
      kicker="ROOM 01 · CUSTOMER CHANGE HISTORY ·"
      title={<>ประวัติเปลี่ยนสินค้า <span className="text-cyan-300">✦</span> ROOM 01</>}
      subtitle="แสดงใบก่อน → ใบที่เลือก พร้อมสินค้า จำนวน COD และเวลาเปลี่ยนอย่างชัดเจน"
      statusLabel="LIVE · 30s"
      metaLabel="CANONICAL VIEW · CHANGE TRACE"
      contextText="กรองจาก express_send_route = 🟨 ใบเปลี่ยนข้อมูลล่าสุด · customer_change_summary ใช้แสดงรายละเอียด · เก็บหลักฐานไว้ตรวจย้อนหลัง · "
      guideHref="/system-manual#room-01"
      actions={<Button variant="outline" onClick={() => query.refetch()} className="border-fuchsia-300/35 bg-fuchsia-500/10 text-fuchsia-100 hover:bg-fuchsia-500/20"><RefreshCw className={query.isFetching ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"} />สแกนใหม่</Button>}
      kpiExtras={<TelegramSentRangeCard value={range} onApply={setRange} total={rows.length} isFetching={query.isFetching} label="ช่วงวันที่ / เวลา" helperText="กรองประวัติการเปลี่ยนตามช่วงที่เลือก" />}
      kpis={query.data ? [
        { label: "รายการในห้อง", value: rows.length, suffix: "หลักฐานที่ยังมองเห็น", tone: "pink" },
        { label: "เส้นทางลูกค้า", value: people, suffix: "กลุ่มตัวตนที่ระบบพบ", tone: "violet" },
        { label: "รอยมือบอท", value: botCount, suffix: "ข้อความสรุปที่ต้องเทียบ", tone: "cyan" },
        { label: "จุดร้อน", value: duplicateCount, suffix: "ลายเซ็นที่กำลังซ้อน", tone: "fuchsia" },
      ] : undefined}
    />

    <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="alert-audit-panel min-w-0 rounded-[1.75rem] border border-fuchsia-300/20 bg-[#0f0919]/90 shadow-[0_0_40px_rgba(141,50,220,.08)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-fuchsia-300/10 p-5 sm:p-6"><div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-fuchsia-300"><History className="h-4 w-4" /> CHANGE AUDIT · เฉพาะข้อมูลที่เปลี่ยน</div><p className="mt-1 text-xs text-fuchsia-100/40">ดูเพจ เวลา COD และหลักฐานการเปลี่ยนสินค้า/ข้อมูลลูกค้า</p></div><div className="relative w-full sm:w-80"><Search className="absolute left-3 top-2.5 h-4 w-4 text-fuchsia-100/35" /><Input value={search} onChange={e => setSearch(e.target.value)} placeholder="ค้นหาเพจ / ชื่อ / Order / COD" className="border-fuchsia-300/20 bg-black/30 pl-9 text-white placeholder:text-fuchsia-100/25" /></div></div>
        {query.isError ? <p className="m-5 rounded-xl border border-pink-400/30 bg-pink-400/10 p-4 text-sm text-pink-100">อ่านบิลสำคัญไม่สำเร็จ: {String(query.error)}</p> : <div className="overflow-x-auto"><table className="w-full min-w-[1240px] text-left text-xs"><thead className="border-b border-fuchsia-300/10 bg-fuchsia-500/[.03] text-[10px] uppercase tracking-[.13em] text-fuchsia-100/40"><tr><th className="p-4">รอยสัญญาณ</th><th className="p-4">เพจ / Order</th><th className="p-4">วันที่ · เวลา</th><th className="p-4">COD / ประวัติ</th><th className="p-4">หลักฐาน / สถานะ</th><th className="p-4">ทางต่อ</th></tr></thead><tbody>{rows.map((row: any, index: number) => { const target = String(first(row, "order_number_display", "order_number", "upsert_key", "id") || ""); const q = encodeURIComponent(target); const change = extractChange(row); const status = String(row.express_send_route ?? ""); return <tr key={`${row.id}-${row.upsert_key}-${index}`} className="trace-row align-top"><td className="p-4"><Badge className={statusTone(status)}><CircleDot className="mr-1.5 inline h-3 w-3" />{statusLabel(status)}</Badge><p className="mt-2 font-mono text-[10px] text-fuchsia-100/35">#{String(row.id ?? row.upsert_key ?? "—").slice(0, 16)}</p></td><td className="p-4"><p className="flex items-center gap-2 font-semibold text-white"><span className="page-orb" />{text(row.page_name, "ไม่ระบุเพจ")}</p><p className="mt-2 text-fuchsia-100/75">{text(row.customer_name || row.facebook_name, "ไม่ระบุชื่อ")}</p><p className="mt-1 font-mono text-[10px] text-cyan-200/60">{text(row.phone || row.extracted_phone, "เบอร์ไม่ครบ / ไม่พบ")}</p><p className="mt-1 font-mono text-[10px] text-fuchsia-100/40">{target || "—"}</p></td><td className="p-4"><div className="flex items-start gap-2 text-fuchsia-100/75"><CalendarDays className="mt-0.5 h-3.5 w-3.5 text-cyan-300" /><span>{shortTime(row.order_time_display || row.order_time || row.order_date)}</span></div><p className="mt-1 text-[10px] text-cyan-100/45">เวลาจากบิล: {shortTime(row.order_time_display || row.order_time || row.order_date)}</p><p className="mt-2 flex items-center gap-2 text-[10px] text-fuchsia-100/35"><Clock3 className="h-3 w-3" />{text(row.chat_message_count, "0")} ข้อความในรอยทาง</p></td><td className="p-4"><p className="font-mono text-sm font-semibold text-amber-200">{money(row.cod_value ?? row.cod_amount ?? row.expected_cod ?? row.final_order_price)}</p><p className="mt-2 text-cyan-200">{text(row.customer_bill_count || row.cluster_bill_count, "1")} บิล</p><p className="mt-1 text-[10px] text-fuchsia-100/35">รวมลูกค้า {money(row.customer_cod_total ?? row.cod_amount ?? row.expected_cod)}</p></td><td className="max-w-[560px] p-4 text-fuchsia-100/65"><div className="space-y-3">{change.items.map((item, changeIndex) => <div key={`${target}-${changeIndex}`} className="rounded-2xl border border-fuchsia-300/20 bg-fuchsia-400/[.04] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 font-semibold text-fuchsia-50"><span className="text-base">{item.icon}</span>{item.field}</p><span className="rounded-full border border-cyan-300/20 bg-cyan-300/[.06] px-2 py-1 text-[10px] text-cyan-100">เปลี่ยนข้อมูล</span></div><div className="mt-3 grid gap-2 md:grid-cols-2"><div className="rounded-xl border border-rose-300/15 bg-rose-400/[.05] p-2.5"><p className="text-[10px] font-semibold uppercase tracking-[.14em] text-rose-200/60">ก่อนเปลี่ยน</p><p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-rose-50">{item.before}</p></div><div className="rounded-xl border border-emerald-300/15 bg-emerald-400/[.05] p-2.5"><p className="text-[10px] font-semibold uppercase tracking-[.14em] text-emerald-200/60">หลังเปลี่ยน</p><p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-emerald-50">{item.after}</p></div></div><div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-cyan-100/55"><span>เหตุผล: {item.reason}</span><span>เวลาเปลี่ยน: {item.changedAt}</span></div></div>)}</div>{row.customer_change_summary ? <div className="mt-3 rounded-xl border border-amber-300/25 bg-amber-400/[.06] p-3"><p className="text-[10px] font-semibold uppercase tracking-[.14em] text-amber-200">CUSTOMER_CHANGE_SUMMARY · จากต้นทาง</p><pre className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-amber-50">{String(row.customer_change_summary)}</pre></div> : null}{change.decisionMinutes ? <p className="mt-2 text-[10px] text-cyan-100/45">ใช้เวลาตัดสินใจ {change.decisionMinutes} นาที</p> : null}<details className="mt-3 rounded-xl border border-cyan-300/15 bg-cyan-300/[.04] p-2"><summary className="cursor-pointer text-[10px] font-semibold text-cyan-100">ดูบิลต้นฉบับและหลักฐานเพิ่มเติม</summary><pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words text-[10px] leading-5 text-cyan-50/70">{String(row.original || row.telegram_change_alert_web || row.last_chat_text || "ไม่มีข้อมูลต้นฉบับ")}</pre></details></td><td className="p-4"><div className="flex min-w-36 flex-col gap-1.5"><Link href={`/telegram-delivery?room=queue&search=${q}`}><Button size="sm" variant="outline" className="border-fuchsia-300/30 bg-fuchsia-500/10 text-fuchsia-100 hover:bg-fuchsia-500/20">เข้าคิวรอส่ง <ChevronRight className="ml-auto h-3.5 w-3.5" /></Button></Link><Link href={`/telegram-delivery?room=queue&search=${q}`}><Button size="sm" variant="outline" className="border-cyan-300/30 bg-cyan-500/10 text-cyan-100">เปิดหลักฐาน <ExternalLink className="ml-auto h-3.5 w-3.5" /></Button></Link></div></td></tr>; })}</tbody></table>{!query.isFetching && rows.length === 0 && <div className="p-14 text-center"><Sparkles className="mx-auto h-7 w-7 text-fuchsia-300/50" /><p className="mt-3 text-sm text-fuchsia-100/60">ห้องเงียบ แต่ประตูยังเปิดอยู่</p><p className="mt-1 text-xs text-fuchsia-100/30">ยังไม่มีบิลสำคัญที่ตรงกับคำค้นนี้</p></div>}</div>}
      </div>

      <aside className="blackbox-console relative overflow-hidden rounded-[1.75rem] border border-cyan-300/25 bg-[#0b101d]/90 p-5 shadow-[0_0_45px_rgba(46,210,255,.09)]"><div className="console-grid" /><div className="relative"><div className="flex items-center justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[.28em] text-cyan-300">SIGNAL CONSOLE</p><h2 className="mt-1 text-xl font-semibold text-white">นาฟิกาความร้อน</h2></div><Activity className="h-5 w-5 text-cyan-300" /></div><div className="radar-wrap mt-6"><div className="radar"><div className="radar-sweep" /><span className="radar-blip blip-one" /><span className="radar-blip blip-two" /><span className="radar-blip blip-three" /><span className="radar-core" /></div><div className="radar-label label-top">LIVE TRACE</div><div className="radar-label label-bottom">BLACKBOX / ST</div></div><div className="mt-6 space-y-3"><ConsoleSignal tone="pink" icon={<ArrowDownRight />} title="รอยมือบอท" value={botCount} detail="ต้องเทียบข้อความกับคำสั่งซื้อ" /><ConsoleSignal tone="violet" icon={<Waypoints />} title="เส้นทางซ้อน" value={duplicateCount} detail="ลายเซ็นสินค้า + COD ชนกัน" /><ConsoleSignal tone="cyan" icon={<MessageCircle />} title="แชทที่ตามได้" value={rows.reduce((sum: number, r: any) => sum + Number(r.chat_message_count || 0), 0)} detail="ข้อความในเส้นทางทั้งหมด" /></div><div className="mt-6 rounded-2xl border border-cyan-300/15 bg-cyan-400/[.05] p-4"><p className="flex items-center gap-2 text-[10px] uppercase tracking-[.2em] text-cyan-300"><Radio className="h-3.5 w-3.5" /> HOT FEED</p>{hotRows.length ? <div className="mt-3 space-y-3">{hotRows.slice(0, 3).map((row: any, index: number) => <div key={`${row.id}-hot`} className="flex gap-3 border-l border-fuchsia-300/40 pl-3"><span className="font-mono text-[10px] text-fuchsia-300/60">0{index + 1}</span><div><p className="text-xs text-fuchsia-50">{text(row.page_name, "UNKNOWN PAGE")}</p><p className="mt-1 text-[10px] text-cyan-100/45">{row.is_bot_summary ? "บอทสรุป · รอเทียบ" : "ลายเซ็นซ้ำ · รอผ่า"}</p></div></div>)}</div> : <p className="mt-3 text-xs text-cyan-100/45">ไม่มีจุดร้อน · ระบบกำลังเฝ้าประตู</p>}</div></div></aside>
    </section>
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-fuchsia-300/15 bg-fuchsia-500/[.04] p-4 text-xs text-fuchsia-100/55"><ShieldAlert className="h-4 w-4 text-fuchsia-300" /><span>ห้องนี้ใช้ตรวจประวัติเปลี่ยนออเดอร์ · อ่านก้อน CHANGE_AUDIT จากต้นทาง n8n · แสดงก่อนเปลี่ยน → หลังเปลี่ยน และไม่ใช้รายการนี้ส่งซ้ำ</span></div>
  </div>;
}

function SignalMetric({ icon, label, value, color, hint }: { icon: React.ReactNode; label: string; value: number; color: string; hint: string }) { return <div className={`signal-metric signal-${color}`}><div className="flex items-center justify-between"><span className="metric-icon">{icon}</span><span className="font-mono text-2xl font-semibold">{value.toLocaleString("th-TH")}</span></div><p className="mt-3 text-xs font-semibold text-white/85">{label}</p><p className="mt-1 text-[10px] text-white/35">{hint}</p></div>; }
function ConsoleSignal({ icon, title, value, detail, tone }: { icon: React.ReactNode; title: string; value: number; detail: string; tone: string }) { return <div className={`console-signal tone-${tone}`}><div className="console-signal-icon">{icon}</div><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-white/85">{title}</p><span className="font-mono text-sm text-white">{value}</span></div><p className="mt-1 text-[10px] text-white/35">{detail}</p><div className="signal-bar mt-2"><span style={{ width: `${Math.min(100, Math.max(8, value * 18))}%` }} /></div></div></div>; }
