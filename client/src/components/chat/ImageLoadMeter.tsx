// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
// ⭐⭐⭐V13 · REAL IMAGE LOAD METER
// จับเวลาจริงตั้งแต่ mount จนรูปยิง onLoad/onError
// แสดงแถบ neon ระหว่างโหลดและค่า READY เป็นมิลลิวินาที
// ไม่บล็อก sendUrl และไม่เปลี่ยนเส้นทางส่งรูปของ V12
// ⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘⫘
import { useEffect, useRef, useState } from "react";

type ImageLoadMeterProps = {
  src: string;
  alt: string;
  imgClassName?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
};

export function ImageLoadMeter({ src, alt, imgClassName = "", loading = "lazy", fetchPriority = "low" }: ImageLoadMeterProps) {
  const startedAtRef = useRef(typeof performance !== "undefined" ? performance.now() : Date.now());
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    startedAtRef.current = typeof performance !== "undefined" ? performance.now() : Date.now();
    setState("loading");
    setElapsedMs(0);
  }, [src]);

  useEffect(() => {
    if (state !== "loading") return;
    const timer = window.setInterval(() => {
      const now = typeof performance !== "undefined" ? performance.now() : Date.now();
      setElapsedMs(Math.max(0, Math.round(now - startedAtRef.current)));
    }, 80);
    return () => window.clearInterval(timer);
  }, [state]);

  const finish = (next: "ready" | "error") => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    setElapsedMs(Math.max(0, Math.round(now - startedAtRef.current)));
    setState(next);
  };

  return (
    <span className={`image-load-meter ${state === "ready" ? "is-ready" : ""} ${state === "error" ? "is-error" : ""}`} data-load-state={state}>
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        className={imgClassName}
        onLoad={() => finish("ready")}
        onError={() => finish("error")}
      />
      <span className="image-load-meter__hud" aria-live="polite">
        <span className="image-load-meter__track" aria-hidden="true"><span className="image-load-meter__beam" /></span>
        <span className="image-load-meter__label">{state === "loading" ? `LOADING · ${elapsedMs} ms` : state === "ready" ? `READY · ${elapsedMs} ms` : `LOAD ERROR · ${elapsedMs} ms`}</span>
      </span>
    </span>
  );
}
