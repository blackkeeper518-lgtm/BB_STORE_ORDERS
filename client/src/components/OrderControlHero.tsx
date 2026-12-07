import type { CSSProperties, ReactNode } from "react";
import { Database } from "lucide-react";
import { useState } from "react";

export const ORDER_CONTROL_LED_MODE_STORAGE_KEY = "st-order-control-led-mode-v1";
const LED_MODES = [
  { id: "0", name: "System Default" },
  { id: "1", name: "Cyber Grid" },
  { id: "2", name: "Deep Space" },
  { id: "3", name: "Radar Scan" },
  { id: "4", name: "Hex Matrix" },
  { id: "5", name: "Aurora Wave" },
] as const;
type LedMode = (typeof LED_MODES)[number]["id"];

export function readOrderControlLedMode(): LedMode {
  try {
    const saved = window.localStorage.getItem(ORDER_CONTROL_LED_MODE_STORAGE_KEY);
    if (LED_MODES.some(mode => mode.id === saved)) return saved as LedMode;
  } catch { /* use system default when storage is unavailable */ }
  return "0";
}

const CIRCUIT_PATHS = [
  "M 0 24 H 48 L 74 50 H 128 L 150 28 H 208",
  "M 400 20 H 354 L 330 44 H 286 L 264 70 H 220",
  "M 180 0 V 28 L 202 50 V 80 H 250",
  "M 0 148 H 54 L 80 122 H 146 L 172 148 H 236",
  "M 400 154 H 340 L 314 128 H 262 L 238 104 H 198",
  "M 288 180 V 154 L 266 132 H 220",
  "M 0 82 H 34 L 58 106 H 92",
  "M 400 92 H 366 L 340 118 H 304",
] as const;

export function CircuitLayer() {
  return (
    <svg className="cyber-circuit-layer" viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {CIRCUIT_PATHS.map((path, index) => (
        <g key={path}>
          <path className="cyber-circuit-base" d={path} />
          <path className="cyber-circuit-pulse" d={path} style={{ animationDelay: `${-(index * 0.43).toFixed(2)}s` }} />
        </g>
      ))}
      <circle className="cyber-circuit-node" cx="48" cy="24" r="2.4" />
      <circle className="cyber-circuit-node" cx="128" cy="50" r="2.4" />
      <circle className="cyber-circuit-node" cx="202" cy="50" r="2.4" />
      <circle className="cyber-circuit-node" cx="330" cy="44" r="2.4" />
      <circle className="cyber-circuit-node" cx="54" cy="148" r="2.4" />
      <circle className="cyber-circuit-node" cx="146" cy="122" r="2.4" />
      <circle className="cyber-circuit-node" cx="262" cy="128" r="2.4" />
      <circle className="cyber-circuit-node" cx="340" cy="154" r="2.4" />
      <circle className="cyber-circuit-node" cx="58" cy="106" r="2.4" />
      <circle className="cyber-circuit-node" cx="340" cy="118" r="2.4" />
    </svg>
  );
}

type OrderControlHeroProps = {
  clock: Date;
  preview?: boolean;
  previewThemeName?: string;
  previewColorMix?: number;
  style?: CSSProperties;
  kicker?: ReactNode;
  title?: ReactNode;
  subtitle?: ReactNode;
  statusLabel?: ReactNode;
  metaLabel?: ReactNode;
  actions?: ReactNode;
  toolbar?: ReactNode;
};

export function OrderControlHero({ clock, preview = false, previewThemeName = "ACTIVE THEME", previewColorMix = 50, style, kicker, title, subtitle, statusLabel, metaLabel, actions, toolbar }: OrderControlHeroProps) {
  const [ledMode, setLedMode] = useState<LedMode>(readOrderControlLedMode);

  function chooseLedMode(nextMode: LedMode) {
    setLedMode(nextMode);
    try { window.localStorage.setItem(ORDER_CONTROL_LED_MODE_STORAGE_KEY, nextMode); } catch { /* the display still updates for this session */ }
  }

  const clockCard = (
    <div className="central-clock hero-clock cyber-glass-circuit-card relative z-10">
      <CircuitLayer />
      <div className="cyber-glass-reflection" aria-hidden="true" />
      <span className="central-clock-label">ORDER_TIME_DISPLAY · BANGKOK</span>
      <strong>{clock.toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", second: "2-digit" })}</strong>
      <span className="central-clock-date">{clock.toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
      <small>{preview ? "เวลาไทย · LIVE PREVIEW" : "ศูนย์เวลาออเดอร์จาก n8n · ไม่ใช้เวลาระบบ"}</small>
    </div>
  );

  return (
    <header className="blackbox-hero cyber-glow cyber-glass-circuit-card order-led-banner relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-fuchsia-400/20 p-4 sm:p-5" data-led-mode={ledMode} style={style}>
      <div className="hero-scanline" />
      <div className="order-led-scene" aria-hidden="true" />
      <div className="order-led-vignette" aria-hidden="true" />
      <div className="cyber-glass-reflection" aria-hidden="true" />
      <div className="order-led-content relative z-10 max-w-3xl">
        <p className="orbit-kicker flex items-center gap-2 text-cyan-200/80"><Database className="h-3.5 w-3.5 text-cyan-300" /> {kicker ?? (preview ? "BB STORE · APPEARANCE CONTROL ROOM ·" : "ศูนย์ควบคุมออเดอร์จาก n8n ·")}</p>
        <h1 className="cyber-title mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title ?? <>ORDER CONTROL <span className="text-cyan-300">✦</span> BB STORE</>}</h1>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-300/75">{subtitle ?? (preview ? "พรีวิวหัวห้องออเดอร์จริง · ปรับธีมและค่ากระจกแล้วเห็นผลได้ทันที" : "เห็นต้นทาง สถานะ และเวลาจริงในจอเดียว")}</p>
        <div className="order-led-status mt-3 flex flex-wrap items-center gap-2">
          <span className="live-chip"><span className="live-dot" /> {statusLabel ?? (preview ? "LIVE APPEARANCE PREVIEW" : "LIVE ORDER STREAM")}</span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300/70">{metaLabel ?? (preview ? `${previewThemeName} · PRIMARY ${100 - Math.round(previewColorMix)}% / ACCENT ${Math.round(previewColorMix)}%` : "HERMES ARCHIVE · SECURE LINK")}</span>
          <div className="order-led-picker" role="group" aria-label="เลือกภาพพื้นหลังจอ LED ของแบนเนอร์">
            <span className="order-led-picker-label">DISPLAY</span>
            {LED_MODES.map(mode => (
              <button
                key={mode.id}
                type="button"
                className={`order-led-mode-button${ledMode === mode.id ? " is-active" : ""}`}
                onClick={() => chooseLedMode(mode.id)}
                aria-label={`${mode.id}: ${mode.name}`}
                aria-pressed={ledMode === mode.id}
                title={`${mode.id} · ${mode.name}`}
              >{mode.id}</button>
            ))}
            <span className="order-led-mode-name" aria-live="polite">{LED_MODES.find(mode => mode.id === ledMode)?.name}</span>
          </div>
        </div>
        {toolbar ? <div className="mt-3 w-full max-w-2xl min-w-0">{toolbar}</div> : null}
      </div>
      {actions ? (
        <div className="relative z-10 flex w-full min-w-0 flex-col gap-3 sm:w-auto sm:items-end">
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
          {clockCard}
        </div>
      ) : clockCard}
    </header>
  );
}
