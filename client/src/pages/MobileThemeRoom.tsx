import MobileAppShell from "@/components/MobileAppShell";
import { CYBER_THEME_PRESETS, readCyberTheme, saveCyberTheme, type CyberTheme } from "@/lib/theme-lab";
import { Check, Palette } from "lucide-react";
import { useState } from "react";
import "@/styles/mobile-utility-room.css";

export default function MobileThemeRoom() {
  const [theme, setTheme] = useState<CyberTheme>(() => readCyberTheme());
  const choose = (next: CyberTheme) => { setTheme(next); saveCyberTheme(next); };
  return <MobileAppShell title="ธีม · ROOM 04">
    <main className="mobile-utility-room">
      <header className="mobile-utility-hero"><Palette /><div><small>ROOM 04 · DISPLAY CONTROL</small><h1>ธีมแอป</h1><p>เลือกธีมแล้วเห็นผลกับทุกห้องทันที</p></div></header>
      <section className="mobile-utility-panel"><h2>สีจาก DISPLAY</h2><p>ธีมกลางของระบบมือถือและเว็บ</p><div className="mobile-theme-grid">{CYBER_THEME_PRESETS.map(preset => <button type="button" key={preset.name} className={`mobile-theme-card ${theme.name === preset.name ? "is-active" : ""}`} style={{ "--theme-bg": preset.bg, "--theme-primary": preset.primary, "--theme-accent": preset.accent } as React.CSSProperties} onClick={() => choose(preset)}><span className="mobile-theme-dot" /><strong>{preset.name}</strong><small>{theme.name === preset.name ? <><Check /> ใช้อยู่</> : "เลือกธีมนี้"}</small></button>)}</div></section>
    </main>
  </MobileAppShell>;
}
