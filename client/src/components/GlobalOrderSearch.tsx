import { ArrowUpRight, Check, Clipboard, LoaderCircle, Search } from "lucide-react";
import { useRef, useState } from "react";
import { readBlackboxRoom, readCanonicalOrders } from "@/lib/canonical";
import { projectApi } from "@/lib/server-project-client";

type SearchRow = Record<string, any>;
type RoomResult = { status: "ready" | "error"; rows: SearchRow[]; partial?: boolean };
type SearchResults = { room1: RoomResult; room2: RoomResult; room3: RoomResult; room4: RoomResult };

type GlobalOrderSearchProps = {
  onClose: () => void;
  onNavigate: (path: string) => void;
};

function valueOf(row: SearchRow, ...keys: string[]) {
  for (const key of keys) {
    const value = row?.[key];
    if (value != null && String(value).trim()) return String(value).trim();
  }
  return "";
}

function compactText(value: string, length = 72) {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > length ? `${text.slice(0, length)}…` : text;
}

function telegramEvidence(row: SearchRow) {
  const status = valueOf(row, "delivery_status", "telegram_status").replace(/^🔥\s*/, "");
  const sentAt = valueOf(row, "sent_at", "telegram_sent_at");
  if (/^SENT$/i.test(status) || sentAt) return `Telegram · ส่งแล้ว${sentAt ? ` · ${sentAt}` : ""}`;
  if (status) return `Telegram · ${status}`;
  return "Telegram · ยังไม่พบหลักฐาน";
}

function roomCopyText(room: "room1" | "room2" | "room3" | "room4", row: SearchRow) {
  const phone = valueOf(row, "phone", "phone_number", "extracted_phone");
  if (room === "room1" || room === "room4") return valueOf(row, "telegram_copy_text");
  if (room === "room2") return [
    valueOf(row, "page_name"),
    valueOf(row, "customer_name", "facebook_name", "consignee", "recipient_name"),
    phone,
    valueOf(row, "thread_id", "chat_link_key"),
    valueOf(row, "preview", "customer_message_text", "message_text", "drakside_tracking_message"),
    valueOf(row, "occurred_at", "customer_message_time_th"),
  ].filter(Boolean).join("\n");
  return [
    valueOf(row, "order_number_display", "order_number", "upsert_key"),
    valueOf(row, "tracking_number"),
    valueOf(row, "order_time_display", "order_time"),
    valueOf(row, "cod_amount"),
    valueOf(row, "facebook_name", "customer_name", "consignee"),
    phone,
    valueOf(row, "parcel_address", "address"),
    valueOf(row, "parcel_status_emoji", "facebook_tracking_status"),
  ].filter(Boolean).join("\n");
}

