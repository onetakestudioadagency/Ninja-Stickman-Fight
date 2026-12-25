// ---------------------------------------------------------------------------
// Canvas renderer: parallax stage, fighters, jutsu visuals, particles.
// ---------------------------------------------------------------------------
import { ARENA_W, GROUND, VIEW_H, type Fighter, type Game, type Part, type Proj, type Zone } from './engine';
import { SIGNS, THEMES, rng32, type Theme } from './data';
import { drawStick, INK, SK } from './stick';

export const FONT = 'Bangers, Impact, "Arial Black", sans-serif';

interface Struct { x: number; w: number; h: number; kind: string; v: number }
export interface Scene {
  theme: Theme;
  structs: Struct[];
  decals: { x: number; k: number; s: number; y: number }[];
  clouds: { x: number; y: number; s: number }[];
  ph: number[];
  amb: { x: number; y: number; s: number; p: number }[];
}

const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Players who ask for reduced motion get no camera shake and softer flashes. */
const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const clear = (c: string) => (c.length === 7 ? c + '00' : 'rgba(255,255,255,0)');

export function buildScene(themeIdx: number, seed = 1): Scene {
  const theme = THEMES[themeIdx % THEMES.length];
  const r = rng32(seed * 131 + themeIdx * 17 + 5);
  const structs: Struct[] = [];
  let x = -160;
  while (x < ARENA_W + 320) {
    const kind = theme.kinds[Math.floor(r() * theme.kinds.length)];
    const big = kind === 'pagoda' || kind === 'house' || kind === 'trunk' || kind === 'spire' || kind === 'tree';
    const w = kind === 'trunk' ? 60 + r() * 50 : kind === 'house' ? 90 + r() * 60 : kind === 'pagoda' ? 84 + r() * 30
      : kind === 'tree' ? 110 + r() * 70 : kind === 'spire' ? 90 + r() * 90 : kind === 'torii' ? 86 : kind === 'tank' ? 44 : 40;
    const h = kind === 'house' ? 60 + r() * 60 : kind === 'pagoda' ? 150 + r() * 70 : kind === 'tree' ? 130 + r() * 90
      : kind === 'spire' ? 120 + r() * 170 : kind === 'torii' ? 104 : kind === 'tank' ? 110 + r() * 40
        : kind === 'pole' ? 150 + r() * 30 : kind === 'flag' ? 130 + r() * 40 : kind === 'deadtree' ? 120 + r() * 50 : 70;
    structs.push({ x: x + w / 2, w, h, kind, v: r() });
    x += w + 30 + r() * (big ? 90 : 130);
  }
  const decals = Array.from({ length: 90 }, () => ({ x: r() * ARENA_W, k: Math.floor(r() * 3), s: 0.6 + r() * 0.8, y: r() }));
  const clouds = Array.from({ length: 7 }, () => ({ x: r() * 1600, y: 30 + r() * 170, s: 0.6 + r() }));
  const ph = Array.from({ length: 6 }, () => r() * 6.28);
  const amb = Array.from({ length: 44 }, () => ({ x: r() * 1400, y: r() * 520, s: 0.5 + r(), p: r() * 6.28 }));
  return { theme, structs, decals, clouds, ph, amb };
}

function mountain(ctx: CanvasRenderingContext2D, color: string, off: number, viewW: number, base: number, amp: number, ph: number[], k: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-30, GROUND + 2);
  for (let sx = -30; sx <= viewW + 54; sx += 24) {
    const x = sx + off;
    const y = base - amp * (0.75 * (1 - Math.abs(Math.sin(x * 0.0042 + ph[k]))) + 0.3 * Math.sin(x * 0.011 + ph[k + 1]) + 0.16 * Math.sin(x * 0.029 + ph[k + 2]));
    ctx.lineTo(sx, y);
  }
  ctx.lineTo(viewW + 54, GROUND + 2);
  ctx.closePath();
  ctx.fill();
}

