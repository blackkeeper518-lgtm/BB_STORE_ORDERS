// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// IMPORTS · รายการเครื่องมือของห้องออเดอร์
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import OrderEditWorkbench from "@/components/OrderEditWorkbench";
import { orderTimeSortKey, readCanonicalOrders } from "@/lib/canonical";
import { isCurrentBangkokBusinessDay } from "@/lib/business-day";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Check, CheckCircle2, Clock3, Database, Download, ExternalLink, Pencil, RefreshCw, Search, Send, ShoppingCart, WalletCards } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";

type CanonicalOrderRow = Record<string, any> & {
  upsert_key: string;
  order_time_display: string;
};

// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// FORMATTERS · ฟังก์ชันแปลงค่าก่อนนำไปแสดงบนการ์ด
// money       = ยอด COD
// directText  = ช่องว่างให้แสดงเป็นขีด
// numeric     = ใช้รวมยอดเงิน
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
function money(value: unknown) {
  if (value === null || value === undefined || String(value).trim() === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? `${amount.toLocaleString("th-TH")} บาท` : String(value);
}

function directText(value: unknown) {
  return value == null || value === "" ? "—" : String(value);
}

function numeric(value: unknown) {
  const amount = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(amount) ? amount : 0;
}

function isActiveFlag(value: unknown) {
  return ["true", "t", "1", "yes"].includes(String(value ?? "").trim().toLowerCase());
}

function quantityFromDisplay(value: unknown) {
  const match = String(value ?? "").replace(/,/g, "").match(/(?:^|[^\d])([\d]+(?:\.\d+)?)(?=\s*(?:คอค|คอต|คอตตอน|กล่อง|ชิ้น|ซอง|แพ็ค|แพ็ก|ขวด|ชุด)?\b)/i);
  return match ? Number(match[1]) : 0;
}

function buildOrderCopyText(order: CanonicalOrderRow) {
  const orderNumber = directText(order.order_number_display || order.order_number);
  const orderTimePretty = directText(order.order_time_display);
  const codForDisplay = numeric(order.cod_amount);
  const customer = directText(order.customer_name || order.facebook_name);
  const phone = directText(order.phone || order.extracted_phone);
  const finalAddress = directText(order.final_address_for_bill || order.address_display_packer);
  const productInfo = { best: directText(order.telegram_product_display || order.sku) };
  return [orderNumber, orderTimePretty, codForDisplay ? `${codForDisplay.toLocaleString("th-TH")} บาท` : "", customer, phone, finalAddress, productInfo.best].filter(Boolean).join("\n");
}

function csvCell(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
}

function exportOrdersCsv(rows: CanonicalOrderRow[]) {
  const columns = ["order_number", "order_time_display", "page_name", "customer_name", "phone", "final_address_for_bill", "telegram_product_display", "cod_amount", "delivery_status", "sent_at"];
  const csv = [columns, ...rows.map((row) => columns.map((column) => row[column]))].map((line) => line.map(csvCell).join(",")).join("\n");
  const blob = new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bb-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

// ⫘ BUSINESS DAY · “วันนี้” ของ BB ตัดรอบ 14:00 น. เวลาไทย
// แหล่งเวลาเดียว: order_time_display ซึ่งเป็นเวลาก้อนออเดอร์จาก n8n
function isToday(row: CanonicalOrderRow) {
  return isCurrentBangkokBusinessDay(row.order_time_display);
}

function isSent(row: CanonicalOrderRow) {
  const statuses = [row.delivery_status, row.telegram_status].map(value => String(value ?? "").trim().toUpperCase().replace(/^🔥\s*/, ""));
  return statuses.includes("SENT") || Boolean(String(row.sent_at ?? row.telegram_sent_at ?? "").trim());
}

function routeValue(row: Record<string, any>) {
  return String(row.express_send_route || "").trim();
}

function pairValue(row: Record<string, any>) {
  const route = String(row.pair_route || row.pairRoute || row.pair_status || "").trim();
  const size = Number(row.pair_group_size ?? row.pairGroupSize ?? 0);
  const position = String(row.pair_position || row.pairPosition || "").trim();
  if (/SINGLE/i.test(route) || size === 1) return `💔SINGLE · ใบเดียว`;
  if (/PAIRED/i.test(route) || size > 1) return `💞PAIRED · ${size > 1 ? `${size} ใบ` : "คู่"}${position ? ` · ใบที่ ${position}` : ""}`;
  return route || "คู่ไม่ระบุ";
}

function targetRoom(row: Record<string, any>) {
  return String(row.target_room || row.targetRoom || row.node2_target_room || "").trim();
}

// MAIN ROOM · โครงหลักของหน้า Order Control
// แหล่งข้อมูล: readCanonicalOrders() → 🌌MULTIVERSE_xXx_NEXUS (ROOM 01 UNION)
// ถ้าจะเปลี่ยนพื้นหลัง/ระยะห่าง/ขนาดหน้า ให้แก้ className ในส่วนนี้
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
export default function OrderControl() {
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") ?? "");
  const [querySearch, setQuerySearch] = useState(search);
  const [pageFilter, setPageFilter] = useState("ทั้งหมด");
  const [selectedKey, setSelectedKey] = useState("");
  const [clock, setClock] = useState(() => new Date());
  const [copied, setCopied] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState("");
  const [searchPanelOpen, setSearchPanelOpen] = useState(() => new URLSearchParams(window.location.search).get("universal") === "1");
  const [editOpen, setEditOpen] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuerySearch(search), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  const query = useQuery({
    queryKey: ["canonical-orders", querySearch],
    queryFn: () => readCanonicalOrders(querySearch),
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  // ⫘ ORDER SORT · ใช้ CENTRAL ORDER CLOCK เรียงล่าสุดไว้บนสุดเสมอ
  const rawOrders = useMemo(() => [...((query.data?.orders ?? []) as CanonicalOrderRow[])].sort((a, b) => orderTimeSortKey(b.order_time_display) - orderTimeSortKey(a.order_time_display)), [query.data?.orders]);
  const pageNames = useMemo(() => Array.from(new Set(rawOrders.map((row) => String(row.page_name ?? "").trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, "th")), [rawOrders]);
  const orders = useMemo(() => pageFilter === "ทั้งหมด" ? rawOrders : rawOrders.filter((row) => String(row.page_name ?? "").trim() === pageFilter), [pageFilter, rawOrders]);
  const selectedOrder = orders.find((row) => row.upsert_key === selectedKey) ?? orders[0] ?? null;
  const isRefreshing = search !== querySearch || query.isFetching;
  const todayOrders = orders.filter(isToday);
  const todayCod = todayOrders.reduce((sum, row) => sum + numeric(row.cod_amount), 0);
  const soldTodayQtyValues = todayOrders.map(row => quantityFromDisplay(row.qty_display_th));
  const soldTodayQty = soldTodayQtyValues.length ? soldTodayQtyValues.reduce((sum, value) => sum + value, 0) : null;

  useEffect(() => {
    const openSearch = () => setSearchPanelOpen(true);
    window.addEventListener("universal-search-open", openSearch);
    return () => window.removeEventListener("universal-search-open", openSearch);
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selectedOrder) {
      setSelectedKey("");
      return;
    }
    if (selectedKey !== selectedOrder.upsert_key && !orders.some((row) => row.upsert_key === selectedKey)) {
      setSelectedKey(selectedOrder.upsert_key);
    }
  }, [orders, selectedKey, selectedOrder]);

  async function copySelectedOrder() {
    if (!selectedOrder) return;
    await navigator.clipboard.writeText(buildOrderCopyText(selectedOrder));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="cosmic-stage order-control-room order-visual-scope min-h-full space-y-3 p-2 text-white sm:p-3 lg:p-4">
      <span className="cosmic-corner tl" /><span className="cosmic-corner br" />
      <header className="blackbox-hero cyber-glow relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-fuchsia-400/20 p-4 sm:p-5">
        <div className="hero-scanline" />
        <div className="relative z-10 max-w-3xl">
          <p className="orbit-kicker flex items-center gap-2 text-cyan-200/80"><Database className="h-3.5 w-3.5 text-cyan-300" /> ศูนย์ควบคุมออเดอร์จาก n8n ·</p>
          <h1 className="cyber-title mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">ORDER CONTROL <span className="text-cyan-300">✦</span> BB STORE</h1>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-300/75">เห็นต้นทาง สถานะ และเวลาจริงในจอเดียว</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="live-chip"><span className="live-dot" /> LIVE ORDER STREAM</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300/70">HERMES ARCHIVE · SECURE LINK</span>
          </div>
        </div>
        <div className="central-clock hero-clock relative z-10"><span className="central-clock-label">ORDER_TIME_DISPLAY · BANGKOK</span><strong>{clock.toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</strong><span className="central-clock-date">{clock.toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span><small>ศูนย์เวลาออเดอร์จาก n8n · ไม่ใช้เวลาระบบ</small></div>
      </header>

      {/* SEARCH / FILTERS · แผงลิ้นชักสไลด์เข้าจากด้านขวา */}
      <Sheet open={searchPanelOpen} onOpenChange={setSearchPanelOpen}>
        <SheetContent side="right" className="order-control-room flex w-[min(860px,100vw)] flex-col gap-0 overflow-hidden border-l border-cyan-300/25 bg-[#05070d] p-0 text-white shadow-[-18px_0_60px_rgba(34,211,238,.12)] sm:max-w-[860px]">
          <SheetHeader className="border-b border-cyan-300/15 bg-gradient-to-r from-violet-500/[.10] via-cyan-400/[.05] to-transparent pr-14">
            <SheetTitle className="text-left text-sm font-bold tracking-[.14em] text-cyan-100">UNIVERSAL SEARCH · ORDER CONTROL</SheetTitle>
            <SheetDescription className="text-left text-xs leading-5 text-slate-300/70">ค้นด้วยเบอร์โทร ชื่อลูกค้า หรือเลขออเดอร์ใน ROOM 01</SheetDescription>
          </SheetHeader>
          <section className="order-search-drawer min-h-0 flex-1 overflow-y-auto rounded-none border-0">
          <div className="order-search-head p-3 sm:p-4">
              <div className="order-search-topline mb-3 flex flex-wrap items-center gap-2">
                <label htmlFor="order-universal-search" className="order-search-label flex min-w-0 flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em]">
                  <span className="order-search-label-icon"><Search className="h-3.5 w-3.5" /></span>
                  <span>ค้นหาออเดอร์</span>
                  <span className="order-search-phone-badge">Order data เท่านั้น</span>
                </label>
              </div>
            <div className="order-search-input-shell">
              <Search aria-hidden="true" className="order-search-input-icon h-4 w-4" />
              <Input id="order-universal-search" value={search} onChange={(event) => { setSearch(event.target.value); if (event.target.value.trim()) setSearchPanelOpen(true); }} placeholder="เบอร์โทรศัพท์ · ชื่อลูกค้า · เลขออเดอร์ · SKU" className="order-search-input h-12 w-full rounded-xl border text-sm text-white placeholder:text-slate-500" />
            </div>
            <p className="order-search-helper mt-2 text-[10px] leading-4">ค้นข้อมูลจาก ROOM 01 · ออเดอร์ใน HERMES เป็นชุดสดที่ n8n คัดมาแล้ว</p>
          </div>
          {searchPanelOpen ? <div id="order-search-filters" className="grid grid-rows-[1fr] border-t border-cyan-300/15 transition-all duration-300">
            <div className="min-h-0 p-3 sm:p-4">
              <div className="order-filter-bar mb-3 rounded-2xl border border-cyan-300/15 bg-black/25 p-3">
                <div className="order-filter-fields flex flex-wrap items-end gap-2">
                  <label className="filter-field filter-field-page"><span>เพจ</span><select value={pageFilter} onChange={(event) => setPageFilter(event.target.value)}><option value="ทั้งหมด">ทุกเพจ</option>{pageNames.map((page) => <option key={page} value={page}>{page}</option>)}</select></label>
                </div>
                <div className="order-filter-actions mt-3 flex flex-wrap justify-end gap-2 border-t border-white/[0.06] pt-3">
                  <Button type="button" variant="outline" onClick={() => { void query.refetch(); }} disabled={isRefreshing} className="order-refresh-action"><RefreshCw className={`mr-2 h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />{isRefreshing ? "กำลังอัปเดต" : "อัปเดตข้อมูล"}</Button>
                  <Button type="button" variant="outline" onClick={() => exportOrdersCsv(orders)} className="border-cyan-300/30 bg-cyan-400/5 text-cyan-100 hover:bg-cyan-400/15"><Download className="mr-2 h-4 w-4" />เอ็กซ์พอร์ต {orders.length} รายการ</Button>
                  <Button type="button" variant="outline" onClick={() => { setSearch(""); setPageFilter("ทั้งหมด"); }} className="border-violet-300/25 bg-violet-400/5 text-violet-100 hover:bg-violet-400/15">ล้างตัวเลือก</Button>
                </div>
              </div>
              <div className="order-search-result-summary mb-3 flex flex-col justify-between gap-2 rounded-xl border border-cyan-300/10 bg-black/20 px-3 py-2 sm:flex-row sm:items-center">
                <span className="text-[10px] text-slate-400">{query.isFetching ? "กำลังค้นออเดอร์…" : `ออเดอร์ที่ตรง ${orders.length} รายการ`}</span>
                <span className="text-[10px] text-cyan-100/65">ค้นเฉพาะ ROOM 01 · Order</span>
              </div>
              {!search.trim() ? <p className="order-search-empty mb-3 rounded-xl border border-violet-300/10 bg-violet-400/[0.025] p-3 text-center text-[11px] text-slate-400">ค้นด้วยเบอร์โทร ชื่อลูกค้า เลขออเดอร์ หรือ SKU จากข้อมูล Order เท่านั้น</p> : null}
              <div className="mt-3 grid gap-3">
                <article className="order-dna-card rounded-2xl border border-fuchsia-300/25 bg-fuchsia-400/[.035] p-3">
                  <div className="flex items-center justify-between gap-2"><h3 className="text-[10px] font-bold uppercase tracking-[.18em] text-fuchsia-100">01 · ORDER CONTROL · HERMES</h3><span className="rounded-full border border-fuchsia-300/25 px-2 py-1 text-[9px] text-fuchsia-100/70">{orders.length} รายการ</span></div>
                  <div className="mt-2 space-y-2">{orders.slice(0, 12).map((row) => <div key={row.upsert_key} className="rounded-xl border border-white/10 bg-black/20 p-2 text-[10px]"><div className="flex justify-between gap-2"><b className="font-mono text-cyan-100">{directText(row.order_number)}</b><span className="text-violet-200/60">{directText(row.order_time_display)}</span></div><p className="mt-1 text-white">{directText(row.customer_name)} · {directText(row.phone)}</p><p className="mt-1 text-amber-100/80">{money(row.cod_amount)} · {directText(row.page_name)}</p></div>)}</div>
                  {orders.length > 12 ? <p className="mt-2 text-[9px] text-slate-500">แสดง 12 รายการล่าสุด · รายการที่เหลือดูได้ที่ Order Control</p> : null}
                </article>
              </div>
            </div>
          </div> : null}
      </section>

        </SheetContent>
      </Sheet>

      <div className="room-context-bar rounded-xl" aria-label="บริบทของ ROOM 01 · ORDER">
        <strong className="room-context-label">ROOM 01 · ORDER</strong>
        <div className="room-context-marquee" aria-label="หน้าที่ของ ROOM 01 · ORDER">
          <span>ศูนย์ควบคุมออเดอร์จาก n8n · เห็นต้นทาง สถานะ และเวลาจริงในจอเดียว · HERMES ARCHIVE // COD VERIFIED // PRODUCT MAP ONLINE · </span>
        </div>
        <Link href="/system-manual#room-01" className="room-context-guide" aria-label="เปิดคู่มือ ROOM 01 · ORDER">
          <Database className="h-3.5 w-3.5" /> คู่มือห้องนี้ <ExternalLink className="h-3 w-3 opacity-70" />
        </Link>
      </div>

      {/* ⫘ SUMMARY CARDS · การ์ดสรุปยอดด้านบน: แก้สี/ขนาดที่ component Metric ด้านล่าง */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={CalendarDays} label="ออเดอร์วันนี้" value={todayOrders.length} suffix="รายการ · รอบ 14:00" tone="violet" />
        <Metric icon={ShoppingCart} label="ขายไปแล้ววันนี้" value={soldTodayQty ?? "—"} suffix={soldTodayQty == null ? "ยังไม่มี source" : "คอต · qty_display_th"} tone="fuchsia" />
        <Metric icon={WalletCards} label="ยอด COD วันนี้" value={money(todayCod)} suffix="รอบ 14:00" tone="amber" />
        <Metric icon={CheckCircle2} label="ออเดอร์ที่ส่งแล้ว" value={orders.filter(isSent).length} suffix="delivery_status / sent_at" tone="green" />
      </section>

      <section className="order-safety-radar flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3" aria-live="polite">
        <div className="order-safety-radar-grid" aria-hidden="true" />
        <div className="order-safety-radar-marquee" aria-hidden="true"><span>DΛRKSIDE SYSTEM · ORDER SIGNAL · LIVE TRACE · </span><span>DΛRKSIDE SYSTEM · ORDER SIGNAL · LIVE TRACE · </span></div>
        <div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-emerald-200">ORDER SAFETY RADAR</p><p className="mt-1 text-sm text-slate-100">เว็บอ่านข้อมูลจาก n8n อย่างเดียว · ยังไม่คำนวณ warning ในหน้าเว็บ</p></div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-[10px] font-semibold text-slate-300">READ ONLY · SOURCE CONTROLLED</span>
      </section>

      {query.error ? <Card className="border-pink-400/30 bg-pink-950/20 shadow-[0_0_24px_rgba(255,70,190,0.1)]"><CardContent className="p-5 text-sm text-pink-200">อ่านข้อมูลไม่สำเร็จ: {query.error instanceof Error ? query.error.message : String(query.error)}</CardContent></Card> : null}

      {/* ⫘ WORKBENCH · ซ้ายรายการออเดอร์ / ขวารายละเอียดออเดอร์ */}
      <div className="grid gap-4 xl:grid-cols-[minmax(390px,0.96fr)_minmax(0,1.04fr)]">
        <Card className="order-list-panel overflow-hidden border-violet-300/15 bg-[#08070e]/95 shadow-[0_0_24px_rgba(111,83,180,0.07)]">
          <CardHeader className="border-b border-violet-300/15 bg-violet-500/[0.04]"><CardTitle className="flex items-center justify-between text-base text-violet-100"><span><span className="mr-2 text-emerald-300">✦</span>รายการออเดอร์</span><span className="rounded-full border border-emerald-300/25 bg-emerald-400/10 px-2 py-0.5 text-xs font-mono font-normal text-emerald-200">{orders.length} SIGNALS</span></CardTitle></CardHeader>
          {/* รายการการ์ดซ้าย: ลด/เพิ่มความสูงที่ max-h และระยะห่างที่ p-3 */}
          <CardContent className="max-h-[72vh] space-y-2 overflow-auto p-3">
            {query.isLoading ? <p className="p-8 text-center text-sm text-slate-500">กำลังอ่านข้อมูลจาก Supabase…</p> : null}
            {!query.isLoading && !query.error && orders.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">ไม่พบข้อมูล</p> : null}
            {/* การ์ด 1 ใบ · คอลัมน์ที่ใช้: order_number, customer_name, phone, page_name, order_time_display, telegram_product_display, delivery_status, sent_at */}
            {orders.map((row, index) => { return <button key={row.upsert_key} type="button" onClick={() => setSelectedKey(row.upsert_key)} className={`order-list-card ${index === 0 ? "order-list-card-latest" : ""} w-full rounded-2xl border p-3 text-left transition ${selectedOrder?.upsert_key === row.upsert_key ? "order-list-card-selected border-cyan-300/40" : "border-white/5 bg-black/15 hover:border-cyan-300/30 hover:bg-cyan-400/[0.04]"}`}>
              <div className="flex items-center justify-between gap-2"><span className="font-mono text-sm font-semibold text-cyan-200">{directText(row.order_number)}</span>{isSent(row) ? <span className="rounded-full border border-orange-300/30 bg-orange-400/10 px-2 py-0.5 text-[10px] font-semibold text-orange-200">🔥SENT</span> : <span className="rounded-full border border-cyan-300/20 px-2 py-0.5 text-[10px] text-cyan-200">รอส่ง</span>}</div>
              <div className="mt-2 text-xs"><span className="font-semibold text-white">{directText(row.customer_name)}</span><span role="button" tabIndex={0} title="กดเพื่อคัดลอกเบอร์โทร" aria-label={`คัดลอกเบอร์โทร ${directText(row.phone)}`} onClick={(event) => { event.stopPropagation(); const phone = String(row.phone ?? "").trim(); if (!phone) return; void navigator.clipboard.writeText(phone).then(() => { setCopiedPhone(row.upsert_key); window.setTimeout(() => setCopiedPhone((current) => current === row.upsert_key ? "" : current), 1400); }); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.stopPropagation(); const phone = String(row.phone ?? "").trim(); if (phone) void navigator.clipboard.writeText(phone).then(() => { setCopiedPhone(row.upsert_key); window.setTimeout(() => setCopiedPhone((current) => current === row.upsert_key ? "" : current), 1400); }); } }} className="ml-3 inline-flex cursor-copy items-center gap-1 rounded-md border border-emerald-300/25 bg-emerald-400/[0.06] px-1.5 py-0.5 font-mono text-emerald-200/90 transition hover:border-cyan-200/60 hover:bg-cyan-400/15 hover:text-cyan-100 focus:outline-none focus:ring-1 focus:ring-cyan-200/70">{copiedPhone === row.upsert_key ? "คัดลอกแล้ว" : directText(row.phone)}</span></div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-violet-200/70"><span>🍊 {directText(row.page_name)} · {directText(row.order_number)}</span><span>{row.order_time_display}</span></div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[9px] font-semibold"><span className="rounded-full border border-fuchsia-300/25 bg-fuchsia-400/[.06] px-2 py-0.5 text-fuchsia-100">ROUTE · {routeValue(row) || "ไม่ระบุ"}</span><span className="rounded-full border border-violet-300/20 bg-violet-400/[.05] px-2 py-0.5 text-violet-100">{pairValue(row)}</span>{targetRoom(row) ? <span className="rounded-full border border-slate-300/15 px-2 py-0.5 text-slate-300">TARGET · {targetRoom(row)}</span> : null}</div>
              <div className="mt-1 text-sm font-semibold text-amber-100">{money(row.cod_amount)}</div>
              <div className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-200/85">{directText(row.final_address_for_bill || row.address_display_packer)}</div>
              <div className="order-card-copy-preview mt-1 line-clamp-1 whitespace-pre-line text-[11px] leading-4 text-emerald-100/80">📦 {directText(row.telegram_product_display || row.sku)}</div>
            </button>; })}
          </CardContent>
        </Card>

        <Card className="order-detail-card border-cyan-300/15 bg-[#08070e]/95 shadow-[0_0_24px_rgba(88,225,255,0.045)]">
          {/* DETAIL CARD · แก้หัวการ์ดตรง CardHeader / ขนาดเนื้อหาตรง CardContent */}
          <CardHeader className="order-detail-head border-b border-cyan-300/15"><CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base text-cyan-100"><span><span className="mr-2 text-cyan-300">◈</span>ออเดอร์ที่เลือก <span className="ml-2 text-[10px] font-mono font-normal uppercase tracking-[0.18em] text-cyan-200/60">ORDER DECK · LIVE</span></span><span className="rounded-full border border-emerald-300/25 bg-emerald-400/[0.06] px-2 py-1 text-[9px] font-mono tracking-wider text-emerald-200">AUTO VIEW · READ ONLY</span></CardTitle></CardHeader>
          <CardContent className="space-y-5 p-5">
            {!selectedOrder ? <p className="py-12 text-center text-sm text-slate-500">เลือกออเดอร์เพื่อดูข้อมูล</p> : <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="font-mono text-base font-semibold text-emerald-200">{directText(selectedOrder.order_number)}</p><p className="mt-1 text-xs text-slate-400">{directText(selectedOrder.customer_name)} · {directText(selectedOrder.phone)} · 📢 {directText(selectedOrder.page_name)}</p><div className="mt-2 flex flex-wrap gap-1.5 text-[9px] font-semibold"><span className="rounded-full border border-fuchsia-300/25 px-2 py-0.5 text-fuchsia-100">ROUTE · {routeValue(selectedOrder) || "ไม่ระบุ"}</span><span className="rounded-full border border-violet-300/20 px-2 py-0.5 text-violet-100">{pairValue(selectedOrder)}</span>{targetRoom(selectedOrder) ? <span className="rounded-full border border-slate-300/15 px-2 py-0.5 text-slate-300">TARGET · {targetRoom(selectedOrder)}</span> : null}</div></div>
                <div className="flex items-center gap-2">{isSent(selectedOrder) && <span className="rounded-full border border-orange-300/30 bg-orange-400/10 px-3 py-1 text-xs font-semibold text-orange-200">🔥SENT</span>}<span className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/30 bg-cyan-400/5 px-2 py-1 text-[11px] text-cyan-100"><Clock3 className="h-3.5 w-3.5" />{selectedOrder.order_time_display}</span></div>
              </div>
              <section className="rounded-2xl border border-emerald-300/25 bg-emerald-950/10 p-3 sm:p-4" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xs font-bold uppercase tracking-[.18em] text-emerald-100">ข้อมูลต้นทาง · READ ONLY</h3><span className="text-[9px] text-slate-400">สถานะอ่านตรงจากแถวหลัก</span></div>
                <p className="mt-2 text-xs text-emerald-100/75">หน้านี้ไม่ตรวจที่อยู่ ไม่ตีความ identity และไม่ตัดสิน warning เอง · ผลตรวจจาก n8n จะอ่านจาก field ที่กำหนดภายหลัง</p>
              </section>

              {/* SUMMARY + SOURCE · สรุปตรวจเร็วแยกจากก้อนออเดอร์แท้ */}
              <div className="grid min-w-0 gap-3 2xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
                <section className="order-summary-well min-w-0 rounded-2xl border border-cyan-300/20 bg-cyan-400/[0.025] p-3 sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-200">01 / VERIFIED SUMMARY</h3><span className="text-[9px] font-mono text-slate-500">ข้อมูลสำหรับตรวจเร็ว</span></div>
                  <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-1">
                    <Info label="ยอด COD" value={money(selectedOrder.cod_amount)} />
                    <Info label="สินค้าสำหรับจัด" value={selectedOrder.telegram_product_display} />
                    <Info label="ที่อยู่จากข้อมูลกลาง" value={selectedOrder.final_address_for_bill} />
                  </div>
                </section>
                <section className="order-original-well min-w-0 rounded-2xl border border-pink-300/35 bg-pink-500/[0.04] p-3 sm:p-4 shadow-[inset_0_0_28px_rgba(255,54,206,0.10)]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-pink-50">02 / ก้อนออเดอร์แท้</h3><span className="rounded-full border border-pink-300/30 bg-pink-400/[0.08] px-2 py-0.5 text-[9px] font-mono text-pink-100">SOURCE · selectedOrder.original</span></div>
                  <pre className="data-pair-panel max-h-[26rem] min-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-pink-300/30 bg-[#080611]/75 p-3 text-xs leading-5 text-pink-50 sm:p-4">{directText(selectedOrder.original) || "ไม่พบก้อนออเดอร์ต้นทางในรายการนี้"}</pre>
                  <p className="mt-2 text-[9px] leading-4 text-slate-500">ข้อมูลดิบจากแถวออเดอร์ · แยกจากสรุปเพื่อเทียบต้นทาง · อ่านอย่างเดียว</p>
                </section>
              </div>
              {(isActiveFlag(selectedOrder.risk_header_override_active) && selectedOrder.risk_header_override || selectedOrder.telegram_message_web || selectedOrder.telegram_change_alert_web || selectedOrder.customer_change_summary || selectedOrder.stock_notice) ? <section className="space-y-3 rounded-2xl border border-amber-300/20 bg-amber-400/[0.025] p-3 sm:p-4" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-100">03 / N8N OUTPUT · READ ONLY</h3><span className="text-[9px] text-slate-400">อ่านตรงจากฟิวด์ที่ n8n ทำเสร็จแล้ว</span></div>
                {isActiveFlag(selectedOrder.risk_header_override_active) && selectedOrder.risk_header_override ? <div><p className="mb-1 text-[10px] font-semibold text-red-200">RISK DESTINATION ALERT</p><pre className="max-h-[16rem] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-red-300/30 bg-red-950/20 p-3 text-xs leading-5 text-red-50">{String(selectedOrder.risk_header_override)}</pre></div> : null}
                {selectedOrder.telegram_message_web ? <div><p className="mb-1 text-[10px] font-semibold text-cyan-200">บิลสำหรับหน้าเว็บ</p><pre className="max-h-[24rem] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-cyan-300/20 bg-black/25 p-3 text-xs leading-5 text-slate-100">{String(selectedOrder.telegram_message_web)}</pre></div> : null}
                {selectedOrder.telegram_change_alert_web ? <div><p className="mb-1 text-[10px] font-semibold text-fuchsia-200">แจ้งรายการเปลี่ยน</p><pre className="max-h-[20rem] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-fuchsia-300/20 bg-black/25 p-3 text-xs leading-5 text-slate-100">{String(selectedOrder.telegram_change_alert_web)}</pre></div> : null}
                {selectedOrder.customer_change_summary ? <Info label="สรุปการเปลี่ยนแบบย่อ" value={selectedOrder.customer_change_summary} /> : null}
                {selectedOrder.stock_notice ? <Info label="แจ้งสต๊อกจาก Product Master · อ่านอย่างเดียว" value={selectedOrder.stock_notice} /> : null}
              </section> : null}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => void copySelectedOrder()} className="border-emerald-300/30 bg-emerald-400/5 text-emerald-100 hover:bg-emerald-400/15">{copied ? <Check className="mr-2 h-4 w-4" /> : <Download className="mr-2 h-4 w-4" />} {copied ? "คัดลอกแล้ว" : "คัดลอกข้อมูลออเดอร์"}</Button>
                <Link href={`/order-history?search=${encodeURIComponent(selectedOrder.upsert_key)}`}><Button variant="outline" className="border-cyan-300/25 bg-cyan-400/5 text-cyan-100"><ExternalLink className="mr-2 h-4 w-4" />ประวัติ</Button></Link>
                <Link href={`/telegram-delivery?search=${encodeURIComponent(selectedOrder.upsert_key)}&room=${isSent(selectedOrder) ? "sent" : "queue"}`}><Button variant="outline" className="border-fuchsia-300/25 bg-fuchsia-400/5 text-fuchsia-100"><Send className="mr-2 h-4 w-4" />เปิดสถานะ Telegram</Button></Link>
                <Button type="button" variant="outline" onClick={() => setEditOpen(true)} className="border-pink-300/25 bg-pink-400/5 text-pink-100"><Pencil className="mr-2 h-4 w-4" />EDIT TARGET · แก้ไขออเดอร์</Button>
              </div>
            </>}
          </CardContent>
        </Card>
      </div>
      {editOpen && selectedOrder ? <OrderEditWorkbench row={selectedOrder} onClose={() => setEditOpen(false)} onSaved={() => { void query.refetch(); setEditOpen(false); }} /> : null}
    </div>
  );
}

// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// SMALL COMPONENTS · การ์ดช่องข้อมูลและการ์ดตัวเลข
// Info: กล่องข้อมูล 1 ช่อง · แก้หน้าตาที่ className บรรทัดนี้
// Metric: การ์ดสรุปด้านบน · เปลี่ยน tone ได้เป็น pink/violet/cyan/green
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
function Info({ label, value }: { label: string; value: unknown }) {
  return <div className="rounded-xl border border-white/5 bg-black/15 p-3"><p className="text-[10px] uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-200">{directText(value)}</p></div>;
}

function Metric({ icon: Icon, label, value, suffix, tone }: { icon: typeof ShoppingCart; label: string; value: string | number; suffix?: string; tone: "pink" | "violet" | "cyan" | "green" | "fuchsia" | "amber" | "sky" | "rose" }) {
  return <div className={`signal-metric signal-${tone}`}><div className="flex h-full items-start justify-between gap-3"><div className="min-w-0"><p className="min-h-7 text-[10px] font-semibold leading-4 tracking-[0.08em] text-slate-300/70">{label}</p><p className="mt-2 break-words text-xl font-semibold leading-tight tracking-tight text-white">{value} {suffix ? <span className="text-[10px] font-normal text-slate-300/60">{suffix}</span> : null}</p></div><span className="metric-icon metric-icon-depth shrink-0"><Icon /></span></div></div>;
}
