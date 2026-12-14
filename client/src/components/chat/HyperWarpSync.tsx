import { MessageCircle } from "lucide-react";
import { type CSSProperties, useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import type { CyberTheme } from "@/lib/theme-lab";

type HyperWarpSyncProps = {
  isLoading: boolean;
  theme: CyberTheme;
  statusText?: string;
};

const WARP_STREAMS = [
  { angle: 15, delay: 0, duration: 1.4, hasIcon: true },
  { angle: 40, delay: 0.5, duration: 1.2, hasIcon: false },
  { angle: 65, delay: 0.2, duration: 1.5, hasIcon: false },
  { angle: 88, delay: 0.8, duration: 1.3, hasIcon: true },
  { angle: 112, delay: 0.1, duration: 1.6, hasIcon: false },
  { angle: 138, delay: 0.6, duration: 1.2, hasIcon: false },
  { angle: 162, delay: 0.3, duration: 1.4, hasIcon: true },
  { angle: 195, delay: 0.7, duration: 1.3, hasIcon: false },
  { angle: 218, delay: 0.2, duration: 1.5, hasIcon: true },
  { angle: 242, delay: 0.9, duration: 1.2, hasIcon: false },
  { angle: 268, delay: 0.4, duration: 1.4, hasIcon: false },
  { angle: 292, delay: 0.1, duration: 1.3, hasIcon: true },
  { angle: 315, delay: 0.7, duration: 1.5, hasIcon: false },
  { angle: 340, delay: 0.3, duration: 1.2, hasIcon: true },
] as const;

export function HyperWarpSync({ isLoading, theme, statusText = "กำลังโหลดข้อความ..." }: HyperWarpSyncProps) {
  const [progress, setProgress] = useState(0);
  const reactId = useId();
  const gradientId = `bb-hyperwarp-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    if (!isLoading) {
      setProgress(0);
      return;
    }

    const timer = window.setInterval(() => {
      setProgress(previous => previous >= 92 ? previous : Math.min(92, previous + (previous < 50 ? 14 : 4)));
    }, 150);
    return () => window.clearInterval(timer);
  }, [isLoading]);

  if (!isLoading || typeof document === "undefined") return null;

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;
  const portalStyle = {
    "--mobile-bg": theme.bg,
    "--mobile-surface": theme.surface,
    "--mobile-primary": theme.primary,
    "--mobile-accent": theme.accent,
    "--mobile-text": "#ffffff",
  } as CSSProperties;

  return createPortal(
    <div className="mobile-inbox-initial-loader mobile-inbox-hyperwarp" style={portalStyle} role="status" aria-live="polite" aria-label={`${statusText} ${Math.round(progress)}%`}>
      <div className="mobile-inbox-warp-streams" aria-hidden="true">
        {WARP_STREAMS.map((stream, index) => {
          const tint = index % 3 === 0
            ? theme.primary
            : index % 3 === 1
              ? theme.accent
              : `color-mix(in srgb, ${theme.primary} 52%, ${theme.accent})`;
          return <div key={stream.angle} className="mobile-inbox-warp-anchor" style={{ transform: `rotate(${stream.angle}deg)` }}>
            <div className="mobile-inbox-warp-flight" style={{ "--warp-duration": `${stream.duration}s`, "--warp-delay": `${stream.delay}s`, "--warp-color": tint } as CSSProperties}>
              {stream.hasIcon ? <span className="mobile-inbox-warp-satellite" style={{ transform: `rotate(-${stream.angle}deg)` }}><MessageCircle aria-hidden="true" /></span> : null}
              <span className="mobile-inbox-warp-trail" />
            </div>
          </div>;
        })}
      </div>

      <div className="mobile-inbox-hyperwarp-content">
        <div className="mobile-inbox-hyperwarp-halo" aria-hidden="true" />
        <div className="mobile-inbox-hyperwarp-reactor" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label={`${statusText} ${Math.round(progress)}%`}>
          <svg viewBox="0 0 140 140" aria-hidden="true">
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={theme.primary} />
                <stop offset="52%" stopColor={theme.accent} />
                <stop offset="100%" stopColor={theme.primary} />
              </linearGradient>
            </defs>
            <circle className="mobile-inbox-hyperwarp-track" cx="70" cy="70" r={radius} />
            <circle className="mobile-inbox-hyperwarp-progress" cx="70" cy="70" r={radius} stroke={`url(#${gradientId})`} strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} />
            <circle className="mobile-inbox-hyperwarp-inner-orbit" cx="70" cy="70" r="45" />
          </svg>
          <div className="mobile-inbox-hyperwarp-readout">
            <strong>{Math.round(progress)}%</strong>
            <span>SYNC</span>
          </div>
        </div>
        <p>{statusText}</p>
      </div>
    </div>,
    document.body,
  );
}
