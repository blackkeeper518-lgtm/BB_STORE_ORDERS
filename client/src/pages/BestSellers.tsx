import { Button } from "@/components/ui/button";
import { readBestSellers, readStockProducts, type BestSellerPeriod, type BestSellerProduct } from "@/lib/canonical";
import { attachBestSellerStock, type BestSellerWithStock } from "@/lib/bestseller-stock";
import { classifyStockAvailability } from "@/lib/stock-availability";
import { ChevronLeft, ChevronRight, RefreshCw, TrendingUp } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

const PAGE_SIZE = 5;
const PERIODS: Array<{ key: BestSellerPeriod; label: string; detail: string }> = [
  { key: "today", label: "วันนี้", detail: "รอบธุรกิจ 14:00–13:59 · เวลาไทย" },
  { key: "week", label: "สัปดาห์", detail: "7 วันธุรกิจล่าสุด · เวลาไทย" },
  { key: "month", label: "เดือน", detail: "ตั้งแต่วันที่ 1 ถึงปัจจุบัน · เวลาไทย" },
];

function number(value: number) {
  return Number(value || 0).toLocaleString("th-TH");
}

function displayTitle(item: BestSellerProduct, fallbackThaiName?: string) {
  let value = item.display_for_packer?.trim() || item.sku;
  const thaiName = item.th_name?.trim() || fallbackThaiName?.trim();
  if (thaiName) {
    for (const suffix of [`(${thaiName})`, `（${thaiName}）`]) {
      if (value.endsWith(suffix)) {
        value = value.slice(0, -suffix.length).trim();
        break;
      }
    }
  }
  return value || item.sku;
}

function BestSellerCard({ item }: { item: BestSellerWithStock }) {
  const stock = item.stockProduct;
  const stockState = stock
    ? classifyStockAvailability(stock.stockStatus, stock.stockQty, stock.adminAvailability)
    : "unknown";
  const stockLabel = stock ? `${number(stock.stockQty)} คอต` : "ไม่พบสต๊อก";
  const thaiName = stock?.thName?.trim() || item.th_name?.trim() || item.sku;
  const productTitle = displayTitle(item, stock?.thName);

  return (
    <article className="bestseller-stock-card mobile-stock-card" data-rank={item.rank}>
      <div className="bestseller-stock-card-main">
        <span className="bestseller-stock-rank">#{item.rank}</span>
        <div className="bestseller-stock-copy">
          <div className="bestseller-stock-title-row">
            <strong title={productTitle}>{productTitle}</strong>
            <span className={`mobile-stock-status is-${stockState}`} title="จำนวนคงเหลือจริงจาก Product Master">{stockLabel}</span>
          </div>
          <small>{thaiName}</small>
        </div>
      </div>
    </article>
  );
}

