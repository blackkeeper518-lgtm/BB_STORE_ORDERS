// ⭐⭐⭐V14 · PROGRESS BAR SELECTION PERSISTENCE
// เพิ่ม activeProgressBarId ใน appearance settings และ fallback pb-01
export const APPEARANCE_EVENT = "bb-appearance-control-change";
export const APPEARANCE_STORAGE_KEY = "bb-appearance-control-v1";
export const APPEARANCE_APP_KEY = "ST_STORE_ORDERS";
export const APPEARANCE_SCOPE_KEY = "global";

export type AppearanceLayer = "base" | "accent" | "background" | "card" | "frame" | "state" | "button" | "chrome" | "radius" | "edge";
export const APPEARANCE_LAYERS: AppearanceLayer[] = ["base", "accent", "background", "card", "frame", "state", "button", "chrome", "radius", "edge"];
export type AppearanceSettings = Record<AppearanceLayer, string> & { glow?: string; blur?: string; kpiGloss?: string; kpiColorMix?: string; activeProgressBarId?: string };
export type BackgroundScene = {
  backgroundKey: string;
  name: string;
  description: string;
  sceneType: string;
  sceneConfig: Record<string, unknown>;
  assetUrl: string;
  posterUrl: string;
  animationProfile: string;
  motionEnabled: boolean;
};

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  base: "balanced-dark",
  accent: "theme-driven",
  background: "ambient-soft",
  card: "surface-gradient",
  frame: "minimal-rail",
  state: "signal",
  button: "gradient",
  chrome: "42",
  radius: "balanced",
  edge: "gradient",
  glow: "0",
  blur: "0",
  kpiGloss: "0.72",
  kpiColorMix: "50",
  activeProgressBarId: "pb-01",
};

export const APPEARANCE_OPTIONS: Record<AppearanceLayer, Array<{ key: string; name: string; description: string }>> = {
  base: [
    { key: "balanced-dark", name: "Balanced Dark", description: "พื้นเข้มที่อ่านข้อมูลชัด ไม่ดึงสายตาเกินไป" },
    { key: "deep-space", name: "Deep Space", description: "พื้นลึกและเงียบ เหมาะกับห้องควบคุม" },
    { key: "soft-contrast", name: "Soft Contrast", description: "ลดความต่างของพื้นและ panel ให้ดูนุ่มขึ้น" },
  ],
  accent: [
    { key: "theme-driven", name: "Theme Driven", description: "ใช้ Primary / Accent จาก app_themes ของ ROOM 04" },
    { key: "primary-led", name: "Primary Led", description: "ให้สี Primary เป็นเส้นนำสายตาหลัก" },
    { key: "accent-led", name: "Accent Led", description: "ให้สี Accent เป็นจุดเน้นหลัก" },
  ],
  background: [
    { key: "ambient-soft", name: "Ambient Soft", description: "แสงพื้นหลังอ่อน วางบน root ชั้นเดียว ไม่ล้น panel" },
    { key: "ambient-corners", name: "Ambient Corners", description: "แสงสองมุมแบบ control room โดยไม่สร้าง hard edge" },
    { key: "event-horizon", name: "Event Horizon", description: "ดาวและ glow แบบฉากหลักจาก BB Cosmic" },
    { key: "star-vault", name: "Star Vault", description: "ดาวหนาแน่นและการเคลื่อนตัวช้า" },
    { key: "neon-rain", name: "Neon Rain", description: "เส้นฝนดิจิทัลพร้อม animation แบบควบคุมได้" },
    { key: "orbital-rings", name: "Orbital Rings", description: "วงแหวนโคจรแบบ HUD" },
    { key: "cosmic-tunnel", name: "Cosmic Tunnel", description: "อุโมงค์แสงด้านหลังสำหรับ control room" },
    { key: "grid-vault", name: "Grid Vault", description: "กริดนิ่งคม ลดสิ่งรบกวนรอบการ์ด" },
    { key: "flat-clean", name: "Flat Clean", description: "พื้นเรียบ ไม่มีแสงตกกระทบขอบการ์ด" },
  ],
  card: [
    { key: "surface-gradient", name: "Surface Gradient", description: "พื้นผิวไล่ระดับจาก global surface" },
    { key: "glass", name: "Glass", description: "โปร่งแสงและเบลอเล็กน้อย" },
    { key: "solid-surface", name: "Solid Surface", description: "พื้นผิวทึบ อ่านง่ายและนิ่ง" },
  ],
  frame: [
    { key: "minimal-rail", name: "Minimal Rail", description: "เส้นขอบเรียบและมีราง accent บาง ๆ" },
    { key: "corner-bracket", name: "Corner Bracket", description: "วงเล็บมุมแบบ HUD" },
    { key: "double-line", name: "Double Line", description: "เส้นคู่สำหรับ panel สำคัญ" },
  ],
  state: [
    { key: "signal", name: "Signal", description: "เขียว / เหลือง / แดง / ฟ้า" },
    { key: "cool", name: "Cool", description: "มิ้นต์ / ทอง / คอรัล / น้ำเงิน" },
    { key: "arcade", name: "Arcade", description: "เขียว / ส้ม / ชมพู / ม่วง" },
  ],
  button: [
    { key: "gradient", name: "Gradient", description: "ปุ่มหลักใช้ไล่สีจาก Primary ไป Accent" },
    { key: "outline", name: "Outline", description: "ปุ่มโปร่งพร้อมเส้นสีธีม" },
    { key: "glass", name: "Glass", description: "ปุ่มโปร่งแสงแบบกระจก" },
    { key: "cut", name: "Cut Corner", description: "ปุ่มตัดมุมสำหรับอารมณ์ HUD" },
  ],
  chrome: [
    { key: "22", name: "จาง", description: "เปิดให้พื้นหลังแสดงผ่านแผงมากขึ้น" },
    { key: "42", name: "กลาง", description: "สมดุลระหว่างพื้นหลังกับแผงกระจก" },
    { key: "58", name: "เข้ม", description: "แผงซ้ายและแผงบนทึบขึ้น อ่านข้อมูลชัด" },
  ],
  radius: [
    { key: "sharp", name: "คม", description: "มุมการ์ดเล็กแบบ HUD" },
    { key: "balanced", name: "กลาง", description: "มุมมาตรฐานของห้องควบคุม" },
    { key: "round", name: "กลม", description: "มุมโค้งเด่นแบบ glass card" },
  ],
  edge: [
    { key: "gradient", name: "Gradient", description: "ขอบไล่แสงตามธีม" },
    { key: "neon", name: "Neon", description: "ขอบเรืองนีออนชัดขึ้น" },
    { key: "rail", name: "Rail", description: "ขอบรางบางและคม" },
    { key: "hud", name: "HUD", description: "ขอบแบบกรอบควบคุม" },
    { key: "minimal", name: "Minimal", description: "ขอบเบา ไม่แย่งสายตา" },
  ],
};

