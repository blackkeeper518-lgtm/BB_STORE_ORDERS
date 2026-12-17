import { Button } from "@/components/ui/button";
import { readBestSellers, readStockProducts, type BestSellerPeriod, type BestSellerProduct } from "@/lib/canonical";
import { attachBestSellerStock, type BestSellerWithStock } from "@/lib/bestseller-stock";
import { RefreshCw, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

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
  const thaiName = stock?.thName?.trim() || item.th_name?.trim() || item.sku;
  const productTitle = displayTitle(item, stock?.thName);
  const soldQuantity = Number(item.total_quantity || 0);
  const orderCount = Number(item.order_count || 0);

  return (
    <article className="bestseller-stock-card mobile-stock-card" data-rank={item.rank}>
      <div className="bestseller-stock-card-main">
        <span className="bestseller-stock-rank">#{item.rank}</span>
        <div className="bestseller-stock-copy">
          <div className="bestseller-stock-title-row">
            <strong title={productTitle}>{productTitle}</strong>
            <span className="mobile-stock-status is-sold" title="จำนวนขายจริงจาก stock_best_sellers_live">ขายแล้ว {number(soldQuantity)} คอต</span>
          </div>
          <small>{thaiName} · {number(orderCount)} ออเดอร์</small>
        </div>
      </div>
    </article>
  );
}

export default function BestSellers() {
  const [period, setPeriod] = useState<BestSellerPeriod>("today");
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
  const visibleRows = useMemo(() => rowsWithStock.slice(0, 15), [rowsWithStock]);
  const activePeriod = PERIODS.find(item => item.key === period)!;
  const topFifteenSoldQuantity = rows.reduce((sum, item) => sum + Number(item.total_quantity || 0), 0);
  const updatedAt = query.dataUpdatedAt ? new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(query.dataUpdatedAt) : "—";

  const changePeriod = (nextPeriod: BestSellerPeriod) => {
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
              <div><p>{activePeriod.label} · {activePeriod.detail}</p><span>แสดงสินค้าขายดี Top 15 ในหน้าเดียว · อัปเดตทุก 30 วินาที</span></div>
            {rowsWithStock.length ? <div className="bestseller-range">อันดับ 1–{Math.min(15, rowsWithStock.length)} / {rowsWithStock.length}</div> : null}
          </div>

          <div className="bestseller-stock-list" aria-live="polite">
            {query.isLoading ? Array.from({ length: 5 }).map((_, index) => <div key={index} className="bestseller-skeleton" />) : null}
            {query.isError ? <div className="bestseller-message is-error"><strong>อ่านอันดับสินค้าไม่สำเร็จ</strong><p>{query.error instanceof Error ? query.error.message : "ตรวจการเชื่อมต่อ Supabase และวิวสินค้าขายดี"}</p><Button variant="outline" onClick={() => void query.refetch()} className="bestseller-retry">ลองอีกครั้ง</Button></div> : null}
            {!query.isLoading && !query.isError && rows.length === 0 ? <div className="bestseller-message is-empty"><TrendingUp className="mx-auto h-8 w-8" /><p>ยังไม่มีรายการตัดสต๊อกสำเร็จในช่วงนี้</p><span>เมื่อมีออเดอร์ใหม่ อันดับสินค้าจะอัปเดตให้อัตโนมัติ</span></div> : null}
            {!query.isError ? visibleRows.map(item => <BestSellerCard key={`${item.sku}-${item.rank}`} item={item} />) : null}
          </div>
          {stockQuery.isError ? <p className="bestseller-stock-warning">อ่านชื่อไทยจาก Product Master ไม่สำเร็จ แต่ยอดขายยังอ่านจากวิวสินค้าขายดีได้ตามปกติ</p> : null}

        </section>
        <p className="bestseller-footnote">อันดับและจำนวนขายจริงจาก stock_best_sellers_live · Product Master ใช้ประกอบชื่อสินค้า · READ ONLY · Bangkok time</p>
      </div>
    </main>
  );
}
