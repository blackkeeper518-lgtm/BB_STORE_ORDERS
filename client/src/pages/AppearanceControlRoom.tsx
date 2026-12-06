// ⭐⭐⭐V14 · PROGRESS BAR CONTROL ROOM
// เพิ่มตัวเลือกแถบโหลด 76 แบบจาก catalog/database โดยไม่แตะสายส่ง Meta
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { Check, Copy, ExternalLink, Palette, RotateCcw, Save, Sparkles } from "lucide-react";
import { OrderControlHero } from "@/components/OrderControlHero";
import { Button } from "@/components/ui/button";
import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";
import { APPEARANCE_LAYERS, APPEARANCE_OPTIONS, DEFAULT_APPEARANCE, type AppearanceLayer, type AppearanceSettings } from "@/lib/appearance-control";
import { CYBER_FRAME_EVENT, CYBER_FRAME_OPTIONS, readCyberFrame, saveCyberFrame } from "@/lib/cyber-frame";

const LAYERS: Array<{ key: AppearanceLayer; number: string; title: string; subtitle: string }> = [
  { key: "base", number: "01", title: "DARK BASE", subtitle: "พื้นโครงสร้างกลางของเว็บ" },
  { key: "accent", number: "02", title: "ACCENT THEME", subtitle: "เส้น identity จากธีม ROOM 04" },
  { key: "background", number: "03", title: "BACKGROUND", subtitle: "บรรยากาศวางบน root ชั้นเดียว" },
  { key: "card", number: "04", title: "CARD MATERIAL", subtitle: "วัสดุ panel และการ์ด" },
  { key: "frame", number: "05", title: "FRAME", subtitle: "โครงขอบ ไม่ใช่พื้นหลัง" },
  { key: "state", number: "06", title: "STATE", subtitle: "สีความหมายของสถานะ" },
  { key: "button", number: "07", title: "BUTTON LAB", subtitle: "รูปทรงและเอฟเฟกต์ปุ่ม" },
  { key: "radius", number: "09", title: "CARD RADIUS", subtitle: "มุมโค้งของการ์ด Order Control" },
  { key: "edge", number: "10", title: "CARD EDGE", subtitle: "รูปแบบขอบและแสงของการ์ด" },
];

const COSMIC_PRESETS: Array<{ key: string; name: string; description: string; settings: AppearanceSettings }> = [
  { key: "signature", name: "Cosmic Signature", description: "Event Horizon · Glass · Corner HUD", settings: { base: "deep-space", accent: "theme-driven", background: "event-horizon", card: "glass", frame: "corner-bracket", state: "signal", button: "gradient", chrome: "42", radius: "balanced", edge: "gradient" } },
  { key: "neon-rain", name: "Neon Rain Lab", description: "Neon Rain · Double Line · Cool State", settings: { base: "balanced-dark", accent: "accent-led", background: "neon-rain", card: "glass", frame: "double-line", state: "cool", button: "cut", chrome: "22", radius: "sharp", edge: "neon" } },
  { key: "orbital-hud", name: "Orbital HUD", description: "Orbital Rings · Solid Surface · Outline", settings: { base: "deep-space", accent: "primary-led", background: "orbital-rings", card: "solid-surface", frame: "corner-bracket", state: "cool", button: "outline", chrome: "58", radius: "balanced", edge: "hud" } },
  { key: "clean-ops", name: "Clean Operations", description: "Flat Clean · Minimal Rail · อ่านข้อมูลง่าย", settings: { base: "soft-contrast", accent: "theme-driven", background: "flat-clean", card: "solid-surface", frame: "minimal-rail", state: "signal", button: "outline", chrome: "58", radius: "balanced", edge: "hud" } },
];

function swatchColor(theme: { primary: string; accent: string; bg: string }) {
  return { background: `linear-gradient(135deg, ${theme.primary}, ${theme.accent})`, boxShadow: `0 0 18px color-mix(in srgb, ${theme.primary} 30%, transparent)` };
}

