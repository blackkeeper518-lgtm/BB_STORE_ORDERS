import { Button } from "@/components/ui/button";
import { RiskHeaderOverride } from "@/components/RiskHeaderOverride";
import { Room1Header } from "@/components/Room1Header";
import { getCurrentBangkokBusinessRange, TelegramSentRangeCard, type DateTimeRange } from "@/components/TelegramSentRangeCard";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { inRoomDateRange } from "@/lib/room-date-range";
import { Archive, Check, ClipboardList, PackageCheck, RefreshCw, Search, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";

type PackingOrder = Record<string, any> & { upsert_key: string };
type PackedRow = { upsert_key: string; order_number?: string | null; packed_at?: string | null; packed_by?: string | null; order: PackingOrder };

function text(value: unknown, fallback = "—") { const result = String(value ?? "").trim(); return result || fallback; }
function money(value: unknown) { const amount = Number(String(value ?? "").replace(/,/g, "")); return Number.isFinite(amount) ? `${amount.toLocaleString("th-TH")} บาท` : text(value); }
function productText(order: PackingOrder) { return text(order.order_fibo_product || order.display_for_packer || order.manus_for_packer, "ไม่พบรายการสินค้า"); }
function quantityText(order: PackingOrder) { return text(order.qty_display_th || order.final_order_qty || order.extracted_text_qty, "—"); }
function packedTime(value: unknown) { return value ? new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "short", timeStyle: "medium" }).format(new Date(String(value))) : "—"; }

function OrderCard({ order, onPacked, busy }: { order: PackingOrder; onPacked: () => void; busy: boolean }) {
  return <article className="rounded-3xl border border-violet-300/20 bg-[#111027]/95 p-4 shadow-[0_8px_26px_rgba(0,0,0,.25)]">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-mono text-lg font-bold text-cyan-100">{text(order.order_number_display || order.order_number)}</p><p className="mt-1 truncate text-xs text-violet-100/55">{text(order.order_time_display, "ไม่พบเวลาออเดอร์")} · {text(order.page_name, "ไม่ระบุเพจ")}</p></div><span className="shrink-0 rounded-full border border-amber-300/25 bg-amber-400/10 px-2 py-1 text-[10px] font-semibold text-amber-200">รอแพ็ก</span></div><RiskHeaderOverride active={order.risk_header_override_active} value={order.risk_header_override} compact />
    <div className="mt-4 grid grid-cols-2 gap-2 text-xs"><div className="rounded-2xl border border-white/10 bg-black/20 p-3"><p className="text-[10px] text-violet-100/45">ลูกค้า</p><p className="mt-1 font-semibold text-white">{text(order.customer_name || order.facebook_name, "ไม่ระบุชื่อ")}</p><p className="mt-1 text-violet-100/60">{text(order.phone || order.extracted_phone, "ไม่มีเบอร์")}</p></div><div className="rounded-2xl border border-fuchsia-300/15 bg-fuchsia-400/[.06] p-3"><p className="text-[10px] text-violet-100/45">COD</p><p className="mt-1 text-lg font-bold text-orange-200">{money(order.cod_amount)}</p></div></div>
    <div className="mt-3 rounded-2xl border border-cyan-300/15 bg-cyan-400/[.04] p-3"><p className="text-[10px] text-cyan-100/45">สินค้า · จำนวน</p><p className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold text-cyan-50">{productText(order)}</p><p className="mt-1 text-xs text-emerald-200/80">จำนวน: {quantityText(order)}</p></div>
    <div className="mt-3 rounded-2xl border border-white/10 bg-black/15 p-3"><p className="text-[10px] text-violet-100/45">ที่อยู่จัดส่ง</p><p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-violet-50/80">{text(order.final_address_for_bill || order.address_display_packer || order.full_address, "ไม่ระบุที่อยู่")}</p><p className="mt-2 text-xs text-cyan-100/65">ขนส่ง: {text(order.shipping_carrier, "ไม่ระบุ")}</p></div>
    <Button type="button" onClick={onPacked} disabled={busy} className="mt-4 h-12 w-full rounded-2xl bg-emerald-600/85 text-base font-bold text-white shadow-[0_0_18px_rgba(16,185,129,.18)] hover:bg-emerald-500">{busy ? <RefreshCw className="mr-2 h-5 w-5 animate-spin" /> : <Check className="mr-2 h-5 w-5" />}{busy ? "กำลังบันทึก…" : "แพ็กแล้ว · เอาออกจากคิว"}</Button>
  </article>;
}

