import { useGlobalThemeRuntime } from "@/contexts/GlobalThemeRuntime";
import { normalizeProgressBarId, PROGRESS_BAR_CATALOG } from "@/lib/progress-bar-catalog";

type ProgressCapsuleProps = {
  active: boolean;
  label: string;
  percent?: number;
  className?: string;
};

export function ProgressCapsule({ active, label, percent = 0, className = "" }: ProgressCapsuleProps) {
  const { activeProgressBarId } = useGlobalThemeRuntime();
  if (!active) return null;
  const id = normalizeProgressBarId(activeProgressBarId);
  const style = PROGRESS_BAR_CATALOG.find(item => item.id === id);
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  const indeterminate = value === 0;
  return (
    <div className={`progress-capsule image-load-meter ${id} ${indeterminate ? "is-indeterminate" : ""} ${className}`} role="status" aria-live="polite" aria-label={`${label} ${value}%`} title={style?.name} data-progress-bar={id}>
      <span className="progress-capsule__label">{label}</span>
      <span className="progress-capsule__value">{value}%</span>
      <span className="progress-capsule__track" aria-hidden="true"><span className="progress-capsule__beam image-load-meter__beam" style={{ width: indeterminate ? "38%" : `${value}%` }} /></span>
    </div>
  );
}

export function ChatFrameAccent({ active, className = "" }: { active: boolean; className?: string }) {
  const { activeProgressBarId } = useGlobalThemeRuntime();
  if (!active) return null;
  const id = normalizeProgressBarId(activeProgressBarId);
  return <span aria-hidden="true" className={`chat-frame-accent image-load-meter ${id} ${className}`} data-progress-bar={id}><span className="chat-frame-accent__beam image-load-meter__beam" /></span>;
}