function struct(ctx: CanvasRenderingContext2D, s: Struct, x: number, th: Theme, time: number) {
  const b = GROUND + 1, w = s.w, h = s.h;
  ctx.fillStyle = th.mid;
  ctx.strokeStyle = th.mid;
  ctx.lineCap = 'round';
  const lit = (lx: number, ly: number, lw: number, lh: number) => {
    if (!th.lit) return;
    ctx.fillStyle = th.lit;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(lx, ly, lw, lh);
    ctx.globalAlpha = 1;
    ctx.fillStyle = th.mid;
  };
  switch (s.kind) {
    case 'tree':
      ctx.fillRect(x - w * 0.05, b - h * 0.6, w * 0.1, h * 0.6);
      ctx.beginPath();
      ctx.arc(x, b - h * 0.74, w * 0.34, 0, 7);
      ctx.arc(x - w * 0.26, b - h * 0.58, w * 0.27, 0, 7);
      ctx.arc(x + w * 0.27, b - h * 0.6, w * 0.29, 0, 7);
      ctx.fill();
      break;
    case 'trunk':
      ctx.beginPath();
      ctx.moveTo(x - w * 0.9, b);
      ctx.quadraticCurveTo(x - w * 0.45, b - 40, x - w * 0.42, b - 120);
      ctx.lineTo(x - w * 0.36, b - 760);
      ctx.lineTo(x + w * 0.36, b - 760);
      ctx.lineTo(x + w * 0.42, b - 120);
      ctx.quadraticCurveTo(x + w * 0.45, b - 40, x + w * 0.9, b);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(x, b - 210 - s.v * 60);
      ctx.lineTo(x + (s.v > 0.5 ? 1 : -1) * (w + 50), b - 270 - s.v * 60);
      ctx.stroke();
      break;
    case 'post':
      ctx.fillRect(x - 7, b - 62, 14, 62);
      ctx.fillRect(x - 12, b - 50, 24, 5);
      break;
    case 'lantern':
      ctx.fillRect(x - 3, b - 72, 6, 72);
      ctx.fillRect(x - 13, b - 98, 26, 28);
      if (th.lit) {
        const g = ctx.createRadialGradient(x, b - 84, 2, x, b - 84, 46);
        g.addColorStop(0, th.lit + 'aa');
        g.addColorStop(1, th.lit + '00');
        ctx.fillStyle = g;
        ctx.fillRect(x - 46, b - 130, 92, 92);
      }
      lit(x - 9, b - 94, 18, 20);
      break;
    case 'torii':
      ctx.fillStyle = th.lit ? th.mid : '#b8402e';
      ctx.fillRect(x - w / 2, b - h, 9, h);
      ctx.fillRect(x + w / 2 - 9, b - h, 9, h);
      ctx.fillRect(x - w / 2 - 18, b - h - 8, w + 36, 10);
      ctx.fillRect(x - w / 2 - 6, b - h + 16, w + 12, 6);
      break;
    case 'house':
      ctx.fillRect(x - w / 2, b - h, w, h);
      ctx.beginPath();
      ctx.moveTo(x - w / 2 - 18, b - h + 4);
      ctx.quadraticCurveTo(x - w / 4, b - h - 4, x, b - h - w * 0.28);
      ctx.quadraticCurveTo(x + w / 4, b - h - 4, x + w / 2 + 18, b - h + 4);
      ctx.closePath();
      ctx.fill();
      if (s.v > 0.3) lit(x - w * 0.3, b - h * 0.62, 10, 14);
      if (s.v > 0.55) lit(x + w * 0.12, b - h * 0.62, 10, 14);
      break;
    case 'pagoda':
      for (let i = 0; i < 3; i++) {
        const tw = w * (1 - i * 0.22), ty = b - ((i + 1) * h) / 3;
        ctx.fillRect(x - tw * 0.34, ty, tw * 0.68, h / 3);
        ctx.beginPath();
        ctx.moveTo(x - tw / 2 - 14, ty + 8);
        ctx.quadraticCurveTo(x - tw * 0.36, ty + 2, x - tw * 0.26, ty - 12);
        ctx.lineTo(x + tw * 0.26, ty - 12);
        ctx.quadraticCurveTo(x + tw * 0.36, ty + 2, x + tw / 2 + 14, ty + 8);
        ctx.closePath();
        ctx.fill();
        if ((i + Math.floor(s.v * 3)) % 2 === 0) lit(x - 5, ty + h / 6 - 4, 10, 12);
      }
      ctx.fillRect(x - 1.5, b - h - 38, 3, 30);
      break;
    case 'tank':
      ctx.fillRect(x - w * 0.36, b - h, 4, h);
      ctx.fillRect(x + w * 0.36 - 4, b - h, 4, h);
      ctx.beginPath();
      ctx.ellipse(x, b - h, w / 2, w * 0.42, 0, 0, 7);
      ctx.fill();
      ctx.fillRect(x - w * 0.3, b - h - w * 0.52, w * 0.6, 8);
      break;
    case 'pole':
      ctx.fillRect(x - 3, b - h, 6, h);
      ctx.fillRect(x - 22, b - h + 10, 44, 4);
      ctx.fillRect(x - 16, b - h + 24, 32, 3);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 20, b - h + 11);
      ctx.quadraticCurveTo(x + 110, b - h + 60, x + 250, b - h + 6);
      ctx.moveTo(x + 20, b - h + 11);
      ctx.quadraticCurveTo(x + 130, b - h + 78, x + 270, b - h + 18);
      ctx.stroke();
      break;
    case 'spire':
      ctx.beginPath();
      ctx.moveTo(x - w / 2, b);
      ctx.lineTo(x - w * 0.32, b - h * 0.62);
      ctx.lineTo(x - w * 0.1, b - h);
      ctx.lineTo(x + w * 0.1, b - h * 0.84);
      ctx.lineTo(x + w * 0.32, b - h * 0.42);
      ctx.lineTo(x + w / 2, b);
      ctx.closePath();
      ctx.fill();
      break;
    case 'deadtree':
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x, b);
      ctx.lineTo(x + 4, b - h);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x + 2, b - h * 0.55);
      ctx.lineTo(x - 34, b - h * 0.86);
      ctx.moveTo(x + 3, b - h * 0.7);
      ctx.lineTo(x + 36, b - h * 1.02);
      ctx.moveTo(x - 18, b - h * 0.71);
      ctx.lineTo(x - 22, b - h * 0.98);
      ctx.stroke();
      break;
    case 'flag': {
      ctx.fillRect(x - 2, b - h, 4, h);
      const wv = Math.sin(time * 3 + s.v * 9) * 5;
      ctx.fillStyle = th.lit || th.edge;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(x + 2, b - h + 4);
      ctx.quadraticCurveTo(x + 20, b - h + 2 + wv, x + 40, b - h + 8 - wv);
      ctx.lineTo(x + 38, b - h + 64 + wv);
      ctx.quadraticCurveTo(x + 20, b - h + 58 - wv, x + 2, b - h + 62);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
  }
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, sc: Scene, cam: number, viewW: number, top: number, time: number) {
  const th = sc.theme;
  const g = ctx.createLinearGradient(0, Math.min(top, 0), 0, GROUND);
  th.sky.forEach((c, i) => g.addColorStop(i / (th.sky.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(-40, top - 40, viewW + 80, GROUND - top + 42);
  // sun / moon
  const ox = viewW * th.orbX - cam * 0.03, oy = GROUND * th.orbY;
  const rg = ctx.createRadialGradient(ox, oy, th.orbR * 0.6, ox, oy, th.orbR * 4.2);
  rg.addColorStop(0, th.orbGlow);
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(ox - th.orbR * 4.2, oy - th.orbR * 4.2, th.orbR * 8.4, th.orbR * 8.4);
  ctx.fillStyle = th.orb;
  ctx.beginPath();
  ctx.arc(ox, oy, th.orbR, 0, 7);
  ctx.fill();
  // cloud bands
  ctx.fillStyle = th.haze;
  for (const c of sc.clouds) {
    const x = mod(c.x - cam * 0.06 + time * 5 * c.s, viewW + 500) - 250;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 130 * c.s, 11 * c.s, 0, 0, 7);
    ctx.ellipse(x + 70 * c.s, c.y - 9 * c.s, 74 * c.s, 9 * c.s, 0, 0, 7);
    ctx.fill();
  }
  mountain(ctx, th.far, cam * 0.12, viewW, GROUND - 120, 110, sc.ph, 0);
  mountain(ctx, th.far2, cam * 0.25 + 400, viewW, GROUND - 70, 80, sc.ph, 3);
  const hz = ctx.createLinearGradient(0, GROUND - 150, 0, GROUND);
  hz.addColorStop(0, 'rgba(255,255,255,0)');
  hz.addColorStop(1, th.haze);
  ctx.fillStyle = hz;
  ctx.fillRect(-40, GROUND - 150, viewW + 80, 150);
  const off = cam * 0.5;
  for (const s of sc.structs) {
    const x = s.x - off;
    if (x < -300 || x > viewW + 300) continue;
    struct(ctx, s, x, th, time);
  }
  // ground
  const gg = ctx.createLinearGradient(0, GROUND, 0, VIEW_H);
  gg.addColorStop(0, th.ground);
  gg.addColorStop(1, th.ground2);
  ctx.fillStyle = gg;
  ctx.fillRect(-40, GROUND, viewW + 80, VIEW_H - GROUND + 40);
  ctx.fillStyle = th.edge;
  ctx.fillRect(-40, GROUND, viewW + 80, 3);
  ctx.strokeStyle = th.deco;
  ctx.fillStyle = th.deco;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const d of sc.decals) {
    const x = d.x - cam;
    if (x < -30 || x > viewW + 30) continue;
    const y = GROUND + 8 + d.y * (VIEW_H - GROUND - 16);
    ctx.globalAlpha = 0.55;
    if (d.k === 0) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4 * d.s, y - 9 * d.s);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 1, y - 12 * d.s);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 5 * d.s, y - 8 * d.s);
      ctx.stroke();
    } else if (d.k === 1) {
      ctx.beginPath();
      ctx.ellipse(x, y, 7 * d.s, 3 * d.s, 0, 0, 7);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(x - 14 * d.s, y);
      ctx.lineTo(x + 14 * d.s, y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawAmbient(ctx: CanvasRenderingContext2D, sc: Scene, cam: number, viewW: number, time: number) {
  const th = sc.theme, k = th.ambient;
  ctx.fillStyle = th.ambientColor;
  ctx.strokeStyle = th.ambientColor;
  for (const a of sc.amb) {
    if (k === 'rain') {
      const x = mod(a.x - time * 260 - cam * 0.8, viewW + 80) - 40, y = mod(a.y + time * 900 * a.s, 560) - 20;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 24);
      ctx.stroke();
    } else if (k === 'firefly' || k === 'ember') {
      const up = k === 'ember' ? -time * 34 * a.s : Math.sin(time * 0.7 + a.p) * 26;
      const x = mod(a.x + Math.sin(time * 0.5 + a.p) * 40 - cam * 0.7, viewW + 80) - 40, y = mod(a.y + up, 480);
      ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(time * 2 + a.p));
      ctx.beginPath();
      ctx.arc(x, y, 1.6 * a.s + 0.6, 0, 7);
      ctx.fill();
    } else {
      const x = mod(a.x - time * 46 * a.s - cam * 0.7, viewW + 80) - 40, y = mod(a.y + time * 30 * a.s + Math.sin(time + a.p) * 24, 520);
      ctx.globalAlpha = 0.85;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 1.6 * a.s + a.p);
      ctx.beginPath();
      ctx.ellipse(0, 0, 5 * a.s + 1.5, 2.2 * a.s + 0.8, 0, 0, 7);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------

let signPaths: Path2D[] | null = null;
function signPath(i: number) {
  if (!signPaths) signPaths = SIGNS.map((s) => new Path2D(s.path));
  return signPaths[i];
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, clear(color));
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

function hash(n: number) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function bolt(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, seed: number, color: string, w: number, jit = 16) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.floor(d / 26));
  const nx = -(y1 - y0) / (d || 1), ny = (x1 - x0) / (d || 1);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const u = i / n, o = (hash(seed + i * 3.3) - 0.5) * 2 * jit;
    ctx.lineTo(x0 + (x1 - x0) * u + nx * o, y0 + (y1 - y0) * u + ny * o);
  }
  ctx.lineTo(x1, y1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = color;
  ctx.lineWidth = w * 3.2;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = w;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

function fireball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, cols: string[], dir: number, big: boolean) {
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y, r * 2.6, cols[2], 0.55);
  ctx.globalCompositeOperation = 'source-over';
  // tail
  ctx.fillStyle = cols[2];
  ctx.beginPath();
  const tl = r * (big ? 4.5 : 3);
  const ax = big ? -dir * 0.46 : -dir, ay = big ? -0.89 : 0;
  ctx.moveTo(x + ay * r * 0.98, y - ax * r * 0.98);
  ctx.quadraticCurveTo(x + ax * tl * 0.5 + Math.sin(t * 30) * 4, y + ay * tl * 0.5, x + ax * tl, y + ay * tl + Math.sin(t * 22) * 5);
  ctx.quadraticCurveTo(x + ax * tl * 0.5, y + ay * tl * 0.5 + Math.cos(t * 26) * 4, x - ay * r * 0.98, y + ax * r * 0.98);
  ctx.closePath();
  ctx.fill();
  if (big) {
    ctx.fillStyle = cols[1];
    ctx.beginPath();
    ctx.moveTo(x + ay * r * 0.55, y - ax * r * 0.55);
    ctx.quadraticCurveTo(x + ax * tl * 0.36, y + ay * tl * 0.36 + Math.sin(t * 25) * 5, x + ax * tl * 0.66, y + ay * tl * 0.66);
    ctx.quadraticCurveTo(x + ax * tl * 0.36 + Math.cos(t * 21) * 5, y + ay * tl * 0.36, x - ay * r * 0.55, y + ax * r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = cols[2];
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  ctx.fillStyle = cols[1];
  ctx.beginPath();
  ctx.arc(x + dir * r * 0.1, y, r * 0.74 + Math.sin(t * 40) * 1, 0, 7);
  ctx.fill();
  ctx.fillStyle = cols[0];
  ctx.beginPath();
  ctx.arc(x + dir * r * 0.2, y, r * 0.42, 0, 7);
  ctx.fill();
}

function tongue(ctx: CanvasRenderingContext2D, x: number, w: number, h: number, t: number, col: string) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, GROUND);
  ctx.quadraticCurveTo(x - w * 0.6 + Math.sin(t * 17) * 5, GROUND - h * 0.5, x + Math.sin(t * 11) * 7, GROUND - h);
  ctx.quadraticCurveTo(x + w * 0.6 + Math.cos(t * 15) * 5, GROUND - h * 0.5, x + w / 2, GROUND);
  ctx.closePath();
  ctx.fill();
}