export function normalizeAppearanceSettings(input: Partial<AppearanceSettings> | null | undefined): AppearanceSettings {
  const layers = APPEARANCE_LAYERS.reduce((next, layer) => {
    const raw = String(input?.[layer] ?? "");
    const legacyChrome: Record<string, string> = { dim: "58", balanced: "42", clear: "22" };
    const normalized = layer === "chrome" ? (legacyChrome[raw] || raw) : raw;
    const valid = layer === "chrome"
      ? /^(?:[0-5]?\d|6[0-8])$/.test(normalized)
      : layer === "background"
        ? Boolean(normalized)
        : APPEARANCE_OPTIONS[layer].some(option => option.key === normalized);
    next[layer] = valid ? normalized : DEFAULT_APPEARANCE[layer];
    return next;
  }, {} as Record<AppearanceLayer, string>);
  const normalizeScale = (value: unknown) => {
    const numeric = Number(value);
    return (Number.isFinite(numeric) ? Math.min(1, Math.max(0, numeric)) : 0).toFixed(2);
  };
  const normalizeKpiGloss = (value: unknown) => {
    const numeric = Number(value);
    const fallback = Number(DEFAULT_APPEARANCE.kpiGloss);
    return (Number.isFinite(numeric) ? Math.min(1, Math.max(0, numeric)) : fallback).toFixed(2);
  };
  const normalizeKpiColorMix = (value: unknown) => {
    const numeric = Number(value);
    const fallback = Number(DEFAULT_APPEARANCE.kpiColorMix);
    return String(Math.round(Number.isFinite(numeric) ? Math.min(100, Math.max(0, numeric)) : fallback));
  };
  const rawProgressBar = String(input?.activeProgressBarId ?? DEFAULT_APPEARANCE.activeProgressBarId);
  const activeProgressBarId = /^pb-(?:0[1-9]|[1-6][0-9]|70|71|72|73|74|75|76)$/.test(rawProgressBar) ? rawProgressBar : DEFAULT_APPEARANCE.activeProgressBarId;
  return { ...layers, glow: normalizeScale(input?.glow), blur: normalizeScale(input?.blur), kpiGloss: normalizeKpiGloss(input?.kpiGloss), kpiColorMix: normalizeKpiColorMix(input?.kpiColorMix), activeProgressBarId };
}

export function readAppearanceSettings(): AppearanceSettings {
  if (typeof window === "undefined") return DEFAULT_APPEARANCE;
  try {
    const parsed = JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY) || "null") as Partial<AppearanceSettings> | null;
    return normalizeAppearanceSettings(parsed);
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function saveAppearanceSettings(settings: AppearanceSettings) {
  localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(settings));
  window.dispatchEvent(new CustomEvent(APPEARANCE_EVENT));
}
