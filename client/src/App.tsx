import { Toaster } from "@/components/ui/sonner.tsx";
import { TooltipProvider } from "@/components/ui/tooltip.tsx";
import NotFound from "@/pages/NotFound";
import { Redirect, Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import MobileAppShell from "./components/MobileAppShell";
import { useIsMobile } from "./hooks/useMobile";
import { ThemeProvider } from "./contexts/ThemeContext";
import OrderControl from "./pages/OrderControl";
import ChatHub from "./pages/ChatHub";
import OrderPerformance from "./pages/OrderPerformance";
import StockRoom from "./pages/StockRoom";
import MobileBestSellers from "./pages/MobileBestSellers";
import MappingDashboard from "./pages/MappingDashboard";
import OrderBuckets from "./pages/OrderBuckets";
import DailyOrderSummary from "./pages/DailyOrderSummary";
import OrderHistory from "./pages/OrderHistory";
import PackingRoom from "./pages/PackingRoom";
import SystemManual from "./pages/SystemManual";
import TelegramDeliveryRoom from "@/lib/TelegramDeliveryRoom";
import AlertRoom from "./pages/AlertRoom";
import BlackboxRoom from "./pages/BlackboxRoom";
import SecretGallery from "./pages/SecretGallery";
import ParcelMapping from "./pages/ParcelMapping";
import ParcelImport from "./pages/ParcelImport";
import ParcelSentHistory from "./pages/ParcelSentHistory";
import ParcelLookup from "./pages/ParcelLookup";
import CloseJobHistory from "./pages/CloseJobHistory";
import TelegramSentHistory from "./pages/TelegramSentHistory";
import OrderEditor from "./pages/OrderEditor";
import ScriptAtelier from "./pages/ScriptAtelier";
import MobileInbox from "./pages/MobileInbox";
import MobileThemeRoom from "./pages/MobileThemeRoom";
import MobileStockRoom from "./pages/MobileStockRoom";
import MobileFrameRoom from "./pages/MobileFrameRoom";
import MobileSoundRoom from "./pages/MobileSoundRoom";
import MobileBackgroundRoom from "./pages/MobileBackgroundRoom";
import SkinPackPreview from "./pages/SkinPackPreview";
import WarpDriveRoom from "./pages/WarpDriveRoom";
import VisualScopeTest from "./pages/VisualScopeTest";
import AppearanceControlRoom from "./pages/AppearanceControlRoom";
import Room5Control from "./pages/Room5Control";
import { GlobalThemeRuntime } from "./contexts/GlobalThemeRuntime";
import { useEffect } from "react";

function Shell({ children }: { children: React.ReactNode }) {
  const isMobile = useIsMobile();
  return isMobile ? <MobileAppShell title="BB STORE · ห้องงาน">{children}</MobileAppShell> : <DashboardLayout>{children}</DashboardLayout>;
}
function HomeRoute() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    const userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent;
    const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent);
    setLocation(isMobileDevice ? "/mobile-inbox" : "/chats");
  }, [setLocation]);
  return null;
}
function Router() {
  return <Switch>
    <Route path="/secret-gallery/images"><SecretGallery /></Route>
    <Route path="/secret-gallery"><SecretGallery /></Route>
    <Route path="/visual-scope-test"><VisualScopeTest /></Route>
    <Route path="/appearance-control"><Shell><AppearanceControlRoom /></Shell></Route>
    <Route path="/project-control"><Shell><Room5Control /></Shell></Route>
    <Route path="/control-room"><Redirect to="/appearance-control" /></Route>
    <Route path="/mobile-inbox"><MobileInbox /></Route>
    <Route path="/mobile-theme"><MobileThemeRoom /></Route>
    <Route path="/mobile-stock"><MobileStockRoom /></Route>
    <Route path="/mobile-frame"><MobileFrameRoom /></Route>
    <Route path="/mobile-sound"><MobileSoundRoom /></Route>
    <Route path="/mobile-background"><MobileBackgroundRoom /></Route>
    <Route path="/mobile-menu"><Redirect to="/mobile-inbox?open=menu" /></Route>
    <Route path="/skin-pack-preview"><SkinPackPreview /></Route>
    <Route path="/shipping/import"><Shell><ParcelImport /></Shell></Route>
    <Route path="/orders"><Shell><OrderControl /></Shell></Route>
    <Route path="/order-editor"><Shell><OrderEditor /></Shell></Route>
    <Route path="/script-atelier"><Shell><ScriptAtelier /></Shell></Route>
    <Route path="/parcel-mapping"><Shell><ParcelMapping /></Shell></Route>
    <Route path="/parcel-sent-history"><Shell><ParcelSentHistory /></Shell></Route>
    <Route path="/warp-drive"><Shell><WarpDriveRoom /></Shell></Route>
    <Route path="/chats"><Shell><ChatHub /></Shell></Route>
    <Route path="/line-chat"><Redirect to="/mobile-inbox?platform=line" /></Route>
    <Route path="/vagabond"><Shell><CloseJobHistory /></Shell></Route>
    <Route path="/close-job-history"><Shell><CloseJobHistory /></Shell></Route>
    <Route path="/telegram-delivery"><Shell><TelegramDeliveryRoom /></Shell></Route>
    <Route path="/andromeda"><Shell><TelegramDeliveryRoom /></Shell></Route>
    <Route path="/telegram-sent-history"><Shell><TelegramSentHistory /></Shell></Route>
    <Route path="/alert-room"><Shell><AlertRoom /></Shell></Route>
    <Route path="/blackbox"><Shell><BlackboxRoom /></Shell></Route>
    <Route path="/order-performance"><Shell><OrderPerformance /></Shell></Route>
    <Route path="/stock-room"><Shell><StockRoom /></Shell></Route>
    <Route path="/best-sellers"><MobileBestSellers /></Route>
    <Route path="/system-manual"><Shell><SystemManual /></Shell></Route>
    <Route path="/mapping-dashboard"><Shell><MappingDashboard /></Shell></Route>
    <Route path="/order-buckets"><Shell><OrderBuckets /></Shell></Route>
    <Route path="/daily-order-summary"><Shell><DailyOrderSummary /></Shell></Route>
    <Route path="/order-history"><Shell><OrderHistory /></Shell></Route>
    <Route path="/packing"><Shell><PackingRoom /></Shell></Route>
    <Route path="/packing-history"><Shell><PackingRoom historyOnly /></Shell></Route>
    <Route path="/"><HomeRoute /></Route>
    <Route path="/404" component={NotFound} />
    <Route component={NotFound} />
  </Switch>;
}
function ApplicationRouter() {
  const [location] = useLocation();
  if (location === "/track") return <ParcelLookup />;
  return <GlobalThemeRuntime pathname={location}><Router /></GlobalThemeRuntime>;
}
export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="dark"><TooltipProvider><Toaster /><ApplicationRouter /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
