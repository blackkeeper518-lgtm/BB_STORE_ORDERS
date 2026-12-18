import { useEffect, useState } from "react";
import { CYBER_THEME_KEY, readCyberTheme, type CyberTheme } from "@/lib/theme-lab";
import { contrastText } from "@/lib/darkside-skin-engine";
import { Menu, MessageSquare, Search } from "lucide-react";
import { type CSSProperties } from "react";
import { useLocation } from "wouter";
import "@/styles/mobile-app-shell.css";

export default function MobileAppShell({ children, title }: { children: React.ReactNode; title: string }) {
  const [, setLocation] = useLocation();
  const [theme, setTheme] = useState<CyberTheme>(() => readCyberTheme());
  useEffect(() => {
    const syncTheme = (event: StorageEvent) => { if (event.key === CYBER_THEME_KEY || event.key === null) setTheme(readCyberTheme()); };
    window.addEventListener("storage", syncTheme);
    return () => window.removeEventListener("storage", syncTheme);
  }, []);
  const themeText = contrastText(theme.bg);
  const mutedText = themeText === "#090611" ? "#26313b" : "#9fb0c2";

  return <div className="mobile-app-shell" style={{ "--mobile-bg": theme.bg, "--mobile-surface": theme.surface, "--mobile-primary": theme.primary, "--mobile-accent": theme.accent, "--mobile-text": themeText, "--mobile-muted": mutedText, "--mobile-radius": `${theme.radius}px`, "--mobile-glow": `${theme.glow}px`, "--panel": theme.surface, "--speed": theme.motion ? "1" : "0", "--frame-accent": theme.accent } as CSSProperties}>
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
