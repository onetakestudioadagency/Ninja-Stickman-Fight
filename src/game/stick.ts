// ---------------------------------------------------------------------------
// Procedural stickman: pose table, forward-kinematics skeleton and renderer.
// Angles: 0 = limb pointing straight down, positive = towards facing direction.
// Pose layout: [lean, armF, elbowF, armB, elbowB, legF, kneeF, legB, kneeB]
// ---------------------------------------------------------------------------
import type { Look } from './data';

export const POSES: Record<string, number[]> = {
  idle: [0.14, 0.75, 1.65, 0.15, 2.0, 0.42, 0.35, -0.38, 0.3],
  jump: [0.25, 1.9, 0.6, -0.9, 0.5, 1.25, 1.7, -0.2, 0.9],
  fall: [0.1, 2.3, 0.3, -2.2, -0.3, 0.55, 0.5, -0.35, 0.6],
  jabW: [0.05, 0.35, 2.3, 0.5, 1.9, 0.42, 0.35, -0.38, 0.3],
  jab: [0.32, 1.55, 0.02, 0.3, 2.1, 0.75, 0.55, -0.75, 0.1],
  cross: [0.5, -0.5, 1.9, 1.62, 0.0, 0.85, 0.7, -0.8, 0.05],
  kickW: [0.1, 0.6, 1.6, 0.2, 1.8, 1.0, 1.7, -0.1, 0.2],
  kick: [-0.4, 0.4, 1.7, -0.9, 0.8, 1.75, 0.05, -0.05, 0.15],
  upperW: [0.5, 0.3, 1.2, 0.4, 1.6, 0.8, 1.1, -0.5, 0.8],
  upper: [-0.15, 2.7, 0.25, -0.6, 1.2, 0.3, 0.1, -0.3, 0.3],
  slamW: [-0.2, 2.9, 0.2, 2.7, 0.3, 0.3, 0.3, -0.3, 0.3],
  slam: [0.75, 1.0, 0.1, 0.9, 0.2, 0.95, 1.3, -0.55, 0.9],
  airkick: [-0.35, -0.4, 0.6, -1.3, 0.3, 1.15, 0.0, 0.4, 1.9],
  block: [0.12, 1.25, 1.75, 1.05, 1.95, 0.5, 0.6, -0.45, 0.55],
  hurt: [-0.55, -0.2, 0.6, -1.2, 0.5, 0.25, 0.4, -0.5, 0.6],
  launch: [-0.3, 2.3, 0.3, -2.2, -0.2, 0.95, 0.6, -0.6, 0.8],
  down: [0.0, 0.5, 0.3, -0.5, 0.2, 0.3, 0.25, -0.15, 0.2],
  getup: [0.6, 0.8, 0.4, 0.2, 0.3, 1.0, 1.6, -0.3, 1.2],
  sign: [0.06, 0.6, 1.6, 0.5, 1.75, 0.3, 0.25, -0.3, 0.25],
  cast: [0.4, 1.5, 0.03, 1.25, 0.35, 0.8, 0.6, -0.8, 0.1],
  castUp: [0.0, 0.9, 2.0, 0.3, 0.4, 0.3, 0.25, -0.3, 0.25],
  blow: [0.28, 1.2, 1.9, -0.6, 0.5, 0.7, 0.5, -0.7, 0.15],
  charge: [-0.08, 0.55, 1.35, -0.75, 1.9, 0.7, 0.9, -0.7, 0.2],
  stun: [0.2, 0.15, 0.15, -0.1, 0.1, 0.2, 0.25, -0.2, 0.25],
  bound: [-0.1, 0.05, 0.05, -0.05, 0.05, 0.06, 0.05, -0.06, 0.05],
  dash: [0.7, 1.5, 0.0, -1.5, 0.1, 1.1, 1.2, -0.9, 0.2],
  lunge: [1.0, 0.75, 0.05, 0.85, 0.5, 1.0, 1.0, -0.9, 0.15],
  slashW: [-0.1, 2.6, 0.5, -0.4, 0.8, 0.4, 0.3, -0.4, 0.3],
  slash: [0.5, 0.85, 0.1, -0.8, 0.6, 0.85, 0.6, -0.8, 0.1],
  throwW: [-0.2, -2.4, -0.4, 0.8, 1.2, 0.4, 0.3, -0.4, 0.3],
  throw: [0.4, 1.45, 0.0, -0.6, 0.6, 0.8, 0.5, -0.75, 0.1],
  win: [-0.05, 2.9, 0.1, 0.3, 1.6, 0.25, 0.1, -0.25, 0.1],
};

