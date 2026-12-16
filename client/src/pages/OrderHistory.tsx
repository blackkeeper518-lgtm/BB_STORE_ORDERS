import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Room1Header } from "@/components/Room1Header";
import { TelegramSentRangeCard, getCurrentBangkokBusinessRange, type DateTimeRange } from "@/components/TelegramSentRangeCard";
import { buildGenesisStockPreview } from "@/lib/genesis-stock-preview";
import { orderDisplayTimestamp } from "@/lib/business-day";
import { classifyStockAvailability } from "@/lib/stock-availability";
import { readGenesisStockPreviewHistory, readStockAutoDeductionStates, readStockProducts, type StockAutoDeductionState, type StockProduct } from "@/lib/canonical";
import { AlertTriangle, Boxes, CheckCheck, RefreshCw, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function isSent(row: Record<string, unknown>): boolean {
  return text(row.telegram_status)
    .toUpperCase()
    .replace(/[🔥\s]/gu, "") === "SENT";
}

function bangkokWallClockMs(date: string, time: string, seconds = 0): number {
  return Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
    Number(time.slice(0, 2)),
    Number(time.slice(3, 5)),
    seconds,
  );
}

function stateKey(sourceTable: unknown, key: unknown): string {
  return `${text(sourceTable)}|${text(key)}`;
}

function statusForRow(
  preview: ReturnType<typeof buildGenesisStockPreview>,
  product: StockProduct | undefined,
  state: StockAutoDeductionState | undefined,
  migrationReady: boolean,
): { label: string; className: string; detail?: string } {
  if (state?.status === "DEDUCTED") {
    if (state.reason) return { label: "หักรายการเดิม · บิลล่าสุดต้องตรวจ", className: "border-rose-300/25 bg-rose-400/10 text-rose-100", detail: state.reason };
    return { label: "หักแล้วอัตโนมัติ", className: "border-emerald-300/25 bg-emerald-400/10 text-emerald-100", detail: state.reason || undefined };
  }
  if (state?.status === "RESTORED") {
    return { label: "คืนยอดให้บิลแก้แล้ว", className: "border-cyan-300/25 bg-cyan-400/10 text-cyan-100", detail: state.reason || undefined };
  }
  if (state?.status === "REVIEW" || preview.status === "REVIEW") {
    return { label: "ไม่หัก · ข้อมูลต้องตรวจ", className: "border-rose-300/25 bg-rose-400/10 text-rose-100", detail: state?.reason || preview.reason };
  }
  if (!product) {
    return { label: "SKU ไม่อยู่ใน product_master", className: "border-rose-300/25 bg-rose-400/10 text-rose-100", detail: `ไม่พบ ${preview.sku} ใน master_sku` };
  }
  if (!migrationReady) {
    return { label: "รอติดตั้ง SQL trigger", className: "border-amber-300/25 bg-amber-400/10 text-amber-100" };
  }
  return { label: "ไม่พบ movement · ตรวจบิลเก่า/trigger", className: "border-amber-300/25 bg-amber-400/10 text-amber-100", detail: "migration ไม่ backfill บิล SENT ที่มีอยู่ก่อนติดตั้ง; ถ้าเป็นบิลใหม่ให้ตรวจ trigger" };
}

