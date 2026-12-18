import MobileAppShell from "@/components/MobileAppShell";
import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";
import { getSupabase } from "@/lib/canonical";
import type { BackgroundScene } from "@/lib/appearance-control";
import { Check, ImagePlus, RefreshCw, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import "@/styles/mobile-utility-room.css";

function imageUrl(row: BackgroundScene) {
  return String(row.sceneConfig.image_url || row.sceneConfig.imageUrl || row.sceneConfig.asset_url || row.sceneConfig.background_url || row.sceneConfig.graphic_url || "");
}

export default function MobileBackgroundRoom() {
  const { appearance, backgrounds, loading, connected, selectAppearance, refreshThemes } = useGlobalThemeRuntime();
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadBackground = async (file: File) => {
    if (!file.type.startsWith("image/")) { setMessage("รองรับเฉพาะไฟล์ภาพเท่านั้น"); return; }
    if (file.size > 15 * 1024 * 1024) { setMessage("ไฟล์ใหญ่เกิน 15 MB"); return; }
    const api = getSupabase("vault");
    if (!api) { setMessage("ยังเชื่อม ROOM 04 ไม่ได้"); return; }
    setBusy(true); setMessage("กำลังส่งภาพเข้า Warp Drive…");
    try {
      const extension = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const id = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const path = `warp/backgrounds/${id}.${extension}`;
      const upload = await api.storage.from("warp-images").upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
      if (upload.error) throw upload.error;
      const publicUrl = api.storage.from("warp-images").getPublicUrl(path).data.publicUrl;
      const key = `uploaded-${id}`;
      const name = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Uploaded Background";
      const insert = await api.from("app_backgrounds").insert({ background_key: key, name, description: "ภาพที่อัปโหลดจาก Mobile Background Room · ROOM 04 Warp Drive", scene_type: "image", scene_config: { image_url: publicUrl, storage_bucket: "warp-images", storage_path: path }, animation_profile: "none", motion_enabled: false, is_enabled: true, sort_order: 900 });
      if (insert.error) throw insert.error;
      setMessage(`อัปโหลดสำเร็จ · ${name}`);
      await refreshThemes();
    } catch (error) {
      setMessage(`อัปโหลดไม่สำเร็จ · ${error instanceof Error ? error.message : "ตรวจสิทธิ์ Storage/ตารางกลาง"}`);
    } finally { setBusy(false); }
  };

  const handleFiles = (files: FileList | File[]) => {
    const file = Array.from(files)[0];
    if (file) void uploadBackground(file);
  };

  return <MobileAppShell title="พื้นหลัง · ROOM 04">
    <main className="mobile-utility-room">
      <header className="mobile-utility-hero"><ImagePlus /><div><small>ROOM 04 · WARP DRIVE {connected ? "· CONNECTED" : "· CHECKING"}</small><h1>พื้นหลังแอป</h1><p>เลือกจาก app_backgrounds หรือโยนไฟล์ภาพเข้า Warp Drive ได้ทันที</p></div><button type="button" className="mobile-utility-refresh" onClick={() => void refreshThemes()} aria-label="รีเฟรชพื้นหลัง"><RefreshCw className={loading ? "animate-spin" : ""} /></button></header>
      <section className={`mobile-utility-upload ${dragging ? "is-dragging" : ""}`} onClick={() => !busy && fileRef.current?.click()} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); handleFiles(event.dataTransfer.files); }} role="button" tabIndex={0} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") fileRef.current?.click(); }}>
        <UploadCloud /><strong>{busy ? "กำลังอัปโหลด…" : "โยนไฟล์ภาพมาที่นี่"}</strong><span>หรือกดเพื่อเลือกไฟล์ · JPG / PNG / WEBP · ไม่เกิน 15 MB</span><input ref={fileRef} hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={event => { handleFiles(event.target.files ?? []); event.currentTarget.value = ""; }} />
      </section>
      {message ? <p className="mobile-utility-message" role="status">{message}</p> : null}
      <section className="mobile-utility-panel"><div className="mobile-background-heading"><div><h2>ฉากหลังจากโต๊ะกลาง</h2><p>เลือกแล้วบันทึก selection กลางให้ทุกห้องใช้ร่วมกัน</p></div><span>{backgrounds.length} ฉาก</span></div><div className="mobile-background-grid mobile-background-grid-visual">{backgrounds.map(row => { const src = imageUrl(row); return <button type="button" key={row.backgroundKey} className={`mobile-background-card ${appearance.background === row.backgroundKey ? "is-active" : ""}`} onClick={() => selectAppearance("background", row.backgroundKey)}>{src ? <img src={src} alt="" loading="lazy" /> : <span className="mobile-background-preview" data-scene={row.sceneType} /> }<span className="mobile-background-card-copy"><strong>{row.name}</strong><small>{appearance.background === row.backgroundKey ? <><Check /> ใช้อยู่</> : row.description || row.sceneType}</small></span></button>; })}</div>{!loading && !backgrounds.length ? <div className="mobile-utility-empty">ยังไม่พบรายการใน app_backgrounds</div> : null}</section>
    </main>
  </MobileAppShell>;
}
