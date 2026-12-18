// ⭐⭐⭐V14 · PROGRESS BAR CATALOG RUNTIME
// อ่าน 76 สไตล์จาก ROOM 04 และส่ง activeProgressBarId ให้ทุกห้อง
import { createContext, useContext, useEffect, useMemo, useState, type CSSProperties } from "react";
import { getSupabase } from "@/lib/canonical";
import { refreshServerProjectStatus } from "@/lib/server-project-client";
import { CYBER_THEME_PRESETS, DEFAULT_CYBER_THEME, type CyberTheme } from "@/lib/theme-lab";
import { injectSkin, normalizeSkinRow, tacticalAudio, type SkinConfig, type SkinRow } from "@/lib/darkside-skin-engine";
import { DEFAULT_PROGRESS_BAR_ID, normalizeProgressBarId, PROGRESS_BAR_CATALOG, type ProgressBarStyle } from "@/lib/progress-bar-catalog";
import { APPEARANCE_APP_KEY, APPEARANCE_SCOPE_KEY, DEFAULT_APPEARANCE, normalizeAppearanceSettings, readAppearanceSettings, saveAppearanceSettings, type AppearanceLayer, type AppearanceSettings, type BackgroundScene } from "@/lib/appearance-control";

const GLOBAL_THEME_KEY = "st-bb-global-theme-key-v1";
const GLOBAL_THEME_EVENT = "st-bb-global-theme-change";
const GLOBAL_THEME_PAYLOAD_KEY = "st-bb-global-theme-payload-v1";
const EMPTY_SPACE_BACKGROUND_PREVIEW = "https://sxniplflwkdovfarfbvn.supabase.co/storage/v1/object/public/warp-images/warp/1797560986702-c2597b60-8484-4bca-b141-347435217d8e-image.png";

type GlobalTheme = CyberTheme & SkinConfig & { themeKey: string; description: string; textPrimary: string; textSecondary: string; fontBody: string; fontHeading: string; graphicUrl: string };
type GlobalThemeContextValue = { progressBars: ProgressBarStyle[]; activeProgressBarId: string; selectProgressBar: (id: string) => Promise<boolean>; theme: GlobalTheme; themes: GlobalTheme[]; loading: boolean; connected: boolean; muted: boolean; selectTheme: (theme: GlobalTheme) => Promise<boolean>; selectThemeLocally: (theme: GlobalTheme) => void; refreshThemes: () => Promise<void>; setMuted: (value: boolean) => void; appearance: AppearanceSettings; backgrounds: BackgroundScene[]; selectAppearance: (layer: AppearanceLayer, key: string) => void; selectAppearanceBundle: (settings: Partial<AppearanceSettings>) => void; saveAppearanceBundle: (settings: Partial<AppearanceSettings>) => Promise<boolean> };
const GlobalThemeContext = createContext<GlobalThemeContextValue | null>(null);

