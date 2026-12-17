import type { BestSellerProduct, StockProduct } from "@/lib/canonical";
import { shouldShowStockTickerProduct } from "@/lib/stock-availability";

export type BestSellerWithStock = BestSellerProduct & { stockProduct: StockProduct | null };

function normalizeSku(value: unknown) {
  return String(value ?? "").trim().toLocaleUpperCase("en-US");
}

/** Preserve bestseller ranking while attaching an unambiguous live Product Master row. */
export function attachBestSellerStock(
  bestSellers: BestSellerProduct[],
  stockProducts: StockProduct[],
): BestSellerWithStock[] {
  const stockBySku = new Map<string, StockProduct[]>();
  for (const product of stockProducts) {
    const sku = normalizeSku(product.sku);
    if (!sku) continue;
    const matches = stockBySku.get(sku) ?? [];
    matches.push(product);
    stockBySku.set(sku, matches);
  }

  return bestSellers.slice(0, 15).map((item) => {
    const matches = stockBySku.get(normalizeSku(item.sku)) ?? [];
    return { ...item, stockProduct: matches.length === 1 ? matches[0] : null };
  });
}

/** The mobile LED only includes catalog products allowed by the existing stock rule. */
export function filterStockTickerProducts(products: BestSellerWithStock[]): BestSellerWithStock[] {
  return products.filter(({ stockProduct }) => Boolean(
    stockProduct && shouldShowStockTickerProduct(stockProduct.stockStatus, stockProduct.status),
  ));
}
