import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CircleDot,
  Database,
  GitBranch,
  KeyRound,
  MessageCircle,
  PackageCheck,
  Palette,
  RadioTower,
  Send,
  ServerCog,
  ShieldCheck,
  Skull,
  Table2,
  Truck,
  Wrench,
} from "lucide-react";

const envMap = [
  { number: "1", room: "ROOM 01", title: "ORDER PIPELINE", env: "ORDER_SUPABASE_URL", tone: "cyan", detail: "ดักจับ ตรวจบิล แยกใบชนะ/ใบเปลี่ยน และคุมคิวออเดอร์" },
  { number: "2", room: "ROOM 02", title: "CHAT INTAKE", env: "CHAT_SUPABASE_URL", tone: "pink", detail: "ดูดแชท แยกลูกค้า/เพจ และปาดออเดอร์ลง ECLIPSE" },
  { number: "3", room: "ROOM 03", title: "SHIPPING RETURN", env: "TRACKING_SUPABASE_URL", tone: "amber", detail: "จับคู่เลขพัสดุ เลือก Token และส่งเลขกลับ Facebook" },
  { number: "4", room: "ROOM 04", title: "PRIVATE VAULT / THEME", env: "VAULT_SUPABASE_URL", tone: "violet", detail: "ธีม สี แสง เสียง GIF กรอบแชท และของเท่ทั้งหมด" },
  { number: "5", room: "ROOM 05", title: "PROJECT + SYSTEM CONTROL", env: "ROOM5_SUPABASE_URL", tone: "green", detail: "Code Vault, System Monitor และโน้ตคุยงาน — อยู่ระหว่างต่อ" },
] as const;

const pipelineStages = [
  { code: "02-A", icon: "💬", title: "CHAT CAPTURE", name: "ดูดแชท", detail: "รับข้อความจาก Facebook/LINE แล้วเก็บต้นฉบับไว้ในสาย Chat", tone: "pink" },
  { code: "02-B", icon: "🔀", title: "SPEAKER ROUTER", name: "ทางแยก Speaker", detail: "แยกลูกค้าออกจากเพจ ไปยัง Cust_Chat และ Pg_Chat", tone: "pink" },
  { code: "02-C", icon: "🌑", title: "ECLIPSE CAPTURE", name: "ดักจับออเดอร์", detail: "ปาดออเดอร์จากข้อความสรุปแล้วลงโต๊ะ 🌑ECLIPSE_xXx_PROTOCOL", tone: "violet" },
  { code: "01-A", icon: "🐘", title: "GET FROM ELEPHANT NODE", name: "Get ดาต้า", detail: "ดึงชุดข้อมูลจากโหนดช้างโดยตรง เพื่อลดการข้าม API หลายทอด", tone: "cyan" },
  { code: "01-B", icon: "🧾", title: "BILL MODIFIER CHECK", name: "แยกบิลและตรวจการเปลี่ยน", detail: "เทียบสินค้า จำนวน COD ชื่อ เบอร์ ที่อยู่ และขนส่ง; เหลือบิลล่าสุดเพียงใบเดียวก่อนบันทึก", tone: "cyan" },
  { code: "01-C", icon: "🗝️", title: "HERMES ARCHIVE", name: "โต๊ะหลัก", detail: "ออเดอร์ใหม่ที่ผ่านตลอด และใบชนะในกลุ่ม threadId", tone: "cyan" },
  { code: "01-D", icon: "🌀", title: "SINGULARITY EXCHANGE", name: "โต๊ะแก้ไข", detail: "เก็บใบเปลี่ยนข้อมูลเก่าและใบเปลี่ยนข้อมูลล่าสุดเป็นหลักฐาน", tone: "amber" },
  { code: "01-E", icon: "💀", title: "THANATOS DEATH NOTE", name: "โต๊ะทวน/โต๊ะแพ้", detail: "เก็บบอททวน ขยะในฟิว และใบที่แพ้ในกลุ่ม ไม่ใช่ใบชนะ", tone: "slate" },
  { code: "01-F", icon: "🌌", title: "MULTIVERSE NEXUS", name: "วิวกลาง", detail: "รวมข้อมูลจาก HERMES และ SINGULARITY สำหรับอ่านต่อ", tone: "violet" },
  { code: "01-G", icon: "🛰️", title: "PIONEER CAPSULE", name: "คิวส่ง Telegram", detail: "เลือกเฉพาะรายการที่ยังไม่มีสถานะส่งสำเร็จ", tone: "amber" },
  { code: "01-H", icon: "🌟", title: "GENESIS HISTORY", name: "ประวัติถาวร", detail: "ออเดอร์ที่ส่ง Telegram สำเร็จแล้ว ไม่กลับเข้าคิวซ้ำ", tone: "green" },
  { code: "03-A", icon: "🦅", title: "ROGUE SHIPPING", name: "รวมออเดอร์กับเลขพัสดุ", detail: "ดึง Genesis History มาจับคู่กับ parcels", tone: "amber" },
  { code: "03-B", icon: "⛩️", title: "VOID GATEWAY", name: "ส่งเลขกลับ Facebook", detail: "เลือก Token ของเพจให้ตรงกับผู้รับ แล้วส่งเลขพัสดุ", tone: "green" },
] as const;