/** Naruto-style run: torso pitched forward, both arms trailing behind. */
export function runPose(phase: number, out: number[]): number[] {
  const s = Math.sin(phase), c = Math.cos(phase);
  out[0] = 0.98;
  out[1] = -1.92 + s * 0.06;
  out[2] = 0.08;
  out[3] = -2.08 - s * 0.06;
  out[4] = 0.05;
  out[5] = 0.25 + s * 1.0;
  out[6] = 0.35 + Math.max(0, -c) * 1.25;
  out[7] = 0.25 - s * 1.0;
  out[8] = 0.35 + Math.max(0, c) * 1.25;
  return out;
}

export const HEAD = 11;
const TORSO = 30, UA = 15, FA = 15, TH = 19, SHIN = 19, NECK = 2;
export const INK = '#17121f';

// hip, neck, head, shoulder, elbowF, handF, elbowB, handB, kneeF, footF, kneeB, footB
export const SK = new Float32Array(24);

function limb(i: number, ox: number, oy: number, a1: number, a2: number, l1: number, l2: number, f: number) {
  const jx = ox + f * Math.sin(a1) * l1, jy = oy + Math.cos(a1) * l1;
  SK[i] = jx;
  SK[i + 1] = jy;
  SK[i + 2] = jx + f * Math.sin(a2) * l2;
  SK[i + 3] = jy + Math.cos(a2) * l2;
}

/** Fills SK (hip-relative, y down). Returns the distance from hip to the lowest point. */
export function skeleton(pose: ArrayLike<number>, f: number, s: number, rot: number): number {
  const lean = pose[0];
  const sx = Math.sin(lean) * f, cy = Math.cos(lean);
  SK[0] = 0;
  SK[1] = 0;
  SK[2] = sx * TORSO * s;
  SK[3] = -cy * TORSO * s;
  SK[4] = sx * (TORSO + NECK + HEAD) * s;
  SK[5] = -cy * (TORSO + NECK + HEAD) * s;
  SK[6] = sx * (TORSO - 3) * s;
  SK[7] = -cy * (TORSO - 3) * s;
  limb(8, SK[6], SK[7], pose[1], pose[1] + pose[2], UA * s, FA * s, f);
  limb(12, SK[6], SK[7], pose[3], pose[3] + pose[4], UA * s, FA * s, f);
  limb(16, 0, 0, pose[5], pose[5] - pose[6], TH * s, SHIN * s, f);
  limb(20, 0, 0, pose[7], pose[7] - pose[8], TH * s, SHIN * s, f);
  let low = Math.max(SK[19], SK[23]);
  if (rot) {
    const a = -rot * f, c = Math.cos(a), sn = Math.sin(a);
    for (let i = 2; i < 24; i += 2) {
      const x = SK[i], y = SK[i + 1];
      SK[i] = x * c - y * sn;
      SK[i + 1] = x * sn + y * c;
    }
    low = Math.max(SK[19], SK[23], SK[5] + HEAD * s * 0.8, SK[11], SK[15], SK[3], 3 * s);
  }
  return low + 2.6 * s;
}

export interface StickOpts {
  x: number;
  y: number; // screen y of the lowest body point (feet)
  face: number;
  scale: number;
  pose: ArrayLike<number>;
  rot?: number;
  look: Look;
  time: number;
  vx?: number;
  alpha?: number;
  flash?: number;
  seed?: number;
  shut?: boolean;
  tint?: string | null;
}

function ribbon(
  ctx: CanvasRenderingContext2D, ax: number, ay: number, dir: number, len: number, width: number,
  color: string, t: number, sp: number, phase: number,
) {
  const n = 6, seg = len / n;
  const base = 1.05 * (1 - sp) + 0.1;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  let px = ax, py = ay;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const ang = base + Math.sin(t * (5 + sp * 9) + phase - i * 0.9) * (0.3 + 0.3 * sp) * u;
    px += dir * Math.cos(ang) * seg;
    py += Math.sin(ang) * seg;
    ctx.lineTo(px, py);
  }
  ctx.lineWidth = width + 2.6;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

const DEG = Math.PI / 180;

