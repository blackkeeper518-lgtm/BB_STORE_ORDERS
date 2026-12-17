import { describe, expect, it } from "vitest";
import type { BestSellerProduct, StockProduct } from "@/lib/canonical";
import { attachBestSellerStock, filterStockTickerProducts } from "./bestseller-stock";

function bestSeller(rank: number, sku: string): BestSellerProduct {
  return { period: "today", rank, sku, display_for_packer: `🟩 ${sku}`, th_name: null, total_quantity: 4, order_count: 2 };
}

function stockProduct(sku: string, stockStatus: string | null, status: string | null, stockQty = 100): StockProduct {
  return {
    id: 1,
    sku,
    label: `🟩 ${sku}`,
    thName: "คาวาโล่เขียว",
    emoji: "🟩",
    category: "",
    price: null,
    stockQty,
    stockStatus,
    status,
    adminAvailability: null,
    outOfStockJoke: null,
    stockNotice: null,
    inventoryId: null,
  };
}

describe("bestseller-to-stock matching", () => {
  it("joins by trimmed case-insensitive SKU and preserves bestseller rank", () => {
    const result = attachBestSellerStock(
      [bestSeller(2, " cavallo_green ")],
      [stockProduct("CAVALLO_GREEN", "✅ INSTOCK", "INACTIVE", 37)],
    );

    expect(result).toHaveLength(1);
    expect(result[0].rank).toBe(2);
    expect(result[0].stockProduct?.stockQty).toBe(37);
  });

  it("keeps only Product Master items eligible under the existing ticker rule", () => {
    const joined = attachBestSellerStock(
      [bestSeller(1, "A"), bestSeller(2, "B"), bestSeller(3, "C"), bestSeller(4, "MISSING")],
      [
        stockProduct("A", "✅ INSTOCK", "INACTIVE"),
        stockProduct("B", "OUT", "active", 0),
        stockProduct("C", "OUT", "INACTIVE"),
      ],
    );

    expect(filterStockTickerProducts(joined).map((item) => item.sku)).toEqual(["A", "B"]);
    expect(filterStockTickerProducts(joined)[1].stockProduct?.stockQty).toBe(0);
  });

  it("does not attach ambiguous duplicate Product Master SKUs and caps the source ranking at 15", () => {
    const rankings = Array.from({ length: 17 }, (_, index) => bestSeller(index + 1, `SKU_${index + 1}`));
    rankings[0] = bestSeller(1, "duplicate");
    const inventory = [stockProduct(" DUPLICATE ", "✅ INSTOCK", "ACTIVE"), stockProduct("duplicate", "✅ INSTOCK", "ACTIVE")];

    const result = attachBestSellerStock(rankings, inventory);

    expect(result).toHaveLength(15);
    expect(result[0].stockProduct).toBeNull();
    expect(result[14].rank).toBe(15);
  });
});