const rooms = [
  {
    id: "room-01",
    alias: "room-01-order",
    number: "ROOM 01",
    title: "ORDER PIPELINE",
    icon: "🧾",
    tone: "cyan",
    env: "ORDER_SUPABASE_URL",
    summary: "ศูนย์กลางตรวจบิล ออเดอร์ และคิวส่ง Telegram",
    source: "🌑 ECLIPSE_xXx_PROTOCOL → Get จากโหนดช้าง",
    tables: ["🗝️HERMES_ARCHIVE", "🌀SINGULARITY_xXx_EXCHANGE", "🌌MULTIVERSE_xXx_NEXUS · VIEW", "🛰️PIONEER_xXx_CAPSULE · VIEW", "🌟GENESIS_xXx_HISTORY · HISTORY", "💀THANATOS_xXx_DEATH_NOTE"],
    does: ["รับบิลล่าสุดจาก ECLIPSE และตรวจข้อมูลที่เปลี่ยน", "คัดให้เหลือบิลสุดท้ายเพียงใบเดียวก่อนบันทึก", "แยกใบชนะ ใบเปลี่ยน ใบแพ้ และใบทวน", "จัดคิว Telegram และเก็บประวัติเมื่อส่งสำเร็จ"],
    avoid: ["ห้ามนับ CHANGE_AUDIT เป็นออเดอร์เพิ่ม", "ห้ามส่งใบเก่าหรือใบแพ้ซ้ำ", "ห้ามให้หน้าเว็บสร้างสถานะแทน Workflow", "ห้ามเอาเลขพัสดุมาปนเป็นเจ้าของสถานะ Order"],
  },
  {
    id: "room-02",
    alias: "room-02-chat",
    number: "ROOM 02",
    title: "CHAT INTAKE",
    icon: "💬",
    tone: "pink",
    env: "CHAT_SUPABASE_URL",
    summary: "จุดเริ่มต้นของแชทและการดักจับออเดอร์",
    source: "ดูดแชท → ทางแยก Speaker → Cust/Pg Chat → ECLIPSE",
    tables: ["Cust_Chat⭐BINARY_xXx_STAR", "Pg_Chat⭐BINARY_xXx_STAR", "inbox_alerts", "🌈MILKY_WAY_xXx_TOKEN _PAGE"],
    does: ["เก็บข้อความต้นฉบับของลูกค้าและเพจ", "แยก speaker ให้ถูกฝั่งก่อนปาดออเดอร์", "ส่งข้อมูลสรุปออเดอร์ลง ECLIPSE", "รองรับ Web Chat, Mobile Inbox และ LINE ในลำดับถัดไป"],
    avoid: ["ห้ามใช้ chat_link_key เป็นคีย์ข้อความ", "ห้ามให้หน้าเว็บนับ ECLIPSE แทนการนับออเดอร์สุดท้าย", "ห้ามเอา layout Mobile มาทับ Web", "LINE_CHANNEL_ACCESS_TOKEN ยังเป็นช่องต่อภายหลัง"],
  },
  {
    id: "room-03",
    alias: "room-03-parcel",
    number: "ROOM 03",
    title: "SHIPPING RETURN",
    icon: "🚚",
    tone: "amber",
    env: "TRACKING_SUPABASE_URL",
    summary: "จับคู่เลขพัสดุและส่งเลขกลับเข้าห้องแชทของลูกค้า",
    source: "GENESIS HISTORY + parcels → ROGUE → VOID",
    tables: ["parcels", "🦅ROGUE_xXx_SHIPPINGzV2 · VIEW", "⛩️VOID_xXx_GATEWAYz · VIEW", "🌈MILKY_WAY_xXx_TOKEN _PAGE"],
    does: ["รวมเลขพัสดุกับข้อมูลออเดอร์ที่ส่งสำเร็จแล้ว", "เลือก Page Token ให้ตรงกับผู้รับ", "ส่งเลขพัสดุกลับ Facebook", "บันทึกสถานะและเวลาเมื่อส่งสำเร็จ"],
    avoid: ["ห้ามให้ Parcel เป็นเจ้าของสถานะ Order", "ห้ามเดา column จาก ROOM อื่น", "ห้ามส่งเลขซ้ำเมื่อสถานะเป็น SENT แล้ว", "ห้ามเลือก Token ข้ามเพจ"],
  },
  {
    id: "room-04-vault",
    alias: "room-04-private-vault",
    number: "ROOM 04",
    title: "PRIVATE VAULT / THEME",
    icon: "🎨",
    tone: "violet",
    env: "VAULT_SUPABASE_URL",
    summary: "พื้นที่ความเท่: 100 สี 100 กรอบแชท ภาพ เสียง แสง และ GIF",
    source: "Vault Supabase Project แยกบัญชีจาก ROOM 1–3",
    tables: ["app_themes", "app_backgrounds", "app_chat_frames", "app_sounds", "sales_script_cards", "app_customization_selections"],
    does: ["ควบคุม Theme และ Appearance ของระบบ", "เก็บภาพ Script Sound GIF และกรอบแชท", "ให้แต่ละเครื่องเลือกความเท่ของตัวเองได้", "เป็น Theme Source โดยไม่เปลี่ยน Active Room ของหน้าอื่น"],
    avoid: ["ห้ามเปลี่ยนค่า ENV 1–5 ตามชื่อธีม", "ห้ามให้ Theme Source ทำให้หน้า Order กลายเป็น ROOM 04", "ห้ามนำ Vault key ไปใช้แทน Order/Chat/Tracking", "แก้ Theme ได้ แต่ต้องไม่ทำให้ Data Contract ของ Room อื่นเปลี่ยน"],
  },
  {
    id: "room-05-system",
    alias: "room-05-project-system",
    number: "ROOM 05",
    title: "PROJECT + SYSTEM CONTROL",
    icon: "🛠️",
    tone: "green",
    env: "ROOM5_SUPABASE_URL",
    summary: "ห้องควบคุมโปรเจกต์และระบบ — กำลังต่อ ไม่ใช่สายขายโดยตรง",
    source: "ROOM5 Supabase Project แยกบัญชีจาก ROOM 04",
    tables: ["Code Vault", "System Monitor", "Work Notes", "Pipeline Health", "System Alerts"],
    does: ["เก็บโค้ดและไฟล์โปรเจกต์", "ดูสถานะระบบและสุขภาพ Pipeline", "เก็บโน้ตคุยงานกับประวัติการตัดสินใจ", "เป็นพื้นที่ต่อยอดสำหรับ n8n run และ backend health"],
    avoid: ["ยังไม่ย้าย Logic ของ ROOM 1–3 มารวมในห้องนี้", "ห้ามใช้เป็น Order database แทน ROOM 01", "ห้ามผูก Theme ของ ROOM 04 เข้ากับ System Control", "ส่วนนี้ยังไม่ถือว่าเสร็จสมบูรณ์"],
  },
] as const;

