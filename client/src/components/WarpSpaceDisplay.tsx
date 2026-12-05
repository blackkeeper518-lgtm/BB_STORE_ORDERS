import { useEffect, useRef } from "react";

const STAR_COLORS = ["#ffffff", "#6ee7b7", "#38bdf8", "#a7f3d0"];

type Planet = {
  x: number;
  y: number;
  z: number;
  baseRadius: number;
  color1: string;
  color2: string;
  ringColor: string;
  hasRing: boolean;
  speed: number;
};

export function WarpSpaceDisplay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    const dpr = () => Math.min(2, window.devicePixelRatio || 1);
    const stars = Array.from({ length: 150 }, () => ({ x: 0, y: 0, z: 0, pz: 0, color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)] }));
    const planets: Planet[] = [];

    const resize = () => {
      const scale = dpr();
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      canvas.width = Math.floor(width * scale);
      canvas.height = Math.floor(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      for (const star of stars) {
        if (!star.z) star.z = Math.random() * width;
        star.x = (Math.random() - 0.5) * width * 2;
        star.y = (Math.random() - 0.5) * height * 2;
        star.pz = star.z;
      }
      planets.splice(0, planets.length,
        { x: -width * .35, y: -height * .15, z: width * .85, baseRadius: 34, color1: "#10b981", color2: "#022c22", ringColor: "rgba(52,211,153,.42)", hasRing: true, speed: 2.2 },
        { x: width * .42, y: height * .22, z: width * .45, baseRadius: 22, color1: "#f43f5e", color2: "#1e1b4b", ringColor: "", hasRing: false, speed: 2.8 },
        { x: width * .18, y: -height * .28, z: width * 1.2, baseRadius: 16, color1: "#38bdf8", color2: "#0f172a", ringColor: "rgba(56,189,248,.34)", hasRing: true, speed: 1.8 },
      );
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const render = () => {
      ctx.fillStyle = "rgba(7,13,20,.48)";
      ctx.fillRect(0, 0, width, height);
      const cx = width / 2;
      const cy = height / 2;
      for (const star of stars) {
        star.pz = star.z;
        star.z -= 10;
        if (star.z <= 1) {
          star.x = (Math.random() - .5) * width * 2;
          star.y = (Math.random() - .5) * height * 2;
          star.z = width;
          star.pz = width;
        }
        const sx = cx + (star.x / star.z) * cx;
        const sy = cy + (star.y / star.z) * cy;
        const px = cx + (star.x / star.pz) * cx;
        const py = cy + (star.y / star.pz) * cy;
        ctx.beginPath();
        ctx.strokeStyle = star.color;
        ctx.globalAlpha = .7;
        ctx.lineWidth = Math.max(.45, (1 - star.z / width) * 2.4);
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      planets.sort((a, b) => b.z - a.z);
      for (const p of planets) {
        p.z -= p.speed;
        if (p.z <= 40) { p.z = width * 1.3; p.x = (Math.random() - .5) * width * .9; p.y = (Math.random() - .5) * height * .7; }
        const scale = (width * .5) / p.z;
        const screenX = cx + p.x * scale;
        const screenY = cy + p.y * scale;
        const radius = Math.max(2, p.baseRadius * scale);
        ctx.save();
        ctx.translate(screenX, screenY);
        if (p.hasRing) {
          ctx.save(); ctx.rotate(-.35); ctx.beginPath(); ctx.ellipse(0, 0, radius * 2.1, radius * .48, 0, Math.PI, Math.PI * 2); ctx.strokeStyle = p.ringColor; ctx.lineWidth = Math.max(1, radius * .12); ctx.stroke(); ctx.restore();
        }
        const grad = ctx.createRadialGradient(-radius * .3, -radius * .3, radius * .1, 0, 0, radius);
        grad.addColorStop(0, p.color1); grad.addColorStop(.75, p.color2); grad.addColorStop(1, "#04080e");
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.shadowColor = p.color1; ctx.shadowBlur = radius * .55; ctx.fill(); ctx.shadowBlur = 0;
        if (p.hasRing) {
          ctx.save(); ctx.rotate(-.35); ctx.beginPath(); ctx.ellipse(0, 0, radius * 2.1, radius * .48, 0, 0, Math.PI); ctx.strokeStyle = p.ringColor; ctx.lineWidth = Math.max(1, radius * .12); ctx.stroke(); ctx.restore();
        }
        ctx.restore();
      }
      frame = requestAnimationFrame(render);
    };
    render();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="warp-space-display pointer-events-none absolute inset-0 z-0 h-full w-full rounded-[inherit] opacity-95" />;
}
