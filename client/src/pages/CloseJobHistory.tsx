import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readCloseJobCases, type CloseJobCase } from "@/lib/canonical";
import { AlertTriangle, Clock3, Database, ExternalLink, MessageCircle, RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";

type CaseFilter = "all" | "cancel" | "telegram_deleted" | "close" | "old_tracking" | "risk" | "other";
type CaseKind = Exclude<CaseFilter, "all">;

function text(value: unknown, fallback = "—") {
  const result = String(value ?? "").trim();
  return result || fallback;
}

function timeLabel(value: string | null | undefined) {
  if (!value) return "ไม่ทราบเวลา";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(date);
}

function caseKind(item: CloseJobCase): CaseKind {
  const type = item.case_type.trim().toLowerCase();
  const tags = [item.case_label, item.case_reason, item.express_send_route, item.route_reason_emoji, item.route_reason_label].join(" ").toLowerCase();
  if (/risk[_ -]?(province|destination)|จังหวัด(?:พื้นที่)?เสี่ยง|พื้นที่เสี่ยง/i.test(`${type} ${tags}`) || tags.includes("🚨")) return "risk";
  if (/old[_ -]?tracking[_ -]?request|ขอเลขพัสดุ/i.test(`${type} ${tags}`) || tags.includes("🟥")) return "old_tracking";
  if (/close[_ -]?job|ปิดงาน|ขนส่งขโมย/i.test(`${type} ${tags}`) || tags.includes("❌")) return "close";

  const isCancel = /cancel|ยกเลิก|ไม่เอาแล้ว/i.test(`${type} ${tags}`) || tags.includes("💀") || tags.includes("👹");
  if (isCancel) {
    const deleteStatus = item.telegram_delete_status.trim();
    const deleteFailed = /fail|error|pending|not[_ -]?started|not[_ -]?deleted|ไม่สำเร็จ|รอดำเนินการ/i.test(deleteStatus);
    const deleteSucceeded = /deleted|removed|success|complete|done|ลบแล้ว|ลบสำเร็จ|สำเร็จ/i.test(deleteStatus);
    if (tags.includes("👹") || (!deleteFailed && deleteSucceeded)) return "telegram_deleted";
    return "cancel";
  }
  return "other";
}

const CASE_META: Record<CaseKind, { label: string; fallback: string }> = {
  cancel: { label: "💀 ออเดอร์ยกเลิก", fallback: "💀 ออเดอร์ยกเลิก" },
  telegram_deleted: { label: "👹 ยกเลิกและลบใน Telegram แล้ว", fallback: "👹 ยกเลิกและลบใน Telegram แล้ว" },
  close: { label: "❌ ปิดงาน · ขนส่งขโมย", fallback: "❌ ปิดงาน (ขนส่งขโมย)" },
  old_tracking: { label: "🟥 ขอเลขพัสดุ · ไม่ใช่ออเดอร์วันนี้", fallback: "🟥 ขอเลขพัสดุ แต่ออเดอร์ไม่ใช่ของวันนี้" },
  risk: { label: "🚨 จังหวัดพื้นที่เสี่ยง", fallback: "🚨 จังหวัดพื้นที่เสี่ยง (ไม่ส่งเข้ากลุ่มแพ็ก)" },
  other: { label: "อื่น ๆ", fallback: "ไม่ระบุประเภทเคส" },
};

function moneyLabel(value: string) {
  if (!value.trim()) return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  return new Intl.NumberFormat("th-TH", { style: "currency", currency: "THB", maximumFractionDigits: 2 }).format(amount);
}

function sourceKey(item: CloseJobCase, index: number) {
  return `${item.case_id || item.upsert_key || item.id || "case"}-${index}`;
}

function DataField({ label, value }: { label: string; value: unknown }) {
  return <div className="min-w-0 rounded-lg border border-white/[.06] bg-black/15 px-2.5 py-2"><p className="text-[9px] text-slate-400">{label}</p><p className="mt-1 break-words text-[11px] text-slate-100/85">{text(value)}</p></div>;
}

export default function CloseJobHistory() {
  const [search, setSearch] = useState("");
  const [caseFilter, setCaseFilter] = useState<CaseFilter>("all");
  const [, setLocation] = useLocation();
  const casesQuery = useQuery({ queryKey: ["vagabond-dismiss-cases"], queryFn: () => readCloseJobCases(), refetchInterval: 60_000 });
  const cases = casesQuery.data ?? [];
  const counts = useMemo(() => ({
    all: cases.length,
    cancel: cases.filter(item => caseKind(item) === "cancel").length,
    telegram_deleted: cases.filter(item => caseKind(item) === "telegram_deleted").length,
    close: cases.filter(item => caseKind(item) === "close").length,
    old_tracking: cases.filter(item => caseKind(item) === "old_tracking").length,
    risk: cases.filter(item => caseKind(item) === "risk").length,
    other: cases.filter(item => caseKind(item) === "other").length,
  }), [cases]);
  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return cases.filter(item => {
      if (caseFilter !== "all" && caseKind(item) !== caseFilter) return false;
      if (!needle) return true;
      return [
        item.case_type, item.case_label, item.case_reason, item.express_send_route, item.express_send_route_reason,
        item.route_reason_label, item.order_number, item.order_number_display, item.customer_name, item.facebook_name,
        item.page_name, item.phone, item.tracking_number, item.tracking_signal_text, item.shipping_carrier,
        item.province, item.zipcode, item.page_message_text, item.upsert_key,
      ].some(value => String(value ?? "").toLocaleLowerCase().includes(needle));
    });
  }, [cases, search, caseFilter]);
  const filters: Array<{ id: CaseFilter; label: string; count: number }> = [
    { id: "all", label: "ทั้งหมด", count: counts.all },
    { id: "cancel", label: "💀 ยกเลิก", count: counts.cancel },
    { id: "telegram_deleted", label: "👹 ลบใน Telegram แล้ว", count: counts.telegram_deleted },
    { id: "close", label: "❌ ปิดงาน", count: counts.close },
    { id: "old_tracking", label: "🟥 ขอเลขพัสดุ · ออเดอร์เก่า", count: counts.old_tracking },
    { id: "risk", label: "🚨 จังหวัดเสี่ยง", count: counts.risk },
    { id: "other", label: "อื่น ๆ", count: counts.other },
  ];
  const openChat = (pageId: string, threadId: string) => {
    if (!pageId || !threadId) return;
    setLocation(`/chats?page_id=${encodeURIComponent(pageId)}&thread_id=${encodeURIComponent(threadId)}`);
  };

  return <div className="order-control-room cosmic-stage min-h-full space-y-3 p-2 text-white sm:p-3 lg:p-4">
    <div className="room-context-bar rounded-xl" aria-label="บริบทของ ROOM 02 · VAGABOND">
      <strong className="room-context-label">ROOM 02 · VAGABOND</strong>
      <div className="room-context-marquee" aria-label="หน้าที่ของ ROOM 02 · VAGABOND"><span>อ่านเหตุผลเคสและข้อมูลออเดอร์จาก schema VAGABOND · CASE REVIEW // READ ONLY · </span></div>
      <Link href="/system-manual#room-02" className="room-context-guide" aria-label="เปิดคู่มือ ROOM 02 · VAGABOND"><Database className="h-3.5 w-3.5" /> คู่มือห้องนี้ <ExternalLink className="h-3 w-3 opacity-70" /></Link>
    </div>

    <header className="blackbox-hero cyber-glow relative overflow-hidden rounded-2xl border border-fuchsia-400/20 p-4 sm:p-5">
      <div className="hero-scanline" />
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="orbit-kicker flex items-center gap-2 text-cyan-200/80"><AlertTriangle className="h-3.5 w-3.5 text-cyan-300" /> VAGABOND · ORDER CASES</p>
          <h1 className="cyber-title mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">🌓 VAGABOND · ออเดอร์และเหตุผลเคส</h1>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-300/75">แสดง case_reason และข้อมูลออเดอร์จากตาราง · หน้านี้อ่านอย่างเดียว ไม่เขียนกลับและไม่แก้ workflow n8n</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void casesQuery.refetch()} disabled={casesQuery.isFetching} className="order-refresh-action"><RefreshCw className={`mr-2 h-4 w-4 ${casesQuery.isFetching ? "animate-spin" : ""}`} />รีเฟรช</Button>
      </div>
      <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {filters.map(filter => <button key={filter.id} type="button" onClick={() => setCaseFilter(filter.id)} className={`rounded-xl border px-3 py-2 text-left transition ${caseFilter === filter.id ? "border-cyan-200/60 bg-cyan-300/15" : "border-white/10 bg-black/15 hover:border-cyan-200/35"}`}><p className="text-[10px] text-slate-300/70">{filter.label}</p><p className="mt-1 text-xl font-semibold text-white">{filter.count.toLocaleString("th-TH")}</p></button>)}
      </div>
      <p className="relative mt-3 text-[10px] text-white/55">SOURCE · 🌓VAGABOND_xXx_DISMISS · Chat project · อัปเดตอัตโนมัติทุก 1 นาที · ไม่มีการเขียนข้อมูลกลับ</p>
    </header>

    <section className="order-filter-bar rounded-2xl border border-cyan-300/15 bg-black/25 p-3">
      <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-cyan-100/55" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นหาเหตุผล / case_type / ชื่อลูกค้า / ออเดอร์ / เลขพัสดุ…" className="border-cyan-300/15 bg-black/30 pl-10 text-white placeholder:text-slate-500" /></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-2">{filters.map(filter => <button key={filter.id} type="button" onClick={() => setCaseFilter(filter.id)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${caseFilter === filter.id ? "border-cyan-200/60 bg-cyan-300/15 text-cyan-50" : "border-white/10 bg-white/[.03] text-white/65"}`}>{filter.label} <span className="ml-1 rounded-full bg-black/25 px-1.5 py-0.5">{filter.count}</span></button>)}</div><span className="text-[10px] text-slate-400">แสดง {filtered.length.toLocaleString("th-TH")} รายการ</span></div>
    </section>

    {casesQuery.isError ? <div className="rounded-2xl border border-amber-200/35 bg-amber-300/[.10] p-4 text-sm text-amber-50"><p className="font-semibold">อ่าน VAGABOND ไม่ได้</p><p className="mt-1 text-xs text-amber-50/70">ตรวจว่าตาราง 🌓VAGABOND_xXx_DISMISS ใน Chat project มีฟิลด์ตาม schema ล่าสุดและสิทธิ์ SELECT ครบ</p><p className="mt-2 text-[10px] text-amber-50/55">{casesQuery.error instanceof Error ? casesQuery.error.message : String(casesQuery.error)}</p></div> : null}
    <section className="min-h-0 space-y-2" aria-live="polite">
      {casesQuery.isLoading ? <div className="p-12 text-center text-sm text-slate-500"><RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin" />กำลังอ่าน VAGABOND…</div> : null}
      {!casesQuery.isLoading && !casesQuery.isError && filtered.length === 0 ? <div className="rounded-2xl border border-white/10 bg-black/20 p-12 text-center text-sm text-slate-500">{cases.length ? "ไม่พบรายการที่ตรงตัวกรอง" : "ยังไม่พบข้อมูลจาก VAGABOND"}</div> : null}
      {filtered.map((item, index) => {
        const kind = caseKind(item);
        const address = item.final_address || item.address_clean || item.address_display_packer;
        const tracking = item.tracking_number || item.tracking_signal_text;
        const orderTime = item.order_time_display || item.order_time || item.created_at;
        const location = [item.district, item.amphoe, item.province, item.zipcode].filter(Boolean).join(" · ");
        return <article key={sourceKey(item, index)} className="order-list-card w-full rounded-2xl border border-white/10 bg-black/20 p-3 text-left transition hover:border-cyan-300/30 hover:bg-cyan-400/[0.04]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold text-cyan-200">{text(item.order_number_display || item.order_number, "ไม่ระบุเลขออเดอร์")}</span><span className="rounded-full border border-fuchsia-300/25 bg-fuchsia-400/[.06] px-2 py-0.5 text-[10px] font-semibold text-fuchsia-100">{CASE_META[kind].label}</span>{item.case_label && item.case_label !== CASE_META[kind].label ? <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300/75">{item.case_label}</span> : null}<span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300/70">{text(item.case_type, "OTHER")}</span>{item.express_send_route ? <span className="rounded-full border border-cyan-300/15 bg-cyan-400/[.05] px-2 py-0.5 text-[10px] text-cyan-100">ROUTE · {item.express_send_route}</span> : null}</div>
              <p className="mt-1 truncate text-[11px] text-slate-300/70">{text(item.page_name, "ไม่ระบุเพจ")} · {text(item.customer_name || item.facebook_name, "ไม่ระบุชื่อลูกค้า")} · {text(item.phone, "ไม่ระบุเบอร์")}</p>
            </div>
            <div className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-[10px] text-white/65"><Clock3 className="h-3.5 w-3.5 text-cyan-200" />{timeLabel(orderTime)}</div>
          </div>

          <div className="mt-3 rounded-xl border border-amber-300/15 bg-amber-300/[.04] p-3"><p className="text-[9px] font-semibold tracking-wide text-amber-200/75">เหตุผลเคส</p><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-amber-50">{text(item.case_reason, "ไม่มี case_reason ในรายการนี้")}</p>{item.express_send_route_reason ? <p className="mt-2 border-t border-white/[.06] pt-2 text-[11px] leading-5 text-slate-200/75">เหตุผล route: {item.express_send_route_reason}</p> : null}{item.route_reason_label && item.route_reason_label !== item.express_send_route_reason ? <p className="mt-1 text-[10px] text-slate-400">{item.route_reason_label}</p> : null}</div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <DataField label="เวลาออเดอร์" value={orderTime ? timeLabel(orderTime) : item.order_date} />
            <DataField label="ยอด COD" value={moneyLabel(item.cod_amount)} />
            <DataField label="ยอดโอน" value={moneyLabel(item.transfer_amount)} />
            <DataField label="เลขพัสดุ / สัญญาณ" value={tracking} />
            <DataField label="ขนส่ง" value={item.shipping_carrier} />
            <DataField label="พื้นที่ปลายทาง" value={location || item.province} />
            <DataField label="Tracking signal" value={item.tracking_signal_type ? `${item.tracking_signal_type} · ${item.tracking_signal_speaker}` : ""} />
            <DataField label="สถานะลบใน Telegram" value={item.telegram_delete_status} />
          </div>
          {address ? <div className="mt-2"><DataField label="ที่อยู่จัดส่ง" value={address} /></div> : null}

          {(item.page_message_text || item.tracking_signal_text || item.telegram_delete_error) ? <details className="mt-2 rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-[10px] text-slate-300/75"><summary className="cursor-pointer font-semibold text-cyan-100/80">รายละเอียด source และสัญญาณ</summary><div className="mt-2 space-y-2"><p><span className="text-slate-400">PAGE MESSAGE · </span>{text(item.page_message_text)}</p><p><span className="text-slate-400">TRACKING SIGNAL · </span>{text(item.tracking_signal_text)}</p>{item.telegram_delete_error ? <p className="text-rose-200"><span className="text-slate-400">TELEGRAM DELETE ERROR · </span>{item.telegram_delete_error}</p> : null}</div></details> : null}

          <div className="mt-2 flex flex-wrap gap-2 text-[10px]">{item.facebook_tracking_status ? <span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">FACEBOOK TRACKING · {item.facebook_tracking_status}</span> : null}{item.delivery_status ? <span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">DELIVERY · {item.delivery_status}</span> : null}{item.telegram_status ? <span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">TELEGRAM · {item.telegram_status}</span> : null}{item.telegram_sent_at ? <span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">TELEGRAM SENT · {timeLabel(item.telegram_sent_at)}</span> : null}{item.resolved_at ? <span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">RESOLVED · {timeLabel(item.resolved_at)}</span> : null}</div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="max-w-full truncate font-mono text-[9px] text-slate-500">upsert_key · {text(item.upsert_key)} · source · {text(item.source_table)}</span><Button type="button" size="sm" variant="outline" onClick={() => openChat(item.page_id, item.thread_id)} disabled={!item.page_id || !item.thread_id} className="h-8 border-cyan-300/20 bg-cyan-400/[.04] text-cyan-100"><MessageCircle className="mr-1.5 h-3.5 w-3.5" />เปิดแชทต้นทาง</Button></div>
        </article>;
      })}
    </section>
  </div>;
}
