import MobileAppShell from "@/components/MobileAppShell";
import { CYBER_FRAME_OPTIONS, readCyberFrame, saveCyberFrame } from "@/lib/cyber-frame";
import { Check, MessagesSquare } from "lucide-react";
import { useState } from "react";
import "@/styles/mobile-utility-room.css";

export default function MobileFrameRoom() {
  const [selected, setSelected] = useState(() => readCyberFrame());
  const choose = (id: string) => { setSelected(id); saveCyberFrame(id); };
  return <MobileAppShell title="กรอบแชท · ROOM 04"><main className="mobile-utility-room"><header className="mobile-utility-hero"><MessagesSquare /><div><small>ROOM 04 · CHAT FRAME</small><h1>กรอบแชท</h1><p>เลือกกรอบหลักสำหรับการ์ดลูกค้า</p></div></header><section className="mobile-utility-panel"><div className="mobile-frame-grid">{CYBER_FRAME_OPTIONS.map(option => <button type="button" key={option.id} onClick={() => choose(option.id)} className={`mobile-frame-card cyber-frame-card cyber-frame-${option.id} ${selected === option.id ? "is-active" : ""}`}><strong>{option.name}</strong><small>{selected === option.id ? <><Check /> ใช้อยู่</> : option.id.toUpperCase()}</small></button>)}</div></section></main></MobileAppShell>;
}