function drawProj(ctx: CanvasRenderingContext2D, q: Proj, g: Game) {
  if (q.delay > 0) return;
  const x = q.x, y = GROUND - q.y, t = g.t + q.seed, dir = q.vx >= 0 ? 1 : -1, r = q.r;
  switch (q.kind) {
    case 'fire':
      fireball(ctx, x, y, r, t, ['#fff6c2', '#ffb02e', '#ff4a1a'], dir, false);
      break;
    case 'efire':
      fireball(ctx, x, y, r, t, ['#ffe1ea', '#ff6a9a', '#b3123f'], dir, false);
      break;
    case 'meteor':
      fireball(ctx, x, y, r, t, ['#fff6c2', '#ffb02e', '#e0320f'], dir, true);
      ctx.fillStyle = '#5a1c0c';
      ctx.beginPath();
      ctx.arc(x - 8, y + 6, r * 0.28, 0, 7);
      ctx.arc(x + 14, y - 10, r * 0.2, 0, 7);
      ctx.fill();
      break;
    case 'flamewave':
      for (let i = 4; i >= 0; i--) {
        const fx = x - dir * i * 20, h = (86 - i * 12) * (0.85 + 0.15 * Math.sin(t * 18 + i));
        tongue(ctx, fx, 44, h, t + i, '#ff4a1a');
        tongue(ctx, fx, 30, h * 0.72, t + i + 2, '#ffb02e');
        tongue(ctx, fx, 16, h * 0.44, t + i + 4, '#fff6c2');
      }
      break;
    case 'water':
      glow(ctx, x, y, r * 2.2, '#2ea7ff', 0.5);
      ctx.fillStyle = '#2ea7ff';
      ctx.beginPath();
      ctx.moveTo(x - dir * r * 3, y);
      ctx.quadraticCurveTo(x - dir * r, y - r * 1.1, x + dir * r, y);
      ctx.quadraticCurveTo(x - dir * r, y + r * 1.1, x - dir * r * 3, y);
      ctx.fill();
      ctx.fillStyle = '#d5f4ff';
      ctx.beginPath();
      ctx.arc(x + dir * r * 0.2, y - r * 0.2, r * 0.4, 0, 7);
      ctx.fill();
      break;
    case 'tidal': {
      const h = 120 + Math.sin(t * 9) * 8;
      ctx.fillStyle = '#1f86e0';
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(x - dir * 150, GROUND);
      ctx.quadraticCurveTo(x - dir * 40, GROUND - h * 0.5, x - dir * 4, GROUND - h);
      ctx.quadraticCurveTo(x + dir * 66, GROUND - h * 1.02, x + dir * 58, GROUND - h * 0.56);
      ctx.quadraticCurveTo(x + dir * 30, GROUND - h * 0.76, x + dir * 20, GROUND - h * 0.4);
      ctx.quadraticCurveTo(x + dir * 30, GROUND - 14, x + dir * 70, GROUND);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#e6f8ff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - dir * 4, GROUND - h);
      ctx.quadraticCurveTo(x + dir * 66, GROUND - h * 1.02, x + dir * 58, GROUND - h * 0.56);
      ctx.stroke();
      break;
    }
    case 'bubble':
      ctx.fillStyle = 'rgba(120,205,255,0.35)';
      ctx.strokeStyle = '#d5f4ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, r + Math.sin(t * 12) * 2, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.25, 3.4, 5);
      ctx.stroke();
      break;
    case 'dragon': {
      for (let i = 11; i >= 1; i--) {
        const bx = x - dir * i * 24, by = GROUND - (64 + Math.sin((q.t - i * 0.045) * 8) * 26), br = Math.max(6, 30 - i * 2);
        ctx.fillStyle = i % 2 ? '#1f86e0' : '#2ea7ff';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, 7);
        ctx.fill();
        if (i % 3 === 0) {
          ctx.fillStyle = '#a8e6ff';
          ctx.beginPath();
          ctx.moveTo(bx - 8, by - br + 2);
          ctx.lineTo(bx - dir * 6, by - br - 14);
          ctx.lineTo(bx + 8, by - br + 2);
          ctx.fill();
        }
      }
      glow(ctx, x, y, r * 2.4, '#2ea7ff', 0.45);
      ctx.fillStyle = '#2ea7ff';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.86, 0, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.8);
      ctx.lineTo(x + dir * r * 1.6, y - r * 0.24);
      ctx.lineTo(x + dir * r * 0.5, y - 2);
      ctx.lineTo(x + dir * r * 1.5, y + r * 0.5);
      ctx.lineTo(x, y + r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a8e6ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - dir * 6, y - r * 0.8);
      ctx.lineTo(x - dir * r * 1.1, y - r * 1.5);
      ctx.moveTo(x + dir * r * 0.9, y - r * 0.5);
      ctx.quadraticCurveTo(x + dir * r * 1.6, y - r * 1.3, x + dir * r * 2.2, y - r * 0.9);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x + dir * r * 0.42, y - r * 0.34, 5, 0, 7);
      ctx.fill();
      break;
    }
    case 'gale':
      ctx.strokeStyle = '#d6ffec';
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.9 - i * 0.28;
        ctx.lineWidth = 7 - i * 2;
        ctx.beginPath();
        ctx.arc(x - dir * (r * 1.3 + i * 10), y, r * 1.5, dir > 0 ? -0.75 : Math.PI - 0.75, dir > 0 ? 0.75 : Math.PI + 0.75);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    case 'shuriken':
      ctx.save();
      ctx.translate(x, y);
      glow(ctx, 0, 0, r * 1.6, '#45dba0', 0.4);
      ctx.rotate(t * 24);
      ctx.fillStyle = '#e9fff5';
      ctx.strokeStyle = '#0e5a40';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.quadraticCurveTo(r * 0.5, -r * 0.5, r, -4);
        ctx.quadraticCurveTo(r * 0.5, 6, 0, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, 7);
      ctx.fillStyle = '#0e5a40';
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(214,255,236,0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.12, t * 9, t * 9 + 4.2);
      ctx.stroke();
      break;
    case 'rock':
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 7 * dir);
      ctx.fillStyle = '#a57e4a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.3);
      ctx.lineTo(-r * 0.3, -r);
      ctx.lineTo(r * 0.7, -r * 0.7);
      ctx.lineTo(r, r * 0.2);
      ctx.lineTo(r * 0.3, r);
      ctx.lineTo(-r * 0.7, r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    case 'spark':
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, y, 30, '#ffd93b', 0.7);
      ctx.globalCompositeOperation = 'source-over';
      bolt(ctx, x - dir * 60, y, x + dir * 12, y, Math.floor(t * 30), '#ffd93b', 3, 8);
      break;
    case 'kunai':
    case 'ekunai': {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(-q.vy, q.vx));
      ctx.fillStyle = q.kind === 'kunai' ? '#e9edf5' : '#ffb3b3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(0, -4.5);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(-12, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-15, 0, 3, 0, 7);
      ctx.stroke();
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(-46, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'shock': {
      const col = q.team === 0 ? '#c79a5a' : '#b0624a';
      ctx.fillStyle = col;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const sx = x - dir * i * 20, h = (46 - i * 12) * (0.8 + 0.2 * Math.sin(t * 30 + i));
        ctx.beginPath();
        ctx.moveTo(sx - 13, GROUND);
        ctx.lineTo(sx + dir * 6, GROUND - h);
        ctx.lineTo(sx + 13, GROUND);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
  }
}