export default function OrderHistory() {
  const [range, setRange] = useState<DateTimeRange>(getCurrentBangkokBusinessRange);
  const [search, setSearch] = useState("");
  const historyQuery = useQuery({
    queryKey: ["stock-auto-order-sources"],
    queryFn: readGenesisStockPreviewHistory,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const productsQuery = useQuery({
    queryKey: ["canonical-stock"],
    queryFn: readStockProducts,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });
  const deductionQuery = useQuery({
    queryKey: ["stock-auto-deduction-state"],
    queryFn: readStockAutoDeductionStates,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const fromMs = bangkokWallClockMs(range.fromDate, range.fromTime);
  const toMs = bangkokWallClockMs(range.toDate, range.toTime, 59);
  const productsBySku = useMemo(() => {
    const result = new Map<string, StockProduct>();
    for (const product of productsQuery.data ?? []) result.set(product.sku.trim().toUpperCase(), product);
    return result;
  }, [productsQuery.data]);
  const stateByKey = useMemo(() => {
    const result = new Map<string, StockAutoDeductionState>();
    for (const state of deductionQuery.data?.states ?? []) result.set(stateKey(state.source_table, state.upsert_key), state);
    return result;
  }, [deductionQuery.data?.states]);

  const sentRows = useMemo(() => (historyQuery.data?.orders ?? [])
    .filter((raw: Record<string, unknown>) => isSent(raw))
    .map((raw: Record<string, unknown>, index: number) => {
      const preview = buildGenesisStockPreview(raw);
      const timestamp = orderDisplayTimestamp(raw.order_time_display);
      const product = preview.sku ? productsBySku.get(preview.sku.toUpperCase()) : undefined;
      const state = stateByKey.get(stateKey(raw.source_table, raw.upsert_key));
      return { raw, preview, product, state, timestamp, index };
    })
    .filter((row) => row.timestamp !== null && row.timestamp >= fromMs && row.timestamp <= toMs),
  [fromMs, historyQuery.data?.orders, productsBySku, stateByKey, toMs]);

  const needle = search.trim().toLocaleLowerCase("th-TH");
  const visibleRows = useMemo(() => sentRows.filter(({ raw, preview, product, state }) => !needle || [
    preview.order, preview.sku, preview.product, preview.quantityFields, preview.qtyDisplayTh,
    preview.changeSummary, raw.customer_name, raw.facebook_name, product?.thName, product?.label,
    raw.source_table, state?.status, state?.reason,
  ].some((value) => text(value).toLocaleLowerCase("th-TH").includes(needle))), [needle, sentRows]);

  const deductedCount = sentRows.filter(({ state }) => state?.status === "DEDUCTED").length;
  const reviewCount = sentRows.filter(({ preview, product, state }) => state?.status === "REVIEW" || (state?.status === "DEDUCTED" && Boolean(state.reason)) || preview.status === "REVIEW" || (!product && preview.status !== "ARCHIVE_ONLY")).length;
  const restoredCount = sentRows.filter(({ state }) => state?.status === "RESTORED").length;
  const migrationReady = deductionQuery.data?.migrationReady === true;
  const refresh = () => void Promise.all([historyQuery.refetch(), productsQuery.refetch(), deductionQuery.refetch()]);

  return <div className="cosmic-stage order-control-room order-visual-scope st-runtime-room order-history-runtime-room min-h-full w-full space-y-3 bg-transparent p-2 text-white sm:p-3 lg:p-4">
    <Room1Header
      room="ROOM 01 · AUTO STOCK"
      kicker="ROOM 01 · TELEGRAM SENT → STOCK ·"
      title={<><Boxes className="mr-2 inline h-7 w-7 text-cyan-300" />ตัดสต๊อกอัตโนมัติจากบิลส่งแล้ว</>}
      subtitle="ยืนยันจาก Telegram SENT · อ่านบิลทั้ง HERMES และ SINGULARITY · ใช้ SKU และ qty_display_th ตามต้นทาง"
      statusLabel={migrationReady ? "AUTO DEDUCTION · DB TRIGGER" : "TRIGGER SQL · WAITING SETUP"}
      metaLabel="SENT · SKU · qty_display_th"
      contextText="ระบบหักอัตโนมัติเมื่อส่งเข้ากลุ่มแพ็กสำเร็จ · ไม่ต้องกดตัด · ปรับช่วงวัน–เวลาได้ · "
      guideHref="/system-manual#room-01"
      actions={<Button variant="outline" onClick={refresh} disabled={historyQuery.isFetching || productsQuery.isFetching || deductionQuery.isFetching} className="border-cyan-300/25 bg-cyan-400/10 text-cyan-100 hover:bg-cyan-400/20"><RefreshCw className={`mr-2 h-4 w-4 ${historyQuery.isFetching || productsQuery.isFetching || deductionQuery.isFetching ? "animate-spin" : ""}`} />รีเฟรช</Button>}
      toolbar={<div className="flex items-center gap-2 rounded-2xl border border-cyan-300/20 bg-black/20 px-3"><Search className="h-4 w-4 shrink-0 text-cyan-200/70" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาเลขบิล / SKU / สินค้า" className="border-0 bg-transparent text-white placeholder:text-violet-100/35 focus-visible:ring-0" /></div>}
      kpis={historyQuery.data && productsQuery.data ? [
        { label: "บิล SENT ในช่วงเวลา", value: sentRows.length.toLocaleString("th-TH"), suffix: "ยืนยันจากกลุ่มแพ็ก", tone: "cyan" },
        { label: "หักสต๊อกอัตโนมัติแล้ว", value: deductedCount.toLocaleString("th-TH"), suffix: "movement บันทึกแล้ว", tone: "green" },
        { label: "บิลต้องตรวจ · movement มีสถานะค้าง", value: reviewCount.toLocaleString("th-TH"), suffix: "SKU / qty_display_th / stock / บิลแก้", tone: "amber" },
        { label: "คืนยอดจากบิลแก้", value: restoredCount.toLocaleString("th-TH"), suffix: "คืนบิลก่อนแล้วหักใบใหม่", tone: "violet" },
      ] : undefined}
      kpiExtras={historyQuery.data ? <TelegramSentRangeCard value={range} onApply={setRange} total={sentRows.length} isFetching={historyQuery.isFetching} /> : undefined}
    />

    <Card className={`rounded-2xl ${migrationReady ? "border-emerald-300/25 bg-emerald-400/[0.06]" : "border-amber-300/25 bg-amber-400/[0.06]"}`}>
      <CardContent className={`flex items-start gap-3 p-4 text-sm ${migrationReady ? "text-emerald-50/90" : "text-amber-50/90"}`}>
        {migrationReady ? <CheckCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-200" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-200" />}
        <div>
          <p className="font-semibold">{migrationReady ? "ระบบหักอัตโนมัติพร้อมทำงาน" : "ยังไม่เริ่มหักจริง · รอ SQL trigger/ledger"}</p>
          <p className="mt-1 text-xs leading-5 opacity-75">{migrationReady
            ? "Trigger ทำงานกับ 🗝️HERMES_ARCHIVE และ 🌀SINGULARITY_xXx_EXCHANGE เมื่อ telegram_status เป็น SENT เท่านั้น · SKU อ่านจากคอลัมน์ sku เทียบ product_master.master_sku · จำนวนใช้ qty_display_th เพียงฟิลด์เดียว · บิลแก้จะคืน movement เดิมก่อนหักรายการใหม่เมื่อจับคู่ต้นฉบับได้ชัดเจน · บิลเก่าก่อนติดตั้งไม่มี backfill"
            : "หน้านี้ยังอ่านอย่างเดียวเพราะยังไม่มีตาราง stock_auto_deduction_state ใน Supabase · หักจริงจะเริ่มหลังคุณรันไฟล์ SQL migration ที่เตรียมไว้ · บิล SENT ก่อนติดตั้งจะไม่ backfill · ไม่มีปุ่มให้พนักงานกดตัด · SQL และข้อมูลจริงยังไม่ได้ถูกเปลี่ยน"}</p>
        </div>
      </CardContent>
    </Card>

    {historyQuery.isError ? <Card className="rounded-2xl border-rose-400/30 bg-rose-950/20"><CardContent className="p-4 text-sm text-rose-100"><p className="font-semibold">อ่านบิล HERMES / SINGULARITY ไม่สำเร็จ</p><p className="mt-1 break-words text-xs text-rose-100/70">{historyQuery.error instanceof Error ? historyQuery.error.message : "ตรวจ ORDER Supabase และคอลัมน์จริงของสองโต๊ะ"}</p></CardContent></Card> : null}
    {productsQuery.isError ? <Card className="rounded-2xl border-rose-400/30 bg-rose-950/20"><CardContent className="p-4 text-sm text-rose-100"><p className="font-semibold">อ่านคลังสินค้าไม่สำเร็จ</p><p className="mt-1 break-words text-xs text-rose-100/70">{productsQuery.error instanceof Error ? productsQuery.error.message : "ตรวจ ORDER Supabase และ 🛒product_master"}</p></CardContent></Card> : null}
    {deductionQuery.isError ? <Card className="rounded-2xl border-rose-400/30 bg-rose-950/20"><CardContent className="p-4 text-sm text-rose-100"><p className="font-semibold">อ่านสถานะ movement ไม่สำเร็จ</p><p className="mt-1 break-words text-xs text-rose-100/70">{deductionQuery.error instanceof Error ? deductionQuery.error.message : "ตรวจตาราง stock_auto_deduction_state"}</p></CardContent></Card> : null}

    <Card className="genesis-sent-card relative overflow-hidden rounded-3xl border-violet-300/15 bg-[#0b0a1b]/95 shadow-[0_0_18px_rgba(34,211,238,.07)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-300/10 bg-gradient-to-r from-violet-500/[0.08] to-cyan-400/[0.04] px-4 py-3">
        <div><h2 className="text-base font-semibold text-violet-50">ผลตัดสต๊อกอัตโนมัติ · บิล Telegram SENT</h2><p className="mt-1 text-[10px] text-cyan-100/45">{range.fromDate} {range.fromTime} → {range.toDate} {range.toTime} · อ้างอิง order_time_display · HERMES + SINGULARITY</p></div>
        <Badge className="border-orange-300/25 bg-orange-400/10 text-orange-200">🔥 TELEGRAM SENT</Badge>
      </div>
      <CardContent className="space-y-2 p-3">
        {historyQuery.isLoading || productsQuery.isLoading || deductionQuery.isLoading ? <p className="p-8 text-center text-sm text-cyan-100/55">กำลังอ่านบิลส่งและสถานะสต๊อก…</p> : null}
        {!historyQuery.isLoading && !historyQuery.isError && !productsQuery.isLoading && !productsQuery.isError && visibleRows.length === 0 ? <p className="p-8 text-center text-sm text-violet-100/55">ไม่พบ SENT ในช่วงวันที่และเวลานี้</p> : null}
        {visibleRows.map(({ raw, preview, product, state, index }) => {
          const status = statusForRow(preview, product, state, migrationReady);
          const availability = product ? classifyStockAvailability(product.stockStatus, product.stockQty, product.adminAvailability) : null;
          const origin = text(raw.source_table).replaceAll("_", " ");
          return <article key={`${preview.sourceTable}-${preview.key}-${index}`} className="rounded-2xl border border-violet-200/10 bg-black/20 p-3 transition-colors hover:border-cyan-300/25 hover:bg-cyan-300/[.035]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><p className="font-mono text-sm font-semibold text-cyan-100">{preview.order}</p><p className="mt-1 text-[10px] text-violet-100/45">{preview.time || "ไม่ระบุเวลา"} · {origin} · key: {preview.key}</p></div>
              <Badge className={status.className}>{status.label}</Badge>
            </div>
            <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div><p className="text-[10px] text-violet-100/40">SKU จากบิล · master_sku</p><p className="mt-1 break-words font-mono text-cyan-100">{preview.sku || "ยังไม่พบ SKU"}</p></div>
              <div><p className="text-[10px] text-violet-100/40">สินค้าใน product_master</p><p className="mt-1 break-words text-white">{product?.thName || product?.label || preview.product || "ไม่พบชื่อสินค้า"}</p></div>
              <div><p className="text-[10px] text-violet-100/40">จำนวน · qty_display_th เท่านั้น</p><p className="mt-1 break-words text-amber-100">{preview.quantity == null ? "อ่านจำนวนไม่ได้" : `${preview.quantity.toLocaleString("th-TH")} คอต`}</p><p className="mt-1 break-words text-violet-100/55">{preview.qtyDisplayTh || "qty_display_th ว่าง"}</p></div>
              <div><p className="text-[10px] text-violet-100/40">สต๊อกปัจจุบัน · คอต</p><p className="mt-1 text-white">{product ? product.stockQty.toLocaleString("th-TH") : "—"}{availability ? <span className={`ml-2 ${availability === "in" ? "text-emerald-200" : availability === "out" ? "text-rose-200" : "text-amber-100"}`}>{availability === "in" ? "มีของ" : availability === "out" ? "หมด" : "ยังไม่กำหนด"}</span> : null}</p></div>
            </div>
            {preview.changeSummary || preview.productPrevious || preview.quantityPrevious ? <div className="mt-3 rounded-xl border border-fuchsia-300/10 bg-fuchsia-400/[.035] p-2 text-[11px] text-fuchsia-100/70"><p className="flex items-center gap-1 font-semibold"><RotateCcw className="h-3.5 w-3.5" />ประวัติแก้ไข · เชื่อม movement</p>{preview.productPrevious ? <p className="mt-1">สินค้าก่อน: {preview.productPrevious} → ปัจจุบัน: {preview.productCurrent || "ไม่ระบุ"}</p> : null}{preview.quantityPrevious ? <p className="mt-1">จำนวนก่อนแก้ (ข้อมูล audit): {preview.quantityPrevious}</p> : null}{preview.changeSummary ? <p className="mt-1 whitespace-pre-wrap">{preview.changeSummary}</p> : null}</div> : null}
            <div className="mt-3 flex items-start gap-2 border-t border-white/[.06] pt-2 text-[11px] text-violet-100/55"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-200/70" /><p>{status.detail || state?.reason || preview.reason}</p></div>
          </article>;
        })}
      </CardContent>
    </Card>
  </div>;
}
