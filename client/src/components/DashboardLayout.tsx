import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import { Activity, Archive, Bell, Boxes, ClipboardCheck, CalendarDays, Database, FileUp, LayoutDashboard, LockKeyhole, MessageCircle, PanelLeft, Palette, Search, Send, Skull, Truck, TrendingUp, UploadCloud, WandSparkles } from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import { PRESENTATION_MODE } from "@shared/presentation";
import GlobalOrderSearch from "./GlobalOrderSearch";
import { trpc } from "@/lib/trpc";
import { playThemeUiSound, setThemeSoundProfile, unlockChatNotificationAudio } from "@/lib/chat-notifications";
import { themeRoomFromPath } from "@/lib/theme-lab";
import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";
import { BBNeonCircuitLogo } from "@/components/BBNeonCircuitLogo";

const menuSections = [
  {
    label: "ROOM 1",
    items: [
      { icon: LayoutDashboard, label: "ORDER CONTROL ✦ BB STORE", path: "/orders" },
      { icon: Send, label: "ROOM 01 · HOLD QUEUE", path: "/telegram-delivery" },
      { icon: Bell, label: "ROOM 01 · CUSTOMER CHANGE HISTORY", path: "/alert-room" },
      { icon: Skull, label: "⚫ ห้องดำ ✦ BLACKBOX", path: "/blackbox" },
      { icon: Boxes, label: "ROOM 01 · LIVE STOCK DEDUCTION", path: "/order-history" },
      { icon: TrendingUp, label: "สินค้าขายดี · BEST SELLERS", path: "/best-sellers" },
      { icon: ClipboardCheck, label: "คิวรอแพ็ก", path: "/packing" },
      { icon: Archive, label: "ประวัติแพ็ก", path: "/packing-history" },
      { icon: Boxes, label: "แยกออเดอร์ตามจำนวนคอต", path: "/order-buckets" },
      { icon: CalendarDays, label: "สรุปออเดอร์รายวัน", path: "/daily-order-summary" },
    ],
  },
  {
    label: "ROOM 2",
    items: [
      { icon: Archive, label: "🌓 VAGABOND · ไล่เคสจากแชท", path: "/vagabond" },
      { icon: MessageCircle, label: "แอปแชท Mobile Inbox", path: "/mobile-inbox" },
      { icon: MessageCircle, label: "รวมแชทเพจ", path: "/chats" },
      { icon: MessageCircle, label: "LINE OA · ห้องตอบแชท", path: "/line-chat" },
    ],
  },
  {
    label: "ROOM 3",
    items: [
      { icon: Truck, label: "แมปเลขพัสดุ", path: "/parcel-mapping" },
      { icon: Archive, label: "ROOM 03 · ประวัติส่งแล้ว", path: "/parcel-sent-history" },
      { icon: FileUp, label: "นำเข้าเลขขนส่ง", path: "/shipping/import" },
    ],
  },
  {
    label: "SYSTEM / TOOLS",
    items: [
      { icon: UploadCloud, label: "WARP DRIVE · ROOM 04", path: "/warp-drive" },
      { icon: Palette, label: "Appearance Control", path: "/appearance-control" },
      { icon: Database, label: "คู่มือระบบ · System Manual", path: "/system-manual" },
      { icon: WandSparkles, label: "PRIVATE VAULT · ภาพ / สคริปต์", path: "/script-atelier" },
      { icon: Activity, label: "ประสิทธิภาพดูดออเดอร์", path: "/order-performance" },
      { icon: Database, label: "ROOM 05 · PROJECT + SYSTEM", path: "/project-control" },
    ],
  },
];
const menuItems = menuSections.flatMap(section => section.items);
const SIDEBAR_WIDTH_KEY = "sidebar-width-compact-v2";
const DEFAULT_WIDTH = 190;
const MIN_WIDTH = 170;
const MAX_WIDTH = 480;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(() => { const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY); return saved ? parseInt(saved, 10) : DEFAULT_WIDTH; });
  useEffect(() => { localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString()); }, [sidebarWidth]);
  return <SidebarProvider className="ops-console-provider h-full min-h-0 w-full min-w-0 overflow-hidden bg-[#09070d] text-white" style={{ "--sidebar-width": `${sidebarWidth}px` } as CSSProperties}><DashboardLayoutContent setSidebarWidth={setSidebarWidth}>{children}</DashboardLayoutContent></SidebarProvider>;
}