function drawZone(ctx: CanvasRenderingContext2D, z: Zone, g: Game) {
  const t = g.t + z.seed, x = z.x;
  const pre = z.t < z.delay;
  const act = z.t - z.delay;
  const out = act > z.life ? Math.max(0, 1 - (act - z.life) / 0.4) : 1;
  const tele = (col: string) => {
    const k = z.delay > 0 ? z.t / z.delay : 1;
    ctx.globalAlpha = 0.3 + 0.4 * k;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, GROUND + 4, (z.w / 2) * (1.4 - 0.4 * k), 8, 0, 0, 7);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  switch (z.kind) {
    case 'pillar':
      if (pre) { tele('#ff8a2b'); break; }
      ctx.globalAlpha = out;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, GROUND - 60, 150, '#ff4a1a', 0.4 * out);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = out;
      tongue(ctx, x, z.w * 1.1, z.h * (0.9 + 0.1 * Math.sin(t * 20)), t, '#ff4a1a');
      tongue(ctx, x, z.w * 0.76, z.h * 0.8, t + 2, '#ffb02e');
      tongue(ctx, x, z.w * 0.4, z.h * 0.6, t + 4, '#fff6c2');
      ctx.globalAlpha = 1;
      break;
    case 'spikes': {
      if (pre) { tele('#dc9c3a'); break; }
      const k = Math.min(1, act / 0.07) * out;
      ctx.fillStyle = '#b98c52';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (const [dx, hh] of [[-20, 0.7], [0, 1], [20, 0.62]]) {
        ctx.beginPath();
        ctx.moveTo(x + dx - 14, GROUND + 2);
        ctx.lineTo(x + dx + (dx > 0 ? 4 : -3), GROUND - z.h * hh * k);
        ctx.lineTo(x + dx + 14, GROUND + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'wall': {
      const k = Math.min(1, act / 0.1) * (act > z.life - 0.4 ? Math.max(0, (z.life - act) / 0.4) : 1);
      const h = z.h * k;
      if (h < 2) break;
      ctx.fillStyle = '#b98c52';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - z.w / 2 - 6, GROUND + 2);
      ctx.lineTo(x - z.w / 2, GROUND - h + 8);
      ctx.lineTo(x - z.w * 0.2, GROUND - h);
      ctx.lineTo(x + z.w * 0.24, GROUND - h + 5);
      ctx.lineTo(x + z.w / 2, GROUND - h + 12);
      ctx.lineTo(x + z.w / 2 + 6, GROUND + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#7a5a30';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 6, GROUND - h + 6);
      ctx.lineTo(x + 4, GROUND - h * 0.6);
      ctx.lineTo(x - 8, GROUND - h * 0.3);
      ctx.moveTo(x + 4, GROUND - h * 0.6);
      ctx.lineTo(x + 16, GROUND - h * 0.45);
      ctx.stroke();
      break;
    }
    case 'quake': {
      if (pre) {
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#ffe2a6';
        ctx.fillRect(x - 700 * (z.t / z.delay), GROUND, 1400 * (z.t / z.delay), 4);
        ctx.globalAlpha = 1;
        break;
      }
      const k = Math.min(1, act / 0.08) * out;
      ctx.fillStyle = '#b98c52';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (let i = -9; i <= 9; i++) {
        if (i === 0) continue;
        const sx = x + i * 74 + hash(z.seed + i) * 30, h = (40 + hash(z.seed + i * 7) * 60) * k;
        ctx.beginPath();
        ctx.moveTo(sx - 16, GROUND + 2);
        ctx.lineTo(sx + (i % 2 ? 5 : -5), GROUND - h);
        ctx.lineTo(sx + 16, GROUND + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'bolt':
      if (pre) {
        tele('#ffd93b');
        ctx.globalAlpha = 0.25;
        ctx.strokeStyle = '#fff27a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, GROUND);
        ctx.lineTo(x, GROUND - 700);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      if (out < 0.55) break;
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, x, GROUND - 20, 110, '#ffd93b', 0.55);
      bolt(ctx, x + (hash(z.seed) - 0.5) * 120, GROUND - 720, x, GROUND, Math.floor(t * 40), '#ffd93b', 5, 26);
      bolt(ctx, x + (hash(z.seed + 2) - 0.5) * 160, GROUND - 720, x, GROUND, Math.floor(t * 40) + 9, '#fff27a', 2.5, 34);
      ctx.globalCompositeOperation = 'source-over';
      break;
    case 'twister': {
      const fade = Math.min(1, act / 0.2) * out;
      ctx.lineCap = 'round';
      for (let i = 0; i < 11; i++) {
        const y = GROUND - 6 - i * 26, rx = 14 + i * 5.5 + Math.sin(t * 10 + i) * 5, ox = Math.sin(t * 6 + i * 0.7) * 9;
        ctx.globalAlpha = fade * (0.75 - i * 0.03);
        ctx.strokeStyle = i % 2 ? '#d6ffec' : '#7df0bd';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(x + ox, y, rx, 7, 0, t * 14 + i, t * 14 + i + 4.4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'log':
      if (pre) {
        ctx.save();
        ctx.translate(x, GROUND - 26);
        ctx.fillStyle = '#8a5a33';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(-10, -26, 20, 52);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, -26, 10, 4, 0, 0, 7);
        ctx.fillStyle = '#c99a63';
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = Math.floor(t * 16) % 2 ? '#fff6c2' : '#ff5a3c';
        ctx.fillRect(-6, -8, 12, 18);
        ctx.strokeRect(-6, -8, 12, 18);
        ctx.restore();
      }
      break;
    case 'shadow': {
      const k = Math.min(1, z.t / 0.2) * out;
      ctx.fillStyle = `rgba(52,18,110,${0.55 * out})`;
      ctx.beginPath();
      ctx.ellipse(x, GROUND + 6, (z.w / 2) * k, 12, 0, 0, 7);
      ctx.fill();
      break;
    }
  }
}

function drawFighter(ctx: CanvasRenderingContext2D, f: Fighter, g: Game) {
  const isP = f === g.player, y = GROUND - f.y, s = f.scale, t = g.t;
  let alpha = f.alpha;
  if (isP && f.invuln > 0 && (f.state === 'idle' || f.state === 'run' || f.state === 'air' || f.state === 'getup') && Math.floor(t * 20) % 2 === 0) alpha *= 0.4;
  // aura
  if (isP && (f.state === 'charge' || g.buff.gate > 0)) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, f.x, y - 50, 90 + Math.sin(t * 20) * 8, g.buff.gate > 0 ? '#a877ff' : g.char.glow, 0.5);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (f.team === 1 && f.state === 'attack' && !f.atkHit) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, f.x, y - 60 * s, 70 * s, '#ff3c3c', 0.35 * Math.min(1, f.st * 4));
    ctx.globalCompositeOperation = 'source-over';
  }
  const st = f.state;
  const low = drawStick(ctx, {
    x: f.x, y, face: f.face, scale: s, pose: f.pose, rot: f.rot, look: f.look, time: t, vx: f.vx, alpha, flash: f.flash, seed: f.seed,
    shut: st === 'hurt' || st === 'launch' || st === 'down' || st === 'dead' || st === 'stun',
  });
  const hx = f.x + SK[10], hy = y - low + SK[11];
  const top = y - 104 * s;
  if (f.team === 1 && !f.dead && st !== 'spawn' && f.kind !== 'boss') {
    const w = 42 * s;
    ctx.fillStyle = 'rgba(14,10,24,0.75)';
    ctx.fillRect(f.x - w / 2 - 1.5, top - 15, w + 3, 7);
    ctx.fillStyle = f.burn > 0 ? '#ff9a3c' : '#ff4f4f';
    ctx.fillRect(f.x - w / 2, top - 13.5, w * Math.max(0, f.hp / f.maxHp), 4);
  }
  if (st === 'stun') {
    ctx.fillStyle = '#ffe14a';
    for (let i = 0; i < 3; i++) {
      const a = t * 7 + i * 2.1;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 16 * s, top + 8 + Math.sin(a) * 5, 3, 0, 7);
      ctx.fill();
    }
  }
  if (st === 'bound') {
    if (f.bindKind === 'water') {
      ctx.fillStyle = 'rgba(90,190,255,0.3)';
      ctx.strokeStyle = '#d5f4ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(f.x, y - 48 * s, 58 * s + Math.sin(t * 9) * 2, 0, 7);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#3a1680';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(f.x, y - (22 + i * 24) * s, 17 * s, 5, 0.25, 0, 7);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(f.x, y + 5);
      ctx.quadraticCurveTo((f.x + g.player.x) / 2, y + 14, g.player.x, GROUND + 5);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  if (st === 'block') {
    ctx.strokeStyle = isP ? (f.blockT < 0.2 ? '#ffffff' : g.char.glow) : '#c8d3e6';
    ctx.globalAlpha = isP && f.blockT < 0.2 ? 0.95 : 0.6;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(f.x + f.face * 4, y - 52 * s, 38 * s, f.face > 0 ? -1.1 : Math.PI - 1.1, f.face > 0 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (f.dash && f.dash.fx === 'orb') {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, hx, hy, 46, '#7fd4ff', 0.8);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#e9faff';
    ctx.beginPath();
    ctx.arc(hx, hy, 15, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#3fa8ff';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(hx, hy, 5 + i * 5, t * 30 + i * 2, t * 30 + i * 2 + 3.6);
      ctx.stroke();
    }
  }
  if (isP) {
    if (g.buff.shield > 0) {
      ctx.fillStyle = '#c79a5a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const a = t * 2.4 + i * 1.57, px = f.x + Math.cos(a) * 30, py = y - 50 + Math.sin(a * 1.3) * 26;
        ctx.beginPath();
        ctx.moveTo(px - 6, py);
        ctx.lineTo(px, py - 7);
        ctx.lineTo(px + 6, py);
        ctx.lineTo(px, py + 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    if (!f.dead) {
      const by = top - 12 + Math.sin(t * 5) * 2;
      ctx.fillStyle = g.char.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(f.x - 7, by - 9);
      ctx.lineTo(f.x + 7, by - 9);
      ctx.lineTo(f.x, by);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawPart(ctx: CanvasRenderingContext2D, q: Part, g: Game) {
  const u = q.life / q.max, x = q.x, y = GROUND - q.y;
  switch (q.k) {
    case 'dot':
      ctx.globalAlpha = Math.min(1, u * 2);
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(x, y, q.size, 0, 7);
      ctx.fill();
      break;
    case 'spark':
      ctx.globalAlpha = Math.min(1, u * 2);
      ctx.strokeStyle = q.color;
      ctx.lineWidth = q.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - q.vx * 0.035, y + q.vy * 0.035);
      ctx.stroke();
      break;
    case 'smoke':
      ctx.globalAlpha = u * 0.7;
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(x, y, q.size * (1.5 - u * 0.7), 0, 7);
      ctx.fill();
      break;
    case 'flame':
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = u * 0.85;
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(x, y, q.size * (0.3 + u * 0.8), 0, 7);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      break;
    case 'ring': {
      const k = 1 - u * u;
      ctx.globalAlpha = u;
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 2 + u * 7;
      ctx.beginPath();
      ctx.arc(x, y, q.size * k, 0, 7);
      ctx.stroke();
      break;
    }
    case 'shard':
      ctx.globalAlpha = Math.min(1, u * 3);
      ctx.fillStyle = q.color;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(q.rot);
      ctx.fillRect(-q.size / 2, -q.size / 2, q.size, q.size * 0.8);
      ctx.restore();
      break;
    case 'hit': {
      const r = q.size * (1.3 - u * 0.6);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(q.rot);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.3 : r;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.globalAlpha = Math.min(1, u * 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'text': {
      const pop = Math.min(1, (1 - u) * 8);
      ctx.globalAlpha = Math.min(1, u * 3);
      ctx.font = `${q.size * (0.6 + 0.4 * pop)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, q.size * 0.24);
      ctx.strokeStyle = INK;
      ctx.strokeText(q.text || '', x, y);
      ctx.fillStyle = q.color;
      ctx.fillText(q.text || '', x, y);
      break;
    }
    case 'glyph': {
      const pop = Math.min(1, (1 - u) * 7), sc = (q.size / 24) * (0.5 + 0.5 * pop);
      ctx.globalAlpha = Math.min(1, u * 3);
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(20,16,32,0.85)';
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, q.size * 0.72 * (0.5 + 0.5 * pop), 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.scale(sc, sc);
      ctx.translate(-12, -12);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#fff6e0';
      ctx.stroke(signPath(q.n || 0));
      ctx.restore();
      break;
    }
    case 'ghost':
      if (q.ghost) drawStick(ctx, { x, y, face: q.ghost.face, scale: q.ghost.scale, pose: q.ghost.pose, rot: q.ghost.rot, look: q.ghost.look, time: g.t, alpha: u * 0.45, tint: q.color });
      break;
    case 'log':
      ctx.globalAlpha = Math.min(1, u * 3);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(q.rot);
      ctx.fillStyle = q.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(-9, -24, 18, 48);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
  }
  ctx.globalAlpha = 1;
}

export function render(g: Game, ctx: CanvasRenderingContext2D, W: number, H: number, sc: Scene, scale: number) {
  const viewW = g.viewW, top = VIEW_H - H / scale, t = g.t;
  ctx.save();
  ctx.translate(0, H - VIEW_H * scale);
  ctx.scale(scale, scale);
  if (g.shake > 0.4 && !CALM) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawBackdrop(ctx, sc, g.cam, viewW, top, t);
  if (g.darken > 0) {
    ctx.fillStyle = `rgba(8,6,22,${Math.min(0.55, g.darken * 1.4)})`;
    ctx.fillRect(-40, top - 40, viewW + 80, VIEW_H - top + 80);
  }
  ctx.save();
  ctx.translate(-g.cam, 0);
  for (const z of g.zones) drawZone(ctx, z, g);
  // pickups
  for (const k of g.pickups) {
    if (k.t > 11 && Math.floor(k.t * 8) % 2) continue;
    const x = k.x, y = GROUND - k.y - 14 - Math.sin(t * 4 + k.x) * 3, heal = k.kind === 'heal';
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 30, heal ? '#5dff9a' : '#4fb4ff', 0.5);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    if (heal) {
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.quadraticCurveTo(x + 15, y + 4, x + 12, y + 10);
      ctx.lineTo(x - 12, y + 10);
      ctx.quadraticCurveTo(x - 15, y + 4, x, y - 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1f2a22';
      ctx.fillRect(x - 6, y + 1, 12, 9);
    } else {
      ctx.fillStyle = '#2ea7ff';
      ctx.fillRect(x - 12, y - 7, 24, 14);
      ctx.strokeRect(x - 12, y - 7, 24, 14);
      ctx.fillStyle = '#fff6e0';
      ctx.fillRect(x - 15, y - 9, 5, 18);
      ctx.strokeRect(x - 15, y - 9, 5, 18);
      ctx.fillRect(x + 10, y - 9, 5, 18);
      ctx.strokeRect(x + 10, y - 9, 5, 18);
    }
  }
  // shadows
  ctx.fillStyle = 'rgba(8,6,18,0.32)';
  for (const f of g.fighters) {
    const k = Math.max(0.35, 1 - f.y / 260);
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND + 5, 26 * f.scale * k, 5.5 * k, 0, 0, 7);
    ctx.fill();
  }
  for (const f of g.fighters) if (f !== g.player) drawFighter(ctx, f, g);
  drawFighter(ctx, g.player, g);
  for (const q of g.projs) drawProj(ctx, q, g);
  if (g.arcs.length) {
    ctx.globalCompositeOperation = 'lighter';
    for (const a of g.arcs) {
      ctx.globalAlpha = Math.min(1, (a.life / a.max) * 2);
      bolt(ctx, a.x0, GROUND - a.y0, a.x1, GROUND - a.y1, a.seed + Math.floor(t * 40), a.color, a.w, 14);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const q of g.parts) drawPart(ctx, q, g);
  ctx.restore();
  drawAmbient(ctx, sc, g.cam, viewW, t);
  // off-screen enemy markers
  for (const f of g.fighters) {
    if (f.team !== 1 || f.dead) continue;
    const sx = f.x - g.cam;
    if (sx > -10 && sx < viewW + 10) continue;
    const left = sx < 0, ax = left ? 16 : viewW - 16, ay = GROUND - 56;
    ctx.fillStyle = f.kind === 'boss' ? '#ff2d4a' : '#ff6a4a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax + (left ? -9 : 9), ay);
    ctx.lineTo(ax + (left ? 7 : -7), ay - 10);
    ctx.lineTo(ax + (left ? 7 : -7), ay + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // ---- screen space
  const p = g.player;
  if (!p.dead && p.hp < p.maxHp * 0.3) {
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(255,0,30,0)');
    v.addColorStop(1, `rgba(255,0,30,${0.22 + 0.1 * Math.sin(t * 6)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.banner) {
    const b = g.banner;
    const k = Math.min(1, b.t / 0.1), o = Math.max(0, (b.t - 0.8) / 0.15);
    const bh = Math.min(150, H * 0.3) * k * (1 - o), cy = H * 0.42;
    ctx.fillStyle = 'rgba(12,9,24,0.86)';
    ctx.fillRect(0, cy - bh / 2, W, bh);
    ctx.fillStyle = b.color;
    ctx.fillRect(0, cy - bh / 2, W, 4);
    ctx.fillRect(0, cy + bh / 2 - 4, W, 4);
    if (bh > 60) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, cy - bh / 2 + 4, W, bh - 8);
      ctx.clip();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const ly = cy - bh / 2 + hash(i * 3.1) * bh, lx = mod(hash(i * 7.7) * W - b.t * 2600, W + 300) - 150;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 140, ly);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const fs = Math.min(66, W * 0.085);
      const slide = (1 - Math.min(1, b.t / 0.22)) * W * 0.4;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.font = `${fs * 0.36}px ${FONT}`;
      ctx.fillStyle = b.color;
      ctx.fillText(b.sub.toUpperCase(), W / 2 - slide, cy - fs * 0.5);
      ctx.font = `${fs}px ${FONT}`;
      ctx.lineWidth = fs * 0.16;
      ctx.strokeStyle = INK;
      ctx.strokeText(b.text.toUpperCase(), W / 2 + slide, cy + fs * 0.42);
      ctx.fillStyle = '#fff6e0';
      ctx.fillText(b.text.toUpperCase(), W / 2 + slide, cy + fs * 0.42);
      ctx.restore();
    }
  }
  if (g.flash > 0.01) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.8, g.flash) * (CALM ? 0.25 : 1)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.fade > 0.01) {
    ctx.fillStyle = `rgba(10,8,20,${Math.min(1, g.fade)})`;
    ctx.fillRect(0, 0, W, H);
  }
}