function RoomResultCard({
  title,
  subtitle,
  room,
  result,
  submittedTerm,
  onNavigate,
  onCopy,
  copiedKey,
}: {
  title: string;
  subtitle: string;
  room: "room1" | "room2" | "room3" | "room4";
  result: RoomResult;
  submittedTerm: string;
  onNavigate: (path: string) => void;
  onCopy: (value: string, key: string) => void;
  copiedKey: string;
}) {
  const firstRow = result.rows[0] ?? {};
  const target = room === "room1"
    ? `/orders?search=${encodeURIComponent(submittedTerm)}&universal=1`
    : room === "room2"
      ? firstRow.page_id && firstRow.thread_id
        ? `/chats?page_id=${encodeURIComponent(String(firstRow.page_id))}&thread_id=${encodeURIComponent(String(firstRow.thread_id))}`
        : "/chats"
      : room === "room3"
        ? `/parcel-mapping?search=${encodeURIComponent(submittedTerm)}`
        : "/blackbox";
  const countLabel = result.rows.length === 30 ? "30+" : String(result.rows.length);

  return (
    <section className="global-search-result min-w-0" aria-label={title}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-bold tracking-[.08em]">{title}</p>
          <p className="mt-1 truncate text-[9px] opacity-60">{subtitle}</p>
        </div>
        <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[9px]">
          {result.status === "error" ? "อ่านไม่ได้" : `${countLabel} รายการ`}
        </span>
      </div>

      {result.partial && result.status === "ready" ? (
        <p className="mt-2 rounded-md border border-amber-300/20 bg-amber-400/5 px-2 py-1 text-[9px] text-amber-100/80">
          พบข้อมูลบางส่วน · อีกแหล่งในห้องนี้อ่านไม่ได้
        </p>
      ) : null}

      {result.status === "error" ? (
        <p className="mt-3 rounded-lg border border-rose-300/15 bg-rose-400/5 p-2 text-[10px] text-rose-100/80">
          ห้องนี้อ่านข้อมูลไม่ได้ในตอนนี้ จึงยังสรุปว่าไม่พบไม่ได้
        </p>
      ) : result.rows.length ? (
        <div className="mt-3 space-y-2">
          {result.rows.slice(0, 2).map((row, index) => {
            const key = valueOf(row, "upsert_key", "order_inbox_id", "chat_link_key", "tracking_number", "order_number") || `${room}-${index}`;
            const main = valueOf(row, "order_number_display", "order_number", "tracking_number", "chat_link_key", "upsert_key") || "พบข้อมูลที่เชื่อมโยง";
            const person = valueOf(row, "customer_name", "facebook_name", "consignee", "recipient_name");
            const phone = valueOf(row, "phone", "phone_number", "extracted_phone");
            const lane = valueOf(row, "__room3Lane");
            const status = valueOf(row, "parcel_status_emoji", "facebook_tracking_status", "delivery_status");
            const preview = valueOf(row, "preview", "drakside_tracking_message", "facebook_tracking_message");
            const time = valueOf(row, "order_time_display", "order_time", "occurred_at", "pickup_date");
            const cod = valueOf(row, "cod_amount");
            const address = valueOf(row, "final_address_for_bill", "address_display_packer", "parcel_address", "address");
            const product = valueOf(row, "final_display_for_packer", "manus_for_packer", "product_display");
            const carrier = valueOf(row, "shipping_company", "carrier", "route_value");
            const copyPhone = valueOf(row, "phone", "phone_number", "extracted_phone");
            const copyKey = `${room}:${key}:${index}`;
            return (
              <div key={`${key}-${index}`} className="rounded-lg border border-white/10 bg-black/20 p-2">
                <div className="flex items-start justify-between gap-2"><p className="truncate font-mono text-[10px] font-semibold">{main}</p><div className="flex shrink-0 gap-1"><button type="button" onClick={() => onCopy(copyPhone, `${copyKey}:phone`)} disabled={!copyPhone} className="global-search-copy" title="คัดลอกเบอร์โทร"><Clipboard className="h-3 w-3" />{copiedKey === `${copyKey}:phone` ? <Check className="h-3 w-3" /> : null}</button><button type="button" onClick={() => onCopy(roomCopyText(room, row), copyKey)} className="global-search-copy global-search-copy-context" title="คัดลอกข้อมูลตามบริบทห้อง">{copiedKey === copyKey ? "คัดลอกแล้ว" : "คัดลอกข้อมูล"}</button></div></div>
                {person || phone ? <p className="mt-1 truncate text-[9px] opacity-75">{[person, phone].filter(Boolean).join(" · ")}</p> : null}
                {room === "room1" ? <p className="mt-1 truncate text-[9px] text-cyan-100/80">{telegramEvidence(row)}</p> : null}
                {room === "room3" && (lane || status || valueOf(row, "tracking_number")) ? (
                  <p className="mt-1 truncate text-[9px] text-amber-100/80">{[lane, status, valueOf(row, "tracking_number")].filter(Boolean).join(" · ")}</p>
                ) : null}
                {room === "room2" && (valueOf(row, "page_name") || preview) ? (
                  <p className="mt-1 truncate text-[9px] opacity-65">{compactText([valueOf(row, "page_name"), preview].filter(Boolean).join(" · "))}</p>
                ) : null}
                {room === "room1" && time ? <p className="mt-1 truncate text-[9px] opacity-55">{time}</p> : null}
                {room === "room1" && (cod || carrier) ? <p className="mt-1 truncate text-[9px] text-amber-100/80">{[cod && `COD ${cod}`, carrier].filter(Boolean).join(" · ")}</p> : null}
                {room === "room1" && (address || product) ? <p className="mt-1 truncate text-[9px] opacity-65">{[address, product].filter(Boolean).join(" · ")}</p> : null}
              </div>
            );
          })}
          {result.rows.length > 2 ? <p className="text-[9px] opacity-55">และอีก {result.rows.length - 2} รายการในห้องนี้</p> : null}
        </div>
      ) : (
        <p className="mt-3 rounded-lg border border-white/10 bg-black/15 p-2 text-[10px] opacity-65">ไม่พบรายการที่ตรงกันในข้อมูลที่เว็บอ่านได้</p>
      )}

      <div className="mt-3 flex justify-end"><button type="button" className="global-search-room-action" onClick={() => onNavigate(target)}>
        เปิดห้องนี้ <ArrowUpRight className="ml-1 h-3 w-3" />
      </button></div>
    </section>
  );
}