function fallbackTheme(): GlobalTheme {
  const skin = normalizeSkinRow({ theme_key: "local-default", name: DEFAULT_CYBER_THEME.name, background_color: DEFAULT_CYBER_THEME.bg, surface_color: DEFAULT_CYBER_THEME.surface, primary_color: DEFAULT_CYBER_THEME.primary, accent_color: DEFAULT_CYBER_THEME.accent }, 0);
  return { ...DEFAULT_CYBER_THEME, ...skin, preset: 0 } as GlobalTheme;
}
function validHex(value: unknown): value is string { return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value); }
function fromRow(row: SkinRow, index: number): GlobalTheme {
  const fallback = CYBER_THEME_PRESETS[index % CYBER_THEME_PRESETS.length] ?? DEFAULT_CYBER_THEME;
  const theme = { version: Number(row.version) || 1, preset: index, name: String(row.name || row.theme_key || `Theme ${index + 1}`), bg: String(row.background_color), surface: String(row.surface_color), primary: String(row.primary_color), accent: String(row.accent_color), border: (["gradient", "neon", "rail", "hud", "minimal"].includes(String(row.border_style)) ? String(row.border_style) : "gradient") as CyberTheme["border"], button: (["solid", "outline", "gradient"].includes(String(row.button_style)) ? String(row.button_style) : "solid") as CyberTheme["button"], radius: Number(row.radius) || 16, glow: Number(row.glow) || 12, motion: row.motion_enabled !== false } satisfies CyberTheme;
  const skin = normalizeSkinRow({ ...row, theme_key: row.theme_key || `theme-${index + 1}`, background_color: theme.bg, surface_color: theme.surface, primary_color: theme.primary, accent_color: theme.accent, radius: theme.radius, glow: theme.glow, motion_enabled: theme.motion }, index);
  return { ...fallback, ...theme, ...skin, preset: index } as GlobalTheme;
}
function fromBackgroundRow(row: Record<string, unknown>, index: number): BackgroundScene {
  const parseConfig = (value: unknown) => {
    if (value && typeof value === "object") return value as Record<string, unknown>;
    if (typeof value === "string") { try { const parsed = JSON.parse(value); return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {}; } catch { return {}; } }
    return {};
  };
  return { backgroundKey: String(row.background_key || `background-${String(index + 1).padStart(3, "0")}`), name: String(row.name || "Cosmic Background"), description: String(row.description || ""), sceneType: String(row.scene_type || row.background_type || "cosmic"), sceneConfig: { ...parseConfig(row.config), ...parseConfig(row.scene_config) }, assetUrl: String(row.asset_url || ""), posterUrl: String(row.poster_url || ""), animationProfile: String(row.animation_profile || "none"), motionEnabled: row.motion_enabled !== false };
}

function excludesAppearanceEffects(pathname: string) {
  return /^\/(?:chats|mobile-inbox|line-chat)(?:\/|$)/i.test(pathname);
}

