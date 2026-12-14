import { Button } from "@/components/ui/button";
import { readParcelMappingQueue } from "@/lib/canonical";
import { trpc } from "@/lib/trpc";
import { useQuery } from "@tanstack/react-query";
import { Archive, ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "wouter";

const PAGE_SIZE = 300;
type SentHistoryRow = Record<string, unknown>;

function text(row: SentHistoryRow, ...keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value).trim()) return String(value).trim();
  }
  return "—";
}

function preview(row: SentHistoryRow) {
  return text(row, "facebook_tracking_message", "drakside_tracking_message", "page_latest_message");
}

export default function ParcelSentHistory() {
  const [page, setPage] = useState(0);
  const offset = page * PAGE_SIZE;
  const serverQuery = trpc.parcels.mappingQueue.useQuery(
    { status: "sent", limit: PAGE_SIZE, offset },
    { retry: false, staleTime: 30_000 },
  );
  const browserQuery = useQuery({
    queryKey: ["room3-dead-history-browser-fallback", offset],
    queryFn: () => readParcelMappingQueue("sent", PAGE_SIZE, offset),
    enabled: serverQuery.isError,
    retry: false,
    staleTime: 30_000,
  });
  const rows = (serverQuery.data ?? browserQuery.data ?? []) as SentHistoryRow[];
  const error = browserQuery.error ?? serverQuery.error;
  const loading = serverQuery.isLoading || (serverQuery.isError && browserQuery.isLoading);
  const firstRecord = rows.length ? offset + 1 : 0;
  const lastRecord = offset + rows.length;
  const hasNextPage = rows.length === PAGE_SIZE;

  async function refresh() {
    const result = await serverQuery.refetch();
    if (result.isError) await browserQuery.refetch();
  }

  return (
    <div className="cosmic-stage order-control-room st-runtime-room min-h-full space-y-4 p-2 text-white sm:p-4 lg:p-6">
      <header className="rounded-3xl border border-fuchsia-300/20 bg-[radial-gradient(ellipse_at_top_left,rgba(217,70,239,.13),transparent_45%),linear-gradient(135deg,#0b0b1b,#101525)] p-5 shadow-[0_18px_50px_rgba(2,6,23,.45)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[.2em] text-fuchsia-200/70">ROOM 03 · DEAD ARCHIVE</p>
            <h1 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">ประวัติส่งเลขพัสดุแล้ว</h1>
            <p className="mt-2 max-w-3xl text-xs leading-5 text-white/55">
              อ่านรายการจาก <code>📓DEAD_xXx_NOTE</code> โดยตรง เรียงรายการใหม่ก่อน และแบ่งอ่านหน้าละ {PAGE_SIZE} รายการ
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/parcel-mapping">
              <Button variant="outline" className="border-cyan-200/25 bg-cyan-300/[.04] text-cyan-100 hover:bg-cyan-300/10">
                <ArrowLeft className="mr-2 h-4 w-4" />กลับห้องแมปเลข
              </Button>
            </Link>
            <Button onClick={() => void refresh()} variant="outline" className="border-fuchsia-200/25 bg-fuchsia-300/[.04] text-fuchsia-100 hover:bg-fuchsia-300/10">
              <RefreshCw className={`mr-2 h-4 w-4 ${serverQuery.isFetching || browserQuery.isFetching ? "animate-spin" : ""}`} />รีเฟรช
            </Button>
          </div>
        </div>
      </header>

      <section className="overflow-hidden rounded-3xl border border-fuchsia-200/15 bg-[#0b0d18]/95 shadow-[0_16px_44px_rgba(2,6,23,.4)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-5">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-fuchsia-50"><Archive className="h-4 w-4 text-fuchsia-300" />รายการจาก DEAD</h2>
            <p className="mt-1 text-xs text-white/45">{loading ? "กำลังอ่านประวัติ…" : `หน้า ${page + 1} · แสดง ${firstRecord}–${lastRecord} รายการ`}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0 || loading} onClick={() => setPage(current => Math.max(0, current - 1))} className="border-white/15 text-white/80">
              <ArrowLeft className="mr-1 h-4 w-4" />ก่อนหน้า
            </Button>
            <Button variant="outline" size="sm" disabled={!hasNextPage || loading} onClick={() => setPage(current => current + 1)} className="border-white/15 text-white/80">
              ถัดไป<ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>

        {loading ? <p className="p-10 text-center text-sm text-fuchsia-100/55">กำลังอ่านประวัติส่งแล้วจาก DEAD…</p> : null}
        {!loading && error ? <p className="p-10 text-center text-sm text-rose-200">อ่านประวัติไม่สำเร็จ: {error instanceof Error ? error.message : String(error)}</p> : null}
        {!loading && !error && !rows.length ? <p className="p-10 text-center text-sm text-white/45">ไม่พบรายการในหน้านี้</p> : null}

        <div className="divide-y divide-white/[.07]">
          {rows.map((row, index) => {
            const key = text(row, "upsert_key", "tracking_number", "order_number") || `${offset + index}`;
            return (
              <article key={`${key}-${offset + index}`} className="grid gap-3 px-4 py-4 transition hover:bg-fuchsia-300/[.035] sm:px-5 lg:grid-cols-[1.1fr_1fr_1.1fr] lg:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-cyan-100">{text(row, "tracking_number")}</span>
                    <span className="rounded-full border border-fuchsia-300/20 bg-fuchsia-300/[.08] px-2 py-0.5 text-[10px] text-fuchsia-100">⚡SENT · DEAD</span>
                  </div>
                  <p className="mt-2 text-xs text-white/55">ออเดอร์ · {text(row, "order_number")}</p>
                  <p className="mt-1 text-xs text-white/45">เวลา · {text(row, "facebook_tracking_sent_at", "created_at", "order_time_display", "time_th")}</p>
                </div>
                <div>
                  <p className="text-sm text-white">{text(row, "facebook_name", "phone")}</p>
                  <p className="mt-1 text-xs text-white/50">เบอร์ · {text(row, "phone")}</p>
                  <p className="mt-1 text-xs text-white/50">เพจ · {text(row, "page_name")}</p>
                  <p className="mt-1 text-xs text-amber-100/75">COD · {text(row, "cod_amount")}</p>
                </div>
                <p className="whitespace-pre-wrap break-words text-xs leading-5 text-white/55">{preview(row)}</p>
              </article>
            );
          })}
        </div>

        {!loading && rows.length ? (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 sm:px-5">
            <span className="text-xs text-white/45">{firstRecord}–{lastRecord} · หน้า {page + 1}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(current => Math.max(0, current - 1))} className="border-white/15 text-white/80">ก่อนหน้า</Button>
              <Button variant="outline" size="sm" disabled={!hasNextPage} onClick={() => setPage(current => current + 1)} className="border-white/15 text-white/80">ถัดไป</Button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
