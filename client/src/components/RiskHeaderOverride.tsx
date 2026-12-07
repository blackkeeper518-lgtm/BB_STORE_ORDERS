import { ShieldAlert } from "lucide-react";

type RiskHeaderOverrideProps = {
  active?: unknown;
  value?: unknown;
  compact?: boolean;
};

function isActiveFlag(value: unknown) {
  return ["true", "t", "1", "yes"].includes(String(value ?? "").trim().toLowerCase());
}

export function RiskHeaderOverride({ active, value, compact = false }: RiskHeaderOverrideProps) {
  const message = String(value ?? "").trim();
  if (!message || !isActiveFlag(active)) return null;

  return (
    <aside
      className={compact
        ? "mt-2 rounded-xl border border-red-300/35 bg-red-950/25 px-3 py-2 text-red-50"
        : "mt-3 rounded-2xl border border-red-300/40 bg-red-950/25 p-3 text-red-50"}
      aria-label="คำเตือนพื้นที่เสี่ยงจากต้นทาง n8n"
      role="alert"
    >
      <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-red-100">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" /> RISK DESTINATION ALERT · ต้นทาง n8n
      </p>
      <p className={compact ? "mt-1 whitespace-pre-wrap break-words text-[11px] leading-4" : "mt-2 whitespace-pre-wrap break-words text-xs leading-5"}>
        {message}
      </p>
    </aside>
  );
}
