import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";
import { Menu, MessageSquare, Search } from "lucide-react";
import { type CSSProperties } from "react";
import { useLocation } from "wouter";
import "@/styles/mobile-app-shell.css";

export default function MobileAppShell({ children, title }: { children: React.ReactNode; title: string }) {
  const [, setLocation] = useLocation();
  const { theme } = useGlobalThemeRuntime();

  return <div className="mobile-app-shell" style={{ "--mobile-bg": theme.bg, "--mobile-surface": theme.surface, "--mobile-primary": theme.primary, "--mobile-accent": theme.accent, "--mobile-radius": `${theme.radius}px`, "--mobile-glow": `${theme.glow}px`, "--panel": theme.surface, "--speed": theme.motion ? "1" : "0", "--frame-accent": theme.accent } as CSSProperties}>
    <header className="mobile-app-shell-header">
      <button type="button" onClick={() => setLocation("/mobile-inbox")} aria-label="กลับไป Mobile Inbox"><MessageSquare /></button>
      <strong>{title}</strong>
      <button type="button" onClick={() => setLocation("/mobile-inbox?open=menu")} aria-label="เปิดเมนูระบบ"><Menu /></button>
    </header>
    <div className="mobile-app-shell-body">{children}</div>
    <nav className="mobile-app-shell-bottom" aria-label="ทางลัดระบบมือถือ">
      <button type="button" onClick={() => setLocation("/mobile-inbox")}><MessageSquare /><span>ข้อความ</span></button>
      <button type="button" onClick={() => setLocation("/mobile-inbox?focus=search")}><Search /><span>ค้นหา</span></button>
      <button type="button" onClick={() => setLocation("/mobile-inbox?open=menu")}><Menu /><span>เมนู</span></button>
    </nav>
  </div>;
}