function hairPath(ctx: CanvasRenderingContext2D, r: number, pts: number[][]) {
  ctx.beginPath();
  ctx.moveTo(0.86 * r, -0.4 * r);
  for (const [deg, k] of pts) ctx.lineTo(Math.cos(deg * DEG) * r * k, -Math.sin(deg * DEG) * r * k);
  ctx.lineTo(-0.86 * r, 0.06 * r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

const HAIR: Record<string, number[][]> = {
  spiky: [[8, 1], [25, 1.52], [42, 1.02], [58, 1.8], [75, 1.04], [92, 1.92], [109, 1.04], [128, 1.88], [145, 1.04], [163, 1.76], [180, 1.02], [198, 1.52], [214, 0.98]],
  duck: [[6, 1.42], [30, 1.06], [60, 1.13], [95, 1.15], [124, 1.12], [140, 1.92], [154, 1.1], [169, 2.02], [184, 1.06], [202, 1.78], [215, 0.98]],
  pony: [[14, 1.28], [38, 1.12], [70, 1.16], [100, 1.17], [130, 1.15], [160, 1.12], [192, 1.05]],
  short: [[22, 1.0], [40, 1.3], [57, 1.02], [75, 1.42], [92, 1.03], [110, 1.42], [127, 1.03], [145, 1.34], [162, 1.02], [180, 1.26], [198, 1.0]],
};

export function drawStick(ctx: CanvasRenderingContext2D, o: StickOpts): number {
  const f = o.face, s = o.scale, L = o.look;
  const rot = o.rot || 0;
  const low = skeleton(o.pose, f, s, rot);
  const J = SK;
  ctx.save();
  ctx.translate(o.x, o.y - low);
  if (o.alpha != null && o.alpha < 1) ctx.globalAlpha *= Math.max(0, o.alpha);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const W = 5.8 * s, OW = W + 4.2 * (0.6 + 0.4 * s);
  const hot = (o.flash || 0) > 0.45;
  const body = hot ? '#ffffff' : o.tint || L.body;
  const back = hot ? '#ffffff' : o.tint || L.dark;
  const t = o.time + (o.seed || 0) * 1.7;
  const vx = o.vx || 0;
  const sp = Math.min(1, Math.abs(vx) / 230);
  const trail = Math.abs(vx) > 40 ? -Math.sign(vx) : -f;
  const hx = J[4], hy = J[5], hr = HEAD * s;
  const headAng = f * o.pose[0] * 0.45 - rot * f;
  const ca = Math.cos(headAng), sa = Math.sin(headAng);
  // local head point -> world (hip-relative)
  const HX = (lx: number, ly: number) => hx + f * lx * ca - ly * sa;
  const HY = (lx: number, ly: number) => hy + f * lx * sa + ly * ca;

  // cape
  if (L.cape) {
    const sx = J[6], sy = J[7];
    const wv = Math.sin(t * 5) * 4 * s;
    ctx.beginPath();
    ctx.moveTo(sx + f * 5 * s, sy - 3 * s);
    ctx.lineTo(sx + trail * 9 * s, sy - 4 * s);
    ctx.quadraticCurveTo(sx + trail * (22 + sp * 26) * s, sy + 20 * s, sx + trail * (30 + sp * 34) * s + wv, sy + (54 - sp * 16) * s);
    ctx.lineTo(sx + trail * (16 + sp * 20) * s - wv, sy + (48 - sp * 10) * s);
    ctx.lineTo(sx + trail * 3 * s, sy + (52 - sp * 8) * s);
    ctx.closePath();
    ctx.fillStyle = hot ? '#fff' : L.cape;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // back limbs
  ctx.beginPath();
  ctx.moveTo(J[6], J[7]);
  ctx.lineTo(J[12], J[13]);
  ctx.lineTo(J[14], J[15]);
  ctx.moveTo(0, 0);
  ctx.lineTo(J[20], J[21]);
  ctx.lineTo(J[22], J[23]);
  ctx.lineWidth = OW;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = W;
  ctx.strokeStyle = back;
  ctx.stroke();

  // ribbons behind the head
  if (L.scarf) ribbon(ctx, J[2], J[3] - 1 * s, trail, 30 * s, 4.2 * s, L.scarf, t, sp, 2.1);
  if (L.hair === 'pony') ribbon(ctx, HX(-0.75 * hr, -0.8 * hr), HY(-0.75 * hr, -0.8 * hr), trail, 30 * s, 6.5 * s, hot ? '#fff' : L.hairColor, t, sp, 0.6);
  if (L.band && L.tails > 0) {
    const kx = HX(-0.98 * hr, -0.2 * hr), ky = HY(-0.98 * hr, -0.2 * hr);
    ribbon(ctx, kx, ky, trail, L.tails * s, 3 * s, L.band, t, sp, 0);
    ribbon(ctx, kx, ky + 1.5 * s, trail, L.tails * 0.78 * s, 3 * s, L.band, t, sp, 1.4);
  }

  // torso + front leg
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(J[2], J[3]);
  ctx.moveTo(0, 0);
  ctx.lineTo(J[16], J[17]);
  ctx.lineTo(J[18], J[19]);
  ctx.lineWidth = OW;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = W;
  ctx.strokeStyle = body;
  ctx.stroke();
  if (L.scarf) {
    ctx.beginPath();
    ctx.arc(J[2], J[3] - 0.5 * s, 4.6 * s, 0, 7);
    ctx.fillStyle = L.scarf;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // head
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, 7);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 2.1 * (0.6 + 0.4 * s);
  ctx.strokeStyle = INK;
  ctx.stroke();

  // head details in local space (+x = forward)
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(headAng);
  ctx.scale(f, 1);
  const r = hr;
  ctx.lineWidth = 1.7 * (0.6 + 0.4 * s);
  ctx.strokeStyle = INK;
  if (L.mask) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.12, Math.PI - 0.12);
    ctx.closePath();
    ctx.fillStyle = L.mask;
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = hot ? '#fff' : L.hairColor;
  const hp = HAIR[L.hair];
  if (hp) hairPath(ctx, r, hp);
  else if (L.hair === 'top') {
    ctx.beginPath();
    ctx.arc(-0.3 * r, -1.22 * r, 0.42 * r, 0, 7);
    ctx.fill();
    ctx.stroke();
  } else if (L.hair === 'hood') {
    ctx.beginPath();
    ctx.arc(0, 0, 1.24 * r, -0.3 * Math.PI, -1.42 * Math.PI, true);
    ctx.lineTo(-1.7 * r, 0.5 * r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (L.hair === 'horns') {
    ctx.beginPath();
    ctx.arc(0, 0, 1.08 * r, -0.12 * Math.PI, -0.95 * Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = hot ? '#fff' : '#241c33';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hot ? '#fff' : L.hairColor;
    for (const d of [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(d * 0.25 * r, -0.95 * r);
      ctx.quadraticCurveTo(d * 1.25 * r, -1.2 * r, d * 1.05 * r, -2.2 * r);
      ctx.quadraticCurveTo(d * 0.6 * r, -1.4 * r, d * 0.7 * r, -0.7 * r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  if (L.band) {
    ctx.beginPath();
    ctx.moveTo(-0.96 * r, -0.16 * r);
    ctx.lineTo(0.95 * r, -0.36 * r);
    ctx.lineWidth = 0.5 * r;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 0.34 * r;
    ctx.strokeStyle = L.band;
    ctx.stroke();
    // metal plate
    ctx.save();
    ctx.translate(0.36 * r, -0.3 * r);
    ctx.rotate(-0.1);
    ctx.fillStyle = '#dfe6ee';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.rect(-0.42 * r, -0.24 * r, 0.9 * r, 0.48 * r);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.03 * r, 0, 0.11 * r, 0.6, 5.4);
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }
  // eye
  ctx.fillStyle = L.eye;
  if (o.shut) {
    ctx.beginPath();
    ctx.moveTo(0.2 * r, 0.02 * r);
    ctx.lineTo(0.5 * r, 0.16 * r);
    ctx.lineTo(0.2 * r, 0.3 * r);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0.2 * r, 0.02 * r);
    ctx.lineTo(0.72 * r, -0.03 * r);
    ctx.lineTo(0.62 * r, 0.26 * r);
    ctx.lineTo(0.26 * r, 0.22 * r);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillRect(0.46 * r, 0.02 * r, 0.14 * r, 0.2 * r);
  }
  if (L.hair === 'hat') {
    ctx.beginPath();
    ctx.moveTo(-2.05 * r, -0.28 * r);
    ctx.lineTo(-0.1 * r, -1.75 * r);
    ctx.lineTo(2.05 * r, -0.4 * r);
    ctx.quadraticCurveTo(0, -0.62 * r, -2.05 * r, -0.28 * r);
    ctx.closePath();
    ctx.fillStyle = hot ? '#fff' : L.hairColor;
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = INK;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-0.1 * r, -1.75 * r);
    ctx.lineTo(-0.9 * r, -0.5 * r);
    ctx.moveTo(-0.1 * r, -1.75 * r);
    ctx.lineTo(0.8 * r, -0.55 * r);
    ctx.lineWidth = 0.8;
    ctx.globalAlpha *= 0.5;
    ctx.stroke();
  }
  ctx.restore();

  // front arm
  ctx.beginPath();
  ctx.moveTo(J[6], J[7]);
  ctx.lineTo(J[8], J[9]);
  ctx.lineTo(J[10], J[11]);
  ctx.lineWidth = OW;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.lineWidth = W;
  ctx.strokeStyle = body;
  ctx.stroke();

  // weapon
  if (L.weapon) {
    let dx = J[10] - J[8], dy = J[11] - J[9];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    // tilt the blade upward a little from the forearm line
    const tilt = -0.5 * f, c2 = Math.cos(tilt), s2 = Math.sin(tilt);
    const bx = dx * c2 - dy * s2, by = dx * s2 + dy * c2;
    const len = (L.weapon === 'sword' ? 36 : 30) * s;
    ctx.beginPath();
    ctx.moveTo(J[10], J[11]);
    ctx.lineTo(J[10] + bx * len, J[11] + by * len);
    if (L.weapon === 'sword') {
      ctx.lineWidth = 5.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#eef3f8';
      ctx.stroke();
    } else {
      ctx.lineWidth = 11 * s;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 7.4 * s;
      ctx.strokeStyle = '#7a5334';
      ctx.stroke();
    }
  }
  ctx.restore();
  return low;
}
