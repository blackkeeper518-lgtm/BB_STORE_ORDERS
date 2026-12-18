import MobileAppShell from "@/components/MobileAppShell";
import { readBestSellers, readStockProducts, type BestSellerPeriod, type BestSellerProduct } from "@/lib/canonical";
import { attachBestSellerStock, type BestSellerWithStock } from "@/lib/bestseller-stock";
import { RefreshCw, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import "@/styles/mobile-best-sellers.css";

const PERIODS: Array<{ key: BestSellerPeriod; label: string; detail: string }> = [
  { key: "today", label: "วันนี้", detail: "รอบธุรกิจ 14:00–13:59 · เวลาไทย" },
  { key: "week", label: "สัปดาห์", detail: "7 วันธุรกิจล่าสุด · เวลาไทย" },
  { key: "month", label: "เดือน", detail: "ตั้งแต่วันที่ 1 ถึงปัจจุบัน · เวลาไทย" },
];

function number(value: number) { return Number(value || 0).toLocaleString("th-TH"); }

function titleOf(item: BestSellerProduct, fallback?: string) {
  let value = item.display_for_packer?.trim() || item.sku;
  const thaiName = item.th_name?.trim() || fallback?.trim();
  if (thaiName) for (const suffix of [`(${thaiName})`, `（${thaiName}）`]) if (value.endsWith(suffix)) value = value.slice(0, -suffix.length).trim();
  return value || item.sku;
}

function MobileBestSellerCard({ item }: { item: BestSellerWithStock }) {
  const thaiName = item.stockProduct?.thName?.trim() || item.th_name?.trim() || item.sku;
  return <article className="mobile-best-seller-card" data-rank={item.rank}>
    <span className="mobile-best-seller-rank">#{item.rank}</span>
    <span className="mobile-best-seller-copy"><strong title={titleOf(item, item.stockProduct?.thName)}>{titleOf(item, item.stockProduct?.thName)}</strong><small>{thaiName} · {number(Number(item.order_count || 0))} ออเดอร์</small></span>
    <span className="mobile-best-seller-sold">ขายแล้ว {number(Number(item.total_quantity || 0))} คอต</span>
  </article>;
}

export default function MobileBestSellers() {
  const [period, setPeriod] = useState<BestSellerPeriod>("today");
  const activePeriod = PERIODS.find(item => item.key === period)!;
  const query = useQuery({ queryKey: ["mobile-best-sellers", period], queryFn: () => readBestSellers(period), refetchInterval: 30_000, refetchOnWindowFocus: true, refetchOnReconnect: true });
  const stockQuery = useQuery({ queryKey: ["mobile-best-sellers-stock"], queryFn: readStockProducts, refetchInterval: 10_000, refetchOnWindowFocus: true, refetchOnReconnect: true });
  const rows = query.data ?? [];
  const rowsWithStock = useMemo(() => attachBestSellerStock(rows, stockQuery.data ?? []), [rows, stockQuery.data]);
  const totalSold = rows.reduce((sum, item) => sum + Number(item.total_quantity || 0), 0);
  const updatedAt = query.dataUpdatedAt ? new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(query.dataUpdatedAt) : "—";

  return <MobileAppShell title="สินค้าขายดี · BEST SELLERS">
    <main className="mobile-best-sellers-page">
      <header className="mobile-best-sellers-hero">
        <div className="mobile-best-sellers-title"><TrendingUp /><div><small>ROOM 2 · SALES RADAR</small><h1>สินค้าขายดี</h1></div></div>
        <button type="button" className="mobile-best-sellers-refresh" onClick={() => { void query.refetch(); void stockQuery.refetch(); }} disabled={query.isFetching || stockQuery.isFetching} aria-label="รีเฟรชอันดับสินค้าขายดี"><RefreshCw className={query.isFetching || stockQuery.isFetching ? "animate-spin" : ""} /></button>
        <p>ยอดขายจริงจากรายการตัดสต๊อกสำเร็จ · ไม่ใช่จำนวนคงเหลือ</p>
        <div className="mobile-best-sellers-stats"><div><strong>{number(totalSold)}</strong><small>ขายแล้ว Top 15 · คอต</small></div><div><strong>{rowsWithStock.length}<em>/15</em></strong><small>สินค้าติดอันดับ</small></div><div><strong>{updatedAt}</strong><small>อัปเดตทุก 30 วิ</small></div></div>
      </header>

      <section className="mobile-best-sellers-panel" aria-label="อันดับสินค้าขายดี">
        <div className="mobile-best-sellers-tabs">{PERIODS.map(item => <button key={item.key} type="button" className={period === item.key ? "is-active" : ""} onClick={() => setPeriod(item.key)}>{item.label}</button>)}</div>
        <div className="mobile-best-sellers-summary"><div><strong>{activePeriod.label} · {activePeriod.detail}</strong><small>แสดง Top 15 ทั้งหมดในหน้านี้ · อันดับคำนวณใหม่ทุกครั้งที่ข้อมูลเปลี่ยน</small></div><b>อันดับ 1–{Math.min(15, rowsWithStock.length)} / {rowsWithStock.length || 15}</b></div>
        {query.isLoading ? <div className="mobile-best-sellers-loading">กำลังอ่านอันดับสินค้าขายดี…</div> : null}
        {query.isError ? <div className="mobile-best-sellers-error">อ่านอันดับไม่สำเร็จ · ตรวจวิว `stock_best_sellers_live` และลองใหม่</div> : null}
        {!query.isLoading && !query.isError && !rows.length ? <div className="mobile-best-sellers-empty">ยังไม่มีรายการขายในช่วงนี้</div> : null}
        {!query.isError ? <div className="mobile-best-sellers-list">{rowsWithStock.slice(0, 15).map(item => <MobileBestSellerCard key={`${item.sku}-${item.rank}`} item={item} />)}</div> : null}
      </section>
    </main>
  </MobileAppShell>;
}