export default function GlobalOrderSearch({ onClose, onNavigate }: GlobalOrderSearchProps) {
  const [term, setTerm] = useState("");
  const [submittedTerm, setSubmittedTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [copiedKey, setCopiedKey] = useState("");
  const requestId = useRef(0);

  const runSearch = async () => {
    const searchTerm = term.trim();
    if (searchTerm.length < 3 || loading) return;
    const id = ++requestId.current;
    setSubmittedTerm(searchTerm);
    setResults(null);
    setLoading(true);

    const [ordersResult, chatResult, parcelResult, blackboxResult] = await Promise.allSettled([
      readCanonicalOrders(searchTerm),
      projectApi.chat.searchOrderInbox.query({ term: searchTerm }),
      projectApi.parcels.searchOrderRecords.query({ term: searchTerm }),
      readBlackboxRoom(searchTerm),
    ]);

    if (id !== requestId.current) return;
    const parcelValue = parcelResult.status === "fulfilled" ? parcelResult.value : null;
    const activeRows = parcelValue?.activeRows ?? [];
    const sentRows = parcelValue?.sentRows ?? [];
    const parcelBothFailed = parcelResult.status === "rejected" || Boolean(parcelValue?.activeError && parcelValue?.sentError);
    const activePreviewCount = Math.min(activeRows.length, 15);
    const sentPreviewCount = Math.min(sentRows.length, 30 - activePreviewCount);
    const room3Rows = [
      ...activeRows.slice(0, activePreviewCount).map((row: SearchRow) => ({ ...row, __room3Lane: "คิว ROGUE" })),
      ...sentRows.slice(0, sentPreviewCount).map((row: SearchRow) => ({ ...row, __room3Lane: "ประวัติ DEAD" })),
    ];

    setResults({
      room1: ordersResult.status === "fulfilled"
        ? { status: "ready", rows: ((ordersResult.value.orders ?? []) as SearchRow[]).slice(0, 30) }
        : { status: "error", rows: [] },
      room2: chatResult.status === "fulfilled"
        ? { status: "ready", rows: (chatResult.value as SearchRow[]).slice(0, 30) }
        : { status: "error", rows: [] },
      room3: {
        status: parcelBothFailed ? "error" : "ready",
        rows: room3Rows.slice(0, 30),
        partial: Boolean(parcelValue?.activeError || parcelValue?.sentError) && !parcelBothFailed,
      },
      room4: blackboxResult.status === "fulfilled"
        ? { status: "ready", rows: (blackboxResult.value as SearchRow[]).slice(0, 30) }
        : { status: "error", rows: [] },
    });
    setLoading(false);
  };

  const updateTerm = (value: string) => {
    setTerm(value);
    setSubmittedTerm("");
    setResults(null);
  };

  const copyValue = async (value: string, key: string) => {
    if (!value.trim()) return;
    await navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(current => current === key ? "" : current), 1400);
  };

  return (
    <div className="global-search-hub absolute right-4 top-16 z-[60] w-[min(640px,calc(100vw-2rem))] overflow-hidden rounded-2xl border p-3 shadow-2xl backdrop-blur-xl" role="dialog" aria-label="ค้นหาออเดอร์ข้ามห้อง">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.2em]">UNIVERSAL ORDER SEARCH</p>
          <p className="mt-1 text-[10px] opacity-65">ค้นครั้งเดียว · แยกผล ROOM 01 Order / ROOM 02 Chat / ROOM 03 Parcel / BLACKBOX</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-xs" aria-label="ปิดการค้นหา">ปิด</button>
      </div>

      <div className="global-search-input-wrap">
        <Search className="h-4 w-4 shrink-0" />
        <input
          autoFocus
          value={term}
          disabled={loading}
          onChange={event => updateTerm(event.target.value)}
          onKeyDown={event => { if (event.key === "Enter") void runSearch(); if (event.key === "Escape") onClose(); }}
          placeholder="เบอร์โทร · เลขออเดอร์ · เลขพัสดุ · ชื่อลูกค้า"
          aria-label="ค้นหาข้ามห้อง"
        />
        <button type="button" className="global-search-submit" onClick={() => void runSearch()} disabled={term.trim().length < 3 || loading}>
          {loading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
          {loading ? "กำลังค้น" : "ค้นหา"}
        </button>
      </div>

      <div className="mt-3 max-h-[min(62vh,540px)] overflow-y-auto">
        {term.trim().length < 3 ? (
          <p className="global-search-empty">พิมพ์เบอร์หรือเลขออเดอร์อย่างน้อย 3 ตัว แล้วกด Enter หรือ “ค้นหา”</p>
        ) : loading ? (
          <p className="global-search-empty">กำลังค้นข้อมูลใน ROOM 01 · 02 · 03 · BLACKBOX…</p>
        ) : !results ? (
          <p className="global-search-empty">กด Enter หรือ “ค้นหา” เพื่อดูการ์ดข้อมูลของแต่ละห้อง</p>
        ) : (
          <>
            <p className="mb-2 text-[9px] opacity-55">ผลการค้นหา: <span className="font-mono">{submittedTerm}</span> · แสดงไม่เกิน 30 รายการต่อห้อง</p>
            <div className="grid grid-cols-1 gap-2">
              <RoomResultCard title="01 · ORDER CONTROL" subtitle="ชุดออเดอร์ปัจจุบัน · Telegram อิงหลักฐานส่ง" room="room1" result={results.room1} submittedTerm={submittedTerm} onNavigate={onNavigate} onCopy={(value, key) => void copyValue(value, key)} copiedKey={copiedKey} />
              <RoomResultCard title="02 · CHAT" subtitle="chat_order_inbox_current" room="room2" result={results.room2} submittedTerm={submittedTerm} onNavigate={onNavigate} onCopy={(value, key) => void copyValue(value, key)} copiedKey={copiedKey} />
              <RoomResultCard title="03 · PARCEL" subtitle="คิว ROGUE · ประวัติ DEAD" room="room3" result={results.room3} submittedTerm={submittedTerm} onNavigate={onNavigate} onCopy={(value, key) => void copyValue(value, key)} copiedKey={copiedKey} />
              <RoomResultCard title="04 · BLACKBOX" subtitle="ตรวจเหตุผล · route · หลักฐานจาก n8n" room="room4" result={results.room4} submittedTerm={submittedTerm} onNavigate={onNavigate} onCopy={(value, key) => void copyValue(value, key)} copiedKey={copiedKey} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
