import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readStockProducts, setInventoryStockQuantity, type StockProduct } from "@/lib/canonical";
import { classifyStockAvailability } from "@/lib/stock-availability";
import { ArrowLeft, Boxes, LoaderCircle, Minus, Plus, RefreshCw, Save, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

type MobileStockPanelProps = { onClose: () => void };
type StockFilter = "all" | "in" | "out";
type StockPage = "view" | "adjust";
type StockFamily = "hot" | "cold" | "fruit" | "standard";

function getStockFamily(item: { category: string; sku: string; thName: string; label: string; emoji: string }): StockFamily {
  const category = item.category.toLocaleLowerCase("th-TH");
  const text = `${item.sku} ${item.thName} ${item.label}`.toLocaleLowerCase("th-TH");
  if (/(สายร้อน|ร้อน|hot|warm|fire|flame|sun)/i.test(`${category} ${text}`)) return "hot";
  if (/(สายเย็น|เย็น|cold|ice|frost|snow|cool)/i.test(`${category} ${text}`)) return "cold";
  if (/(สายผลไม้|ผลไม้|fruit|grape|strawberry|watermelon|apple|mango|pineapple)/i.test(`${category} ${text}`) || /[🍇🍓🍉🍏🍎🥭🍍]/u.test(item.emoji)) return "fruit";
  return "standard";
}

function getStockPattern(item: { thName: string; label: string; emoji: string }): string {
  if (/[🍇🍓🍉🍏🍎🥭🍍]/u.test(item.emoji)) return item.emoji;
  const text = `${item.thName} ${item.label}`.toLocaleLowerCase("th-TH");
  if (/องุ่น|grape/u.test(text)) return "🍇";
  if (/สตรอเบอร์รี|สตรอว์เบอร์รี|strawberry/u.test(text)) return "🍓";
  if (/แตงโม|watermelon/u.test(text)) return "🍉";
  if (/แอปเปิล|แอปเปิ้ล|apple/u.test(text)) return "🍏";
  if (/มะม่วง|mango/u.test(text)) return "🥭";
  if (/สับปะรด|pineapple/u.test(text)) return "🍍";
  return "🍇";
}

export default function MobileStockPanel({ onClose }: MobileStockPanelProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StockFilter>("all");
  const [page, setPage] = useState<StockPage>("view");
  const [notice, setNotice] = useState("");
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>({});
  const productsQuery = useQuery({
    queryKey: ["canonical-stock"],
    queryFn: readStockProducts,
    refetchInterval: 60_000,
  });
  const quantityUpdate = useMutation({
    mutationFn: ({ item, quantity }: { item: StockProduct; quantity: number }) =>
      setInventoryStockQuantity({ productId: item.id, sku: item.sku, quantity }),
    onSuccess: async (result, variables) => {
      queryClient.setQueryData<StockProduct[]>(["canonical-stock"], current =>
        current?.map(item => item.id === result.productId
          ? { ...item, stockQty: result.stockQty, stockStatus: result.stockStatus, adminAvailability: result.adminAvailability }
          : item),
      );
      setQuantityDrafts(current => {
        const next = { ...current };
        delete next[String(variables.item.id)];
        return next;
      });
      setNotice(`บันทึก ${variables.item.sku} เป็น ${result.stockQty.toLocaleString("th-TH")} คอตแล้ว`);
      await queryClient.invalidateQueries({ queryKey: ["canonical-stock"] });
    },
    onError: error => setNotice(error instanceof Error ? `บันทึกไม่สำเร็จ: ${error.message}` : "บันทึกจำนวนไม่สำเร็จ"),
  });

  const allProducts = productsQuery.data ?? [];
  const inStockCount = allProducts.filter(item => classifyStockAvailability(item.stockStatus, item.stockQty, item.adminAvailability) === "in").length;
  const outOfStockCount = allProducts.filter(item => classifyStockAvailability(item.stockStatus, item.stockQty, item.adminAvailability) === "out").length;
  const products = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("th-TH");
    return allProducts.filter(item => {
      const availability = classifyStockAvailability(item.stockStatus, item.stockQty, item.adminAvailability);
      const matchesFilter = filter === "all" || availability === filter;
      const matchesSearch = `${item.sku} ${item.thName} ${item.label}`.toLocaleLowerCase("th-TH").includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [allProducts, filter, search]);

  return (
    <section className="mobile-inbox-custom-panel mobile-inbox-stock-panel" role="dialog" aria-modal="true" aria-label={page === "view" ? "คลังสินค้า" : "ปรับจำนวนสต๊อก"} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <header className="mobile-inbox-theme-panel-head mobile-stock-panel-head">
        <div className="min-w-0">
          <strong className="flex items-center gap-2"><Boxes className="h-4 w-4" />{page === "view" ? "คลังสินค้า" : "ปรับจำนวนสต๊อก"}</strong>
          <small>ROOM 04 · 🛒product_master · {page === "view" ? "ดูสถานะสินค้าและจำนวนจริง" : "ใส่ยอดจริง แล้วกดบันทึก"}</small>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="outline" size="sm" aria-label={page === "view" ? "เปิดหน้าปรับจำนวน" : "กลับไปหน้าดูคลัง"} onClick={() => { setNotice(""); setPage(current => current === "view" ? "adjust" : "view"); }} className="h-9 gap-1 border-cyan-300/25 bg-cyan-300/[0.06] px-2 text-xs text-cyan-100">
            {page === "view" ? <><Plus className="h-4 w-4" />ปรับจำนวน</> : <><ArrowLeft className="h-4 w-4" />ดูคลัง</>}
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="รีเฟรชคลังสินค้า" onClick={() => void productsQuery.refetch()} disabled={productsQuery.isFetching} className="h-9 w-9 border-white/10 bg-white/[0.04] text-white">
            <RefreshCw className={`h-4 w-4 ${productsQuery.isFetching ? "animate-spin" : ""}`} />
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="ปิดคลังสินค้า" onClick={onClose} className="h-9 w-9 border-white/10 bg-white/[0.04] text-white"><X className="h-4 w-4" /></Button>
        </div>
      </header>

      <div className="mobile-stock-controls">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-2"><small className="block text-[10px] text-emerald-100/60">มีของ</small><strong className="text-lg text-emerald-200">{inStockCount}</strong></div>
          <div className="rounded-xl border border-rose-400/20 bg-rose-400/[0.08] px-3 py-2"><small className="block text-[10px] text-rose-100/60">หมด</small><strong className="text-lg text-rose-200">{outOfStockCount}</strong></div>
        </div>
        <label className="mobile-stock-search"><Search className="h-4 w-4 shrink-0" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="ค้นหาชื่อสินค้า หรือ SKU" aria-label="ค้นหาสินค้าในคลัง" /></label>
        <div className="mobile-stock-filters" role="group" aria-label="กรองสถานะสินค้า">
          {([["all", "ทั้งหมด"], ["in", "มีของ"], ["out", "หมด"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={filter === value ? "is-active" : ""}>{label}</button>
          ))}
        </div>
        <p className="mobile-stock-source-note">{page === "view" ? "แสดงสถานะจากคลังสินค้า · จำนวนจริงใช้หน่วยคอต" : "ปรับจำนวนจริงใน 🛒product_master · ตรวจยอดก่อนกดบันทึก"}</p>
      </div>

      {notice ? <p className={`mobile-stock-notice ${notice.startsWith("บันทึกไม่สำเร็จ") ? "is-error" : ""}`} role="status">{notice}</p> : null}
      <div className="mobile-stock-list">
        {productsQuery.isLoading ? <div className="mobile-stock-state"><LoaderCircle className="h-5 w-5 animate-spin" />กำลังโหลดคลังสินค้า…</div> : null}
        {productsQuery.isError ? <div className="mobile-stock-state is-error">โหลดคลังไม่สำเร็จ: {productsQuery.error instanceof Error ? productsQuery.error.message : "ตรวจการเชื่อมต่อ ROOM 04 และคอลัมน์ admin_availability"}</div> : null}
        {!productsQuery.isLoading && !productsQuery.isError && products.length === 0 ? <div className="mobile-stock-state">ไม่พบสินค้าในรายการนี้</div> : null}
        {products.map(item => {
          const state = classifyStockAvailability(item.stockStatus, item.stockQty, item.adminAvailability);
          const family = getStockFamily(item);
          const label = state === "in" ? "มีของ" : state === "out" ? "ไม่มีของ" : "ยังไม่กำหนด";
          const draftKey = String(item.id);
          const draft = quantityDrafts[draftKey] ?? String(item.stockQty);
          const draftNumber = draft.trim() === "" ? Number.NaN : Number(draft);
          const canSave = Number.isInteger(draftNumber) && draftNumber >= 0 && draftNumber !== item.stockQty;
          return (
            <article key={`${item.id}-${item.sku}`} className="mobile-stock-card" data-stock-family={family} data-stock-pattern={family === "fruit" ? getStockPattern(item) : item.emoji}>
              <div className="mobile-stock-card-main">
                <span className="mobile-stock-emoji" aria-hidden="true">{item.emoji || "📦"}</span>
                <div className="min-w-0 flex-1">
                  <strong>{item.thName || item.label || item.sku}</strong>
                  <small>{item.sku} · ราคา {item.price == null ? "—" : `${item.price.toLocaleString("th-TH")} บาท`} · จำนวนจริง {item.stockQty.toLocaleString("th-TH")} คอต</small>
                </div>
                <span className={`mobile-stock-status ${state === "in" ? "is-in" : state === "out" ? "is-out" : "is-unknown"}`}>{label}</span>
              </div>
              {page === "adjust" ? (
                <div className="mobile-stock-quantity-controls" role="group" aria-label={`ปรับจำนวน ${item.sku}`}>
                  <Button type="button" variant="outline" size="icon" aria-label={`ลดจำนวน ${item.sku} หนึ่งคอต`} disabled={quantityUpdate.isPending} onClick={() => setQuantityDrafts(current => {
                    const value = Number(current[draftKey] ?? item.stockQty);
                    const next = Math.max(0, (Number.isFinite(value) ? Math.trunc(value) : 0) - 1);
                    return { ...current, [draftKey]: String(next) };
                  })} className="h-10 w-10 border-white/15 bg-black/20 text-white"><Minus className="h-4 w-4" /></Button>
                  <Input type="number" min="0" step="1" inputMode="numeric" aria-label={`จำนวนจริง ${item.sku} หน่วยคอต`} value={draft} onChange={event => setQuantityDrafts(current => ({ ...current, [draftKey]: event.target.value }))} className="mobile-stock-quantity-input h-10 text-center text-base font-bold" />
                  <Button type="button" variant="outline" size="icon" aria-label={`เพิ่มจำนวน ${item.sku} หนึ่งคอต`} disabled={quantityUpdate.isPending} onClick={() => setQuantityDrafts(current => {
                    const value = Number(current[draftKey] ?? item.stockQty);
                    const next = (Number.isFinite(value) ? Math.trunc(value) : 0) + 1;
                    return { ...current, [draftKey]: String(next) };
                  })} className="h-10 w-10 border-white/15 bg-black/20 text-white"><Plus className="h-4 w-4" /></Button>
                  <span className="mobile-stock-quantity-unit">คอต</span>
                  <Button type="button" variant="outline" size="sm" disabled={!canSave || quantityUpdate.isPending} onClick={() => { setNotice(""); quantityUpdate.mutate({ item, quantity: draftNumber }); }} className="h-10 gap-1 border-emerald-300/25 bg-emerald-400/[0.09] px-2 text-xs text-emerald-100"><Save className="h-4 w-4" />บันทึก</Button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
