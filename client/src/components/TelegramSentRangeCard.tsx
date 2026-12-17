import { useEffect, useState } from "react";
import { Check, Radio, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CircuitLayer } from "@/components/OrderControlHero";

export type DateTimeRange = {
  fromDate: string;
  fromTime: string;
  toDate: string;
  toTime: string;
};

type Props = {
  value: DateTimeRange;
  onApply: (range: DateTimeRange) => void;
  total: number;
  isFetching?: boolean;
  label?: string;
  helperText?: string;
};

const pad = (value: number) => String(value).padStart(2, "0");
const businessDate = (shiftDays = 0) => {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? "";
  const wall = new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day")), Number(get("hour"))));
  if (Number(get("hour")) < 14) wall.setUTCDate(wall.getUTCDate() - 1);
  wall.setUTCDate(wall.getUTCDate() + shiftDays);
  return `${wall.getUTCFullYear()}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}`;
};
export const getCurrentBangkokBusinessRange = (): DateTimeRange => ({ fromDate: businessDate(), fromTime: "14:00", toDate: businessDate(1), toTime: "13:59" });
const displayDate = (date: string) => {
  if (!date) return "—";
  const [year, month, day] = date.split("-");
  return `${day} ${new Intl.DateTimeFormat("en", { month: "short" }).format(new Date(Number(year), Number(month) - 1, Number(day)))} ${year}`.toUpperCase();
};

