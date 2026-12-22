import * as XLSX from "xlsx";
import { useRef, useState } from "react";
import { AlertCircle, Check, FileSpreadsheet, LoaderCircle, ShieldCheck, Upload } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { projectApi } from "@/lib/server-project-client";

type ParcelRow = {
  pickup_date: string;
  tracking_number: string;
  consignee: string;
  phone_number: string;
  address: string;
  cod_amount: string;
};
type EclipseCandidate = {
  id: number;
  phone?: string | null;
  extracted_phone?: string | null;
  tracking_number?: string | null;
  order_time_display?: string | null;
};
type ImportMessage = { tone: "success" | "error" | "info"; text: string };

function text(value: unknown) { return String(value ?? "").trim(); }

function extractErrorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error ?? "");
  }
}

function isDuplicateTrackingError(error: unknown) {
  const message = extractErrorText(error).toLowerCase();
  return (
    message.includes("23505") ||
    message.includes("409") ||
    message.includes("ux_eclipse_tracking_number_once") ||
    message.includes("duplicate key") ||
    message.includes("already exists")
  );
}

function cleanHeader(value: unknown) { return text(value).toLowerCase().replace(/[\s_\-().（）:：/\\]+/g, ""); }
function valueFrom(row: Record<string, unknown>, names: string[]) {
  const wanted = names.map(cleanHeader);
  const key = Object.keys(row).find(name => wanted.includes(cleanHeader(name)));
  return key == null ? "" : row[key];
}
function parseThaiOrderTime(value: unknown): number {
  const s = text(value);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) return 0;
  const day = Number(m[1]);
  const month = Number(m[2]) - 1;
  let year = Number(m[3]);
  if (year < 100) year += 2500 - 543;
  else if (year >= 2400) year -= 543;
  const hour = Number(m[4] || 0);
  const min = Number(m[5] || 0);
  const sec = Number(m[6] || 0);
  return Date.UTC(year, month, day, hour, min, sec);
}
function mapParcel(row: Record<string, unknown>): ParcelRow {
  const date = valueFrom(row, ["Pickup Date", "pickup_date", "เวลาสร้าง", "วันเวลาสร้าง", "created_at", "create time", "วันที่รับพัสดุ", "วันที่รับ", "วันที่ส่ง", "วันที่"]);
  return {
    pickup_date: date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString() : text(date),
    tracking_number: text(valueFrom(row, ["Tracking number", "Tracking Number", "tracking_number", "เลขพัสดุ", "เลขที่พัสดุ", "เลขแทรค", "เลข Tracking"])),
    consignee: text(valueFrom(row, ["Consignee", "consignee", "ชื่อผู้รับ", "ชื่อผู้รับพัสดุ", "ชื่อลูกค้า", "ผู้รับ"])),
    phone_number: text(valueFrom(row, ["Phone number", "Phone Number", "phone_number", "phone", "เบอร์โทร", "เบอร์โทรศัพท์", "เบอร์ผู้รับ", "โทรศัพท์"])),
    address: text(valueFrom(row, ["Address", "address", "ที่อยู่", "ที่อยู่จัดส่ง", "ที่อยู่ผู้รับ", "ที่อยู่ที่รับ"])),
    cod_amount: text(valueFrom(row, ["COD Amount(THB)", "COD Amount (THB)", "COD Amount", "cod_amount", "ยอด COD", "ยอดCOD", "ยอดเก็บปลายทาง", "COD"])) || "0",
  };
}
function chunkArray<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