export default function PackingRoom({ historyOnly = false }: { historyOnly?: boolean }) {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [range, setRange] = useState<DateTimeRange>(getCurrentBangkokBusinessRange);
  const [busyKey, setBusyKey] = useState("");
  const queueQuery = trpc.packing.queue.useQuery({ search }, { enabled: !historyOnly, refetchInterval: 30_000, refetchOnWindowFocus: true });
  const historyQuery = trpc.packing.history.useQuery({ search }, { enabled: historyOnly, refetchInterval: 30_000, refetchOnWindowFocus: true });
  const markPacked = trpc.packing.markPacked.useMutation({ onSuccess: () => { void queueQuery.refetch(); void historyQuery.refetch(); }, onError: error => window.alert(`บันทึกแพ็กไม่สำเร็จ: ${error.message}`) });
  const unmarkPacked = trpc.packing.unmarkPacked.useMutation({ onSuccess: () => { void queueQuery.refetch(); void historyQuery.refetch(); }, onError: error => window.alert(`นำกลับเข้าคิวไม่สำเร็จ: ${error.message}`) });
  const rows = useMemo(() => historyOnly ? ((historyQuery.data ?? []) as PackedRow[]) : ((queueQuery.data ?? []) as PackingOrder[]), [historyOnly, historyQuery.data, queueQuery.data]);
  const rangedRows = useMemo(() => rows.filter((row) => {
    const timestamp = historyOnly ? (row as PackedRow).packed_at || (row as PackedRow).order?.order_time_display : (row as PackingOrder).order_time_display;
    return inRoomDateRange(timestamp, range);
  }), [historyOnly, range, rows]);
  const loading = historyOnly ? historyQuery.isLoading : queueQuery.isLoading;
  const error = historyOnly ? historyQuery.error : queueQuery.error;
  const refresh = () => void (historyOnly ? historyQuery.refetch() : queueQuery.refetch());

  return <main className="min-h-screen bg-[#070716] text-white">
    <div className="cosmic-stage order-control-room order-visual-scope min-h-full space-y-3 p-2 sm:p-3 lg:p-4">
    <Room1Header
      room={historyOnly ? "ROOM 01 · PACKING HISTORY" : "ROOM 01 · PACKING QUEUE"}
      kicker="ROOM 01 · ORDER OPERATIONS ·"
      title={historyOnly ? <>ประวัติแพ็ก <span className="text-cyan-300">✦</span> ROOM 01</> : <>คิวรอแพ็ก <span className="text-cyan-300">✦</span> ROOM 01</>}
      subtitle="ออเดอร์ผ่านการคัดจาก N8N แล้ว · หน้านี้มีเฉพาะงานแพ็ก"
      statusLabel={historyOnly ? "LIVE · PACKED ARCHIVE" : "LIVE · PACK QUEUE"}
      metaLabel="ROOM 01 · PACKING ONLY"
      contextText="ออเดอร์ที่ผ่านการคัดจาก n8n · งานแพ็กแยกจากออเดอร์จริง · สถานะแพ็กไม่แก้ข้อมูล n8n · "
      guideHref="/system-manual#room-01"
      toolbar={<div className="space-y-2"><div className="flex gap-2"><Button type="button" onClick={() => setLocation("/packing")} className={`flex-1 rounded-xl ${!historyOnly ? "bg-amber-500/80 text-white" : "border-violet-300/20 bg-transparent text-violet-100/70"}`}><ClipboardList className="mr-2 h-4 w-4" />รอแพ็ก</Button><Button type="button" onClick={() => setLocation("/packing-history")} className={`flex-1 rounded-xl ${historyOnly ? "bg-cyan-600/80 text-white" : "border-violet-300/20 bg-transparent text-violet-100/70"}`}><Archive className="mr-2 h-4 w-4" />ประวัติแพ็ก</Button></div><div className="flex items-center gap-2"><div className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3"><Search className="h-4 w-4 shrink-0 text-violet-100/45" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นหาเลขออเดอร์ / ลูกค้า / เบอร์" className="h-10 border-0 bg-transparent text-white placeholder:text-violet-100/30 focus-visible:ring-0" /></div><Button size="icon" variant="outline" onClick={refresh} disabled={loading} aria-label="รีเฟรช" className="h-10 w-10 shrink-0 border-cyan-300/25 bg-cyan-400/[.06] text-cyan-100"><RefreshCw className={loading ? "animate-spin" : ""} /></Button></div></div>}
      kpis={!loading && !error ? [
        { label: historyOnly ? "แพ็กแล้ว" : "รอแพ็ก", value: rangedRows.length, suffix: "รายการในช่วงที่เลือก", tone: historyOnly ? "cyan" : "amber" },
        { label: "รายการทั้งหมด", value: rows.length, suffix: "ข้อมูลที่อ่านได้", tone: "violet" },
        { label: historyOnly ? "แพ็กในช่วงนี้" : "คิวในช่วงนี้", value: rangedRows.length, suffix: "ตามวันที่/เวลา", tone: "fuchsia" },
        { label: historyOnly ? "แพ็กล่าสุด" : "ออเดอร์ล่าสุด", value: rangedRows.length ? (historyOnly ? ((rangedRows[0] as PackedRow).packed_at || "—") : ((rangedRows[0] as PackingOrder).order_time_display || "—")) : "—", suffix: "รายการล่าสุดที่อ่านได้", tone: "green" },
      ] : undefined}
      kpiExtras={!loading && !error ? <TelegramSentRangeCard value={range} onApply={setRange} total={rangedRows.length} isFetching={loading} label="ช่วงวันที่ / เวลา" helperText="กรองคิวแพ็กตามช่วงที่เลือก" /> : undefined}
    />
      {error ? <div className="rounded-2xl border border-rose-300/20 bg-rose-500/[.08] p-4 text-sm text-rose-100">โหลดข้อมูลไม่สำเร็จ: {error.message}<p className="mt-1 text-xs text-rose-100/60">ถ้ายังไม่ได้รัน migration ตาราง order_packing_status ให้รันไฟล์ migration ก่อน</p></div> : null}
      {!loading && !error && rangedRows.length === 0 ? <div className="rounded-3xl border border-white/10 bg-black/20 p-12 text-center text-sm text-violet-100/50">{historyOnly ? "ยังไม่มีประวัติแพ็กในช่วงนี้" : "ไม่มีออเดอร์รอแพ็กในช่วงนี้"}</div> : null}
      {loading ? <div className="flex items-center justify-center gap-2 rounded-3xl border border-white/10 bg-black/20 p-12 text-sm text-violet-100/55"><RefreshCw className="h-4 w-4 animate-spin" />กำลังโหลด…</div> : null}
      <section className="space-y-3">{historyOnly ? (rangedRows as PackedRow[]).map(row => { const order = row.order; return <article key={row.upsert_key} className="rounded-3xl border border-cyan-300/15 bg-[#101526]/95 p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-mono text-lg font-bold text-cyan-100">{text(order.order_number_display || order.order_number || row.order_number)}</p><p className="mt-1 text-xs text-violet-100/55">{text(order.customer_name || order.facebook_name, "ไม่ระบุชื่อ")} · {packedTime(row.packed_at)}</p></div><span className="rounded-full border border-emerald-300/25 bg-emerald-400/10 px-2 py-1 text-[10px] text-emerald-200">แพ็กแล้ว</span></div><RiskHeaderOverride active={order.risk_header_override_active} value={order.risk_header_override} compact /><p className="mt-3 whitespace-pre-wrap text-sm text-violet-50/80">{productText(order)}</p><div className="mt-3 grid grid-cols-2 gap-2 text-xs"><span className="rounded-xl bg-black/20 p-2 text-violet-100/60">COD {money(order.cod_amount)}</span><span className="rounded-xl bg-black/20 p-2 text-violet-100/60">โดย {text(row.packed_by, "ไม่ระบุ")}</span></div><Button type="button" variant="outline" onClick={() => { if (window.confirm("นำออเดอร์นี้กลับเข้าคิวรอแพ็กหรือไม่?")) { setBusyKey(row.upsert_key); unmarkPacked.mutate({ upsertKey: row.upsert_key }); } }} disabled={busyKey === row.upsert_key || unmarkPacked.isPending} className="mt-3 w-full border-amber-300/25 bg-amber-400/[.06] text-amber-100"><Undo2 className="mr-2 h-4 w-4" />นำกลับเข้าคิว</Button></article>; }) : (rangedRows as PackingOrder[]).map(order => <OrderCard key={order.upsert_key} order={order} busy={busyKey === order.upsert_key || markPacked.isPending} onPacked={() => { setBusyKey(order.upsert_key); markPacked.mutate({ upsertKey: order.upsert_key, orderNumber: order.order_number_display || order.order_number || null }); }} />)}</section>
      <p className="pb-4 text-center text-[10px] text-violet-100/30">ข้อมูลออเดอร์อ่านจาก Room 1 · สถานะแพ็กเก็บแยก ไม่แก้ข้อมูล N8N</p>
    </div>
  </main>;
}
