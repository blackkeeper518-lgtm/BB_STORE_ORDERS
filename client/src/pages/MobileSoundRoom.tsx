import MobileAppShell from "@/components/MobileAppShell";
import { getSupabase } from "@/lib/canonical";
import { readInboxOrderPageSounds, setInboxOrderPageSound } from "@/lib/chat-notifications";
import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import "@/styles/mobile-utility-room.css";

type Sound = { key: string; name: string; eventType: string };
export default function MobileSoundRoom() {
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [selected, setSelected] = useState(() => readInboxOrderPageSounds().__default__ ?? "");
  useEffect(() => { let cancelled = false; const load = async () => { const api = getSupabase("vault"); if (!api) return; const result = await api.from("app_sounds").select("sound_key,name,event_type").eq("is_enabled", true).order("sort_order", { ascending: true }); if (!cancelled && !result.error) setSounds((result.data ?? []).map(row => ({ key: String(row.sound_key ?? ""), name: String(row.name ?? row.sound_key ?? "เสียงแจ้งเตือน"), eventType: String(row.event_type ?? "custom") })).filter(item => item.key)); }; void load(); return () => { cancelled = true; }; }, []);
  const choose = (value: string) => { setSelected(value); setInboxOrderPageSound("__default__", value || null); };
  return <MobileAppShell title="เสียง · ROOM 04"><main className="mobile-utility-room"><header className="mobile-utility-hero"><Volume2 /><div><small>ROOM 04 · PUBLIC.APP_SOUNDS</small><h1>เสียงแจ้งเตือน</h1><p>เลือกเสียงกลางสำหรับระบบมือถือ</p></div></header><section className="mobile-utility-panel"><label className="mobile-sound-select"><span>เสียงสำรองสำหรับ Order</span><select value={selected} onChange={event => choose(event.target.value)}><option value="">เสียงสังเคราะห์เริ่มต้น</option>{sounds.map(sound => <option value={sound.key} key={sound.key}>{sound.name} · {sound.eventType}</option>)}</select></label>{!sounds.length ? <p className="mobile-utility-empty">ยังไม่พบเสียงจาก ROOM 04</p> : null}</section></main></MobileAppShell>;
}
