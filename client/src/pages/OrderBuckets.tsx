import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Room1Header } from "@/components/Room1Header";
import { getCurrentBangkokBusinessRange, TelegramSentRangeCard, type DateTimeRange } from "@/components/TelegramSentRangeCard";
import { readCanonicalOrders } from "@/lib/canonical";
import { inRoomDateRange } from "@/lib/room-date-range";
import { ArrowRight, Boxes, CheckCircle2, RefreshCw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";

type Bucket = "all" | "one" | "two" | "three_plus";

export default function OrderBuckets() {
  const query = useQuery({ queryKey: ["canonical-orders", "buckets"], queryFn: () => readCanonicalOrders(), refetchInterval: 30_000 });
  const [bucket, setBucket] = useState<Bucket>("all");
  const [range, setRange] = useState<DateTimeRange>(getCurrentBangkokBusinessRange);
  const orders = (query.data?.orders ?? []).filter((order) => inRoomDateRange(order.order_time_display, range));
  const getItems = (order: (typeof orders)[number]) => Array.isArray(order.items) ? order.items : [];
  const getProduct = (order: (typeof orders)[number]) => String(order.order_fibo_product || order.display_for_packer || order.manus_for_packer || "").trim();
  const getQty = (order: (typeof orders)[number]) => (order.total_quantity ?? getItems(order).reduce((sum, item) => sum + Number(item.quantity ?? item.qty ?? 1), 0)) || 1;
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
        { label: "ออเดอร์ทั้งหมด", value: orders.length, suffix: "ตามช่วงที่เลือก", tone: "violet" },
        { label: "1 คอต", value: counts.one, suffix: "ออเดอร์", tone: "green" },
        { label: "2 คอต", value: counts.two, suffix: "ออเดอร์", tone: "amber" },
        { label: "3 คอตขึ้นไป", value: counts.three_plus, suffix: "ออเดอร์", tone: "fuchsia" },
      ] : undefined}
      kpiExtras={<TelegramSentRangeCard value={range} onApply={setRange} total={orders.length} isFetching={query.isFetching} label="ช่วงวันที่ / เวลา" helperText="กรองออเดอร์ตามรอบธุรกิจที่เลือก" />}
    />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{([ ["all", "รวมทั้งหมด", orders.length, "text-white"], ["one", "1 คอต", counts.one, "text-emerald-300"], ["two", "2 คอต", counts.two, "text-amber-300"], ["three_plus", "3 คอตขึ้นไป", counts.three_plus, "text-orange-300"] ] as const).map(([value, label, count, tone]) => <button key={value} type="button" onClick={() => setBucket(value)} className={`text-left ${bucket === value ? "ring-1 ring-fuchsia-400/50" : ""}`}><Card className="rounded-2xl border-orange-500/15 bg-[#100d15]"><CardContent className="p-4"><p className={`text-2xl font-semibold ${tone}`}>{count.toLocaleString("th-TH")}</p><p className="text-xs text-orange-100/45">{label}</p></CardContent></Card></button>)}</div>
    <Card className="rounded-3xl border-orange-500/15 bg-[#100d15]"><CardHeader><CardTitle className="flex items-center justify-between text-base"><span>{bucket === "all" ? "ออเดอร์ทั้งหมด" : bucket === "one" ? "ออเดอร์ 1 คอต" : bucket === "two" ? "ออเดอร์ 2 คอต" : "ออเดอร์ 3 คอตขึ้นไป"}</span><Badge className="border-orange-400/20 bg-orange-400/10 text-orange-200">{visible.length} รายการ</Badge></CardTitle></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="border-b border-orange-500/10 text-orange-100/35"><tr><th className="p-3">Order</th><th className="p-3">ลูกค้า</th><th className="p-3">สินค้า</th><th className="p-3">จำนวนคอต</th><th className="p-3">สถานะ</th><th className="p-3">ตรวจ/แก้</th></tr></thead><tbody>{visible.map(order => <tr key={order.order_number} className="border-b border-orange-500/[0.06]"><td className="p-3 font-mono text-orange-200">{order.order_number}</td><td className="p-3 text-white">{order.customer_name || "ไม่ระบุ"}<p className="text-[10px] text-orange-100/35">{order.phone || "ไม่มีเบอร์"}</p></td><td className="max-w-sm whitespace-pre-wrap p-3 text-orange-100/65">{getProduct(order) || "ยังไม่มีรายการสินค้า"}</td><td className="p-3 font-semibold text-emerald-300">{getQty(order)}</td><td className="p-3"><Badge className="border-orange-400/20 bg-orange-400/10 text-orange-200">{order.order_status || order.audit_status || "รอตรวจ"}</Badge></td><td className="p-3"><Link href="/orders"><Button size="sm" variant="outline" className="border-orange-400/20 bg-orange-400/5 text-orange-200"><CheckCircle2 className="mr-1 h-3.5 w-3.5" />เปิดตรวจ</Button></Link></td></tr>)}</tbody></table></div>{query.isLoading ? <p className="p-8 text-center text-sm text-orange-100/40">กำลังโหลดออเดอร์…</p> : null}{!query.isLoading && visible.length === 0 ? <p className="p-8 text-center text-sm text-orange-100/40">ไม่พบออเดอร์ตามเงื่อนไขนี้</p> : null}</CardContent></Card>
  </div>;
}