type DashboardLayoutContentProps = { children: React.ReactNode; setSidebarWidth: (width: number) => void };
function DashboardLayoutContent({ children, setSidebarWidth }: DashboardLayoutContentProps) {
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const { theme, themes, selectTheme, connected, appearance, selectAppearance } = useGlobalThemeRuntime();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const projectStatusQuery = trpc.projects.status.useQuery(undefined, { staleTime: 60_000, retry: false });
  const toggleNotifications = () => {
    setLocation("/mobile-inbox");
  };
  const activeMenuItem = menuItems.find(item => item.path === location);
  const roomLabel = location === "/blackbox" ? "💀 BLACKBOX · ห้องตรวจออเดอร์" : activeMenuItem?.label ?? "BB STORE";
  const roomHint = location === "/blackbox" ? "อ่านเหตุผล · route · หลักฐานจาก n8n" : "ศูนย์ควบคุมออเดอร์";
  const isMobile = useIsMobile();
  useEffect(() => {
    document.title = location === "/alert-room" ? "CUSTOMER CHANGE HISTORY · ประวัติเปลี่ยนสินค้า | BB STORE" : "BB STORE · ORDER ENGINE";
  }, [location]);
  useEffect(() => { setThemeSoundProfile(theme.themeKey); }, [theme.themeKey]);
  const playUiClick = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select, option")) return;
    if (target.closest("button, [role=\"button\"], a[href]")) playThemeUiSound("click");
  };
  const [now, setNow] = useState(() => new Date());
  const thaiDateTime = new Intl.DateTimeFormat("th-TH", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Bangkok" }).format(now);
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  useEffect(() => { if (isCollapsed) setIsResizing(false); }, [isCollapsed]);
  useEffect(() => { const handleMouseMove = (event: MouseEvent) => { if (!isResizing) return; const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0; const newWidth = event.clientX - sidebarLeft; if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) setSidebarWidth(newWidth); }; const handleMouseUp = () => setIsResizing(false); if (isResizing) { document.addEventListener("mousemove", handleMouseMove); document.addEventListener("mouseup", handleMouseUp); document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none"; } return () => { document.removeEventListener("mousemove", handleMouseMove); document.removeEventListener("mouseup", handleMouseUp); document.body.style.cursor = ""; document.body.style.userSelect = ""; }; }, [isResizing, setSidebarWidth]);
  const st = false; // Deployment นี้ใช้ ST เท่านั้น; ปิด theme/branch ของ ST เดิม
  return <div className="singto-cyber-edge ops-console-shell" onPointerDownCapture={playUiClick}><><div className="relative" ref={sidebarRef}><Sidebar collapsible="icon" className={st ? "ops-console-sidebar border-r border-orange-500/20 bg-[#100b08] text-orange-50 [&_[data-slot=sidebar-inner]]:bg-[#100b08] [&_[data-slot=sidebar-inner]]:text-orange-50" : "ops-console-sidebar border-r border-orange-500/10 bg-[#0d0a12] text-orange-50 [&_[data-slot=sidebar-inner]]:bg-[#0d0a12] [&_[data-slot=sidebar-inner]]:text-orange-50"} disableTransition={isResizing}><SidebarHeader className="h-16 justify-center border-b border-orange-500/10"><div className="flex w-full items-center gap-3 px-2"><button onClick={toggleSidebar} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${st ? "text-orange-200/70 hover:bg-orange-500/10 hover:text-orange-100" : "text-orange-200/60 hover:bg-orange-500/10 hover:text-orange-200"}`} aria-label="เปิดหรือปิดเมนู"><PanelLeft className="h-4 w-4" /></button>{!isCollapsed && <button type="button" onClick={() => setLocation("/secret-gallery")} className="group flex min-w-0 items-center gap-2 text-left" title="ห้องลับคลังโปรเจค"><span className="bb-sidebar-brand-mark"><BBNeonCircuitLogo /></span><span className="min-w-0"><span className="block truncate text-sm font-semibold tracking-tight text-orange-50 group-hover:text-amber-200">BB STORE</span><span className="mt-0.5 block truncate text-[9px] font-mono uppercase tracking-[.14em] text-orange-100/35">ORDER ENGINE · CORE</span></span></button>}</div></SidebarHeader><SidebarContent className="gap-0">{menuSections.map(section => <div key={section.label} className="sidebar-room-section"><p className="sidebar-room-heading">{section.label}</p><SidebarMenu className="px-2 py-1">{section.items.map(item => <SidebarMenuItem key={item.path}><SidebarMenuButton isActive={location === item.path} data-room4-theme-menu={item.path === "/best-sellers" ? "bestsellers" : undefined} onClick={() => setLocation(item.path)} tooltip={item.label} className={`h-8 text-xs font-normal ${st ? "text-orange-100/85 hover:bg-orange-500/10 hover:text-orange-50 data-[active=true]:bg-orange-500/15 data-[active=true]:text-orange-100" : "text-orange-100/80 hover:bg-orange-500/10 hover:text-orange-50 data-[active=true]:bg-orange-500/10 data-[active=true]:text-orange-100"}`}><item.icon className={`h-3.5 w-3.5 ${location === item.path ? (st ? "text-orange-300" : "text-orange-300") : ""}`} /><span>{item.label}</span></SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu></div>)}<div className="mx-3 my-2 rounded-xl border border-red-400/15 bg-red-500/[0.04] p-2.5"><button type="button" onClick={toggleNotifications} className="flex w-full items-center gap-2 text-left text-xs text-red-200"><Bell className="h-3.5 w-3.5" /><span>ไป ROOM2 · การแจ้งเตือน</span></button></div></SidebarContent><SidebarFooter className="p-3"><div className="flex items-center gap-3 rounded-lg px-1 py-1"><Avatar className={`h-9 w-9 shrink-0 ${st ? "border border-orange-400/30 bg-orange-500/10" : "border border-orange-400/20 bg-orange-500/10"}`}><AvatarFallback className={`bg-transparent text-xs font-medium ${st ? "text-orange-200" : "text-amber-200"}`}>{st ? "BB" : "BB"}</AvatarFallback></Avatar><div className="min-w-0"><p className={`truncate text-sm font-medium leading-none ${st ? "text-orange-100" : "text-amber-100"}`}>{st ? "BB STORE" : "BB STORE"} · MAIN</p><p className={`mt-1.5 truncate text-xs ${st ? "text-orange-100/35" : "text-orange-100/35"}`}>{projectStatusQuery.data?.order ? "Main เชื่อมแล้ว" : "Main ยังไม่ตั้งค่า"} · {projectStatusQuery.data?.trackingParcel ? "Tracking เชื่อมแล้ว" : "Tracking ยังไม่ตั้งค่า"}</p></div></div></SidebarFooter></Sidebar><div className={`absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/20 ${isCollapsed ? "hidden" : ""}`} style={{ zIndex: 50 }} onMouseDown={() => !isCollapsed && setIsResizing(true)} /></div><SidebarInset data-room-key={themeRoomFromPath(location) ?? "global"} className={`h-full min-h-0 min-w-0 overflow-hidden ${st ? "bg-[#090706]" : "bg-[#09070d]"}`}>{isMobile && <div className={`sticky top-0 z-40 flex h-14 items-center justify-between px-2 backdrop-blur ${st ? "border-b border-orange-500/20 bg-[#100b08]/95" : "border-b border-orange-500/10 bg-[#0d0a12]/95"}`}><div className="flex items-center gap-2"><SidebarTrigger className={`h-9 w-9 rounded-lg ${st ? "text-orange-100 hover:bg-orange-500/10" : "text-orange-100 hover:bg-orange-500/10"}`} /><span className={st ? "text-orange-50" : "text-orange-50"}>{activeMenuItem?.label ?? "เมนู"}</span></div><button type="button" onClick={toggleNotifications} aria-label="เปิดการแจ้งเตือน" className="relative flex h-9 w-9 items-center justify-center rounded-lg text-orange-100 hover:bg-orange-500/10"><Bell className="h-5 w-5" /></button></div>}<div className={`ops-console-topbar mx-4 mt-3 flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 text-[11px] ${st ? "border border-orange-500/20 bg-[#160e08] text-orange-100/75" : "border border-orange-500/20 bg-[#100c19] text-orange-100/75"}`}><span className={`font-medium ${st ? "text-orange-200" : "text-amber-200"}`}>{thaiDateTime}</span><span className={st ? "text-orange-100/35" : "text-orange-100/35"}>·</span><button type="button" onClick={toggleNotifications} className="inline-flex items-center gap-1.5 text-red-100 hover:text-white"><Bell className="h-3.5 w-3.5" />ไป ROOM2 · การแจ้งเตือน</button><span className={st ? "text-orange-100/30" : "text-orange-100/30"}>·</span><span className="font-semibold text-fuchsia-200">{roomLabel}</span><span className={st ? "text-orange-100/45" : "text-orange-100/45"}>{roomHint}</span><span className="text-emerald-300/80">● LIVE · 60 วิ</span><label className="global-theme-picker"><span>THEME</span><select aria-label="เลือกธีมเว็บหลัก" value={theme.themeKey} onChange={event => { const next = themes.find(item => item.themeKey === event.target.value); if (next) { void unlockChatNotificationAudio(); playThemeUiSound("switch", next.themeKey); selectTheme(next); } }}><option value={theme.themeKey}>{theme.name}</option>{themes.filter(item => item.themeKey !== theme.themeKey).map(item => <option key={item.themeKey} value={item.themeKey}>{item.name}</option>)}</select><small>{connected ? "ROOM 04" : "LOCAL"}</small></label><button type="button" onClick={() => setGlobalSearchOpen(true)} className="ml-auto inline-flex h-8 items-center gap-2 rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-3 text-[10px] font-semibold tracking-[.08em] text-cyan-100 shadow-[0_0_14px_rgba(34,211,238,.08)] transition hover:border-cyan-200/70 hover:bg-cyan-400/20"><Search className="h-3.5 w-3.5" />UNIVERSAL SEARCH</button></div>{globalSearchOpen && <GlobalOrderSearch onClose={() => setGlobalSearchOpen(false)} onNavigate={path => { setGlobalSearchOpen(false); setLocation(path); }} />}<main className="h-0 min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4">{children}</main></SidebarInset></></div>;
}
