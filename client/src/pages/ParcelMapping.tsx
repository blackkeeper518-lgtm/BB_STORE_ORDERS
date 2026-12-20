import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { Check, Clipboard, Clock3, Database, ExternalLink, PackageSearch, RefreshCw, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type QueueFilter = "all" | "ready" | "over24" | "over48" | "sent";
type MappingFilter = "all" | "matched" | "notConnected";

type ParcelMappingRow = {
  parcel_row_id?: number | null;
  tracking_number?: string | null;
  pickup_date?: string | null;
  phone_number?: string | null;
  phone?: string | null;
  extracted_phone?: string | null;
  cod_amount?: string | number | null;
  parcel_address?: string | null;
  parcel_status_emoji?: string | null;
  facebook_tracking_status?: string | null;
  facebook_tracking_sent_at?: string | null;
  parcel_page_id?: string | null;
  parcel_page_name?: string | null;
  mapping_status?: string | null;
  upsert_key?: string | null;
  chat_link_key?: string | null;
  facebook_name?: string | null;
  customer_id?: string | null;
  order_time_display?: string | null;
  page_id?: string | null;
  page_name?: string | null;
  order_number?: string | null;
  recipient_id?: string | null;
  source_lane?: string | null;
  message_id?: string | null;
  customer_latest_message?: string | null;
  customer_message_time_th?: string | null;
  facebook_tracking_message?: string | null;
  drakside_tracking_message?: string | null;
};

const flashTrackingUrl = "https://www.flashexpress.co.th/fle/tracking";
const money = new Intl.NumberFormat("th-TH");
const filters: QueueFilter[] = ["all", "ready", "over24", "over48", "sent"];

function text(value: unknown) {
  return String(value ?? "").trim();
}

function status(row: ParcelMappingRow) {
  const value = text(row.parcel_status_emoji);
  if (value.includes("⚡SENT")) return "sent" as const;
  if (value.includes("🔴")) return "over48" as const;
  if (value.includes("🟡")) return "over24" as const;
  return "ready" as const;
}

function isSent(row: ParcelMappingRow) {
  return status(row) === "sent" || text(row.facebook_tracking_status).includes("SENT");
}

function mappingStatus(row: ParcelMappingRow) {
  return text(row.mapping_status).toUpperCase() === "MATCHED" ? "matched" as const : "notConnected" as const;
}

function displayName(row: ParcelMappingRow) {
  return text(row.facebook_name) || "ยังไม่มีชื่อลูกค้าจากออเดอร์";
}

function displayPage(row: ParcelMappingRow) {
  return text(row.page_name) || text(row.parcel_page_name) || "ไม่ระบุเพจ";
}

function displayPhone(row: ParcelMappingRow) {
  return text(row.phone_number) || text(row.phone) || text(row.extracted_phone) || "ไม่ระบุเบอร์";
}

function formatCod(value: ParcelMappingRow["cod_amount"]) {
  const amount = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(amount) ? `${money.format(amount)} บาท` : "ไม่ระบุ";
}

function statusLabel(filter: QueueFilter) {
  return {
    all: "ทั้งหมด",
    ready: "🟢 ไม่เกิน 24 ชม.",
    over24: "🟡 24–48 ชม.",
    over48: "🔴 เกิน 48 ชม.",
    sent: "⚡ ส่งแล้ว",
  }[filter];
}

function statusClass(filter: QueueFilter) {
  return {
    all: "border-white/10 bg-black/15 text-slate-200",
    ready: "border-emerald-300/20 bg-emerald-400/[.06] text-emerald-100",
    over24: "border-amber-300/20 bg-amber-400/[.06] text-amber-100",
    over48: "border-rose-300/20 bg-rose-400/[.06] text-rose-100",
    sent: "border-cyan-300/20 bg-cyan-400/[.06] text-cyan-100",
  }[filter];
}

function mappingClass(row: ParcelMappingRow) {
  return mappingStatus(row) === "matched"
    ? "border-emerald-300/20 bg-emerald-400/[.06] text-emerald-200"
    : "border-amber-300/20 bg-amber-400/[.06] text-amber-200";
}

function Value({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="rounded-xl border border-white/5 bg-black/15 p-3">
      <p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-200">{text(value) || "—"}</p>
    </div>
  );
}

export default function ParcelMapping() {
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [mappingFilter, setMappingFilter] = useState<MappingFilter>("all");
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const [selectedKey, setSelectedKey] = useState("");
  const [copied, setCopied] = useState("");

  const query = trpc.parcels.mappingQueue.useQuery(
    { status: "all", limit: 5000 },
    { retry: false, staleTime: 15_000, refetchInterval: 30_000 },
  );
  const rows = (query.data ?? []) as ParcelMappingRow[];

  const counts = useMemo(() => ({
    all: rows.length,
    ready: rows.filter(row => status(row) === "ready").length,
    over24: rows.filter(row => status(row) === "over24").length,
    over48: rows.filter(row => status(row) === "over48").length,
    sent: rows.filter(isSent).length,
    matched: rows.filter(row => mappingStatus(row) === "matched").length,
    notConnected: rows.filter(row => mappingStatus(row) === "notConnected").length,
  }), [rows]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter(row => {
      const statusMatch = filter === "all" || status(row) === filter;
      const mappingMatch = mappingFilter === "all" || mappingStatus(row) === mappingFilter;
      const haystack = [
        row.tracking_number,
        row.order_number,
        row.upsert_key,
        row.chat_link_key,
        row.facebook_name,
        row.phone_number,
        row.phone,
        row.extracted_phone,
        row.page_name,
        row.parcel_page_name,
        row.parcel_page_id,
      ].map(text).join(" ").toLowerCase();
      return statusMatch && mappingMatch && (!term || haystack.includes(term));
    });
  }, [filter, mappingFilter, rows, search]);

  const selected = visibleRows.find(row => text(row.tracking_number) === selectedKey)
    ?? rows.find(row => text(row.tracking_number) === selectedKey)
    ?? visibleRows[0]
    ?? null;

  useEffect(() => {
    if (selected && text(selected.tracking_number) !== selectedKey) setSelectedKey(text(selected.tracking_number));
    if (!selected) setSelectedKey("");
  }, [selected, selectedKey]);

  async function copyValue(value: unknown, key: string) {
    const valueText = text(value);
    if (!valueText) return;
    await navigator.clipboard?.writeText(valueText);
    setCopied(key);
    window.setTimeout(() => setCopied(""), 1600);
  }

  return (
    <div className="min-h-full space-y-5 text-white">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-cyan-300/15 bg-[#0b1218] p-6 shadow-2xl shadow-cyan-950/15">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-300"><Database className="h-4 w-4" /> ROOM 03 · PARCEL DATA VIEW</p>
          <h1 className="mt-3 text-3xl font-semibold">ศูนย์กลางเลขพัสดุ</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-cyan-100/60">อ่านข้อมูลจาก parcels ตรง ๆ · แยกออเดอร์ที่จับคู่แล้วกับเพจที่ยังไม่ได้เสียบ · ไม่สร้างหรือยิงข้อความแทน n8n</p>
        </div>
        <Button variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching} className="border-cyan-300/20 bg-cyan-400/5 text-cyan-100"><RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />รีเฟรช</Button>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(320px,0.8fr)_minmax(0,1.2fr)]">
        <Card className="border-white/10 bg-[#101116]">
          <CardHeader className="space-y-3 border-b border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base"><PackageSearch className="h-4 w-4 text-cyan-300" />PARCEL CONTROL</CardTitle>
              <span className="text-xs text-slate-500">{visibleRows.length} / {rows.length} รายการ</span>
            </div>
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นเลขพัสดุ / ออเดอร์ / เบอร์ / ชื่อลูกค้า / เพจ" className="border-white/10 bg-black/20 pl-9 text-white placeholder:text-slate-600" />{search ? <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 hover:bg-white/10 hover:text-white" aria-label="ล้างการค้นหา"><X className="h-4 w-4" /></button> : null}</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button type="button" onClick={() => { setMappingFilter("all"); setFilter("all"); }} className={`rounded-xl border p-2 text-left ${mappingFilter === "all" && filter === "all" ? "border-cyan-300/40 bg-cyan-400/10" : "border-white/5 bg-black/15"}`}><p className="text-[10px] text-slate-500">ทั้งหมด</p><p className="mt-1 text-lg font-bold">{counts.all}</p></button>
              <button type="button" onClick={() => { setMappingFilter("matched"); setFilter("all"); }} className={`rounded-xl border p-2 text-left ${mappingClass({ mapping_status: "MATCHED" })} ${mappingFilter === "matched" ? "ring-1 ring-emerald-200/70" : ""}`}><p className="text-[10px]">✅ แมปแล้ว</p><p className="mt-1 text-lg font-bold">{counts.matched}</p></button>
              <button type="button" onClick={() => { setMappingFilter("notConnected"); setFilter("all"); }} className={`rounded-xl border p-2 text-left ${mappingClass({ mapping_status: "PAGE_NOT_CONNECTED" })} ${mappingFilter === "notConnected" ? "ring-1 ring-amber-200/70" : ""}`}><p className="text-[10px]">🔌 ยังไม่เสียบเพจ</p><p className="mt-1 text-lg font-bold">{counts.notConnected}</p></button>
              <button type="button" onClick={() => { setMappingFilter("all"); setFilter("sent"); }} className={`rounded-xl border p-2 text-left ${statusClass("sent")}`}><p className="text-[10px]">⚡ SENT</p><p className="mt-1 text-lg font-bold">{counts.sent}</p></button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {filters.map(item => <button key={item} type="button" onClick={() => { setFilter(item); setMappingFilter("all"); }} className={`rounded-full border px-2.5 py-1 text-[10px] transition ${statusClass(item)} ${filter === item && mappingFilter === "all" ? "ring-1 ring-cyan-200/70" : "opacity-70 hover:opacity-100"}`}>{statusLabel(item)} · {counts[item]}</button>)}
            </div>
            <p className="text-xs text-slate-500">อ่านล่าสุด {query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toLocaleTimeString("th-TH") : "—"}</p>
          </CardHeader>
          <CardContent className="max-h-[72vh] space-y-2 overflow-auto p-3">
            {query.isLoading ? <p className="p-8 text-center text-sm text-slate-500">กำลังอ่านข้อมูลจาก parcels…</p> : null}
            {query.error ? <p className="rounded-xl border border-rose-400/20 bg-rose-500/5 p-4 text-sm text-rose-200">ดึงคิวไม่สำเร็จ: {query.error.message}</p> : null}
            {!query.isLoading && !query.error && visibleRows.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">ไม่พบรายการตามเงื่อนไข</p> : null}
            {visibleRows.map((row, index) => {
              const key = text(row.tracking_number) || `parcel-${row.parcel_row_id ?? index}`;
              const active = selected && text(selected.tracking_number) === text(row.tracking_number);
              return <button key={key} type="button" onClick={() => setSelectedKey(text(row.tracking_number))} className={`w-full rounded-2xl border p-3 text-left transition ${active ? "border-cyan-300/40 bg-cyan-400/10" : "border-white/5 bg-black/15 hover:border-white/15"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-sm text-cyan-100">{text(row.tracking_number) || "ไม่มีเลขพัสดุ"}</span><span className="text-xs text-slate-400">{text(row.pickup_date) || "—"}</span></div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-white">{displayName(row)}</span><span className={`rounded-full border px-2 py-0.5 text-[10px] ${mappingClass(row)}`}>{mappingStatus(row) === "matched" ? "✅ MATCHED" : "🔌 ยังไม่เสียบเพจ"}</span></div>
                <p className="mt-1 text-xs text-slate-400">{displayPage(row)} · {displayPhone(row)} · COD {formatCod(row.cod_amount)}</p>
              </button>;
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-white/10 bg-[#101116]">
            <CardHeader className="flex flex-row items-center justify-between border-b border-white/10"><CardTitle className="text-base">PARCEL INSPECTOR</CardTitle>{selected ? <Button variant="ghost" size="icon" onClick={() => setSelectedKey("")}><X className="h-4 w-4" /></Button> : null}</CardHeader>
            <CardContent className="space-y-4 p-5">
              {!selected ? <p className="py-10 text-center text-sm text-slate-500">เลือกเลขพัสดุเพื่อดูข้อมูลตรงจากโต๊ะ</p> : <>
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-lg font-semibold text-cyan-100">{text(selected.tracking_number) || "ไม่มีเลขพัสดุ"}</p><p className="mt-1 break-all font-mono text-xs text-slate-500">parcel_row_id: {text(selected.parcel_row_id)}</p></div><div className={`rounded-xl border px-3 py-2 text-xs ${mappingClass(selected)}`}>{mappingStatus(selected) === "matched" ? "✅ MATCHED" : "🔌 PAGE NOT CONNECTED"}</div></div>
                <div className="grid gap-3 sm:grid-cols-2"><Value label="เพจจาก parcels" value={displayPage(selected)} /><Value label="page_id จาก parcels" value={selected.parcel_page_id || selected.page_id} /><Value label="เบอร์โทร" value={displayPhone(selected)} /><Value label="COD จาก parcels" value={formatCod(selected.cod_amount)} /><Value label="สถานะเลขพัสดุ" value={selected.parcel_status_emoji} /><Value label="สถานะ Facebook" value={selected.facebook_tracking_status} /><Value label="เวลารับเข้า" value={selected.pickup_date} /><Value label="ออเดอร์ที่จับคู่" value={selected.order_number || "ยังไม่มีออเดอร์คู่"} /><Value label="order_time_display" value={selected.order_time_display} /><Value label="ข้อความลูกค้าล่าสุด" value={selected.customer_latest_message} /></div>
                <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void copyValue(selected.tracking_number, `tracking:${text(selected.tracking_number)}`)} className="border-cyan-300/20 bg-cyan-400/5 text-cyan-100">{copied === `tracking:${text(selected.tracking_number)}` ? <Check className="mr-2 h-4 w-4" /> : <Clipboard className="mr-2 h-4 w-4" />}คัดลอกเลข</Button><Button variant="ghost" onClick={() => window.open(flashTrackingUrl, "_blank", "noopener,noreferrer")} className="text-slate-200/80"><ExternalLink className="mr-2 h-4 w-4" />เปิด FLASH</Button></div>
              </>}
            </CardContent>
          </Card>

          {selected && mappingStatus(selected) === "matched" ? <Card className="border-cyan-300/15 bg-[#0c1418]"><CardHeader className="border-b border-cyan-300/10"><CardTitle className="flex items-center gap-2 text-base text-cyan-100"><Clock3 className="h-4 w-4" />ข้อความจาก n8n</CardTitle></CardHeader><CardContent className="space-y-3 p-5">{[["facebook_tracking_message", selected.facebook_tracking_message], ["drakside_tracking_message", selected.drakside_tracking_message]].map(([label, value]) => <section key={label}><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/20 p-4 text-xs leading-5 text-slate-200">{text(value) || "—"}</pre></section>)}</CardContent></Card> : null}
        </div>
      </div>
    </div>
  );
}
