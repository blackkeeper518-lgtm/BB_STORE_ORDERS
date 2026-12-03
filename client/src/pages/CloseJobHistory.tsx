import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readCloseJobCases, type CloseJobCase } from "@/lib/canonical";
import { AlertTriangle, Clock3, Database, ExternalLink, MessageCircle, RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";

type CaseFilter = "all" | "close" | "cancel" | "refusal" | "out" | "other";

function text(value: unknown, fallback = "—") {
  const result = String(value ?? "").trim();
  return result || fallback;
}

function timeLabel(value: string | null | undefined) {
  if (!value) return "ไม่ทราบเวลา";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" }).format(date);
}

function caseKind(value: string): Exclude<CaseFilter, "all"> {
  const raw = value.trim().toLowerCase();
  if (/out[_ -]?of[_ -]?stock|สินค้า.?หมด|stock.?ไม่พอ/i.test(raw)) return "out";
  if (/refus|ไม่รับ|ไม่เอา|ปฏิเสธ/i.test(raw)) return "refusal";
  if (/cancel|ยกเลิก/i.test(raw)) return "cancel";
  if (/close[_ -]?job|ปิดงาน/i.test(raw)) return "close";
  return "other";
}

function caseLabel(value: string) {
  const labels: Record<string, string> = {
    out_of_stock: "สินค้าหมด / สต๊อกไม่พอ",
    cancel: "ยกเลิก",
    cancelled: "ยกเลิก",
    refusal: "สั่งแล้วไม่รับ",
  };
  return labels[value.trim().toLowerCase()] || text(value, "ไม่ระบุประเภท");
}

function statusText(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return "—";
  return raw.replace(/^🔥\s*/, "");
}

function sourceKey(item: CloseJobCase, index: number) {
  return `${item.id || item.chat_link_key || item.conversation_key || "case"}-${index}`;
}

export default function CloseJobHistory() {
  const [search, setSearch] = useState("");
  const [caseFilter, setCaseFilter] = useState<CaseFilter>("all");
  const [, setLocation] = useLocation();
  const casesQuery = useQuery({ queryKey: ["vagabond-dismiss-cases"], queryFn: () => readCloseJobCases(), refetchInterval: 60_000 });
  const cases = casesQuery.data ?? [];
  const counts = useMemo(() => ({
    all: cases.length,
    close: cases.filter(item => caseKind(item.case_type) === "close").length,
    cancel: cases.filter(item => caseKind(item.case_type) === "cancel").length,
    refusal: cases.filter(item => caseKind(item.case_type) === "refusal").length,
    out: cases.filter(item => caseKind(item.case_type) === "out").length,
    other: cases.filter(item => caseKind(item.case_type) === "other").length,
  }), [cases]);
  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    return cases.filter(item => {
      if (caseFilter !== "all" && caseKind(item.case_type) !== caseFilter) return false;
      if (!needle) return true;
      return [item.case_type, item.customer_name, item.page_name, item.area, item.branch, item.carrier_employee, item.tracking_number, item.order_number, item.message_text, item.speaker_type]
        .some(value => String(value ?? "").toLocaleLowerCase().includes(needle));
    });
  }, [cases, search, caseFilter]);
  const filters: Array<{ id: CaseFilter; label: string; count: number }> = [
    { id: "all", label: "ทั้งหมด", count: counts.all },
    { id: "close", label: "ปิดงาน", count: counts.close },
    { id: "cancel", label: "ยกเลิก", count: counts.cancel },
    { id: "refusal", label: "ไม่รับ / ไม่เอาแล้ว", count: counts.refusal },
    { id: "out", label: "สินค้าหมด", count: counts.out },
    { id: "other", label: "อื่น ๆ", count: counts.other },
  ];
  const openChat = (pageId: string, threadId: string) => {
    if (!pageId || !threadId) return;
    setLocation(`/chats?page_id=${encodeURIComponent(pageId)}&thread_id=${encodeURIComponent(threadId)}`);
  };

  return <div className="order-control-room cosmic-stage min-h-full space-y-3 p-2 text-white sm:p-3 lg:p-4">
    <div className="room-context-bar rounded-xl" aria-label="บริบทของ ROOM 02 · VAGABOND">
      <strong className="room-context-label">ROOM 02 · VAGABOND</strong>
      <div className="room-context-marquee" aria-label="หน้าที่ของ ROOM 02 · VAGABOND"><span>ห้องอ่านเคสจากแชทก่อน Switch 1 · แสดง source field จริงจาก n8n · CASE SIGNAL // CHAT PROJECT // READ ONLY · </span></div>
      <Link href="/system-manual#room-02" className="room-context-guide" aria-label="เปิดคู่มือ ROOM 02 · VAGABOND"><Database className="h-3.5 w-3.5" /> คู่มือห้องนี้ <ExternalLink className="h-3 w-3 opacity-70" /></Link>
    </div>

    <header className="blackbox-hero cyber-glow relative overflow-hidden rounded-2xl border border-fuchsia-400/20 p-4 sm:p-5">
      <div className="hero-scanline" />
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="orbit-kicker flex items-center gap-2 text-cyan-200/80"><AlertTriangle className="h-3.5 w-3.5 text-cyan-300" /> VAGABOND · PRE-SWITCH SIGNALS</p>
          <h1 className="cyber-title mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">🌓 VAGABOND · ห้องไล่เคสจากแชท</h1>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-300/75">อ่าน field จริงจาก Chat project ก่อน Switch 1 · เว็บแสดงผลอย่างเดียว ไม่แก้ route และไม่สร้างสถานะแทน n8n</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void casesQuery.refetch()} disabled={casesQuery.isFetching} className="order-refresh-action"><RefreshCw className={`mr-2 h-4 w-4 ${casesQuery.isFetching ? "animate-spin" : ""}`} />รีเฟรช</Button>
      </div>
      <div className="relative mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {filters.map(filter => <button key={filter.id} type="button" onClick={() => setCaseFilter(filter.id)} className={`rounded-xl border px-3 py-2 text-left transition ${caseFilter === filter.id ? "border-cyan-200/60 bg-cyan-300/15" : "border-white/10 bg-black/15 hover:border-cyan-200/35"}`}><p className="text-[10px] text-slate-300/70">{filter.label}</p><p className="mt-1 text-xl font-semibold text-white">{filter.count.toLocaleString("th-TH")}</p></button>)}
      </div>
      <p className="relative mt-3 text-[10px] text-white/55">SOURCE · 🌓VAGABOND_xXx_DISMISS · Chat project · อัปเดตอัตโนมัติทุก 1 นาที · ไม่มีการเขียนข้อมูลกลับ</p>
    </header>

    <section className="order-filter-bar rounded-2xl border border-cyan-300/15 bg-black/25 p-3">
      <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-cyan-100/55" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นหา case_type / ชื่อลูกค้า / เพจ / ข้อความ / ออเดอร์…" className="border-cyan-300/15 bg-black/30 pl-10 text-white placeholder:text-slate-500" /></div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-2">{filters.map(filter => <button key={filter.id} type="button" onClick={() => setCaseFilter(filter.id)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${caseFilter === filter.id ? "border-cyan-200/60 bg-cyan-300/15 text-cyan-50" : "border-white/10 bg-white/[.03] text-white/65"}`}>{filter.label} <span className="ml-1 rounded-full bg-black/25 px-1.5 py-0.5">{filter.count}</span></button>)}</div><span className="text-[10px] text-slate-400">แสดง {filtered.length.toLocaleString("th-TH")} รายการ</span></div>
    </section>

    {casesQuery.isError ? <div className="rounded-2xl border border-amber-200/35 bg-amber-300/[.10] p-4 text-sm text-amber-50"><p className="font-semibold">อ่าน VAGABOND ไม่ได้</p><p className="mt-1 text-xs text-amber-50/70">ตรวจ source field ของ 🌓VAGABOND_xXx_DISMISS ใน Chat project</p><p className="mt-2 text-[10px] text-amber-50/55">{casesQuery.error instanceof Error ? casesQuery.error.message : String(casesQuery.error)}</p></div> : null}
    <section className="min-h-0 space-y-2" aria-live="polite">
      {casesQuery.isLoading ? <div className="p-12 text-center text-sm text-slate-500"><RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin" />กำลังอ่าน VAGABOND จาก Chat project…</div> : null}
      {!casesQuery.isLoading && !casesQuery.isError && filtered.length === 0 ? <div className="rounded-2xl border border-white/10 bg-black/20 p-12 text-center text-sm text-slate-500">{cases.length ? "ไม่พบรายการที่ตรงตัวกรอง" : "ยังไม่พบข้อมูลจาก VAGABOND"}</div> : null}
      {filtered.map((item, index) => <article key={sourceKey(item, index)} className="order-list-card w-full rounded-2xl border border-white/10 bg-black/20 p-3 text-left transition hover:border-cyan-300/30 hover:bg-cyan-400/[0.04]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold text-cyan-200">{text(item.order_number_display || item.order_number, "PRE-SWITCH CASE")}</span><span className="rounded-full border border-fuchsia-300/25 bg-fuchsia-400/[.06] px-2 py-0.5 text-[10px] font-semibold text-fuchsia-100">{text(item.case_label, caseLabel(item.case_type))}</span><span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300/70">raw: {text(item.case_type)}</span></div><p className="mt-1 truncate text-[11px] text-slate-300/70">{text(item.page_name, "ไม่ระบุเพจ")} · {text(item.customer_name, "ไม่ระบุชื่อลูกค้า")} · {text(item.speaker_type, "ไม่ระบุผู้ส่ง")}</p></div>
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-[10px] text-white/65"><Clock3 className="h-3.5 w-3.5 text-cyan-200" />{timeLabel(item.occurred_at)}</div>
        </div>
        <p className="mt-3 whitespace-pre-wrap break-words rounded-xl border border-cyan-300/10 bg-[#050914]/55 p-3 text-sm leading-6 text-white/90">{text(item.message_text, "ไม่มี message_text")}</p>
        <details className="mt-2 rounded-xl border border-white/10 bg-black/15 px-3 py-2 text-[10px] text-slate-300/75"><summary className="cursor-pointer font-semibold text-cyan-100/80">เปิด source fields ก่อน Switch 1</summary><div className="mt-2 grid gap-2 sm:grid-cols-2"><span>CUSTOMER · {text(item.customer_message_text)}</span><span>PAGE · {text(item.page_message_text)}</span><span>FACEBOOK TRACKING · {text(item.facebook_tracking_message)}</span><span>DARKSIDE TRACKING · {text(item.drakside_tracking_message)}</span></div></details>
        <div className="mt-3 grid gap-2 text-[10px] text-slate-300/70 sm:grid-cols-2 lg:grid-cols-4"><span>ORDER · {text(item.order_number_display || item.order_number)}</span><span>TRACKING · {text(item.tracking_number)}</span><span>AREA · {text(item.area)}</span><span>BRANCH · {text(item.branch)}</span></div>
        <div className="mt-2 flex flex-wrap gap-2 text-[10px]"><span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">FACEBOOK TRACKING · {statusText(item.facebook_tracking_status)}</span><span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">DELIVERY · {statusText(item.delivery_status)}</span><span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">TELEGRAM · {statusText(item.telegram_status)}</span>{item.telegram_sent_at ? <span className="rounded-lg border border-white/10 bg-black/15 px-2 py-1">SENT AT · {timeLabel(item.telegram_sent_at)}</span> : null}</div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="max-w-full truncate font-mono text-[9px] text-slate-500">chat_link_key · {text(item.chat_link_key)}</span><Button type="button" size="sm" variant="outline" onClick={() => openChat(item.page_id, item.conversation_key)} disabled={!item.page_id || !item.conversation_key} className="h-8 border-cyan-300/20 bg-cyan-400/[.04] text-cyan-100"><MessageCircle className="mr-1.5 h-3.5 w-3.5" />เปิดแชทต้นทาง</Button></div>
      </article>)}
    </section>
  </div>;
}