export default function AppearanceControlRoom() {
  const { theme, themes, appearance, backgrounds, progressBars, activeProgressBarId, selectProgressBar, selectTheme, selectAppearance, selectAppearanceBundle, saveAppearanceBundle, connected, loading } = useGlobalThemeRuntime();
  const [chatFrame, setChatFrame] = useState(() => readCyberFrame() || "f03");
  const [previewClock, setPreviewClock] = useState(() => new Date());
  const [draftGlow, setDraftGlow] = useState(() => Number(appearance.glow ?? "0"));
  const [draftBlur, setDraftBlur] = useState(() => Number(appearance.blur ?? "0"));
  const [draftKpiGloss, setDraftKpiGloss] = useState(() => Number(appearance.kpiGloss ?? DEFAULT_APPEARANCE.kpiGloss ?? "0.72"));
  const [draftKpiColorMix, setDraftKpiColorMix] = useState(() => Number(appearance.kpiColorMix ?? DEFAULT_APPEARANCE.kpiColorMix ?? "50"));
  const [effectSaving, setEffectSaving] = useState(false);
  const [effectMessage, setEffectMessage] = useState("");
  const [kpiGlassSaving, setKpiGlassSaving] = useState(false);
  const [kpiGlassMessage, setKpiGlassMessage] = useState("");
  const frameSurface = `cyber-frame-card cyber-frame-${chatFrame}`;
  const backgroundOptions = useMemo(() => backgrounds.length ? backgrounds.map(item => ({ key: item.backgroundKey, name: item.name, description: item.description })) : APPEARANCE_OPTIONS.background, [backgrounds]);
  const activeOptions = useMemo(() => Object.fromEntries(LAYERS.map(layer => [layer.key, (layer.key === "background" ? backgroundOptions : APPEARANCE_OPTIONS[layer.key]).find(item => item.key === appearance[layer.key])])), [appearance, backgroundOptions]);
  const exportPayload = JSON.stringify({ theme: theme.themeKey, appearance }, null, 2);
  const activePreset = COSMIC_PRESETS.find(preset => APPEARANCE_LAYERS.every(layer => preset.settings[layer] === appearance[layer]));
  const kpiPreviewColor = `color-mix(in srgb, ${theme.primary} ${100 - Math.round(draftKpiColorMix)}%, ${theme.accent} ${Math.round(draftKpiColorMix)}%)`;
  const headerPreviewStyle = {
    "--global-primary": theme.primary,
    "--global-accent": theme.accent,
    "--kpi-gloss-opacity": String(draftKpiGloss),
    "--kpi-color-mix": `${Math.round(draftKpiColorMix)}%`,
    "--appearance-preview-blur": `${Math.round(18 * draftBlur)}px`,
    "--appearance-preview-glow-radius": `${Math.round(30 * draftGlow)}px`,
    "--appearance-preview-inset-glow": `${Math.round(22 * draftGlow)}px`,
  } as CSSProperties;

  useEffect(() => {
    const timer = window.setInterval(() => setPreviewClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setDraftGlow(Math.min(1, Math.max(0, Number(appearance.glow) || 0)));
    setDraftBlur(Math.min(1, Math.max(0, Number(appearance.blur) || 0)));
  }, [appearance.glow, appearance.blur]);
  useEffect(() => {
    setDraftKpiGloss(Math.min(1, Math.max(0, Number(appearance.kpiGloss ?? DEFAULT_APPEARANCE.kpiGloss))));
    setDraftKpiColorMix(Math.min(100, Math.max(0, Number(appearance.kpiColorMix ?? DEFAULT_APPEARANCE.kpiColorMix))));
  }, [appearance.kpiGloss, appearance.kpiColorMix]);
  useEffect(() => {
    const syncFrame = () => setChatFrame(readCyberFrame() || "f03");
    window.addEventListener(CYBER_FRAME_EVENT, syncFrame);
    window.addEventListener("storage", syncFrame);
    return () => {
      window.removeEventListener(CYBER_FRAME_EVENT, syncFrame);
      window.removeEventListener("storage", syncFrame);
    };
  }, []);

  function applyPreset(settings: AppearanceSettings) {
    selectAppearanceBundle(settings);
  }

  function copyPreset() {
    void navigator.clipboard?.writeText(exportPayload);
  }

  async function saveEffectControls(glow = draftGlow, blur = draftBlur) {
    setEffectSaving(true);
    setEffectMessage("");
    const savedToVault = await saveAppearanceBundle({ ...appearance, glow: glow.toFixed(2), blur: blur.toFixed(2) });
    setEffectSaving(false);
    setEffectMessage(savedToVault ? "บันทึกค่ากลางลง ROOM 04 แล้ว" : "บันทึกไว้ในเครื่องแล้ว · ขณะนี้ยังเชื่อม Vault ไม่ได้");
  }

  async function resetEffectControls() {
    const glow = Number(DEFAULT_APPEARANCE.glow ?? "0");
    const blur = Number(DEFAULT_APPEARANCE.blur ?? "0");
    setDraftGlow(glow);
    setDraftBlur(blur);
    await saveEffectControls(glow, blur);
  }

  async function saveKpiGlassControls(gloss = draftKpiGloss, colorMix = draftKpiColorMix) {
    setKpiGlassSaving(true);
    setKpiGlassMessage("");
    const savedToVault = await saveAppearanceBundle({ ...appearance, kpiGloss: gloss.toFixed(2), kpiColorMix: String(Math.round(colorMix)) });
    setKpiGlassSaving(false);
    setKpiGlassMessage(savedToVault ? "บันทึกค่าการ์ดลง ROOM 04 แล้ว" : "บันทึกไว้ในเครื่องแล้ว · ขณะนี้ยังเชื่อม Vault ไม่ได้");
  }

  async function resetKpiGlassControls() {
    const gloss = Number(DEFAULT_APPEARANCE.kpiGloss ?? "0.72");
    const colorMix = Number(DEFAULT_APPEARANCE.kpiColorMix ?? "50");
    setDraftKpiGloss(gloss);
    setDraftKpiColorMix(colorMix);
    await saveKpiGlassControls(gloss, colorMix);
  }

  return <div className="appearance-control-room min-h-full space-y-5 pb-8 text-white">
    <div className="order-control-room appearance-order-preview">
      <OrderControlHero clock={previewClock} preview previewThemeName={theme.name} previewColorMix={draftKpiColorMix} style={headerPreviewStyle} />
    </div>

    <section className={`appearance-chrome-control ${frameSurface} rounded-2xl border p-4`}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-cyan-200/60">DESKTOP CHROME VOLUME</p><h2 className="mt-1 text-sm font-semibold">ความโปร่งของแผงเมนูและแผงหัวบน</h2><p className="mt-1 text-[11px] text-white/45">เลื่อนเพื่อให้พื้นหลังเห็นมากขึ้นหรือลดความโปร่ง · ใช้เฉพาะ desktop shell</p></div><strong className="appearance-range-value">{appearance.chrome}%</strong></div><input className="appearance-range mt-4" type="range" min="0" max="68" step="1" value={Number(appearance.chrome)} onChange={event => selectAppearance("chrome", event.target.value)} aria-label="ปรับความโปร่งของแผงเมนูและแผงหัวบน" /><div className="mt-2 flex justify-between text-[10px] text-white/35"><span>เข้ม</span><span>กลาง</span><span>จาง</span></div></section>

    <section className={`appearance-chrome-control ${frameSurface} rounded-2xl border p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-cyan-200/60">GLOW / BLUR · SAVED CONTROLS</p>
          <h2 className="mt-1 text-sm font-semibold">ปรับความฟุ้งและระยะเบลอ</h2>
          <p className="mt-1 text-[11px] text-white/45">ช่วง 0–1 · 0 คือปิดแสงฟุ้ง, 1 คือเต็มระดับ · มีผลกับการ์ดกระจกและหัวการ์ดแชท · ค่าที่เลื่อนเป็น draft จนกดบันทึก</p>
        </div>
        <span className="appearance-range-value">{Math.round(draftGlow * 100)}% / {Math.round(draftBlur * 100)}%</span>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 flex justify-between text-[11px] text-white/65"><span>Glow strength</span><strong className="font-mono text-cyan-100">{draftGlow.toFixed(2)}</strong></span>
          <input className="appearance-range" type="range" min="0" max="1" step="0.05" value={draftGlow} disabled={loading} onChange={event => { setDraftGlow(Number(event.target.value)); setEffectMessage(""); }} aria-label="ปรับความเข้ม Glow ตั้งแต่ 0 ถึง 1" />
        </label>
        <label className="block">
          <span className="mb-2 flex justify-between text-[11px] text-white/65"><span>Blur radius</span><strong className="font-mono text-cyan-100">{draftBlur.toFixed(2)}</strong></span>
          <input className="appearance-range" type="range" min="0" max="1" step="0.05" value={draftBlur} disabled={loading} onChange={event => { setDraftBlur(Number(event.target.value)); setEffectMessage(""); }} aria-label="ปรับระยะ Blur ตั้งแต่ 0 ถึง 1" />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[10px] text-white/45">
          {loading ? "กำลังโหลดค่ากลางจาก ROOM 04…" : draftGlow.toFixed(2) !== (appearance.glow ?? "0.00") || draftBlur.toFixed(2) !== (appearance.blur ?? "0.00") ? "มีค่าที่ยังไม่ได้บันทึก" : "ค่าปัจจุบันบันทึกแล้ว"}
          {effectMessage ? ` · ${effectMessage}` : ""}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={loading || effectSaving} onClick={() => void resetEffectControls()} className="border-white/15 text-white/70"><RotateCcw className="mr-2 h-3.5 w-3.5" />กลับค่าเริ่มต้น</Button>
          <Button type="button" disabled={loading || effectSaving} onClick={() => void saveEffectControls()} className="bg-cyan-300 text-slate-950 hover:bg-cyan-200"><Save className="mr-2 h-3.5 w-3.5" />{effectSaving ? "กำลังบันทึก…" : "บันทึก"}</Button>
        </div>
      </div>
    </section>

    <section className={`appearance-chrome-control ${frameSurface} rounded-2xl border p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-lime-200/70">KPI GLASS LAB · THEME LINKED</p>
          <h2 className="mt-1 text-sm font-semibold">ปรับความเงาและสีลายวงจร KPI</h2>
          <p className="mt-1 text-[11px] text-white/45">สีผสมจาก Primary ↔ Accent ของธีมที่ใช้อยู่ · เปลี่ยนธีมแล้วสีจะตามโดยอัตโนมัติ</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2">
          <span className="h-5 w-10 rounded-md border border-white/20" style={{ background: kpiPreviewColor, boxShadow: `0 0 14px ${kpiPreviewColor}` }} aria-hidden="true" />
          <span className="text-right"><strong className="block text-[10px] text-white/80">{theme.name}</strong><small className="text-[9px] text-white/45">PRIMARY {100 - Math.round(draftKpiColorMix)}% · ACCENT {Math.round(draftKpiColorMix)}%</small></span>
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 flex justify-between text-[11px] text-white/65"><span>ความเงาสะท้อนกระจก</span><strong className="font-mono text-lime-100">{Math.round(draftKpiGloss * 100)}%</strong></span>
          <input className="appearance-range" type="range" min="0" max="1" step="0.05" value={draftKpiGloss} disabled={loading} onChange={event => { setDraftKpiGloss(Number(event.target.value)); setKpiGlassMessage(""); }} aria-label="ปรับความเงาสะท้อนของการ์ด KPI ตั้งแต่ 0 ถึง 100 เปอร์เซ็นต์" />
        </label>
        <label className="block">
          <span className="mb-2 flex justify-between text-[11px] text-white/65"><span>โทนสีวงจร · Primary → Accent</span><strong className="font-mono text-lime-100">{Math.round(draftKpiColorMix)}%</strong></span>
          <input className="appearance-range" type="range" min="0" max="100" step="5" value={draftKpiColorMix} disabled={loading} onChange={event => { setDraftKpiColorMix(Number(event.target.value)); setKpiGlassMessage(""); }} aria-label="ปรับสัดส่วนสีธีมจาก Primary ไป Accent" />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[10px] text-white/45">
          {loading ? "กำลังโหลดค่าการ์ดจาก ROOM 04…" : draftKpiGloss.toFixed(2) !== (appearance.kpiGloss ?? DEFAULT_APPEARANCE.kpiGloss) || Math.round(draftKpiColorMix) !== Number(appearance.kpiColorMix ?? DEFAULT_APPEARANCE.kpiColorMix) ? "มีค่าที่ยังไม่ได้บันทึก" : "ค่าการ์ดปัจจุบันบันทึกแล้ว"}
          {kpiGlassMessage ? ` · ${kpiGlassMessage}` : ""}
        </span>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={loading || kpiGlassSaving} onClick={() => void resetKpiGlassControls()} className="border-white/15 text-white/70"><RotateCcw className="mr-2 h-3.5 w-3.5" />คืนค่าเริ่มต้น</Button>
          <Button type="button" disabled={loading || kpiGlassSaving} onClick={() => void saveKpiGlassControls()} className="bg-lime-300 text-slate-950 hover:bg-lime-200"><Save className="mr-2 h-3.5 w-3.5" />{kpiGlassSaving ? "กำลังบันทึก…" : "บันทึกค่าการ์ด"}</Button>
        </div>
      </div>
    </section>

    <section className={`appearance-progress-bar-lab ${frameSurface} rounded-2xl border p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-fuchsia-200/70">PROGRESS BAR LAB · V14</p><h2 className="mt-1 text-sm font-semibold">เลือกแถบโหลด Neon จำนวน 76 แบบ</h2><p className="mt-1 text-[11px] text-white/45">ใช้ร่วมกันทั้ง ChatHub, MobileInbox, Product Dock และ Product Deck · เวลาโหลดจริงของ V13 ยังทำงานเหมือนเดิม</p></div><span className="rounded-full border border-fuchsia-300/25 bg-fuchsia-400/[.06] px-3 py-1 font-mono text-[10px] text-fuchsia-100">{activeProgressBarId.toUpperCase()}</span></div>
      <div className="appearance-progress-grid mt-4">{progressBars.map(item => <button type="button" key={item.id} onClick={() => void selectProgressBar(item.id)} className={`appearance-progress-option ${activeProgressBarId === item.id ? "is-active" : ""}`} aria-pressed={activeProgressBarId === item.id}><span className="appearance-progress-preview"><span className={`image-load-meter ${item.cssClass} is-ready`} data-progress-bar={item.id}><span className="image-load-meter__hud"><span className="image-load-meter__track"><span className="image-load-meter__beam" /></span><span className="image-load-meter__label">READY · 76 ms</span></span></span></span><span className="min-w-0 text-left"><strong>{item.name}</strong><small>{item.category} · {item.id.toUpperCase()}</small></span>{activeProgressBarId === item.id ? <Check className="ml-auto h-4 w-4 shrink-0" /> : null}</button>)}</div>
    </section>

    <section className={`appearance-theme-bar ${frameSurface} rounded-2xl border p-4`}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-cyan-200/60">ACTIVE THEME CATALOG</p><h2 className="mt-1 text-sm font-semibold">ถาดสีจริงจาก app_themes</h2><p className="mt-1 text-[11px] text-white/45">เลือกชุดสีที่มีอยู่แล้วใน ROOM 04 · ไม่สร้างสีใหม่ทับของเดิม</p></div><span className="rounded-full border border-emerald-300/20 bg-emerald-400/[.06] px-3 py-1 text-[10px] text-emerald-200">{connected ? "เชื่อม ROOM 04" : "ใช้ค่าที่จำไว้"}</span></div><div className="appearance-theme-tray mt-3">{themes.map(item => <button type="button" key={item.themeKey} onClick={() => selectTheme(item)} className={`appearance-theme-option ${item.themeKey === theme.themeKey ? "is-active" : ""}`}><span className="appearance-theme-swatch-stack"><span className="appearance-swatch" style={swatchColor(item)} /><i style={{ background: item.bg }} /><i style={{ background: item.surface }} /><i style={{ background: item.primary }} /><i style={{ background: item.accent }} /></span><span className="min-w-0 text-left"><b className="block truncate text-xs">{item.name}</b><small className="block truncate text-[10px] text-white/45">{item.themeKey}</small><em className="block truncate text-[9px] text-white/30">BG · SURFACE · PRIMARY · ACCENT</em></span>{item.themeKey === theme.themeKey ? <Check className="ml-auto h-4 w-4 shrink-0" /> : null}</button>)}</div></section>

    <section className={`appearance-frame-tray ${frameSurface} rounded-2xl border p-4`}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-fuchsia-200/65">CHAT FRAME CATALOG · ROOM 04</p><h2 className="mt-1 text-sm font-semibold">กรอบแชทพร้อมตัวอย่าง</h2><p className="mt-1 text-[11px] text-white/45">กดเลือกได้จากภาพตัวอย่าง · ใช้ CSS frame เดียวกับกรอบในห้องแชทจริง</p></div><span className="rounded-full border border-fuchsia-300/20 bg-fuchsia-400/[.06] px-3 py-1 font-mono text-[10px] text-fuchsia-100">{chatFrame.toUpperCase()}</span></div><div className="appearance-frame-list mt-3">{CYBER_FRAME_OPTIONS.map(option => <button type="button" key={option.id} onClick={() => { saveCyberFrame(option.id); setChatFrame(option.id); }} className={`appearance-frame-option ${chatFrame === option.id ? "is-active" : ""}`}><span className={`appearance-frame-mini cyber-frame-card cyber-frame-${option.id}`}><span className="appearance-frame-mini-top">{option.id.toUpperCase()} · LIVE</span><strong>ORD-291126-221707</strong><small>ลูกค้าตัวอย่าง · 500 บาท</small><i>READY · PREVIEW</i></span><span className="min-w-0 text-left"><strong>{option.name}</strong><small>{option.description}</small></span>{chatFrame === option.id ? <Check className="ml-auto h-4 w-4 shrink-0" /> : null}</button>)}</div></section>

    <section className="appearance-presets rounded-2xl border p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-cyan-200/60">COSMIC PRESETS · NON-DESTRUCTIVE</p><h2 className="mt-1 text-sm font-semibold">ชุดผสมสำเร็จจาก BB Cosmic</h2><p className="mt-1 text-[11px] text-white/45">เปลี่ยนเฉพาะ appearance layers — ธีมจริงจาก ROOM 04 ยังไม่ถูกเปลี่ยน</p></div><span className="rounded-full border border-fuchsia-300/20 bg-fuchsia-400/[.06] px-3 py-1 text-[10px] text-fuchsia-100">{activePreset?.name || "CUSTOM MIX"}</span></div><div className="cosmic-preset-grid mt-3">{COSMIC_PRESETS.map(preset => <button type="button" key={preset.key} onClick={() => applyPreset(preset.settings)} className={`cosmic-preset ${activePreset?.key === preset.key ? "is-active" : ""}`}><span className="cosmic-preset-art" data-preset={preset.key} /><span className="min-w-0 text-left"><strong>{preset.name}</strong><small>{preset.description}</small></span>{activePreset?.key === preset.key ? <Check className="ml-auto h-4 w-4 shrink-0" /> : <Sparkles className="ml-auto h-4 w-4 shrink-0 opacity-45" />}</button>)}</div></section>

    {LAYERS.map(layer => <section key={layer.key} className={`appearance-layer ${frameSurface}`}><div className="appearance-layer-heading"><div><span>{layer.number} / {layer.title}</span><p>{layer.subtitle}</p></div><b>{activeOptions[layer.key]?.name}</b></div><div className="appearance-option-grid">{(layer.key === "background" ? backgroundOptions : APPEARANCE_OPTIONS[layer.key]).map(option => <button type="button" key={option.key} onClick={() => selectAppearance(layer.key, option.key)} className={`appearance-option ${appearance[layer.key] === option.key ? "is-active" : ""}`}><span className="appearance-option-mark" /> <span className="min-w-0 text-left"><strong>{option.name}</strong><small>{option.description}</small></span>{appearance[layer.key] === option.key ? <Check className="ml-auto h-4 w-4 shrink-0" /> : null}</button>)}</div></section>)}

    <section className={`appearance-preview ${frameSurface} rounded-3xl border p-4 sm:p-5`}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.22em] text-cyan-200/60">LIVE PREVIEW · NON-DESTRUCTIVE</p><h2 className="mt-1 text-base font-semibold">หน้าตาตัวอย่างจากค่าที่เลือก</h2></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => selectAppearanceBundle(DEFAULT_APPEARANCE)} className="border-white/15 text-white/70"><RotateCcw className="mr-2 h-3.5 w-3.5" />คืนค่าเลเยอร์</Button><Button type="button" variant="outline" onClick={copyPreset} className="border-cyan-300/25 text-cyan-100"><Copy className="mr-2 h-3.5 w-3.5" />คัดลอก preset</Button></div></div><div className="appearance-demo mt-4"><div className="appearance-demo-top"><span className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> ORDER CONTROL · LIVE</span><span>{activeOptions.background?.name}</span></div><div className="grid gap-3 md:grid-cols-[1.1fr_.9fr]"><article className={`appearance-demo-card ${frameSurface}`}><div className="flex items-center justify-between"><span className="text-[10px] uppercase tracking-[.18em] text-white/50">ORDER STREAM</span><span className="appearance-demo-status">READY</span></div><strong className="mt-6 block text-2xl">263</strong><span className="text-xs text-white/50">ออเดอร์ทั้งหมด · {activeOptions.card?.name}</span><div className="mt-5 flex flex-wrap gap-2"><button type="button" className="appearance-demo-primary">ยืนยันออเดอร์</button><button type="button" className="appearance-demo-secondary">ดูรายละเอียด</button></div></article><article className={`appearance-demo-card ${frameSurface}`}><div className="flex items-center gap-2 text-xs"><span className="appearance-demo-avatar" style={swatchColor(theme)}><Palette className="h-4 w-4" /></span><span><b className="block">{theme.name}</b><small className="text-white/45">{activeOptions.frame?.name} · {activeOptions.state?.name}</small></span></div><p className="mt-5 text-sm leading-6 text-white/65">พื้นหลังอยู่ระดับหน้า ส่วนการ์ดทำหน้าที่เป็น surface เท่านั้น จึงไม่เกิดแถบสีตัดติด sidebar</p></article></div></div></section>

    <section className="appearance-footer rounded-2xl border p-4"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs leading-5 text-white/50">appearance ส่วนเดิมจำค่าทันที · Glow/Blur บันทึกแยกลง <code className="text-cyan-200">app_customization_selections</code> ของ ROOM 04 · ไม่รวมแอปรวมแชท, Mobile Inbox และ LINE Chat</p><div className="flex gap-2"><Link href="/orders"><Button type="button" variant="outline" className="border-white/15 text-white/70">กลับ Order Control</Button></Link><Link href="/secret-gallery"><Button type="button" variant="outline" className="border-cyan-300/25 text-cyan-100"><ExternalLink className="mr-2 h-3.5 w-3.5" />จัดการ catalog</Button></Link></div></div></section>
  </div>;
}
