import MobileAppShell from "@/components/MobileAppShell";
import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";
import { Check, Palette, RefreshCw } from "lucide-react";
import "@/styles/mobile-utility-room.css";

export default function MobileThemeRoom() {
  const { theme, themes, backgrounds, appearance, loading, connected, selectTheme, selectAppearance, refreshThemes } = useGlobalThemeRuntime();
  return <MobileAppShell title="ธีม · ROOM 04">
    <main className="mobile-utility-room">
      <header className="mobile-utility-hero"><Palette /><div><small>ROOM 04 · APP_THEMES {connected ? "· CONNECTED" : "· LOCAL"}</small><h1>ธีมแอป</h1><p>เลือกจากตารางกลาง แล้วให้ทุกห้องใช้ค่าชุดเดียวกัน</p></div><button type="button" className="mobile-utility-refresh" onClick={() => void refreshThemes()} aria-label="รีเฟรชธีม"><RefreshCw className={loading ? "animate-spin" : ""} /></button></header>
      <section className="mobile-utility-panel"><h2>ธีมจาก ROOM 04</h2><p>สี ขอบ ปุ่ม ฟอนต์ และ motion อ่านจาก app_themes</p><div className="mobile-theme-grid">{themes.map(item => <button type="button" key={item.themeKey} className={`mobile-theme-card ${theme.themeKey === item.themeKey ? "is-active" : ""}`} style={{ "--theme-bg": item.bg, "--theme-primary": item.primary, "--theme-accent": item.accent } as React.CSSProperties} onClick={() => { void selectTheme(item); }}><span className="mobile-theme-dot" /><strong>{item.name}</strong><small>{theme.themeKey === item.themeKey ? <><Check /> ใช้อยู่</> : item.description || item.themeKey}</small></button>)}</div></section>
      <section className="mobile-utility-panel"><h2>แสงและฉากหลังจาก ROOM 04</h2><p>อ่านจาก app_backgrounds · ฉากปัจจุบัน: {appearance.background}</p><div className="mobile-background-grid">{backgrounds.map(item => <button type="button" key={item.backgroundKey} className={`mobile-background-card ${appearance.background === item.backgroundKey ? "is-active" : ""}`} onClick={() => selectAppearance("background", item.backgroundKey)}><strong>{item.name}</strong><small>{item.description || item.sceneType}</small></button>)}</div></section>
    </main>
  </MobileAppShell>;
}
