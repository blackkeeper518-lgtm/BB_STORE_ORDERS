import {
  Activity,
  Archive,
  Bell,
  Boxes,
  CalendarDays,
  ClipboardCheck,
  Database,
  FileUp,
  LayoutDashboard,
  MessageCircle,
  Palette,
  Send,
  Skull,
  Truck,
  TrendingUp,
  UploadCloud,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

export type AppNavigationItem = {
  icon: LucideIcon;
  label: string;
  path: string;
  description?: string;
};

export type AppNavigationSection = {
  label: string;
  items: AppNavigationItem[];
};

export const appNavigationSections: AppNavigationSection[] = [
  {
    label: "ROOM 1",
    items: [
      { icon: LayoutDashboard, label: "ORDER CONTROL ✦ BB STORE", path: "/orders", description: "โต๊ะรับและควบคุมออเดอร์" },
      { icon: Send, label: "ROOM 01 · HOLD QUEUE", path: "/telegram-delivery", description: "คิวส่งออเดอร์" },
      { icon: Bell, label: "ROOM 01 · CUSTOMER CHANGE HISTORY", path: "/alert-room", description: "ประวัติเปลี่ยนข้อมูลลูกค้า" },
      { icon: Skull, label: "⚫ ห้องดำ ✦ BLACKBOX", path: "/blackbox", description: "ตรวจสอบออเดอร์ผิดปกติ" },
      { icon: Boxes, label: "ROOM 01 · LIVE STOCK DEDUCTION", path: "/order-history", description: "ตัดสต๊อกแบบเรียลไทม์" },
      { icon: TrendingUp, label: "สินค้าขายดี · BEST SELLERS", path: "/best-sellers", description: "ยอดขายจริงตามช่วงเวลา" },
      { icon: ClipboardCheck, label: "คิวรอแพ็ก", path: "/packing", description: "ออเดอร์ที่พร้อมแพ็ก" },
      { icon: Archive, label: "ประวัติแพ็ก", path: "/packing-history", description: "รายการแพ็กย้อนหลัง" },
      { icon: Boxes, label: "แยกออเดอร์ตามจำนวนคอต", path: "/order-buckets", description: "ดูออเดอร์ตามจำนวนสินค้า" },
      { icon: CalendarDays, label: "สรุปออเดอร์รายวัน", path: "/daily-order-summary", description: "ภาพรวมรายวัน" },
    ],
  },
  {
    label: "ROOM 2",
    items: [
      { icon: Archive, label: "🌓 VAGABOND · ไล่เคสจากแชท", path: "/vagabond", description: "ติดตามเคสจากแชท" },
      { icon: MessageCircle, label: "แอปแชท Mobile Inbox", path: "/mobile-inbox", description: "รวมแชทและทำงานกับลูกค้า" },
      { icon: MessageCircle, label: "รวมแชทเพจ", path: "/chats", description: "รวมบทสนทนาจากเพจ" },
      { icon: MessageCircle, label: "LINE OA · ห้องตอบแชท", path: "/line-chat", description: "ตอบแชท LINE OA" },
    ],
  },
  {
    label: "ROOM 3",
    items: [
      { icon: Truck, label: "แมปเลขพัสดุ", path: "/parcel-mapping", description: "จับคู่เลขพัสดุกับออเดอร์" },
      { icon: Archive, label: "ROOM 03 · ประวัติส่งแล้ว", path: "/parcel-sent-history", description: "ประวัติส่งเลขแล้ว" },
      { icon: FileUp, label: "นำเข้าเลขขนส่ง", path: "/shipping/import", description: "นำเข้าเลขพัสดุ" },
    ],
  },
  {
    label: "SYSTEM / TOOLS",
    items: [
      { icon: UploadCloud, label: "WARP DRIVE · ROOM 04", path: "/warp-drive", description: "คลังกลางและระบบภาพ" },
      { icon: Palette, label: "Appearance Control", path: "/appearance-control", description: "ควบคุมหน้าตาระบบ" },
      { icon: WandSparkles, label: "PRIVATE VAULT · ภาพ / สคริปต์", path: "/script-atelier", description: "ภาพและสคริปต์ส่วนกลาง" },
      { icon: Activity, label: "ประสิทธิภาพดูดออเดอร์", path: "/order-performance", description: "ตรวจประสิทธิภาพระบบ" },
      { icon: Database, label: "คู่มือระบบ · System Manual", path: "/system-manual", description: "คู่มือการทำงาน" },
      { icon: Database, label: "ROOM 05 · PROJECT + SYSTEM", path: "/project-control", description: "ตั้งค่าโปรเจกต์และระบบ" },
    ],
  },
];

export const appNavigationItems = appNavigationSections.flatMap(section => section.items);
