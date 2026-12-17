import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Room1Header } from "@/components/Room1Header";
import { getCurrentBangkokBusinessRange, TelegramSentRangeCard, type DateTimeRange } from "@/components/TelegramSentRangeCard";
import { readCanonicalOrders } from "@/lib/canonical";
import { inRoomDateRange } from "@/lib/room-date-range";
import { ArrowRight, Boxes, CheckCircle2, RefreshCw, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";

type Bucket = "all" | "one" | "two" | "three_plus";

function quantityFromDisplay(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const direct = Number(raw.replace(/,/g, ""));
  if (Number.isFinite(direct) && direct > 0) return direct;
  const matches = [...raw.matchAll(/(?:จำนวน\s*)?(\d+(?:\.\d+)?)\s*(?:คอต|ชิ้น|กล่อง|แพ็ก|แพ็ค|ชุด|ซอง)/gi)];
  return matches.reduce((sum, match) => sum + Number(match[1]), 0);
}

export default function OrderBuckets() {
  const query = useQuery({ queryKey: ["canonical-orders", "buckets"], queryFn: () => readCanonicalOrders(), refetchInterval: 30_000 });
  const [bucket] = useState<Bucket>(() => {
    const value = new URLSearchParams(window.location.search).get("bucket");
    return value === "one" || value === "two" || value === "three_plus" ? value : "all";
  });
  const [range, setRange] = useState<DateTimeRange>(getCurrentBangkokBusinessRange);
  const [originalOrder, setOriginalOrder] = useState<Record<string, any> | null>(null);
  const orders = (query.data?.orders ?? []).filter((order) => inRoomDateRange(order.order_time_display, range));
  const getItems = (order: (typeof orders)[number]) => Array.isArray(order.items) ? order.items : [];
  const getProduct = (order: (typeof orders)[number]) => String(order.order_fibo_product || order.display_for_packer || order.manus_for_packer || "").trim();
  const getQty = (order: (typeof orders)[number]) => quantityFromDisplay(order.qty_display_th) || Number(order.total_quantity) || getItems(order).reduce((sum, item) => sum + Number(item.quantity ?? item.qty ?? 0), 0);
  const counts = useMemo(() => ({ one: orders.filter(order => getQty(order) === 1).length, two: orders.filter(order => getQty(order) === 2).length, three_plus: orders.filter(order => getQty(order) >= 3).length }), [orders]);
  const visible = bucket === "all" ? orders : orders.filter(order => bucket === "one" ? getQty(order) === 1 : bucket === "two" ? getQty(order) === 2 : getQty(order) >= 3);
  return <div className="cosmic-stage order-control-room order-visual-scope min-h-full space-y-3 bg-[#09070d] p-2 text-white sm:p-3 lg:p-4">
    <Room1Header
      room="ROOM 01 · ORDER BUCKETS"
      kicker="NIGHTOPS · ORDER REVIEW QUEUE ·"
      title={<>แยกออเดอร์ <span className="text-cyan-300">✦</span> ตามจำนวนคอต</>}
      subtitle="เป็นมุมตรวจจาก vw_st_orders_all_v2 เดียวกัน ไม่คัดลอกหรือย้ายข้อมูลจริง"
      statusLabel="LIVE · COT BUCKETS"
      metaLabel="CANONICAL VIEW · READ ONLY"
      contextText="แยกออเดอร์ตามจำนวนคอต · ตรวจจาก canonical view เดียวกัน · ไม่คัดลอกหรือย้ายข้อมูลจริง · "
      guideHref="/system-manual#room-01"
      actions={<><Link href="/orders"><Button className="bg-gradient-to-r from-orange-600 to-red-600">ส่งเข้าห้องรวม <ArrowRight className="ml-2 h-4 w-4" /></Button></Link><Button variant="outline" onClick={() => query.refetch()} className="border-orange-400/20 bg-orange-400/5 text-orange-100"><RefreshCw className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />รีเฟรช</Button></>}
      kpis={query.data ? [
        { label: "ออเดอร์ทั้งหมด", value: orders.length, suffix: "กดเพื่อดูทั้งหมด", tone: "violet", href: "/order-buckets?bucket=all" },
        { label: "1 คอต", value: counts.one, suffix: "กดเพื่อดูออเดอร์", tone: "green", href: "/order-buckets?bucket=one" },
        { label: "2 คอต", value: counts.two, suffix: "กดเพื่อดูออเดอร์", tone: "amber", href: "/order-buckets?bucket=two" },
        { label: "3 คอตขึ้นไป", value: counts.three_plus, suffix: "กดเพื่อดูออเดอร์", tone: "fuchsia", href: "/order-buckets?bucket=three_plus" },
      ] : undefined}
      kpiExtras={<TelegramSentRangeCard value={range} onApply={setRange} total={orders.length} isFetching={query.isFetching} label="ช่วงวันที่ / เวลา" helperText="กรองออเดอร์ตามรอบธุรกิจที่เลือก" />}
    />
    <Card className="rounded-3xl border-orange-500/15 bg-[#100d15]"><CardHeader><CardTitle className="flex items-center justify-between text-base"><span>{bucket === "all" ? "ออเดอร์ทั้งหมด" : bucket === "one" ? "ออเดอร์ 1 คอต" : bucket === "two" ? "ออเดอร์ 2 คอต" : "ออเดอร์ 3 คอตขึ้นไป"}</span><Badge className="border-orange-400/20 bg-orange-400/10 text-orange-200">{visible.length} รายการ</Badge></CardTitle></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="border-b border-orange-500/10 text-orange-100/35"><tr><th className="p-3">Order</th><th className="p-3">ลูกค้า</th><th className="p-3">สินค้า</th><th className="p-3">จำนวนคอต</th><th className="p-3">สถานะ</th><th className="p-3">ตรวจ/แก้</th></tr></thead><tbody>{visible.map(order => <tr key={order.order_number} className="border-b border-orange-500/[0.06]"><td className="p-3 font-mono text-orange-200">{order.order_number}</td><td className="p-3 text-white">{order.customer_name || "ไม่ระบุ"}<p className="text-[10px] text-orange-100/35">{order.phone || "ไม่มีเบอร์"}</p></td><td className="max-w-sm whitespace-pre-wrap p-3 text-orange-100/65">{getProduct(order) || "ยังไม่มีรายการสินค้า"}</td><td className="p-3 font-semibold text-emerald-300">{getQty(order)}</td><td className="p-3"><Badge className="border-orange-400/20 bg-orange-400/10 text-orange-200">{order.order_status || order.audit_status || "รอตรวจ"}</Badge></td><td className="p-3"><Button size="sm" variant="outline" onClick={() => setOriginalOrder(order)} className="border-orange-400/20 bg-orange-400/5 text-orange-200"><CheckCircle2 className="mr-1 h-3.5 w-3.5" />เปิดตรวจ</Button></td></tr>)}</tbody></table></div>{query.isLoading ? <p className="p-8 text-center text-sm text-orange-100/40">กำลังโหลดออเดอร์…</p> : null}{!query.isLoading && visible.length === 0 ? <p className="p-8 text-center text-sm text-orange-100/40">ไม่พบออเดอร์ตามเงื่อนไขนี้</p> : null}</CardContent></Card>
    {originalOrder ? <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="ก้อนออเดอร์ต้นทาง"><div className="max-h-[88vh] w-full max-w-4xl overflow-hidden rounded-3xl border border-orange-300/25 bg-[#0d0a14] shadow-2xl shadow-orange-950/30"><div className="flex items-start justify-between gap-3 border-b border-orange-300/15 bg-orange-400/[.05] p-5"><div><p className="text-[10px] font-semibold uppercase tracking-[.22em] text-orange-300">ORIGINAL ORDER SOURCE</p><h2 className="mt-1 text-lg font-bold text-orange-50">ก้อนออเดอร์ต้นทาง · {String(originalOrder.order_number || originalOrder.order_number_display || originalOrder.upsert_key || "ไม่ระบุเลขออเดอร์")}</h2><p className="mt-1 text-xs text-orange-100/50">อ่านตรงจากฟิวด์ original · ไม่ตีความหรือจัดรูปแบบใหม่</p></div><button type="button" onClick={() => setOriginalOrder(null)} aria-label="ปิดก้อนออเดอร์ต้นทาง" className="rounded-xl p-2 text-orange-100/55 hover:bg-orange-300/10 hover:text-white"><X className="h-5 w-5" /></button></div><div className="max-h-[calc(88vh-130px)] overflow-auto p-5"><pre className="whitespace-pre-wrap break-words rounded-2xl border border-orange-300/15 bg-black/35 p-4 font-mono text-xs leading-6 text-orange-50/90">{String(originalOrder.original || "ไม่พบข้อมูล original ในรายการนี้")}</pre></div></div></div> : null}
  </div>;
}
