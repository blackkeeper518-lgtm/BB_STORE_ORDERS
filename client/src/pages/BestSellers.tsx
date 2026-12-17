import { Button } from "@/components/ui/button";
import { readBestSellers, type BestSellerPeriod, type BestSellerProduct } from "@/lib/canonical";
import { ArrowLeft, ChevronLeft, ChevronRight, Crown, RefreshCw, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";

const PAGE_SIZE = 5;
const PERIODS: Array<{ key: BestSellerPeriod; label: string; detail: string }> = [
  { key: "today", label: "วันนี้", detail: "รอบธุรกิจ 14:00–13:59 · เวลาไทย" },
  { key: "week", label: "สัปดาห์", detail: "7 วันธุรกิจล่าสุด · เวลาไทย" },
  { key: "month", label: "เดือน", detail: "ตั้งแต่วันที่ 1 ถึงปัจจุบัน · เวลาไทย" },
];

function number(value: number) {
  return Number(value || 0).toLocaleString("th-TH");
}

function BestSellerCard({ item }: { item: BestSellerProduct }) {
  const winner = item.rank === 1;
  return (
    <article className={`relative flex min-h-[126px] items-center gap-4 overflow-hidden rounded-2xl border p-4 transition ${winner ? "border-amber-300/40 bg-gradient-to-r from-amber-500/[0.13] via-[#17120c] to-[#100d15] shadow-[0_0_30px_rgba(251,191,36,.08)]" : "border-white/[0.08] bg-[#100d15] hover:border-orange-300/20"}`}>
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border font-mono text-lg font-bold ${winner ? "border-amber-300/40 bg-amber-300/10 text-amber-200" : "border-cyan-200/15 bg-cyan-300/[0.06] text-cyan-100"}`}>
        {winner ? <Crown className="h-5 w-5" /> : `#${item.rank}`}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-xl" aria-hidden="true">{item.emoji || "📦"}</span>
          <h2 className="truncate text-base font-semibold text-white sm:text-lg">{item.display_for_packer || item.th_name || item.sku}</h2>
        </div>
        <p className="mt-1 truncate font-mono text-[10px] tracking-[.12em] text-white/40">{item.sku}</p>
        <p className="mt-2 text-[11px] text-white/50">{number(item.order_count)} ออเดอร์ที่ตัดสต๊อกสำเร็จ</p>
      </div>
      <div className="shrink-0 text-right">
        <p className={`font-mono text-2xl font-bold leading-none sm:text-3xl ${winner ? "text-amber-200" : "text-emerald-200"}`}>{number(item.total_quantity)}</p>
        <p className="mt-1 text-[10px] uppercase tracking-[.18em] text-white/40">คอต</p>
      </div>
    </article>
  );
}

export default function BestSellers() {
  const [, setLocation] = useLocation();
  const [period, setPeriod] = useState<BestSellerPeriod>("today");
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ["stock-best-sellers", period],
    queryFn: () => readBestSellers(period),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const rows = query.data ?? [];
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const activePage = Math.min(page, pageCount - 1);
  const visibleRows = useMemo(() => rows.slice(activePage * PAGE_SIZE, (activePage + 1) * PAGE_SIZE), [rows, activePage]);
  const activePeriod = PERIODS.find(item => item.key === period)!;
  const topFifteenQuantity = rows.reduce((sum, item) => sum + Number(item.total_quantity || 0), 0);
  const startRank = rows.length ? activePage * PAGE_SIZE + 1 : 0;
  const endRank = Math.min((activePage + 1) * PAGE_SIZE, rows.length);
  const updatedAt = query.dataUpdatedAt ? new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(query.dataUpdatedAt) : "—";

  useEffect(() => { setPage(0); }, [period]);
  useEffect(() => {
    if (pageCount <= 1) return;
    const timer = window.setInterval(() => setPage(current => (current + 1) % pageCount), 10_000);
    return () => window.clearInterval(timer);
  }, [activePage, pageCount, period]);

  const changePage = (nextPage: number) => setPage((nextPage + pageCount) % pageCount);
  const changePeriod = (nextPeriod: BestSellerPeriod) => {
    setPage(0);
    setPeriod(nextPeriod);
  };

  return (
    <div className="mx-auto min-h-full max-w-6xl space-y-5 bg-[#09070d] p-1 text-white sm:p-2">
      <header className="overflow-hidden rounded-3xl border border-orange-400/20 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,.13),transparent_42%),linear-gradient(135deg,#100c18,#0b1014)] p-5 shadow-2xl shadow-orange-950/15 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.26em] text-amber-200/80"><TrendingUp className="h-4 w-4" /> BB STORE · SALES RADAR</div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">สินค้าขายดี</h1>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-orange-100/55 sm:text-sm">อันดับจากรายการตัดสต๊อกสำเร็จ · หักรายการคืนและบิลที่อยู่ระหว่างตรวจออกแล้ว</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" onClick={() => setLocation("/mobile-inbox")} className="h-9 border-white/10 bg-white/[0.03] text-xs text-white/75 hover:bg-white/[0.08]"><ArrowLeft className="mr-2 h-4 w-4" />หน้าแชท</Button>
            <Button variant="outline" onClick={() => void query.refetch()} disabled={query.isFetching} className="h-9 border-orange-300/20 bg-orange-300/[0.05] text-xs text-orange-100 hover:bg-orange-300/10"><RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />รีเฟรช</Button>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-amber-300/15 bg-black/20 p-3"><p className="font-mono text-2xl font-bold text-amber-100">{number(topFifteenQuantity)}</p><p className="mt-1 text-[10px] uppercase tracking-[.15em] text-amber-100/45">รวมคอตของ Top 15</p></div>
          <div className="rounded-2xl border border-emerald-300/10 bg-black/20 p-3"><p className="font-mono text-2xl font-bold text-emerald-100">{rows.length}<span className="ml-2 text-sm font-medium text-emerald-100/50">/ 15</span></p><p className="mt-1 text-[10px] uppercase tracking-[.15em] text-emerald-100/45">สินค้าที่ติดอันดับ</p></div>
          <div className="rounded-2xl border border-cyan-300/10 bg-black/20 p-3"><p className="font-mono text-2xl font-bold text-cyan-100">{updatedAt}</p><p className="mt-1 text-[10px] uppercase tracking-[.15em] text-cyan-100/45">อ่านข้อมูลล่าสุด · อัปเดตทุก 30 วิ</p></div>
        </div>
      </header>

      <section className="rounded-3xl border border-white/[0.07] bg-[#0c0a11] p-3 sm:p-5" aria-label="เลือกช่วงเวลาสินค้าขายดี">
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.06] bg-black/25 p-1.5">
          {PERIODS.map(item => <button key={item.key} type="button" aria-pressed={period === item.key} onClick={() => changePeriod(item.key)} className={`min-h-12 rounded-xl px-2 text-sm font-semibold transition ${period === item.key ? "border border-amber-200/30 bg-amber-300/10 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,.08)]" : "text-white/45 hover:bg-white/[0.04] hover:text-white/80"}`}>{item.label}</button>)}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm font-semibold text-white">{activePeriod.label} · {activePeriod.detail}</p><p className="mt-1 text-[11px] text-white/40">แสดง Top 15 · สลับชุดละ 5 อันดับทุก 10 วินาที</p></div>
          {rows.length ? <div className="rounded-full border border-emerald-300/15 bg-emerald-300/[0.05] px-3 py-1.5 font-mono text-[11px] text-emerald-100/80">อันดับ {startRank}–{endRank} / {rows.length}</div> : null}
        </div>

        <div className="mt-4 space-y-2.5" aria-live="polite">
          {query.isLoading ? Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-[126px] animate-pulse rounded-2xl border border-white/[0.05] bg-white/[0.025]" />) : null}
          {query.isError ? <div className="rounded-2xl border border-rose-300/20 bg-rose-400/[0.05] p-4 text-sm text-rose-100"><strong>อ่านอันดับสินค้าไม่สำเร็จ</strong><p className="mt-2 break-words text-xs leading-5 text-rose-100/70">{query.error instanceof Error ? query.error.message : "ตรวจการเชื่อมต่อ Supabase และวิวสินค้าขายดี"}</p><Button variant="outline" onClick={() => void query.refetch()} className="mt-3 h-8 border-rose-200/20 text-xs text-rose-100">ลองอีกครั้ง</Button></div> : null}
          {!query.isLoading && !query.isError && rows.length === 0 ? <div className="rounded-2xl border border-white/[0.07] bg-black/20 px-4 py-12 text-center"><TrendingUp className="mx-auto h-8 w-8 text-white/25" /><p className="mt-3 text-sm text-white/65">ยังไม่มีรายการตัดสต๊อกสำเร็จในช่วงนี้</p><p className="mt-1 text-xs text-white/35">เมื่อมีออเดอร์ใหม่ อันดับสินค้าจะอัปเดตให้อัตโนมัติ</p></div> : null}
          {!query.isError ? visibleRows.map(item => <BestSellerCard key={`${item.sku}-${item.rank}`} item={item} />) : null}
        </div>

        {rows.length > PAGE_SIZE ? <nav className="mt-4 flex flex-wrap items-center justify-center gap-2" aria-label="เปลี่ยนชุดอันดับสินค้า">
          <button type="button" aria-label="อันดับก่อนหน้า" onClick={() => changePage(activePage - 1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.08]"><ChevronLeft className="h-5 w-5" /></button>
          {Array.from({ length: pageCount }, (_, index) => <button key={index} type="button" aria-current={activePage === index ? "page" : undefined} aria-label={`ชุดอันดับ ${index + 1}`} onClick={() => changePage(index)} className={`h-10 min-w-10 rounded-xl border px-3 font-mono text-sm ${activePage === index ? "border-amber-200/35 bg-amber-300/10 text-amber-100" : "border-white/10 bg-white/[0.03] text-white/50 hover:text-white"}`}>{index + 1}</button>)}
          <button type="button" aria-label="อันดับถัดไป" onClick={() => changePage(activePage + 1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-white/70 hover:bg-white/[0.08]"><ChevronRight className="h-5 w-5" /></button>
        </nav> : null}
      </section>
      <p className="pb-2 text-center text-[10px] text-white/25">ข้อมูลอ้างอิงจาก stock_auto_deduction_state · READ ONLY · Bangkok time</p>
    </div>
  );
}
