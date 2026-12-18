import MobileAppShell from "@/components/MobileAppShell";
import MobileStockPanel from "@/components/chat/MobileStockPanel";
import "@/styles/mobile-utility-room.css";

export default function MobileStockRoom() {
  return <MobileAppShell title="คลังสินค้า · ROOM 04"><main className="mobile-utility-room mobile-stock-standalone"><MobileStockPanel onClose={() => { window.history.back(); }} /></main></MobileAppShell>;
}