export default function ParcelImport() {
  const { user, loading } = useAuth({ redirectOnUnauthenticated: true });
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState<ImportMessage | null>(null);

  const importSpreadsheet = async (file: File) => {
    const workbook = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: "array", cellDates: true });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) throw new Error(`${file.name}: ไม่พบชีตในไฟล์`);
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: "" });
    if (!rawRows.length) throw new Error(`${file.name}: ไฟล์ว่างหรืออ่านแถวข้อมูลไม่ได้`);

    const mapped = rawRows.map(mapParcel);
    const uniqueParcelMap = new Map<string, ParcelRow>();
    let skipped = 0;

    for (const item of mapped) {
      const tracking = text(item.tracking_number);
      if (!tracking) {
        skipped += 1;
        continue;
      }
      uniqueParcelMap.set(tracking, { ...item, tracking_number: tracking });
    }

    const rows = Array.from(uniqueParcelMap.values());
    if (!rows.length) throw new Error(`${file.name}: ไฟล์ไม่มีข้อมูลเลขพัสดุ`);

    setMessage({ tone: "info", text: `กำลังค้นหาและจับคู่ออเดอร์ใน ECLIPSE (${rows.length} รายการ)…` });

    const allPhones = Array.from(new Set(rows.map(r => text(r.phone_number).replace(/\D/g, "")).filter(Boolean)));
    const allTrackings = rows.map(r => r.tracking_number);

    const existingTrackingsSet = new Set<string>();
    const candidateMap = new Map<number, EclipseCandidate>();

    for (const tChunk of chunkArray(allTrackings, 80)) {
      const res = await projectApi.projects.execute.mutate({
        project: "main",
        table: "🌑ECLIPSE_xXx_PROTOCOL",
        method: "GET",
        params: {
          select: "tracking_number",
          tracking_number: `in.(${tChunk.join(",")})`,
          limit: "200",
        },
      });
      if (Array.isArray(res.data)) {
        for (const item of res.data as { tracking_number?: string }[]) {
          if (item.tracking_number) existingTrackingsSet.add(text(item.tracking_number));
        }
      }
    }

    for (const pChunk of chunkArray(allPhones, 80)) {
      const inList = `in.(${pChunk.join(",")})`;
      const [resPhone, resExtracted] = await Promise.all([
        projectApi.projects.execute.mutate({
          project: "main",
          table: "🌑ECLIPSE_xXx_PROTOCOL",
          method: "GET",
          params: {
            select: "id,phone,extracted_phone,tracking_number,order_time_display",
            phone: inList,
            tracking_number: "is.null",
            order: "id.desc",
            limit: "500",
          },
        }),
        projectApi.projects.execute.mutate({
          project: "main",
          table: "🌑ECLIPSE_xXx_PROTOCOL",
          method: "GET",
          params: {
            select: "id,phone,extracted_phone,tracking_number,order_time_display",
            extracted_phone: inList,
            tracking_number: "is.null",
            order: "id.desc",
            limit: "500",
          },
        }),
      ]);

      for (const item of [...(Array.isArray(resPhone.data) ? resPhone.data : []), ...(Array.isArray(resExtracted.data) ? resExtracted.data : [])] as EclipseCandidate[]) {
        if (!text(item.tracking_number)) {
          candidateMap.set(item.id, item);
        }
      }
    }

    const ordersByPhone = new Map<string, EclipseCandidate[]>();
    for (const item of candidateMap.values()) {
      const p1 = text(item.phone).replace(/\D/g, "");
      const p2 = text(item.extracted_phone).replace(/\D/g, "");
      if (p1) {
        const list = ordersByPhone.get(p1) ?? [];
        list.push(item);
        ordersByPhone.set(p1, list);
      }
      if (p2 && p2 !== p1) {
        const list = ordersByPhone.get(p2) ?? [];
        list.push(item);
        ordersByPhone.set(p2, list);
      }
    }

    for (const list of ordersByPhone.values()) {
      list.sort((a, b) => {
        const timeDiff = parseThaiOrderTime(b.order_time_display) - parseThaiOrderTime(a.order_time_display);
        if (timeDiff !== 0) return timeDiff;
        return b.id - a.id;
      });
    }

    const tasks: { id: number; body: Record<string, unknown> }[] = [];
    const usedIds = new Set<number>();
    let eclipseSkipped = 0;

    for (const row of rows) {
      const phone = text(row.phone_number).replace(/\D/g, "");
      const tracking = row.tracking_number;

      if (!phone || !tracking || existingTrackingsSet.has(tracking)) {
        eclipseSkipped += 1;
        continue;
      }

      const candidates = ordersByPhone.get(phone) ?? [];
      const target = candidates.find(c => !usedIds.has(c.id));

      if (!target) {
        eclipseSkipped += 1;
        continue;
      }

      usedIds.add(target.id);
      existingTrackingsSet.add(tracking);

      tasks.push({
        id: target.id,
        body: {
          pickup_date: row.pickup_date || null,
          consignee: row.consignee || null,
          phone_number: phone,
          tracking_number: tracking,
          address: row.address || null,
        },
      });
    }

    let eclipseUpdated = 0;
    const taskChunks = chunkArray(tasks, 20);
    for (let i = 0; i < taskChunks.length; i++) {
      const batch = taskChunks[i];
      setMessage({ tone: "info", text: `กำลังอัปเดต ECLIPSE · ${Math.min((i + 1) * 20, tasks.length)} / ${tasks.length} แถว` });

      const results = await Promise.all(
        batch.map(async (task) => {
          try {
            const update = await projectApi.projects.execute.mutate({
              project: "main",
              table: "🌑ECLIPSE_xXx_PROTOCOL",
              method: "PATCH",
              params: { id: `eq.${task.id}`, select: "id", limit: "1" },
              body: task.body,
              prefer: "return=representation",
            });
            return Array.isArray(update.data) && update.data.length > 0 ? 1 : 0;
          } catch (error) {
            if (isDuplicateTrackingError(error)) return 0;
            throw new Error(extractErrorText(error));
          }
        })
      );

      for (const count of results) {
        if (count > 0) eclipseUpdated += 1;
        else eclipseSkipped += 1;
      }
    }

    for (let offset = 0; offset < rows.length; offset += 100) {
      const chunk = rows.slice(offset, offset + 100);
      setMessage({ tone: "info", text: `กำลังนำเข้า ${file.name} เข้า Room 3 · ${Math.min(offset + chunk.length, rows.length)} / ${rows.length} แถว` });
      await projectApi.projects.execute.mutate({
        project: "parcel",
        table: "parcels",
        method: "POST",
        params: { on_conflict: "tracking_number" },
        body: chunk,
        prefer: "resolution=merge-duplicates,return=minimal",
      });
    }
    setMessage({ tone: "success", text: `${file.name}: นำเข้า Room 3 สำเร็จ ${rows.length} แถว · อัปเดต ECLIPSE ${eclipseUpdated} แถว · ข้าม/ซ้ำ ${eclipseSkipped} แถว · แถวว่าง ${skipped} แถว` });
  };

  const processFiles = async (files: File[]) => {
    if (!files.length || busy) return;
    setBusy(true);
    setMessage(null);
    for (const file of files) {
      try {
        if (/\.(csv|xlsx|xls)$/i.test(file.name)) {
          await importSpreadsheet(file);
        } else {
          throw new Error(`${file.name}: เลือกเฉพาะไฟล์ CSV, XLS หรือ XLSX เท่านั้น`);
        }
      } catch (error) {
        setMessage({ tone: "error", text: error instanceof Error ? error.message : extractErrorText(error) || `นำเข้า ${file.name} ไม่สำเร็จ` });
        break;
      }
    }
    setBusy(false);
    if (fileInput.current) fileInput.current.value = "";
  };

  if (loading) return <main className="grid min-h-screen place-items-center bg-[#070911] text-slate-300"><span className="inline-flex items-center gap-2"><LoaderCircle className="h-4 w-4 animate-spin" />กำลังตรวจสอบสิทธิ์…</span></main>;
  if (!user) return <main className="grid min-h-screen place-items-center bg-[#070911] text-slate-300">กำลังไปยังหน้าเข้าสู่ระบบ…</main>;
  if (user.role !== "admin") return <main className="grid min-h-screen place-items-center bg-[#070911] p-6 text-center text-rose-100"><div><ShieldCheck className="mx-auto mb-3 h-8 w-8" /><p className="font-semibold">หน้านี้สำหรับผู้ดูแลระบบเท่านั้น</p><p className="mt-2 text-sm text-slate-400">การอัปโหลดถูกตรวจสิทธิ์ซ้ำที่ฝั่งเซิร์ฟเวอร์</p></div></main>;

  return (
    <main className="min-h-full bg-[#080911] px-4 py-6 text-slate-100 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] tracking-[.2em] text-cyan-200/60">LANE 02 · PARCEL RETURN</p>
            <h1 className="mt-2 text-2xl font-semibold text-white sm:text-3xl">นำเข้าไฟล์ขนส่ง</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">นำเข้าเลขพัสดุลง Room 3 และอัปเดตออเดอร์ล่าสุดใน ECLIPSE อัตโนมัติ</p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-emerald-200/[.06] px-3 py-2 text-xs text-emerald-100"><ShieldCheck className="h-4 w-4" /> ADMIN · SERVER ROUTED</div>
        </header>

        <input ref={fileInput} type="file" multiple accept=".csv,.xlsx,.xls" className="hidden" onChange={event => void processFiles(Array.from(event.target.files ?? []))} />
        <section
          role="button"
          tabIndex={0}
          aria-label="เลือกหรือลากไฟล์ขนส่ง"
          onClick={() => !busy && fileInput.current?.click()}
          onKeyDown={event => { if (!busy && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); fileInput.current?.click(); } }}
          onDragOver={event => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => { event.preventDefault(); setDragging(false); void processFiles(Array.from(event.dataTransfer.files)); }}
          className={`cursor-pointer rounded-2xl border border-dashed p-8 text-center transition sm:p-12 ${dragging ? "border-cyan-200 bg-cyan-200/[.08] shadow-[0_0_40px_rgba(34,211,238,.12)]" : "border-cyan-200/25 bg-[#111521]/80 hover:border-cyan-200/50 hover:bg-[#141a28]"} ${busy ? "cursor-wait opacity-70" : ""}`}
        >
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-cyan-200/20 bg-cyan-200/[.07] text-cyan-100">{busy ? <LoaderCircle className="h-7 w-7 animate-spin" /> : <Upload className="h-7 w-7" />}</div>
          <h2 className="mt-4 text-lg font-semibold text-white">{busy ? "กำลังส่งข้อมูล…" : "วางไฟล์ขนส่งที่นี่ หรือคลิกเพื่อเลือก"}</h2>
          <p className="mt-2 text-sm text-slate-400">รองรับเฉพาะไฟล์ CSV, XLS และ XLSX (เลือกได้หลายไฟล์พร้อมกัน)</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200/20 bg-violet-200/[.06] px-3 py-2 text-violet-100"><FileSpreadsheet className="h-4 w-4" /> Room 3 · public.parcels &amp; ECLIPSE</span>
          </div>
        </section>

        {message ? (
          <div role={message.tone === "error" ? "alert" : "status"} className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-sm ${message.tone === "success" ? "border-emerald-200/20 bg-emerald-200/[.06] text-emerald-100" : message.tone === "error" ? "border-rose-200/20 bg-rose-200/[.06] text-rose-100" : "border-cyan-200/20 bg-cyan-200/[.06] text-cyan-100"}`}>
            {message.tone === "success" ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : message.tone === "error" ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <LoaderCircle className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />}
            <span>{message.text}</span>
          </div>
        ) : null}

        <section className="mt-6 rounded-2xl border border-white/10 bg-[#10131d]/80 p-5">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-0.5 h-5 w-5 text-violet-200" />
            <div>
              <h2 className="font-semibold text-white">ไฟล์เลขขนส่ง · Room 3 &amp; ECLIPSE</h2>
              <p className="mt-1 text-sm leading-6 text-slate-400">อ่านชีตแรก แล้วนำเข้าเลขพัสดุ ชื่อ เบอร์ ที่อยู่ COD และวันที่เข้า Room 3 พร้อมจับคู่เบอร์โทรอัปเดตออเดอร์ล่าสุดใน ECLIPSE ให้อัตโนมัติ</p>
            </div>
          </div>
        </section>

        <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-slate-600"><ShieldCheck className="h-3.5 w-3.5" />การเขียนข้อมูลพัสดุทำผ่าน API ที่ตรวจสิทธิ์ผู้ดูแลแล้ว</p>
      </div>
    </main>
  );
}