export default function BestSellers() {
  const [period, setPeriod] = useState<BestSellerPeriod>("today");
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ["stock-best-sellers", period],
    queryFn: () => readBestSellers(period),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const stockQuery = useQuery({
    queryKey: ["canonical-stock"],
    queryFn: readStockProducts,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  const rows = query.data ?? [];
  const rowsWithStock = useMemo(() => attachBestSellerStock(rows, stockQuery.data ?? []), [rows, stockQuery.data]);
  const pageCount = Math.max(1, Math.ceil(rowsWithStock.length / PAGE_SIZE));
  const activePage = Math.min(page, pageCount - 1);
  const visibleRows = useMemo(() => rowsWithStock.slice(activePage * PAGE_SIZE, (activePage + 1) * PAGE_SIZE), [rowsWithStock, activePage]);
  const activePeriod = PERIODS.find(item => item.key === period)!;
  const topFifteenSoldQuantity = rows.reduce((sum, item) => sum + Number(item.total_quantity || 0), 0);
  const startRank = rowsWithStock.length ? activePage * PAGE_SIZE + 1 : 0;
  const endRank = Math.min((activePage + 1) * PAGE_SIZE, rowsWithStock.length);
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
    <main className="best-sellers-app min-h-[100dvh] px-3 py-4 sm:px-5 sm:py-6">
      <div className="bestseller-content mx-auto max-w-xl">
        <header className="bestseller-header">
          <div className="bestseller-heading-row">
            <div className="bestseller-heading-copy">
              <div className="bestseller-kicker"><TrendingUp className="h-4 w-4" /> BB STORE · SALES RADAR</div>
              <h1>สินค้าขายดี</h1>
              <p>อันดับจากรายการตัดสต๊อกสำเร็จ · หักรายการคืนและบิลที่อยู่ระหว่างตรวจออกแล้ว</p>
            </div>
            <Button variant="outline" onClick={() => { void query.refetch(); void stockQuery.refetch(); }} disabled={query.isFetching || stockQuery.isFetching} className="bestseller-refresh">
              <RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching || stockQuery.isFetching ? "animate-spin" : ""}`} />รีเฟรช
            </Button>
          </div>
          <div className="bestseller-stats">
            <div className="bestseller-stat" data-accent="primary"><p>{number(topFifteenSoldQuantity)}</p><span>ยอดขายรวม Top 15 · คอต</span></div>
            <div className="bestseller-stat" data-accent="accent"><p>{rowsWithStock.length}<small> / 15</small></p><span>สินค้าที่ติดอันดับ</span></div>
            <div className="bestseller-stat" data-accent="primary"><p>{updatedAt}</p><span>อัปเดตอันดับทุก 30 วิ</span></div>
          </div>
        </header>

        <section className="bestseller-panel" aria-label="เลือกช่วงเวลาสินค้าขายดี">
          <div className="bestseller-period-tabs">
            {PERIODS.map(item => <button key={item.key} type="button" aria-pressed={period === item.key} onClick={() => changePeriod(item.key)} className={period === item.key ? "is-active" : ""}>{item.label}</button>)}
          </div>
          <div className="bestseller-period-summary">
            <div><p>{activePeriod.label} · {activePeriod.detail}</p><span>แสดง Top 15 · สลับชุดละ 5 อันดับทุก 10 วินาที</span></div>
            {rowsWithStock.length ? <div className="bestseller-range">อันดับ {startRank}–{endRank} / {rowsWithStock.length}</div> : null}
          </div>

          <div className="bestseller-stock-list" aria-live="polite">
            {query.isLoading ? Array.from({ length: 5 }).map((_, index) => <div key={index} className="bestseller-skeleton" />) : null}
            {query.isError ? <div className="bestseller-message is-error"><strong>อ่านอันดับสินค้าไม่สำเร็จ</strong><p>{query.error instanceof Error ? query.error.message : "ตรวจการเชื่อมต่อ Supabase และวิวสินค้าขายดี"}</p><Button variant="outline" onClick={() => void query.refetch()} className="bestseller-retry">ลองอีกครั้ง</Button></div> : null}
            {!query.isLoading && !query.isError && rows.length === 0 ? <div className="bestseller-message is-empty"><TrendingUp className="mx-auto h-8 w-8" /><p>ยังไม่มีรายการตัดสต๊อกสำเร็จในช่วงนี้</p><span>เมื่อมีออเดอร์ใหม่ อันดับสินค้าจะอัปเดตให้อัตโนมัติ</span></div> : null}
            {!query.isError ? visibleRows.map(item => <BestSellerCard key={`${item.sku}-${item.rank}`} item={item} />) : null}
          </div>
          {stockQuery.isError ? <p className="bestseller-stock-warning">อ่านจำนวนคงเหลือจาก Product Master ไม่สำเร็จ จึงยังแสดงชื่อสินค้าได้แต่ไม่มียอดสต๊อก</p> : null}

          {rowsWithStock.length > PAGE_SIZE ? <nav className="bestseller-pagination" aria-label="เปลี่ยนชุดอันดับสินค้า">
            <button type="button" aria-label="อันดับก่อนหน้า" onClick={() => changePage(activePage - 1)}><ChevronLeft className="h-5 w-5" /></button>
            {Array.from({ length: pageCount }, (_, index) => <button key={index} type="button" aria-current={activePage === index ? "page" : undefined} aria-label={`ชุดอันดับ ${index + 1}`} onClick={() => changePage(index)} className={activePage === index ? "is-active" : ""}>{index + 1}</button>)}
            <button type="button" aria-label="อันดับถัดไป" onClick={() => changePage(activePage + 1)}><ChevronRight className="h-5 w-5" /></button>
          </nav> : null}
        </section>
        <p className="bestseller-footnote">ข้อมูลอันดับจาก stock_auto_deduction_state · จำนวนคงเหลือจาก Product Master · READ ONLY · Bangkok time</p>
      </div>
    </main>
  );
}
