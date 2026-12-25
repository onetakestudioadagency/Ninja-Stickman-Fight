import { useEffect, useMemo, useRef } from 'react';
import { CHARS, type CharDef } from '../game/data';
import { GROUND, VIEW_H } from '../game/engine';
import { buildScene, drawAmbient, drawBackdrop } from '../game/render';
import { drawStick, POSES } from '../game/stick';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

/** Sizes a canvas to its box (DPR-aware) and runs a draw loop. */
export function useCanvas(draw: Draw) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    let raf = 0, w = 1, h = 1, dpr = 1;
    const size = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const loop = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawRef.current(ctx, w, h, now / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return ref;
}

const tmp = [0, 0, 0, 0, 0, 0, 0, 0, 0];
function breathe(pose: number[], t: number, seed: number) {
  const b = Math.sin(t * 2.3 + seed);
  for (let i = 0; i < 9; i++) tmp[i] = pose[i];
  tmp[0] += b * 0.025;
  tmp[2] += b * 0.06;
  tmp[4] -= b * 0.05;
  return tmp;
}

/** Title-screen backdrop: a live stage with the three heroes standing ready. */
export function HeroCanvas({ theme = 1 }: { theme?: number }) {
  const scene = useMemo(() => buildScene(theme, 7), [theme]);
  const ref = useCanvas((ctx, w, h, t) => {
    let scale = h / VIEW_H;
    if (w / scale < 620) scale = w / 620;
    if (w / scale > 1500) scale = w / 1500;
    const viewW = w / scale, top = VIEW_H - h / scale;
    ctx.save();
    ctx.translate(0, h - VIEW_H * scale);
    ctx.scale(scale, scale);
    const cam = 320 + Math.sin(t * 0.12) * 140;
    drawBackdrop(ctx, scene, cam, viewW, top, t);
    const frac = w > h ? (h < 500 ? 0.2 : 0.33) : 0.3;
    const cx = viewW / 2, s = Math.max(0.9, Math.min(2.3, (frac * h) / scale / 100)), gap = Math.min(170, viewW * 0.26) * (s / 1.65);
    const cast: [CharDef, number, number, string][] = [
      [CHARS[1], cx - gap, 1, 'idle'],
      [CHARS[2], cx + gap, -1, 'idle'],
      [CHARS[0], cx, 1, 'sign'],
    ];
    ctx.fillStyle = 'rgba(8,6,18,0.35)';
    for (const [, x] of cast) {
      ctx.beginPath();
      ctx.ellipse(x, GROUND + 6, 30 * s, 6 * s, 0, 0, 7);
      ctx.fill();
    }
    cast.forEach(([c, x, face, pose], i) => {
      drawStick(ctx, { x, y: GROUND + 2, face, scale: i === 2 ? s * 1.06 : s, pose: breathe(POSES[pose], t, i * 2), look: c.look, time: t, vx: 150, seed: i * 3 });
    });
    drawAmbient(ctx, scene, cam, viewW, t);
    ctx.restore();
  });
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}

/** Animated character portrait used on the select screen. */
export function StickPortrait({ char, pose = 'idle', className, wind = 120 }: { char: CharDef; pose?: string; className?: string; wind?: number }) {
  const ref = useCanvas((ctx, w, h, t) => {
    const s = Math.min(h / 128, w / 110);
    const g = ctx.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, h * 0.6);
    g.addColorStop(0, char.glow + 'aa');
    g.addColorStop(1, char.glow + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8,6,18,0.4)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h - 7, 26 * s, 5 * s, 0, 0, 7);
    ctx.fill();
    drawStick(ctx, { x: w / 2 - 4 * s, y: h - 8, face: 1, scale: s, pose: breathe(POSES[pose] || POSES.idle, t, 1), look: char.look, time: t, vx: wind });
  });
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/** Tiny live head-and-shoulders icon for the HUD nameplate. */
export function HeadIcon({ char, className }: { char: CharDef; className?: string }) {
  const ref = useCanvas((ctx, w, h, t) => {
    const s = h / 33;
    drawStick(ctx, { x: w * 0.45, y: h * 0.66 + 76 * s, face: 1, scale: s, pose: POSES.idle, look: char.look, time: t, vx: 90 });
  });
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
