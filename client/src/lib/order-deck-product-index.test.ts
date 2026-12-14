import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { MAX_FEATURED_DECK_IMAGE_PRODUCTS, applySharedDeckHighlights, isUsableDeckProductImageUrl, selectFeaturedDeckImageProducts } from "./order-deck-product-index";

const root = process.cwd();
const chatHub = readFileSync(resolve(root, "client/src/pages/ChatHub.tsx"), "utf8");
const mobileInbox = readFileSync(resolve(root, "client/src/pages/MobileInbox.tsx"), "utf8");
const mobileDock = readFileSync(resolve(root, "client/src/components/chat/MobileInboxProductDock.tsx"), "utf8");
const scriptPicker = readFileSync(resolve(root, "client/src/components/chat/ChatReplyScriptPicker.tsx"), "utf8");
const deckSource = readFileSync(resolve(root, "client/public/order-deck.html"), "utf8");
const deckFrame = readFileSync(resolve(root, "client/src/components/chat/OrderDeckFrame.tsx"), "utf8");

describe("Order Deck floating product shortcuts", () => {
  it("shows only Deck-highlighted products with usable images and caps the dock at thirty", () => {
    const products = Array.from({ length: 35 }, (_, index) => ({
      product: `product-${index}`,
      terms: [],
      imageUrls: [`https://cdn.example/${index}.jpg`],
      featured: true,
    }));
    products.push(
      { product: "not-pinned", terms: [], imageUrls: ["https://cdn.example/not-pinned.jpg"], featured: false },
      { product: "no-image", terms: [], imageUrls: [], featured: true },
      { product: "local-only", terms: [], imageUrls: ["blob:https://app.example/image"], featured: true },
    );

    expect(MAX_FEATURED_DECK_IMAGE_PRODUCTS).toBe(30);
    expect(selectFeaturedDeckImageProducts(products).map(item => item.product)).toEqual(
      Array.from({ length: 30 }, (_, index) => `product-${index}`),
    );
  });

  it("keeps local featured flags until cloud settings are configured, then follows the shared names", () => {
    const products = [
      { product: "legacy-local", terms: [], imageUrls: ["https://cdn.example/local.jpg"], featured: true },
      { product: "cloud-shared", terms: [], imageUrls: ["https://cdn.example/cloud.jpg"], featured: false },
    ];
    expect(applySharedDeckHighlights(products, { configured: false, productNames: [] })).toEqual(products);
    expect(applySharedDeckHighlights(products, { configured: true, productNames: ["cloud-shared"] }).map(item => [item.product, item.featured])).toEqual([
      ["cloud-shared", true],
      ["legacy-local", false],
    ]);
  });

  it("keeps shared highlight order newest-first while leaving unselected products after it", () => {
    const products = [
      { product: "older", terms: [], imageUrls: ["https://cdn.example/older.jpg"], featured: false },
      { product: "unselected", terms: [], imageUrls: ["https://cdn.example/unselected.jpg"], featured: true },
      { product: "newest", terms: [], imageUrls: ["https://cdn.example/newest.jpg"], featured: false },
    ];
    expect(applySharedDeckHighlights(products, { configured: true, productNames: ["newest", "older"] }).map(item => item.product)).toEqual([
      "newest",
      "older",
      "unselected",
    ]);
  });

  it("allows a pinned local editor image through the dock and rejects unsafe or oversized data URLs", () => {
    const localImage = "data:image/webp;base64,dGVzdA==";
    expect(isUsableDeckProductImageUrl(localImage)).toBe(true);
    expect(isUsableDeckProductImageUrl("javascript:alert(1)")).toBe(false);
    expect(isUsableDeckProductImageUrl(`data:image/webp;base64,${"a".repeat(8_100_000)}`)).toBe(false);
    expect(selectFeaturedDeckImageProducts([
      { product: "pinned-local", terms: [], imageUrls: [localImage], featured: true },
      { product: "unpinned-local", terms: [], imageUrls: [localImage], featured: false },
    ]).map(item => item.product)).toEqual(["pinned-local"]);
  });

  it("uses the live Deck product-index bridge as its inventory and requests images from Deck", () => {
    expect(chatHub).toContain("onProductIndexReady={setDeckImageProducts}");
    expect(chatHub).not.toContain("loadDeckProductIndexForPage(");
    expect(chatHub).toContain("setProductImagesRequest({ id: productImagesRequestId.current, product });");
    expect(chatHub).toContain("onClick={() => requestProductImagesFromDeck(item.product)}");
    expect(deckFrame).toContain('type: "ST_ORDER_DECK_REQUEST_PRODUCT_IMAGES"');
    expect(deckSource).toContain("window.parent.postMessage({type:'ST_ORDER_DECK_PRODUCT_IMAGES'");
    expect(deckSource).toContain("ST_ORDER_DECK_FEATURED_PRODUCTS_UPDATED");
    expect(deckSource).toContain("ST_ORDER_DECK_APPLY_FEATURED_PRODUCTS");
    expect(deckFrame).toContain("onFeaturedProductsChange");
    expect(chatHub).toContain("onFeaturedProductsChange={saveSharedProductHighlights}");
    expect(mobileInbox).toContain("onFeaturedProductsChange={saveSharedProductHighlights}");
  });

  it("imports script-card images only from ACTIVE rows, never DRAFT rows", () => {
    expect(deckFrame).toContain('select: "id,sku,title,status,blocks_json,updated_at", status: "eq.ACTIVE"');
    expect(deckSource).toContain("String(row.status||'').trim().toUpperCase()!=='ACTIVE'");
  });

  it("automatically syncs cloud images when the embedded Deck starts, with a cooldown", () => {
    expect(deckSource).toContain("function scheduleStartupProductImageSync()");
    expect(deckSource).toContain("if(Date.now()-lastSync<60000)return");
    expect(deckSource).toContain("window.setTimeout(()=>void loadProductImagesFromScriptCards(),800)");
    expect(deckSource).toContain("scheduleStartupProductImageSync();");
  });

  it("passes local images from pinned editor records through the Deck index and iframe bridge", () => {
    expect(deckSource).toContain("const embeddedPinnedImage=featured&&imageUrl.length<=8100000");
    expect(deckSource).toContain("const imageUrls=remoteImage||embeddedPinnedImage?[imageUrl]:[]");
    expect(deckFrame).toContain("isUsableDeckProductImageUrl(url)");
  });

  it("keeps the pinned product shortcuts on the chat and hides them after an image send succeeds", () => {
    expect(chatHub).toContain("productFloatVisible && !productFloatDismissed && featuredImageProducts.length");
    expect(chatHub).toContain("onClick={() => requestProductImagesFromDeck(item.product)}");
    expect(chatHub).toContain("if (replyImages.length > 0) setProductFloatDismissed(true);");
    expect(chatHub).toContain("setDeckImageProducts([]);");
    expect(chatHub).toContain("window.setTimeout(() => setProductFloatVisible(true), 3000)");
    expect(chatHub).toContain("onProductIndexReady={setDeckImageProducts}");
    expect(chatHub).toContain("flex-col-reverse");
    expect(deckSource).toContain('id="chooseAdProducts">📌 ไฮไลท์สินค้า</button>');
    expect(chatHub).toContain("chat-product-float absolute bottom-[112px] right-3 xl:hidden z-30");
  });

  it("opens the Order Deck immediately without fetching the latest customer message", () => {
    const mobileOpenStart = mobileInbox.indexOf("const openOrderDeck = () =>");
    const mobileOpen = mobileInbox.slice(mobileOpenStart, mobileInbox.indexOf("const receiveProductSelected", mobileOpenStart));
    const chatHubOpenStart = chatHub.indexOf("const openOrderSummary = () =>");
    const chatHubOpen = chatHub.slice(chatHubOpenStart, chatHub.indexOf("const toggleOrderMessageSelection", chatHubOpenStart));
    expect(mobileOpen).toContain("setOrderDeckOpen(true)");
    expect(chatHubOpen).toContain("setOrderDeckOpen(true)");
    expect(mobileOpen).not.toContain("messagesQuery.refetch");
    expect(chatHubOpen).not.toContain("messagesQuery.refetch");
    expect(mobileInbox).toContain('aria-label="เปิดหน้าสรุปบิล"');
    expect(mobileInbox).toContain('title="เปิดหน้า DRΛKSIDE · ORDER DECK ทันที"');
    const mobileOpenButton = mobileInbox.match(/<button type="button" onClick=\{openOrderDeck\}[\s\S]*?<\/button>/)?.[0] ?? "";
    expect(mobileOpenButton).not.toContain("disabled=");
    expect(chatHub).toContain('<Button size="sm" onClick={openOrderSummary}');
    expect(chatHub).toContain("onClick={openOrderSummary}");
    expect(deckFrame).not.toContain("messageRequest");
    expect(deckFrame).not.toContain('messageMode === "latest"');
    expect(deckFrame).not.toContain("เมื่อเปิด Deck ระบบดึงข้อความลูกค้าล่าสุด");
    expect(mobileInbox).not.toContain("messageRequest=");
    expect(chatHub).not.toContain("messageRequest=");
  });

  it("renders an actionable setup hint after the delayed reveal when no pinned image can appear", () => {
    expect(chatHub).toContain("productFloatVisible && !productFloatDismissed && !featuredImageProducts.length");
    expect(chatHub).toContain("ตั้งไฮไลท์สินค้า");
  });

  it("mounts the pinned-image dock and Deck bridge in Mobile Inbox before opening the Deck", () => {
    expect(mobileInbox).toContain('openRoom && selected ? <div className="mobile-inbox-deck-bridge"');
    expect(mobileInbox).toContain("onProductIndexReady={setDeckImageProducts}");
    const modalDeck = mobileInbox.slice(mobileInbox.indexOf("{orderDeckOpen && selected"));
    expect(modalDeck).toContain("sharedHighlights={sharedProductHighlights}");
    expect(modalDeck).toContain("onFeaturedProductsChange={saveSharedProductHighlights}");
    expect(modalDeck).toContain("onProductIndexReady={setDeckImageProducts}");
    expect(mobileInbox).toContain("productImagesRequest={productImagesRequest}");
    expect(mobileInbox).toContain("onProductImagesSelected={receiveProductImages}");
    expect(mobileInbox).toContain("<MobileInboxProductDock products={featuredImageProducts}");
    expect(mobileInbox).toContain("onSelect={requestProductImagesFromDeck}");
    expect(mobileInbox).toContain("setProductDockCollapsed(true);");
    expect(mobileInbox).not.toContain("productDockDismissed");
    expect(mobileInbox).toContain("disabled={uploading || sendReply.isPending || replyImages.length >= 4 || Boolean(loadingProduct)}");
    expect(mobileInbox).toContain("<ChatReplyScriptPicker");
    expect(scriptPicker).toContain('aria-label="เลือกสคริปต์"');
    expect(mobileInbox).toContain("collapsed={productDockCollapsed}");
    expect(mobileInbox).toContain("onToggleCollapsed={() => setProductDockCollapsed(value => !value)}");
    expect(mobileDock).toContain("📌 สินค้าไฮไลท์");
    expect(mobileDock).toContain("mobile-inbox-product-dock__reopen");
    expect(mobileDock).toContain("onClick={() => onSelect(item.product)}");
    expect(mobileDock).toContain("onClick={onToggleCollapsed}");
    expect(mobileDock).toContain("if ((!visible && !isLoading) || (!products.length && !isLoading)) return null;");
    expect(mobileDock).toContain("aria-busy={isLoading}");
  });

  it("does not sync unrelated Deck saves as highlight changes", () => {
    expect(deckSource).toContain("function saveAdPages(syncOnline=false)");
    expect(deckSource).toContain("if(syncOnline&&activeAdPageId===adPages[0]?.id&&window.parent!==window)");
    expect(deckSource).toContain("page.id==='page-1'||adPageNameKey(page.name)==='เพจ 1'");
    expect(deckSource).toContain("activeAdPageId=localStorage.getItem('drak-active-ad-page-v1')||adPages[0].id");
    expect(deckSource).toContain("productNames:[...new Set([...(adPages[0]?.selected||[])");
    expect(deckSource).toContain("adPages=adPages.map((page,index)=>index===0?{...page,selected:[...selected]}:page)");
    expect(deckSource).toContain("currentAdPage().selected=cb.checked?[name,...current.filter(item=>item!==name)]:current.filter(item=>item!==name)");
    expect(deckSource).toContain("page.selected=isPinned?current.filter(item=>item!==name):[name,...current.filter(item=>item!==name)]");
    expect(deckSource).toContain("saveAdPages(false);renderAdPageSelect();renderAdProductChecks()");
  });

  it("clears the Deck draft instead of retaining a previous room's message when no latest text can be imported", () => {
    expect(deckSource).toContain("clearSelectedCustomerMessage===true");
    expect(deckSource).toContain("raw.value=''");
    expect(deckSource).toBe(readFileSync(resolve(root, "client/public/order-deck.html"), "utf8"));
  });
});