export function GlobalThemeRuntime({ children, pathname = "/" }: { children: React.ReactNode; pathname?: string }) {
  const [themes, setThemes] = useState<GlobalTheme[]>(() => [fallbackTheme()]);
  const [activeKey, setActiveKey] = useState(() => { try { return localStorage.getItem(GLOBAL_THEME_KEY) || ""; } catch { return ""; } });
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [muted, setMutedState] = useState(() => { try { return localStorage.getItem("darkside-audio-muted-v1") === "true"; } catch { return false; } });
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => readAppearanceSettings());
  const [backgrounds, setBackgrounds] = useState<BackgroundScene[]>([]);
  const [progressBars, setProgressBars] = useState<ProgressBarStyle[]>(PROGRESS_BAR_CATALOG);

  const persistSelection = async (assetType: "theme" | "background" | "other", assetKey: string): Promise<boolean> => {
    try {
      const api = getSupabase("vault");
      if (!api) return false;
      const result = await api.from("app_customization_selections").upsert({ app_key: APPEARANCE_APP_KEY, scope_key: APPEARANCE_SCOPE_KEY, asset_type: assetType, asset_key: assetKey, is_active: true, updated_by: "appearance-control-room" }, { onConflict: "app_key,scope_key,asset_type" });
      return !result.error;
    } catch { return false; /* local state remains the immediate fallback */ }
  };

  const refreshThemes = async () => {
    setLoading(true);
    try {
      const status = await refreshServerProjectStatus();
      if (!status.vault) { setConnected(false); return; }
      const api = getSupabase("vault");
      if (!api) { setConnected(false); return; }
      const base = await api.from("app_themes").select("theme_key,name,description,background_color,surface_color,primary_color,accent_color,border_style,button_style,radius,glow,motion_enabled,is_enabled,sort_order,version").eq("is_enabled", true).order("sort_order", { ascending: true });
      if (base.error) throw base.error;
      const rows = ((base.data ?? []) as SkinRow[]).filter(row => [row.background_color, row.surface_color, row.primary_color, row.accent_color].every(validHex));
      const next = rows.length ? rows.map((row, index) => fromRow(row, index)) : [fallbackTheme()];
      const purpleNeon = next.find(item => /quantum|violet|purple|ultraviolet|plasma/i.test(`${item.themeKey} ${item.name}`)) ?? next[0];
      setThemes(next); setConnected(true);
      next.forEach(item => tacticalAudio.preload(item));
      const backgroundResult = await api.from("app_backgrounds").select("background_key,name,description,background_type,asset_url,poster_url,config,scene_type,scene_config,animation_profile,motion_enabled,sort_order").eq("is_enabled", true).order("sort_order", { ascending: true });
      if (!backgroundResult.error) setBackgrounds((backgroundResult.data ?? []).map((row, index) => fromBackgroundRow(row as Record<string, unknown>, index)));
      const progressResult = await api.from("app_progress_bars").select("id,name,category,css_class,sort_order,is_active").eq("is_active", true).order("sort_order", { ascending: true });
      if (!progressResult.error && Array.isArray(progressResult.data) && progressResult.data.length) {
        setProgressBars(progressResult.data.map((row, index) => ({ id: String(row.id || `pb-${String(index + 1).padStart(2, "0")}`), name: String(row.name || "Progress Bar"), category: String(row.category || "NEON"), cssClass: String(row.css_class || row.id || DEFAULT_PROGRESS_BAR_ID), sortOrder: Number(row.sort_order) || index + 1 })));
      }
      const selection = await api.from("app_customization_selections").select("asset_key").eq("app_key", APPEARANCE_APP_KEY).eq("scope_key", APPEARANCE_SCOPE_KEY).eq("asset_type", "theme").eq("is_active", true).maybeSingle();
      const selectedFromRoom = String(selection.data?.asset_key || "");
      // Keep the browser's explicit choice across refreshes. The ROOM 04 row is
      // only a fallback; an empty/stale row must not reset the local theme.
      let localThemeKey = "";
      try { localThemeKey = localStorage.getItem(GLOBAL_THEME_KEY) || ""; } catch { /* use room fallback */ }
      const localTheme = next.some(item => item.themeKey === localThemeKey) ? localThemeKey : "";
      const roomTheme = next.some(item => item.themeKey === selectedFromRoom) ? selectedFromRoom : "";
      const restoredThemeKey = localTheme || roomTheme || purpleNeon.themeKey;
      setActiveKey(restoredThemeKey);
      try { localStorage.setItem(GLOBAL_THEME_KEY, restoredThemeKey); } catch { /* runtime still has the restored value */ }
      const backgroundSelection = await api.from("app_customization_selections").select("asset_key").eq("app_key", APPEARANCE_APP_KEY).eq("scope_key", APPEARANCE_SCOPE_KEY).eq("asset_type", "background").eq("is_active", true).maybeSingle();
      const selectedBackground = String(backgroundSelection.data?.asset_key || "");
      const otherSelection = await api.from("app_customization_selections").select("asset_key").eq("app_key", APPEARANCE_APP_KEY).eq("scope_key", APPEARANCE_SCOPE_KEY).eq("asset_type", "other").eq("is_active", true).maybeSingle();
      if (otherSelection.data?.asset_key) { try { const saved = JSON.parse(String(otherSelection.data.asset_key)) as Partial<AppearanceSettings>; const merged = normalizeAppearanceSettings({ ...saved, ...(selectedBackground ? { background: selectedBackground } : {}) }); setAppearance(merged); saveAppearanceSettings(merged); } catch { /* keep local */ } }
      else if (selectedBackground) setAppearance(current => normalizeAppearanceSettings({ ...current, background: selectedBackground }));
      const progressSetting = await api.from("appearance_settings").select("id,active_progress_bar_id,updated_at").eq("id", 1).maybeSingle();
      const databaseProgressId = normalizeProgressBarId(progressSetting.data?.active_progress_bar_id);
      if (!progressSetting.error && progressSetting.data?.active_progress_bar_id) {
        setAppearance(current => normalizeAppearanceSettings({ ...current, activeProgressBarId: databaseProgressId }));
      }
    } catch { setConnected(false); } finally { setLoading(false); }
  };
  useEffect(() => { void refreshThemes(); }, []);
  useEffect(() => { const sync = () => { try { setActiveKey(localStorage.getItem(GLOBAL_THEME_KEY) || ""); } catch {} }; window.addEventListener(GLOBAL_THEME_EVENT, sync); window.addEventListener("storage", sync); return () => { window.removeEventListener(GLOBAL_THEME_EVENT, sync); window.removeEventListener("storage", sync); }; }, []);
  const theme = useMemo(() => themes.find(item => item.themeKey === activeKey) ?? themes[0] ?? fallbackTheme(), [activeKey, themes]);
  useEffect(() => { injectSkin(theme); tacticalAudio.preload(theme); try { localStorage.setItem(GLOBAL_THEME_PAYLOAD_KEY, JSON.stringify(theme)); localStorage.removeItem("st-bb-global-public-config-v1"); } catch {} }, [theme]);
  const selectThemeLocally = (next: GlobalTheme) => { setActiveKey(next.themeKey); tacticalAudio.play("switch", next); try { localStorage.setItem(GLOBAL_THEME_KEY, next.themeKey); window.dispatchEvent(new CustomEvent(GLOBAL_THEME_EVENT)); } catch {} };
  const selectTheme = async (next: GlobalTheme) => { selectThemeLocally(next); return persistSelection("theme", next.themeKey); };
  const selectAppearance = (layer: AppearanceLayer, key: string) => { setAppearance(current => { const next = normalizeAppearanceSettings({ ...current, [layer]: key }); try { saveAppearanceSettings(next); void persistSelection(layer === "background" ? "background" : "other", layer === "background" ? key : JSON.stringify(next)); } catch {} return next; }); };
  const selectAppearanceBundle = (settings: Partial<AppearanceSettings>) => { setAppearance(current => { const next = normalizeAppearanceSettings({ ...current, ...settings }); try { saveAppearanceSettings(next); void persistSelection("other", JSON.stringify(next)); if (next.background !== current.background) void persistSelection("background", next.background); } catch {} return next; }); };
  const saveAppearanceBundle = async (settings: Partial<AppearanceSettings>) => {
    const next = normalizeAppearanceSettings({ ...appearance, ...settings });
    setAppearance(next);
    try { saveAppearanceSettings(next); } catch { /* Vault remains the shared source when available */ }
    const saved = await persistSelection("other", JSON.stringify(next));
    if (next.background !== appearance.background) await persistSelection("background", next.background);
    return saved;
  };
  const activeProgressBarId = normalizeProgressBarId(appearance.activeProgressBarId);
  const selectProgressBar = async (id: string) => {
    const nextId = normalizeProgressBarId(id);
    const next = normalizeAppearanceSettings({ ...appearance, activeProgressBarId: nextId });
    setAppearance(next);
    try { saveAppearanceSettings(next); } catch { /* local fallback */ }
    let saved = false;
    try {
      const api = getSupabase("vault");
      const result = await api.from("appearance_settings").upsert({ id: 1, active_progress_bar_id: nextId }, { onConflict: "id" });
      saved = !result.error;
    } catch { /* selection remains local */ }
    if (!saved) saved = await persistSelection("other", JSON.stringify(next));
    return saved;
  };
  const setMuted = (value: boolean) => { setMutedState(value); tacticalAudio.setMuted(value); };
  const chromeValue = Number(appearance.chrome);
  const chromePercent = Math.min(68, Math.max(0, Number.isFinite(chromeValue) ? chromeValue : 42));
  const glowScale = Math.min(1, Math.max(0, Number(appearance.glow) || 0));
  const blurScale = Math.min(1, Math.max(0, Number(appearance.blur) || 0));
  const kpiGlossScale = Math.min(1, Math.max(0, Number(appearance.kpiGloss ?? DEFAULT_APPEARANCE.kpiGloss)));
  const kpiEdgeHighlightOpacity = 0.18 + kpiGlossScale * 0.72;
  const kpiColorMixPercent = Math.min(100, Math.max(0, Number(appearance.kpiColorMix ?? DEFAULT_APPEARANCE.kpiColorMix)));
  const effectsExcluded = excludesAppearanceEffects(pathname);
  const activeBackground = backgrounds.find(item => item.backgroundKey === appearance.background);
  const activeBackgroundUrl = activeBackground?.assetUrl || String(activeBackground?.sceneConfig.image_url || activeBackground?.sceneConfig.imageUrl || activeBackground?.sceneConfig.background_url || activeBackground?.sceneConfig.graphic_url || "") || (appearance.background ? EMPTY_SPACE_BACKGROUND_PREVIEW : "");
  const runtimeStyle = {
    "--appearance-chrome-opacity": `${chromePercent}%`,
    "--appearance-glow-scale": String(glowScale),
    "--appearance-glow-6": `${6 * glowScale}px`,
    "--appearance-glow-7": `${7 * glowScale}px`,
    "--appearance-glow-16": `${16 * glowScale}px`,
    "--appearance-glow-18": `${18 * glowScale}px`,
    "--appearance-glow-24": `${24 * glowScale}px`,
    "--appearance-glow-radius": `${22 * glowScale}px`,
    "--appearance-backdrop-blur": `${18 * blurScale}px`,
    "--appearance-chat-glow-scale": String(glowScale),
    "--appearance-chat-blur": `${Math.round(14 * blurScale)}px`,
    "--kpi-gloss-opacity": String(kpiGlossScale),
    "--kpi-edge-highlight-opacity": String(kpiEdgeHighlightOpacity),
    "--kpi-color-mix": `${kpiColorMixPercent}%`,
    "--global-background-image": activeBackgroundUrl ? `url("${activeBackgroundUrl.replace(/"/g, "\\\"")}")` : "none",
    ...(!effectsExcluded ? { "--global-glow": `${Math.max(0, Number(theme.glow) || 0) * glowScale}px` } : {}),
  } as CSSProperties;
  return <GlobalThemeContext.Provider value={{ progressBars, activeProgressBarId, selectProgressBar, theme, themes, loading, connected, selectTheme, selectThemeLocally, refreshThemes, muted, setMuted, appearance, backgrounds, selectAppearance, selectAppearanceBundle, saveAppearanceBundle }}><div className="global-theme-runtime" style={runtimeStyle} data-global-theme={theme.themeKey} data-global-border={theme.border} data-global-button={theme.button} data-global-motion={theme.motion ? "on" : "off"} data-appearance-effects-excluded={effectsExcluded ? "true" : "false"} data-appearance-glow={appearance.glow ?? "0"} data-appearance-blur={appearance.blur ?? "0"} data-appearance-base={appearance.base} data-appearance-accent={appearance.accent} data-appearance-background={appearance.background} data-appearance-card={appearance.card} data-appearance-frame={appearance.frame} data-appearance-state={appearance.state} data-appearance-button={appearance.button} data-appearance-chrome={appearance.chrome} data-appearance-radius={appearance.radius} data-appearance-edge={appearance.edge} data-background-animation={backgrounds.find(item => item.backgroundKey === appearance.background)?.animationProfile || "none"}>{children}</div></GlobalThemeContext.Provider>;
}
export function useGlobalThemeRuntime() { const value = useContext(GlobalThemeContext); if (!value) throw new Error("useGlobalThemeRuntime must be used inside GlobalThemeRuntime"); return value; }
