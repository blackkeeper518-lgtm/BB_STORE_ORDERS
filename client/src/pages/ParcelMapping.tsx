import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { Check, Clipboard, Clock3, Database, ExternalLink, PackageSearch, RefreshCw, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type ParcelMappingRow = {
  mapping_status?: string | null;
  parcel_row_id?: number | null;
  tracking_number?: string | null;
  pickup_date?: string | null;
  phone_number?: string | null;
  cod_amount?: string | number | null;
  parcel_address?: string | null;
  parcel_status_emoji?: string | null;
  facebook_tracking_status?: string | null;
  facebook_tracking_sent_at?: string | null;
  parcel_page_id?: string | null;
  parcel_page_name?: string | null;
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

function text(value: unknown) {
  return String(value ?? "").trim();
}

function rawStatus(row: ParcelMappingRow) {
  return text(row.parcel_status_emoji);
}

function isMatched(row: ParcelMappingRow) {
  return text(row.mapping_status).toUpperCase() === "MATCHED";
}

function formatCod(value: ParcelMappingRow["cod_amount"]) {
  const amount = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(amount) ? `${money.format(amount)} บาท` : "—";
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
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const [selectedKey, setSelectedKey] = useState("");
  const [copied, setCopied] = useState("");

  const query = trpc.parcels.mappingQueue.useQuery(
    { status: "all", limit: 500 },
    { retry: false, staleTime: 15_000, refetchInterval: 30_000 },
  );
  const rows = (query.data ?? []) as ParcelMappingRow[];

  const counts = useMemo(() => ({
    all: rows.length,
    green: rows.filter(row => rawStatus(row) === "🟢").length,
    yellow: rows.filter(row => rawStatus(row) === "🟡").length,
    red: rows.filter(row => rawStatus(row) === "🔴").length,
    sent: rows.filter(row => rawStatus(row) === "⚡SENT").length,
    matched: rows.filter(isMatched).length,
  }), [rows]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(row => [
      row.phone_number,
      row.facebook_name,
      row.order_number,
      row.page_name,
      row.tracking_number,
      row.upsert_key,
    ].map(text).join(" ").toLowerCase().includes(term));
  }, [rows, search]);

  const selected = visibleRows.find(row => text(row.upsert_key) === selectedKey)
    ?? rows.find(row => text(row.upsert_key) === selectedKey)
    ?? visibleRows[0]
    ?? null;

  useEffect(() => {
    const nextKey = text(selected?.upsert_key);
    if (nextKey !== selectedKey) setSelectedKey(nextKey);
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
          <p className="mt-2 max-w-3xl text-sm leading-6 text-cyan-100/60">ค้นหาจากเบอร์โทรที่เจ้าของเพจรู้ · แสดง payload จาก Parcel Control ตรง ๆ · สถานะมาจาก n8n โดยไม่คำนวณซ้ำ</p>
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
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><Input autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นหาเบอร์โทรลูกค้า" className="border-cyan-300/20 bg-black/20 pl-9 text-white placeholder:text-slate-600" />{search ? <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 hover:bg-white/10 hover:text-white" aria-label="ล้างการค้นหา"><X className="h-4 w-4" /></button> : null}</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              <div className="rounded-xl border border-white/10 bg-black/15 p-2"><p className="text-[10px] text-slate-500">ทั้งหมด</p><p className="mt-1 text-lg font-bold">{counts.all}</p></div>
              <div className="rounded-xl border border-emerald-300/20 bg-emerald-400/[.06] p-2"><p className="text-[10px] text-emerald-100">🟢</p><p className="mt-1 text-lg font-bold">{counts.green}</p></div>
              <div className="rounded-xl border border-amber-300/20 bg-amber-400/[.06] p-2"><p className="text-[10px] text-amber-100">🟡</p><p className="mt-1 text-lg font-bold">{counts.yellow}</p></div>
              <div className="rounded-xl border border-rose-300/20 bg-rose-400/[.06] p-2"><p className="text-[10px] text-rose-100">🔴</p><p className="mt-1 text-lg font-bold">{counts.red}</p></div>
              <div className="rounded-xl border border-cyan-300/20 bg-cyan-400/[.06] p-2"><p className="text-[10px] text-cyan-100">⚡SENT</p><p className="mt-1 text-lg font-bold">{counts.sent}</p></div>
            </div>
            <p className="text-xs text-slate-500">แมปแล้ว {counts.matched} รายการ · อ่านล่าสุด {query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toLocaleTimeString("th-TH") : "—"}</p>
          </CardHeader>
          <CardContent className="max-h-[72vh] space-y-2 overflow-auto p-3">
            {query.isLoading ? <p className="p-8 text-center text-sm text-slate-500">กำลังอ่านข้อมูล…</p> : null}
            {query.error ? <p className="rounded-xl border border-rose-400/20 bg-rose-500/5 p-4 text-sm text-rose-200">อ่านข้อมูลไม่สำเร็จ: {query.error.message}</p> : null}
            {!query.isLoading && !query.error && visibleRows.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">ไม่พบรายการจากเบอร์โทรนี้</p> : null}
            {visibleRows.map((row, index) => {
              const key = text(row.upsert_key) || `parcel-row-${row.parcel_row_id ?? index}`;
              const active = selected && text(selected.upsert_key) === text(row.upsert_key);
              return <button key={key} type="button" onClick={() => setSelectedKey(text(row.upsert_key))} className={`w-full rounded-2xl border p-4 text-left transition ${active ? "border-cyan-300/40 bg-cyan-400/10" : "border-white/5 bg-black/15 hover:border-white/15"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-sm text-cyan-100">{text(row.phone_number) || "—"}</span><span className="text-xl" title={rawStatus(row)}>{rawStatus(row) || "—"}</span></div>
                <p className="mt-2 text-sm text-white">{text(row.facebook_name) || "—"}</p>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400"><span>{text(row.order_number) || "—"}</span><span>{text(row.page_name) || "—"}</span><span>COD {formatCod(row.cod_amount)}</span></div>
              </button>;
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-white/10 bg-[#101116]">
            <CardHeader className="flex flex-row items-center justify-between border-b border-white/10"><CardTitle className="text-base">PARCEL INSPECTOR</CardTitle>{selected ? <Button variant="ghost" size="icon" onClick={() => setSelectedKey("")}><X className="h-4 w-4" /></Button> : null}</CardHeader>
            <CardContent className="space-y-4 p-5">
              {!selected ? <p className="py-10 text-center text-sm text-slate-500">ค้นหาเบอร์โทรหรือเลือกแถวเพื่อดูข้อมูล</p> : <>
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-mono text-lg font-semibold text-cyan-100">{text(selected.tracking_number) || "—"}</p><p className="mt-1 break-all font-mono text-xs text-slate-500">{text(selected.phone_number) || "—"}</p></div><div className="rounded-xl border border-cyan-300/20 bg-cyan-400/5 px-3 py-2 text-xl" title="สถานะจาก n8n">{rawStatus(selected) || "—"}</div></div>
                <div className="grid gap-3 sm:grid-cols-2"><Value label="เบอร์โทรจาก parcels" value={selected.phone_number} /><Value label="ชื่อลูกค้า" value={selected.facebook_name} /><Value label="เพจ" value={selected.page_name} /><Value label="COD จาก parcels" value={formatCod(selected.cod_amount)} /><Value label="สถานะจาก n8n" value={selected.parcel_status_emoji} /><Value label="สถานะ Facebook" value={selected.facebook_tracking_status} /><Value label="เวลารับเข้า" value={selected.pickup_date} /><Value label="เลขออเดอร์" value={selected.order_number} /><Value label="เวลาออเดอร์" value={selected.order_time_display} /><Value label="ที่อยู่พัสดุ" value={selected.parcel_address} /></div>
                <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => void copyValue(selected.tracking_number, `tracking:${text(selected.tracking_number)}`)} disabled={!text(selected.tracking_number)} className="border-cyan-300/20 bg-cyan-400/5 text-cyan-100">{copied === `tracking:${text(selected.tracking_number)}` ? <Check className="mr-2 h-4 w-4" /> : <Clipboard className="mr-2 h-4 w-4" />}คัดลอกเลข</Button><Button variant="ghost" onClick={() => window.open(flashTrackingUrl, "_blank", "noopener,noreferrer")} className="text-slate-200/80"><ExternalLink className="mr-2 h-4 w-4" />เปิด FLASH</Button></div>
              </>}
            </CardContent>
          </Card>

          {selected && isMatched(selected) ? <Card className="border-cyan-300/15 bg-[#0c1418]"><CardHeader className="border-b border-cyan-300/10"><CardTitle className="flex items-center gap-2 text-base text-cyan-100"><Clock3 className="h-4 w-4" />ข้อความจาก n8n</CardTitle></CardHeader><CardContent className="space-y-3 p-5">{[["facebook_tracking_message", selected.facebook_tracking_message], ["drakside_tracking_message", selected.drakside_tracking_message]].map(([label, value]) => <section key={label}><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-black/20 p-4 text-xs leading-5 text-slate-200">{text(value) || "—"}</pre></section>)}</CardContent></Card> : null}
        </div>
      </div>
    </div>
  );
}