export function TelegramSentRangeCard({ value, onApply, total, isFetching = false, label = "TELEGRAM SENT WINDOW", helperText = "กรองเฉพาะออเดอร์ที่ Telegram ส่งแล้ว" }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateTimeRange>(value);
  const [error, setError] = useState("");

  useEffect(() => setDraft(value), [value]);

  const update = (key: keyof DateTimeRange, next: string) => setDraft(current => ({ ...current, [key]: next }));
  const apply = () => {
    const from = `${draft.fromDate}T${draft.fromTime}`;
    const to = `${draft.toDate}T${draft.toTime}`;
    if (!draft.fromDate || !draft.toDate || !draft.fromTime || !draft.toTime) return setError("กรุณาใส่วันและเวลาให้ครบ");
    if (new Date(to).getTime() < new Date(from).getTime()) return setError("เวลาสิ้นสุดต้องไม่น้อยกว่าเวลาเริ่มต้น");
    setError("");
    onApply(draft);
    setOpen(false);
  };
  const preset = (name: "today" | "yesterday" | "seven" | "month") => {
    if (name === "today") {
      setDraft({ fromDate: businessDate(), fromTime: "14:00", toDate: businessDate(1), toTime: "13:59" });
    } else if (name === "yesterday") {
      setDraft({ fromDate: businessDate(-1), fromTime: "14:00", toDate: businessDate(), toTime: "13:59" });
    } else if (name === "seven") {
      setDraft({ fromDate: businessDate(-6), fromTime: "14:00", toDate: businessDate(1), toTime: "13:59" });
    } else {
      const current = businessDate();
      const [year, month] = current.split("-");
      setDraft({ fromDate: `${year}-${month}-01`, fromTime: "14:00", toDate: businessDate(1), toTime: "13:59" });
    }
    setError("");
  };
  const reset = () => {
    const next = getCurrentBangkokBusinessRange();
    setDraft(next);
    setError("");
  };

  return (
    <div className={`signal-metric metric-glass cyber-glass-circuit-card signal-sky relative ${open ? "z-20" : ""}`} style={open ? { overflow: "visible" } : undefined}>
      <CircuitLayer />
      <div className="cyber-glass-reflection" aria-hidden="true" />
      <button type="button" className="metric-glass-content relative z-10 w-full cursor-pointer text-left" onClick={() => setOpen(current => !current)} aria-expanded={open} aria-label="ปรับช่วงเวลาข้อมูล Telegram SENT">
        <div className="flex items-center justify-between gap-2">
          <p className="metric-label">{label}</p>
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-300/25 bg-sky-300/[.08] px-1.5 py-0.5 text-[9px] text-sky-100/80"><Radio className={isFetching ? "h-2.5 w-2.5 animate-pulse" : "h-2.5 w-2.5"} /> API</span>
        </div>
        <p className="mt-2 text-sm font-semibold leading-tight text-sky-50">{displayDate(value.fromDate)}</p>
        <p className="mt-1 font-mono text-[11px] text-cyan-100/75">{value.fromTime} → {displayDate(value.toDate)} {value.toTime}</p>
        <p className="mt-2 flex items-center gap-1 text-[10px] text-emerald-200/75"><Radio className="h-3 w-3" /> {isFetching ? "SYNCING SENT STREAM…" : `${total.toLocaleString("th-TH")} SENT · กดเพื่อปรับ`}</p>
      </button>
      {open ? (
        <div className="absolute left-auto right-0 top-[calc(100%+0.6rem)] z-30 w-[min(420px,calc(100vw-1rem))] max-w-[calc(100vw-1rem)] rounded-2xl border border-sky-300/25 bg-[#09091a]/[.98] p-3 shadow-[0_18px_55px_rgba(0,0,0,.55)] backdrop-blur-xl sm:p-4">
          <div className="flex items-start justify-between gap-3"><div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.16em] text-sky-100"><SlidersHorizontal className="h-3.5 w-3.5" /> Temporal control</p><p className="mt-1 text-[10px] text-sky-100/50">{helperText} · รอบ 14:00 · Asia/Bangkok UTC+7</p></div><button type="button" onClick={() => setOpen(false)} aria-label="ปิดตัวปรับช่วงเวลา" className="rounded-lg p-1 text-sky-100/55 hover:bg-sky-300/10 hover:text-white"><X className="h-4 w-4" /></button></div>
          <div className="mt-3 flex flex-wrap gap-1.5"><Button type="button" size="sm" variant="outline" onClick={() => preset("today")} className="h-7 border-sky-300/20 bg-sky-300/[.06] px-2 text-[10px] text-sky-100">วันนี้</Button><Button type="button" size="sm" variant="outline" onClick={() => preset("yesterday")} className="h-7 border-sky-300/20 bg-sky-300/[.06] px-2 text-[10px] text-sky-100">เมื่อวาน</Button><Button type="button" size="sm" variant="outline" onClick={() => preset("seven")} className="h-7 border-sky-300/20 bg-sky-300/[.06] px-2 text-[10px] text-sky-100">7 วัน</Button><Button type="button" size="sm" variant="outline" onClick={() => preset("month")} className="h-7 border-sky-300/20 bg-sky-300/[.06] px-2 text-[10px] text-sky-100">เดือนนี้</Button></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-[10px] font-semibold uppercase tracking-[.12em] text-sky-100/55">FROM<div className="flex gap-1.5"><Input type="date" value={draft.fromDate} onChange={event => update("fromDate", event.target.value)} className="min-w-0 border-sky-300/20 bg-black/30 text-xs text-white [color-scheme:dark]" /><Input type="time" value={draft.fromTime} onChange={event => update("fromTime", event.target.value)} className="w-[6.5rem] border-sky-300/20 bg-black/30 text-xs text-white [color-scheme:dark]" /></div></label><label className="space-y-1 text-[10px] font-semibold uppercase tracking-[.12em] text-sky-100/55">TO<div className="flex gap-1.5"><Input type="date" value={draft.toDate} onChange={event => update("toDate", event.target.value)} className="min-w-0 border-sky-300/20 bg-black/30 text-xs text-white [color-scheme:dark]" /><Input type="time" value={draft.toTime} onChange={event => update("toTime", event.target.value)} className="w-[6.5rem] border-sky-300/20 bg-black/30 text-xs text-white [color-scheme:dark]" /></div></label></div>
          {error ? <p className="mt-2 text-[11px] text-rose-200">{error}</p> : null}
          <div className="mt-4 flex items-center justify-between gap-2"><Button type="button" variant="ghost" onClick={reset} className="h-8 px-2 text-[11px] text-sky-100/65 hover:bg-sky-300/10 hover:text-white"><RotateCcw className="mr-1.5 h-3.5 w-3.5" />รีเซ็ตวันนี้</Button><Button type="button" onClick={apply} className="h-8 bg-sky-300 px-3 text-[11px] font-semibold text-slate-950 hover:bg-sky-200"><Check className="mr-1.5 h-3.5 w-3.5" />ใช้ช่วงเวลานี้</Button></div>
        </div>
      ) : null}
    </div>
  );
}
