import { useEffect, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { Database, ExternalLink } from "lucide-react";
import { CircuitLayer, OrderControlHero } from "@/components/OrderControlHero";

/**
 * Shared header ของ ROOM 1
 * ------------------------------------------------------------------
 * คัดลอกแผงหัวห้องของ ORDER CONTROL มาเป็น component กลาง
 * - โครง/เอฟเฟกต์/นาฬิกา/LED display มาจาก OrderControlHero ตัวเดียว
 * - เนื้อหา (kicker / title / subtitle / status) รับเข้ามาต่อห้อง
 * - แถบบริบทห้อง (.room-context-bar) อยู่ในแผงเดียวกัน
 * - KPI (.signal-metric) แสดงเฉพาะห้องที่ส่งข้อมูลจริงเข้ามา
 *   ห้องไหนไม่มีข้อมูลจริง ก็ไม่ต้องส่ง kpis แล้วใช้เฉพาะ header
 * ห้อง ORDER / ORDER CONTROL ยังใช้ OrderControlHero ตรง ๆ ไม่ถูกแตะ
 */

export type Room1MetricTone = "pink" | "violet" | "cyan" | "green" | "fuchsia" | "amber" | "sky" | "rose";

export type Room1Kpi = {
  label: string;
  value: string | number;
  suffix?: string;
  tone?: Room1MetricTone;
  href?: string;
};

export type Room1HeaderProps = {
  /** ป้ายห้องบนแถบบริบท เช่น "ROOM 01 · HOLD QUEUE" */
  room: string;
  kicker: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  statusLabel?: ReactNode;
  metaLabel?: ReactNode;
  contextText?: ReactNode;
  guideHref?: string;
  guideLabel?: string;
  actions?: ReactNode;
  toolbar?: ReactNode;
  /** ส่งเฉพาะตอนที่มีข้อมูลจริงเท่านั้น */
  kpis?: Room1Kpi[];
  /** ช่องเสริมสำหรับการ์ดควบคุมที่เป็นข้อมูลจริงของห้องนั้น */
  kpiExtras?: ReactNode;
  className?: string;
};

const KPI_COLUMNS: Record<number, string> = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
};

export function Room1Metric({ label, value, suffix, tone = "violet", href }: Room1Kpi & { tone?: Room1MetricTone }) {
  const card = (
    <div className={`signal-metric metric-glass cyber-glass-circuit-card signal-${tone}`}>
      <CircuitLayer />
      <div className="cyber-glass-reflection" aria-hidden="true" />
      <div className="metric-glass-content">
        <div className="metric-topline">
          <p className="metric-label">{label}</p>
        </div>
        <p className="metric-value">{value}</p>
        {suffix ? <p className="metric-caption">{suffix}</p> : null}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block h-full rounded-[inherit]" aria-label={`เปิด ${label}`}>{card}</Link> : card;
}

export function Room1Header({ room, kicker, title, subtitle, statusLabel, metaLabel, contextText, guideHref, guideLabel, actions, toolbar, kpis, kpiExtras, className }: Room1HeaderProps) {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const visibleKpis = (kpis ?? []).filter((kpi) => kpi.value !== undefined && kpi.value !== null && String(kpi.value).trim() !== "");
  const metricCount = visibleKpis.length + (kpiExtras ? 1 : 0);
  const kpiColumns = KPI_COLUMNS[Math.min(metricCount, 5)] ?? KPI_COLUMNS[5];

  return (
    // scope "order-control-room" ทำให้แผงหัวห้องใช้สไตล์ชุดเดียวกับ ORDER CONTROL
    // (LED display / นาฬิกา / live chip / KPI) โดยไม่ต้องคัดลอก CSS ซ้ำ
    <div className={`room1-shared-header order-control-room min-w-0 space-y-3 ${className ?? ""}`} data-room1-header={room}>
      <OrderControlHero clock={clock} kicker={kicker} title={title} subtitle={subtitle} statusLabel={statusLabel} metaLabel={metaLabel} actions={actions} toolbar={toolbar} />

      <div className="room-context-bar rounded-xl" aria-label={`บริบทของ ${room}`}>
        <strong className="room-context-label">{room}</strong>
        <div className="room-context-marquee" aria-label={`หน้าที่ของ ${room}`}>
          <span>{contextText ?? subtitle ?? ""}</span>
        </div>
        {guideHref ? (
          <Link href={guideHref} className="room-context-guide" aria-label={`เปิดคู่มือ ${room}`}>
            <Database className="h-3.5 w-3.5" /> {guideLabel ?? "คู่มือห้องนี้"} <ExternalLink className="h-3 w-3 opacity-70" />
          </Link>
        ) : null}
      </div>

      {metricCount ? (
        <section className={`room1-kpi-grid grid items-stretch gap-3 sm:grid-cols-2 ${kpiColumns}`} aria-label={`ตัวเลขสรุป ${room}`}>
          {visibleKpis.map((kpi) => <Room1Metric key={kpi.label} {...kpi} />)}
          {kpiExtras}
        </section>
      ) : null}
    </div>
  );
}