const toneClasses = {
  cyan: { border: "border-cyan-300/20", bg: "bg-cyan-400/[0.055]", text: "text-cyan-100", soft: "text-cyan-200/65" },
  pink: { border: "border-fuchsia-300/20", bg: "bg-fuchsia-400/[0.055]", text: "text-fuchsia-100", soft: "text-fuchsia-200/65" },
  amber: { border: "border-amber-300/20", bg: "bg-amber-400/[0.055]", text: "text-amber-100", soft: "text-amber-200/65" },
  violet: { border: "border-violet-300/20", bg: "bg-violet-400/[0.055]", text: "text-violet-100", soft: "text-violet-200/65" },
  green: { border: "border-emerald-300/20", bg: "bg-emerald-400/[0.055]", text: "text-emerald-100", soft: "text-emerald-200/65" },
  slate: { border: "border-slate-300/20", bg: "bg-slate-400/[0.055]", text: "text-slate-100", soft: "text-slate-200/65" },
} as const;

type Tone = keyof typeof toneClasses;

function Badge({ children, tone = "cyan" as Tone }: { children: React.ReactNode; tone?: Tone }) {
  const colors = toneClasses[tone];
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] ${colors.border} ${colors.bg} ${colors.text}`}>{children}</span>;
}

function Panel({ title, children, tone = "cyan" as Tone }: { title: string; children: React.ReactNode; tone?: Tone }) {
  const colors = toneClasses[tone];
  return <div className={`rounded-2xl border p-4 ${colors.border} ${colors.bg}`}><p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${colors.text}`}>{title}</p><div className="mt-3">{children}</div></div>;
}

function FlowNode({ stage }: { stage: (typeof pipelineStages)[number] }) {
  const colors = toneClasses[stage.tone as Tone];
  return <div className={`group rounded-2xl border p-4 transition hover:-translate-y-0.5 ${colors.border} ${colors.bg}`}>
    <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/20 text-xl">{stage.icon}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`font-mono text-[9px] font-bold tracking-[0.16em] ${colors.soft}`}>{stage.code}</span><Badge tone={stage.tone as Tone}>{stage.title}</Badge></div><h3 className="mt-2 text-sm font-semibold text-white">{stage.name}</h3><p className="mt-1 text-xs leading-5 text-slate-300/70">{stage.detail}</p></div></div>
  </div>;
}

export default function SystemManual() {
  return <main className="system-manual min-h-screen overflow-hidden bg-[#070912] text-slate-100">
    <div className="system-manual-backdrop pointer-events-none fixed inset-0 opacity-60 [background-image:radial-gradient(circle_at_12%_8%,rgba(24,185,255,.16),transparent_28%),radial-gradient(circle_at_88%_20%,rgba(194,74,255,.13),transparent_26%),linear-gradient(rgba(255,255,255,.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.025)_1px,transparent_1px)] [background-size:auto,auto,32px_32px,32px_32px]" />
    <div className="system-manual-content relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10">
      <header className="system-manual-hero relative overflow-hidden rounded-[2rem] border border-cyan-300/20 bg-[#0d1425]/90 p-6 shadow-2xl shadow-cyan-950/20 backdrop-blur-xl sm:p-9">
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end"><div className="max-w-4xl"><div className="mb-4 flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-200/70"><BookOpen className="h-4 w-4" /> BB STORE · SYSTEM MANUAL · OPERATIONS MAP</div><h1 className="text-3xl font-semibold tracking-tight text-white sm:text-5xl">แผนผังระบบที่แอดมินอ่านแล้วรู้ว่าออเดอร์อยู่ตรงไหน</h1><p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300/75 sm:text-base">คู่มือฉบับใหม่ของ BB STORE ตั้งแต่ดูดแชท ดักจับออเดอร์ แยกบิล ส่ง Telegram เก็บประวัติ จับคู่เลขพัสดุ และส่งกลับ Facebook โดยคงค่า ENV เดิม 1–5 ให้เชิร์ฟและ GIF ใช้งานต่อได้เหมือนเดิม</p></div><div className="flex flex-wrap gap-2 lg:max-w-xs lg:justify-end"><Badge tone="cyan"><KeyRound className="mr-1.5 h-3.5 w-3.5" /> ENV 1–5 LOCKED</Badge><Badge tone="green"><ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> READ CONTRACT</Badge></div></div>
      </header>

      <nav aria-label="Room manual navigation" className="sticky top-3 z-20 mt-4 overflow-x-auto rounded-2xl border border-cyan-300/20 bg-[#0a1220]/95 p-2 shadow-lg shadow-cyan-950/20 backdrop-blur-xl"><div className="flex min-w-max gap-2"><a href="#system-map" className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[10px] font-semibold tracking-[0.12em] text-slate-100">MAP</a>{rooms.map(room => <a key={room.id} href={`#${room.id}`} className={`rounded-xl border px-3 py-2 text-[10px] font-semibold tracking-[0.12em] ${toneClasses[room.tone].border} ${toneClasses[room.tone].bg} ${toneClasses[room.tone].text}`}>{room.number.replace("ROOM ", "")} · {room.title}</a>)}</div></nav>

      <section id="system-map" className="mt-8 scroll-mt-24 rounded-[2rem] border border-white/10 bg-[#0a1220]/90 p-5 shadow-xl shadow-cyan-950/10 sm:p-7"><div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end"><div><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-300/70">MASTER DATA FLOW · CURRENT LOGIC</p><h2 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">จากแชทถึงเลขพัสดุในเส้นเดียว</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300/75">หน้าเว็บมีหน้าที่อ่านและช่วยแอดมินมองงาน ส่วนการดักจับ ตรวจบิล ส่ง Telegram และส่งเลขพัสดุเป็นงานของ Workflow/ฐานข้อมูลตามเจ้าของสาย</p></div><Badge tone="violet"><GitBranch className="mr-1.5 h-3.5 w-3.5" /> SOURCE OF TRUTH · WORKFLOW + TABLE</Badge></div><div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
        ["💬", "CHAT INTAKE", "ดูดแชทและปาดออเดอร์", "pink"], ["🌑", "ORDER CAPTURE", "ECLIPSE ดักจับข้อความสรุป", "violet"], ["🧾", "BILL DECISION", "เหลือบิลล่าสุดใบเดียว", "cyan"], ["📡", "DELIVERY RETURN", "Telegram → Tracking → Facebook", "amber"],
      ].map(([icon, title, detail, tone], index) => <div key={title} className="flex items-center gap-3">{index ? <ArrowRight className="hidden h-4 w-4 shrink-0 text-white/30 lg:block" /> : null}<div className={`w-full rounded-2xl border p-4 ${toneClasses[tone as Tone].border} ${toneClasses[tone as Tone].bg}`}><span className="text-xl">{icon}</span><p className={`mt-3 text-[10px] font-bold tracking-[0.14em] ${toneClasses[tone as Tone].soft}`}>{title}</p><p className="mt-1 text-xs leading-5 text-white/75">{detail}</p></div></div>)} </div><div className="mt-5 rounded-2xl border border-violet-300/20 bg-violet-400/[0.045] p-4"><p className="font-mono text-xs leading-7 text-violet-100/85">ROOM 02 · CHAT → 🌑 ECLIPSE → Get โหนดช้าง → BILL MODIFIER → 🗝️ HERMES / 🌀 SINGULARITY / 💀 THANATOS → 🌌 MULTIVERSE → 🛰️ PIONEER → 🌟 GENESIS → 🦅 ROGUE → ⛩️ VOID → Facebook</p></div></section>

      <section className="mt-8"><div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-300/70">ENVIRONMENT CONTRACT</p><h2 className="mt-2 text-2xl font-semibold text-white">เลข ENV เดิม แต่ชื่อหน้าที่ชัดขึ้น</h2></div><Badge tone="green"><CheckCircle2 className="mr-1.5 h-3.5 w-3.5" /> ไม่เปลี่ยนเลข</Badge></div><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">{envMap.map(item => <div key={item.number} className={`rounded-2xl border p-4 ${toneClasses[item.tone].border} ${toneClasses[item.tone].bg}`}><div className="flex items-center justify-between"><span className={`text-2xl font-black ${toneClasses[item.tone].text}`}>{item.number}</span><span className="text-[9px] font-bold tracking-[0.16em] text-white/40">ENV</span></div><p className={`mt-3 text-[10px] font-bold tracking-[0.12em] ${toneClasses[item.tone].text}`}>{item.room}</p><p className="mt-1 text-xs font-semibold text-white">{item.title}</p><code className="mt-3 block break-all rounded-lg border border-white/10 bg-black/20 p-2 text-[10px] text-white/70">{item.env}</code><p className="mt-3 text-[11px] leading-5 text-slate-300/65">{item.detail}</p></div>)}</div><p className="mt-3 text-xs leading-5 text-slate-400/70">ROOM 01–03 คือสายงานหลักของระบบปัจจุบัน ใช้ชื่อ ENV แยก lane ตามโค้ดเดิม ส่วน ROOM 04 และ ROOM 05 อยู่คนละ Supabase/บัญชีกับสายงานหลักตามที่กำหนด</p></section>

      <section className="mt-8 rounded-[2rem] border border-white/10 bg-[#0a1220]/85 p-5 shadow-xl sm:p-7"><div className="flex items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-300/70">STAGE DIRECTORY · LOGIC SEPARATION</p><h2 className="mt-2 text-2xl font-semibold text-white">แต่ละช่วงทำอะไร</h2></div><Badge tone="cyan"><ArrowDown className="mr-1.5 h-3.5 w-3.5" /> อ่านตามลำดับ</Badge></div><div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{pipelineStages.map(stage => <FlowNode key={stage.code} stage={stage} />)}</div></section>

      {rooms.map(room => { const colors = toneClasses[room.tone]; return <section key={room.id} id={room.id} className={`mt-8 scroll-mt-24 rounded-[2rem] border bg-[#0b1220]/90 p-5 shadow-xl sm:p-7 ${colors.border}`}><span id={room.alias} className="-translate-y-24 block" /><div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start"><div className="max-w-4xl"><p className={`text-[10px] font-semibold uppercase tracking-[0.22em] ${colors.soft}`}>{room.number} · {room.title}</p><h2 className="mt-2 text-2xl font-semibold text-white sm:text-3xl"><span className="mr-2">{room.icon}</span>{room.summary}</h2><p className="mt-3 text-sm leading-6 text-slate-300/75"><strong className={colors.text}>SOURCE:</strong> {room.source}</p></div><div className="flex flex-wrap gap-2"><Badge tone={room.tone}><Database className="mr-1.5 h-3.5 w-3.5" /> {room.env}</Badge><Badge tone={room.tone}>{room.number} · CONTRACT</Badge></div></div><div className="mt-6 grid gap-4 lg:grid-cols-2"><Panel title="หน้าที่ของห้อง" tone="green"><ul className="space-y-2 text-xs leading-5 text-emerald-50/80">{room.does.map(item => <li key={item} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />{item}</li>)}</ul></Panel><Panel title="ห้ามทำ / อย่าสับสน" tone="slate"><ul className="space-y-2 text-xs leading-5 text-slate-200/75">{room.avoid.map(item => <li key={item} className="flex gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />{item}</li>)}</ul></Panel></div><Panel title="โต๊ะ / วิว / พื้นที่ที่เกี่ยวข้อง" tone={room.tone}><div className="flex flex-wrap gap-2">{room.tables.map(table => <span key={table} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 font-mono text-[10px] text-slate-200/80"><Table2 className="h-3 w-3 text-cyan-300/65" />{table}</span>)}</div></Panel>{room.number === "ROOM 01" ? <div className="mt-4 grid gap-4 md:grid-cols-3"><Panel title="ใบที่ถูกต้อง" tone="green"><p className="text-xs leading-5 text-slate-200/75">CHANGE_AUDIT เป็นประวัติการเปลี่ยน ไม่ใช่บิลเพิ่ม ระบบต้องเหลือบิลล่าสุดใบเดียวก่อนบันทึก</p></Panel><Panel title="สถานะ Telegram" tone="amber"><p className="font-mono text-[11px] leading-6 text-amber-50/80">telegram_status = 🔥SENT<br />telegram_sent_at = NOW()</p></Panel><Panel title="สถานะกลุ่ม" tone="cyan"><p className="text-xs leading-5 text-slate-200/75">ใบชนะใน threadId เข้า HERMES; ใบเก่า/ใบแพ้เก็บเป็นหลักฐาน ไม่ส่งซ้ำ</p></Panel></div> : null}{room.number === "ROOM 03" ? <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-400/[0.045] p-4 text-xs leading-6 text-amber-50/80"><strong>เมื่อส่งเลขกลับสำเร็จ:</strong> <code>facebook_tracking_status = '⚡SENT'</code> และบันทึก <code>facebook_tracking_sent_at</code> พร้อมข้อมูลกลับไปยังโต๊ะที่กำหนด</div> : null}</section>; })}

      <section className="mt-8 grid gap-4 lg:grid-cols-2"><Panel title="สถานะที่ต้องแยกให้ออก" tone="violet"><div className="grid gap-2 text-xs leading-5 text-slate-200/75"><p><span className="mr-2">179</span> ECLIPSE ดักจับได้ — ยังไม่เท่ากับบิลที่ส่งจริง</p><p><span className="mr-2">177</span> สถานะส่งเข้ากลุ่มจริง — ส่งได้รอบเดียวแล้วเด้งไปประวัติ</p><p><span className="mr-2">193</span> ตัวเลข Order Control — ต้องดูว่าอ่านจาก View/ช่วงใด ไม่ควรตีความเป็นยอดส่งจริงทันที</p><p className="text-white/55">ตัวเลขแต่ละจุดอาจเป็นคนละ Window ของรอบ และดึงแบบจำกัดหน้าเพื่อไม่ให้ระบบหนัก</p></div></Panel><Panel title="เมื่อเลขไม่ตรง ให้ไล่ตามนี้" tone="amber"><ol className="space-y-2 text-xs leading-5 text-slate-200/75"><li>1. ตรวจว่าเป็นข้อความที่ดักจับ หรือบิลสุดท้าย</li><li>2. ตรวจการรวม Change Audit เหลือใบเดียว</li><li>3. ตรวจ HERMES / SINGULARITY / THANATOS</li><li>4. ตรวจ View MULTIVERSE และคิว PIONEER</li><li>5. ตรวจสถานะ SENT และประวัติ GENESIS</li><li>6. ค่อยตรวจว่า Order Control อ่านจากแหล่งใด</li></ol></Panel></section>

      <footer className="mt-8 rounded-2xl border border-white/10 bg-black/20 p-5 text-xs leading-6 text-slate-400/75"><div className="flex items-center gap-2 text-white/80"><Wrench className="h-4 w-4 text-cyan-300" /><strong>กฎกลางของคู่มือนี้</strong></div><p className="mt-2">รักษา ENV 1–5 ตามสัญญาเดิม แยกชื่อ Room ออกจากชื่อ Stage ไม่ย้าย logic ข้ามเจ้าของข้อมูลโดยเดาเอง และอย่าลบใบเก่า/ใบแพ้ เพราะมันคือหลักฐานของการตัดสินออเดอร์</p><p className="mt-2 text-white/40">ROOM 04 คือความเท่ · ROOM 05 คือระบบควบคุม · ROOM 01–03 คือเส้นทางทำงานขายจริง</p></footer>
    </div>
  </main>;
}
