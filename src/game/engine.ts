// ---------------------------------------------------------------------------
// Game simulation. Rendering lives in render.ts; this file has no DOM access
// except localStorage (guarded), so it can be stepped headlessly.
// ---------------------------------------------------------------------------
import {
  CHARS, ENEMIES, MOVES_BY_SET, SETS, levelPlan,
  type AtkDef, type CharDef, type CharId, type EnemyDef, type EnemyKind, type LevelPlan, type Look, type MoveDef,
} from './data';
import { POSES, runPose } from './stick';
import { sfx } from './audio';

export const ARENA_W = 1500;
export const VIEW_H = 540;
export const GROUND = 432;
const GRAV = 2000;

export type FState =
  | 'idle' | 'run' | 'air' | 'attack' | 'block' | 'hurt' | 'launch' | 'down' | 'getup' | 'cast'
  | 'dash' | 'slam' | 'charge' | 'dead' | 'spawn' | 'stun' | 'bound' | 'win';

interface NpcAtk { type: string; dur: number; at: number; pose: string; wind?: string; kx: number; ky: number; launch?: boolean; heavy?: boolean }

interface Dash {
  speed: number; dur: number; dmg: number; kx: number; ky: number; once: boolean; pose: string; fx: string;
  inv: boolean; stun: number; unblock?: boolean; burn?: number; hit: Set<number>;
}

export interface Fighter {
  id: number; team: 0 | 1; kind: string; def: EnemyDef | null; look: Look; scale: number;
  x: number; y: number; vx: number; vy: number; face: 1 | -1;
  hp: number; maxHp: number;
  state: FState; st: number; dur: number;
  pose: number[]; rot: number; phase: number; seed: number;
  flash: number; invuln: number; alpha: number;
  atk: AtkDef | null; na: NpcAtk | null; atkHit: boolean; armor: boolean; dash: Dash | null;
  burn: number; burnT: number; slow: number; bindKind: string;
  onGround: boolean; blockT: number; life: number; dead: boolean; gone: boolean;
  castPose: string; enrage: boolean; flag: number;
  ai: { cd: number; slot: number; tele: number };
}

export interface Proj {
  kind: string; team: 0 | 1; owner: Fighter | null; x: number; y: number; vx: number; vy: number; g: number; r: number;
  dmg: number; kx: number; ky: number; life: number; t: number; pierce: number; hit: Map<number, number>;
  rehit: number; burn: number; slow: number; stun: number; bind: number; boom: number; boomDmg: number;
  hug: boolean; ret: number; back: boolean; home: boolean; noHit: boolean; delay: number; el: string;
  launch: boolean; unblock: boolean; ground: boolean; wave: boolean; sweep: boolean; seed: number;
}

export interface Zone {
  kind: string; team: 0 | 1; x: number; w: number; h: number; delay: number; life: number; t: number;
  dmg: number; kx: number; ky: number; tick: number; hit: Map<number, number>; vx: number; fired: boolean;
  launch: boolean; unblock: boolean; stun: number; burn: number; el: string; wall: boolean; pull: boolean; radial: boolean; seed: number;
}

export interface Part {
  k: 'dot' | 'spark' | 'smoke' | 'ring' | 'text' | 'shard' | 'glyph' | 'ghost' | 'flame' | 'hit' | 'log';
  x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; color: string;
  rot: number; vr: number; text?: string; n?: number;
  ghost?: { pose: number[]; face: number; look: Look; scale: number; rot: number };
}

export interface Arc { x0: number; y0: number; x1: number; y1: number; life: number; max: number; color: string; w: number; seed: number }
export interface Pickup { x: number; y: number; vy: number; kind: 'heal' | 'chakra'; t: number }

export interface ClearStats { level: number; base: number; time: number; flawless: number; combo: number; maxCombo: number; secs: number; total: number }

export interface Hud {
  phase: 'intro' | 'fight' | 'clear' | 'over';
  level: number; title: string; boss: boolean; bossTitle: string; total: number; threat: number; newFoe: string;
  score: number; best: number; bestLevel: number;
  hp: number; maxHp: number; chakra: number; shield: number;
  combo: number; mul: number; left: number;
  setIdx: number; chain: number[];
  specialCd: number; canSpecial: boolean; ultCd: number;
  buffs: { id: string; t: number }[];
  bossHp: number; bossName: string;
  used: number; kos: number;
  clear: ClearStats | null;
  paused: boolean;
}

interface HitOpts { launch?: boolean; unblock?: boolean; stun?: number; stop?: number; heavy?: boolean; melee?: boolean; el?: string; burn?: number }

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const approach = (v: number, t: number, d: number) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const AIR_KICK: AtkDef = { dur: 0.36, at: 0.08, reach: 64, dmg: 8, kx: 230, ky: 0, lunge: 0, pose: 'airkick' };
/** States in which the player may keep weaving hand signs. */
const FREE: Record<string, boolean> = { idle: true, run: true, air: true, charge: true, block: true, win: true, attack: true, cast: true, dash: true, slam: true };
const EL_COLOR: Record<string, string> = { fire: '#ff8a2b', water: '#6fd0ff', wind: '#bfffe2', earth: '#e0b06a', bolt: '#fff27a', shadow: '#c9a6ff' };

const scratch = [0, 0, 0, 0, 0, 0, 0, 0, 0];
const scratch2 = [0, 0, 0, 0, 0, 0, 0, 0, 0];

function store(key: string, val?: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    if (val !== undefined) localStorage.setItem(key, val);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function loadBest(): { score: number; level: number } {
  try {
    const v = JSON.parse(store('stick-shinobi.best') || 'null');
    if (v && typeof v.score === 'number') return { score: v.score, level: v.level || 1 };
  } catch { /* ignore */ }
  return { score: 0, level: 0 };
}

export function loadMastered(): string[] {
  try {
    const v = JSON.parse(store('stick-shinobi.jutsu') || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export class Game {
  fighters: Fighter[] = [];
  projs: Proj[] = [];
  zones: Zone[] = [];
  parts: Part[] = [];
  arcs: Arc[] = [];
  pickups: Pickup[] = [];
  player: Fighter;
  char: CharDef;
  plan: LevelPlan = levelPlan(1);
  level = 1;
  queue: EnemyKind[] = [];
  spawnT = 0;

  score = 0;
  best = loadBest();
  combo = 0;
  comboT = 0;
  kos = 0;
  chakra = 100;
  buff = { tailwind: 0, static: 0, gate: 0, regen: 0, shield: 0, shieldT: 0 };
  setIdx = 0;
  chain: number[] = [];
  chainT = 0;
  signT = 0;
  lastSign = 0;
  specialCd = 0;
  ultCd = 0;
  punchBuf = 0;
  jumpBuf = 0;
  specBuf = 0;
  jumps = 0;
  comboIdx = 0;
  pending: MoveDef | null = null;
  pendingAt = 0;
  phase: Hud['phase'] = 'intro';
  phaseT = 0;
  paused = false;
  t = 0;
  hitstop = 0;
  slowmo = 0;
  shake = 0;
  flash = 0;
  fade = 1;
  darken = 0;
  storm = 0;
  stormT = 0;
  stormPw = 0;
  banner: { text: string; sub: string; color: string; t: number } | null = null;
  cam = 0;
  viewW = 960;
  input = { left: false, right: false, down: false, block: false };
  used = new Set<string>();
  mastered = new Set<string>(loadMastered());
  lv = { time: 0, hurt: 0, maxCombo: 0 };
  clear: ClearStats | null = null;
  attackers = 0;
  onHud: (h: Hud) => void;
  private nid = 1;
  private hudT = 0;
  private hudKey = '';
  private chargeT = 0;

  constructor(charId: CharId, onHud: (h: Hud) => void) {
    this.char = CHARS.find((c) => c.id === charId) || CHARS[0];
    this.onHud = onHud;
    this.setIdx = this.char.affinity[0];
    this.player = this.mk(0, 'player', this.char.look, 1, ARENA_W / 2 - 160, this.char.hp);
    this.fighters.push(this.player);
    this.cam = clamp(this.player.x - this.viewW / 2, 0, ARENA_W - this.viewW);
    this.startLevel(1);
  }

  // ------------------------------------------------------------------ setup

  private mk(team: 0 | 1, kind: string, look: Look, scale: number, x: number, hp: number): Fighter {
    return {
      id: this.nid++, team, kind, def: null, look, scale, x, y: 0, vx: 0, vy: 0, face: 1, hp, maxHp: hp,
      state: 'idle', st: 0, dur: 0, pose: POSES.idle.slice(), rot: 0, phase: Math.random() * 6, seed: Math.random() * 10,
      flash: 0, invuln: 0, alpha: 1, atk: null, na: null, atkHit: false, armor: false, dash: null,
      burn: 0, burnT: 0, slow: 0, bindKind: 'shadow', onGround: true, blockT: 0, life: 0, dead: false, gone: false,
      castPose: 'cast', enrage: false, flag: 0, ai: { cd: 1, slot: Math.floor(Math.random() * 3), tele: 0 },
    };
  }

  private set(f: Fighter, s: FState, dur = 0) {
    f.state = s;
    f.st = 0;
    f.dur = dur;
    f.atk = null;
    f.na = null;
    f.dash = null;
    f.armor = false;
  }

  startLevel(n: number) {
    this.level = n;
    this.plan = levelPlan(n);
    this.queue = this.plan.queue.slice();
    this.phase = 'intro';
    this.phaseT = 0;
    this.spawnT = 0.2;
    this.projs.length = 0;
    this.zones.length = 0;
    this.pickups.length = 0;
    this.arcs.length = 0;
    this.fighters = this.fighters.filter((f) => f === this.player);
    this.lv = { time: 0, hurt: 0, maxCombo: 0 };
    this.clear = null;
    this.fade = 1;
    this.storm = 0;
    this.darken = 0;
    if (this.player.state === 'win') this.set(this.player, 'idle');
    sfx.play('start');
    this.syncHud(0, true);
  }

  next() {
    if (this.phase !== 'clear') return;
    const p = this.player;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.4));
    this.chakra = Math.min(100, this.chakra + 40);
    this.startLevel(this.level + 1);
  }

  setPaused(b: boolean) {
    this.paused = b;
    this.syncHud(0, true);
  }

  resize(w: number, h: number) {
    let scale = h / VIEW_H;
    if (w / scale > ARENA_W) scale = w / ARENA_W;
    if (w / scale < 620) scale = w / 620;
    this.viewW = w / scale;
    return scale;
  }

  // ------------------------------------------------------------------ input

  press(k: 'punch' | 'special' | 'jump') {
    sfx.unlock();
    if (k === 'punch') this.punchBuf = 0.24;
    else if (k === 'special') this.specBuf = 0.24;
    else this.jumpBuf = 0.16;
  }

  setSet(i: number) {
    const n = SETS.length;
    i = ((i % n) + n) % n;
    if (i === this.setIdx) return;
    this.setIdx = i;
    this.chain = [];
    sfx.play('ui');
    this.syncHud(0, true);
  }

  cycleSet(d: number) {
    this.setSet(this.setIdx + d);
  }

  clearChain() {
    if (!this.chain.length) return;
    this.chain = [];
    this.syncHud(0, true);
  }

  private lookup(chain: number[]) {
    let match: MoveDef | null = null, prefix = false;
    for (const m of MOVES_BY_SET[this.setIdx]) {
      if (m.signs.length < chain.length) continue;
      let ok = true;
      for (let i = 0; i < chain.length; i++) if (m.signs[i] !== chain[i]) { ok = false; break; }
      if (!ok) continue;
      if (m.signs.length === chain.length) match = m;
      else prefix = true;
    }
    return { match, prefix };
  }

  pressSign(i: number) {
    sfx.unlock();
    const p = this.player;
    if (this.paused || p.dead || this.phase === 'over' || !FREE[p.state]) return;
    sfx.play('sign', i);
    this.signT = 0.36;
    this.lastSign = i;
    let chain = [...this.chain, i];
    let r = this.lookup(chain);
    if (!r.match && !r.prefix) {
      chain = [i];
      r = this.lookup(chain);
      if (!r.match && !r.prefix) {
        this.chain = [];
        this.fizzle('WRONG SIGN');
        this.syncHud(0, true);
        return;
      }
    }
    this.chain = chain;
    this.chainT = 3.4;
    this.parts.push({ k: 'glyph', x: p.x + rnd(-6, 6), y: p.y + 118, vx: 0, vy: 46, g: 0, life: 0.75, max: 0.75, size: 26, color: SETS[this.setIdx].color, rot: 0, vr: 0, n: i });
    if (r.match) {
      this.chain = [];
      this.tryCast(r.match);
    }
    this.syncHud(0, true);
  }

  private fizzle(msg: string) {
    const p = this.player;
    sfx.play('fizzle');
    this.smoke(p.x + p.face * 18, p.y + 62, 4);
    this.text(p.x, p.y + 122, msg, '#c9d3e6', 15);
  }

  costOf(m: MoveDef) {
    return Math.round(m.cost * (this.char.affinity.includes(m.set) ? 0.75 : 1));
  }

  power() {
    return this.char.power * (this.buff.gate > 0 ? 1.35 : 1);
  }

  mul() {
    return 1 + Math.min(4, this.combo * 0.08);
  }

  private tryCast(m: MoveDef) {
    const p = this.player, cost = this.costOf(m), set = SETS[m.set];
    if (m.signs.length === 4 && this.ultCd > 0) {
      this.fizzle('ULTIMATE RECHARGING ' + Math.ceil(this.ultCd) + 's');
      return;
    }
    if (this.chakra < cost) {
      this.fizzle('NOT ENOUGH CHAKRA');
      return;
    }
    this.chakra -= cost;
    if (this.pending) {
      // a previous jutsu was still winding up — release it now rather than lose it
      const prev = this.pending;
      this.pending = null;
      this.fx(prev);
    }
    const ult = m.signs.length === 4;
    if (!this.input.left && !this.input.right) this.autoFace(560);
    this.set(p, 'cast', ult ? 0.62 : 0.36);
    const id = m.id;
    p.castPose =
      id === 'ember' || id === 'flurry' || id === 'flamewave' ? 'blow'
        : id === 'quake' || id === 'spikes' || id === 'wall' ? 'slam'
          : id === 'healrain' || id === 'tailwind' || id === 'armor' || id === 'static' || id === 'clones' || id === 'bind' || id === 'gate' || id === 'thunderdrop' || id === 'raijin' || id === 'pillar' || id === 'meteor' ? 'castUp'
            : 'cast';
    this.pending = m;
    this.pendingAt = ult ? 0.3 : 0.13;
    if (ult) {
      this.banner = { text: m.name, sub: set.style, color: set.color, t: 0 };
      this.ultCd = 9;
      this.slowmo = 0.7;
      p.invuln = Math.max(p.invuln, 1.0);
      sfx.play('ult');
    } else sfx.play('cast');
    if (!ult) this.text(p.x, p.y + 132, m.name.toUpperCase() + '!', set.light, 19, 1.1);
    if (!this.used.has(id)) {
      this.used.add(id);
      this.addScore(200);
      this.text(p.x, p.y + (ult ? 128 : 156), '+200 NEW JUTSU', '#ffe27a', 14, 1.3);
      if (!this.mastered.has(id)) {
        this.mastered.add(id);
        store('stick-shinobi.jutsu', JSON.stringify([...this.mastered]));
      }
    }
  }

  // ------------------------------------------------------------------ main step

  step(rdt: number) {
    if (this.paused) return;
    rdt = Math.min(rdt, 1 / 30);
    if (this.banner) {
      this.banner.t += rdt;
      if (this.banner.t > 0.95) this.banner = null;
    }
    this.flash = Math.max(0, this.flash - rdt * 3.5);
    this.fade = Math.max(0, this.fade - rdt * 2.2);
    this.darken = Math.max(0, this.darken - rdt);
    this.shake *= Math.exp(-rdt * 10);
    if (this.hitstop > 0) {
      this.hitstop -= rdt;
      this.syncHud(rdt);
      return;
    }
    let dt = rdt;
    if (this.slowmo > 0) {
      this.slowmo -= rdt;
      dt *= 0.28;
    }
    this.t += dt;
    this.phaseT += dt;

    this.attackers = 0;
    for (const f of this.fighters) if (f.team === 1 && (f.state === 'attack' || f.state === 'dash')) this.attackers++;
    for (const f of this.fighters) this.common(f, dt);
    this.stepPlayer(dt);
    for (const f of this.fighters) if (f !== this.player && !f.gone) this.stepNpc(f, dt);
    for (const f of this.fighters) {
      if (f.gone) continue;
      this.physics(f, dt);
      this.animate(f, dt);
    }
    this.stepProjs(dt);
    this.stepZones(dt);
    this.stepParts(dt);
    this.stepMisc(dt);
    this.stepLevel(dt);
    if (this.fighters.some((f) => f.gone)) this.fighters = this.fighters.filter((f) => !f.gone);

    const p = this.player;
    const target = clamp(p.x + p.face * 46 - this.viewW / 2, 0, Math.max(0, ARENA_W - this.viewW));
    this.cam += (target - this.cam) * Math.min(1, dt * 5);
    this.syncHud(rdt);
  }

  private stepLevel(dt: number) {
    let alive = 0;
    for (const f of this.fighters) if (f.team === 1 && !f.dead) alive++;
    if (this.phase === 'intro' && this.phaseT > 1.5) {
      this.phase = 'fight';
      this.phaseT = 0;
    }
    if (this.phase === 'fight') {
      this.lv.time += dt;
      this.spawnT -= dt;
      if (this.queue.length && alive < this.plan.maxActive && this.spawnT <= 0) {
        this.spawnEnemy(this.queue.shift()!);
        this.spawnT = alive === 0 ? 0.4 : 1.15;
        alive++;
      }
      if (!this.queue.length && alive === 0) this.levelClear();
    }
    if (this.combo > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
  }

  private levelClear() {
    const lv = this.lv, n = this.level;
    const base = 500 * n;
    const time = Math.max(0, Math.round((this.plan.par - lv.time) * 15));
    const flawless = lv.hurt === 0 ? 1000 : 0;
    const combo = lv.maxCombo * 25;
    const total = base + time + flawless + combo;
    this.clear = { level: n, base, time, flawless, combo, maxCombo: lv.maxCombo, secs: lv.time, total };
    this.score += total;
    this.phase = 'clear';
    this.phaseT = 0;
    this.slowmo = 0.8;
    this.storm = 0;
    for (const q of this.projs) if (q.team === 1) q.life = 0;
    this.saveBest();
    sfx.play('level');
    this.syncHud(0, true);
  }

  saveBest() {
    if (this.score > this.best.score || this.level > this.best.level) {
      this.best = { score: Math.max(this.score, this.best.score), level: Math.max(this.level, this.best.level) };
      store('stick-shinobi.best', JSON.stringify(this.best));
    }
  }

  private addScore(n: number) {
    this.score += n;
  }

  private spawnEnemy(kind: EnemyKind) {
    const d = ENEMIES[kind], pl = this.plan, p = this.player;
    const side = Math.random() < 0.5 ? -1 : 1;
    let x = p.x + side * rnd(250, 430);
    if (x < 70 || x > ARENA_W - 70) x = p.x - side * rnd(250, 430);
    x = clamp(x, 70, ARENA_W - 70);
    const f = this.mk(1, kind, d.look, d.scale * (kind === 'boss' ? 1 : rnd(0.96, 1.05)), x, Math.round(d.hp * pl.hpMul));
    f.def = d;
    f.state = 'spawn';
    f.dur = 0.5;
    f.alpha = 0;
    f.face = x < p.x ? 1 : -1;
    f.ai.cd = 0.5 + Math.random() * d.cd * pl.aggro;
    this.fighters.push(f);
    this.smoke(x, 45, kind === 'boss' ? 22 : 10);
    sfx.play('poof');
    if (kind === 'boss') {
      this.shake = 12;
      this.text(x, 170, pl.bossName.toUpperCase(), '#ff6a6a', 24, 1.8);
    }
  }

  private spawnClone(x: number) {
    const p = this.player;
    const c = this.mk(0, 'clone', p.look, p.scale, clamp(x, 40, ARENA_W - 40), 24);
    c.life = 10;
    c.face = p.face;
    c.alpha = 0.8;
    c.ai.cd = 0.2;
    c.y = p.y;
    c.onGround = p.y <= 0;
    this.fighters.push(c);
    this.smoke(c.x, c.y + 45, 9);
  }

  // ------------------------------------------------------------------ shared fighter logic

  private common(f: Fighter, dt: number) {
    f.st += dt;
    f.flash = Math.max(0, f.flash - dt * 6);
    f.invuln = Math.max(0, f.invuln - dt);
    if (f.slow > 0) f.slow -= dt;
    if (f.ai.tele > 0) f.ai.tele -= dt;
    if (f.burn > 0 && !f.dead) {
      f.burn -= dt;
      f.burnT -= dt;
      if (f.burnT <= 0) {
        f.burnT = 0.5;
        this.raw(f, f.team === 1 ? 3 : 2);
        this.flame(f.x, f.y + 50 * f.scale, 3, '#ff8a2b');
      }
    }
    switch (f.state) {
      case 'hurt':
      case 'stun':
        if (f.st >= f.dur) this.set(f, f.onGround ? 'idle' : 'air');
        break;
      case 'bound':
        if (f.st >= f.dur) this.set(f, 'idle');
        break;
      case 'down':
        if (f.st >= f.dur) {
          this.set(f, 'getup', 0.3);
          if (f === this.player) f.invuln = 1.0;
        }
        break;
      case 'getup':
        if (f.st >= f.dur) this.set(f, 'idle');
        break;
      case 'spawn':
        f.alpha = Math.min(1, f.st / f.dur);
        if (f.st >= f.dur) {
          f.alpha = 1;
          this.set(f, 'idle');
        }
        break;
      case 'dead':
        if (f !== this.player && f.st > 0.3 && (f.onGround || f.st > 1.5)) {
          this.smoke(f.x, f.y + 30, f.kind === 'boss' ? 24 : 9);
          sfx.play('poof');
          f.gone = true;
        }
        break;
    }
  }

  private raw(f: Fighter, dmg: number) {
    if (f.dead) return;
    f.flash = 0.6;
    if (f === this.player) f.hp = Math.max(1, f.hp - dmg);
    else {
      f.hp -= dmg;
      if (f.hp <= 0) this.kill(f, -f.face, 320);
    }
  }

  private physics(f: Fighter, dt: number) {
    if (f.state === 'bound') {
      f.vx = 0;
      f.vy = 0;
      return;
    }
    if (!f.onGround || f.vy > 0) {
      if (f.state !== 'dash') f.vy -= GRAV * dt;
      f.y += f.vy * dt;
    }
    f.x += f.vx * dt;
    if (f.y <= 0 && f.vy <= 0) {
      if (!f.onGround) {
        f.onGround = true;
        if (f.state === 'launch') {
          this.set(f, 'down', f === this.player ? 0.45 : 0.7);
          f.rot = Math.PI / 2;
          this.dust(f.x, 6);
          sfx.play('land');
          this.shake = Math.max(this.shake, 3);
        } else if (f.state === 'air') {
          f.state = 'idle';
          f.st = 0;
          this.dust(f.x, 3);
        } else if (f.state === 'attack' && f === this.player) {
          this.set(f, 'idle');
        }
      }
      f.y = 0;
      f.vy = 0;
    } else if (f.y > 0) f.onGround = false;
    const s = f.state;
    if (f.onGround && s !== 'run' && s !== 'idle' && s !== 'dash' && s !== 'air') f.vx *= Math.exp(-7 * dt);
    if (f.team === 1 && f.y < 120) {
      for (const z of this.zones) {
        if (!z.wall || z.t < z.delay || z.t > z.delay + z.life) continue;
        const half = z.w / 2 + 14 * f.scale;
        if (Math.abs(f.x - z.x) < half) {
          f.x = z.x + (f.x >= z.x ? half : -half);
          f.vx = s === 'launch' || s === 'dead' ? -f.vx * 0.4 : 0;
        }
      }
    }
    if (f.x < 28) {
      f.x = 28;
      if (s === 'launch' || s === 'dead') f.vx = Math.abs(f.vx) * 0.5;
    } else if (f.x > ARENA_W - 28) {
      f.x = ARENA_W - 28;
      if (s === 'launch' || s === 'dead') f.vx = -Math.abs(f.vx) * 0.5;
    }
  }

  private animate(f: Fighter, dt: number) {
    let tp: number[] = POSES.idle;
    let k = 18;
    const a = f.atk || f.na;
    switch (f.state) {
      case 'idle': {
        const b = Math.sin(this.t * 2.4 + f.seed);
        for (let i = 0; i < 9; i++) scratch[i] = POSES.idle[i];
        scratch[0] += b * 0.025;
        scratch[2] += b * 0.06;
        scratch[4] -= b * 0.05;
        tp = scratch;
        break;
      }
      case 'run':
        f.phase += dt * (9 + Math.abs(f.vx) * 0.035);
        tp = runPose(f.phase, scratch);
        if (f.kind !== 'player' && f.kind !== 'clone') {
          // enemies run upright-ish with pumping arms
          scratch[0] = 0.45;
          scratch[1] = Math.sin(f.phase + Math.PI) * 0.9 + 0.2;
          scratch[2] = 1.3;
          scratch[3] = Math.sin(f.phase) * 0.9 + 0.2;
          scratch[4] = 1.3;
        }
        k = 26;
        break;
      case 'air':
        tp = f.vy > 0 ? POSES.jump : POSES.fall;
        break;
      case 'attack':
        if (a) tp = (f.st < a.at - 0.035 && a.wind ? POSES[a.wind] : POSES[a.pose]) || POSES.jab;
        k = 42;
        break;
      case 'block': tp = POSES.block; k = 34; break;
      case 'hurt': tp = POSES.hurt; k = 32; break;
      case 'launch': tp = POSES.launch; f.rot += dt * 10; break;
      case 'dead':
        if (f.onGround) { tp = POSES.down; f.rot = Math.PI / 2; } else { tp = POSES.launch; f.rot += dt * 11; }
        break;
      case 'down': tp = POSES.down; f.rot = Math.PI / 2; break;
      case 'getup': tp = POSES.getup; k = 14; break;
      case 'cast': tp = POSES[f.castPose] || POSES.cast; k = 34; break;
      case 'dash': tp = (f.dash && POSES[f.dash.pose]) || POSES.dash; k = 40; break;
      case 'slam': tp = f.flag ? POSES.slam : POSES.slamW; k = 34; break;
      case 'charge': tp = POSES.charge; break;
      case 'stun': {
        for (let i = 0; i < 9; i++) scratch[i] = POSES.stun[i];
        scratch[0] += Math.sin(this.t * 7 + f.seed) * 0.16;
        tp = scratch;
        break;
      }
      case 'bound': tp = POSES.bound; break;
      case 'win': tp = POSES.win; k = 10; break;
    }
    if (f === this.player && this.signT > 0 && (f.state === 'idle' || f.state === 'run' || f.state === 'air' || f.state === 'charge')) {
      for (let i = 0; i < 9; i++) scratch2[i] = tp[i];
      const tw = [0, 0.16, -0.1, 0.22, -0.16, 0.1][this.lastSign];
      scratch2[1] = POSES.sign[1] + tw;
      scratch2[2] = POSES.sign[2] - tw * 0.5;
      scratch2[3] = POSES.sign[3] + tw;
      scratch2[4] = POSES.sign[4] - tw * 0.5;
      if (f.state !== 'run') scratch2[0] = POSES.sign[0];
      tp = scratch2;
      k = 38;
    }
    const al = 1 - Math.exp(-k * dt);
    for (let i = 0; i < 9; i++) f.pose[i] += (tp[i] - f.pose[i]) * al;
    const s = f.state;
    if (s !== 'launch' && s !== 'dead' && s !== 'down') {
      // unwind any tumble back to upright
      f.rot = ((f.rot + Math.PI) % (Math.PI * 2)) - Math.PI;
      f.rot *= Math.exp(-16 * dt);
    }
  }

  // ------------------------------------------------------------------ player

  private nearest(f: Fighter, team: number, max = 1e9): Fighter | null {
    let best: Fighter | null = null, bd = max;
    for (const o of this.fighters) {
      if (o.team !== team || o.dead || o.state === 'spawn' || o === f) continue;
      const d = Math.abs(o.x - f.x);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  private foes(): Fighter[] {
    const p = this.player;
    return this.fighters.filter((e) => e.team === 1 && !e.dead && e.state !== 'spawn').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
  }

  private autoFace(range: number) {
    const p = this.player, e = this.nearest(p, 1, range);
    if (e) p.face = e.x >= p.x ? 1 : -1;
  }

  private stepPlayer(dt: number) {
    const p = this.player, c = this.char, inp = this.input, b = this.buff;
    this.specialCd = Math.max(0, this.specialCd - dt);
    this.ultCd = Math.max(0, this.ultCd - dt);
    this.punchBuf -= dt;
    this.jumpBuf -= dt;
    this.specBuf -= dt;
    this.signT -= dt;
    if (this.chain.length) {
      this.chainT -= dt;
      if (this.chainT <= 0) this.chain = [];
    }
    b.tailwind = Math.max(0, b.tailwind - dt);
    b.static = Math.max(0, b.static - dt);
    b.gate = Math.max(0, b.gate - dt);
    b.regen = Math.max(0, b.regen - dt);
    if (b.shield > 0) {
      b.shieldT -= dt;
      if (b.shieldT <= 0) b.shield = 0;
    }
    if (p.dead || this.phase === 'over') return;
    let regen = 3.4 * c.regen + (b.gate > 0 ? 9 : 0);
    if (p.state === 'charge') regen = 27;
    this.chakra = Math.min(100, this.chakra + regen * dt);
    if (b.regen > 0) {
      p.hp = Math.min(p.maxHp, p.hp + 8 * dt);
      if (Math.random() < dt * 14) this.parts.push({ k: 'dot', x: p.x + rnd(-40, 40), y: p.y + rnd(110, 150), vx: 0, vy: -220, g: 0, life: 0.45, max: 0.45, size: 2.4, color: '#9fe3ff', rot: 0, vr: 0 });
    }
    if (b.gate > 0 && Math.random() < dt * 22) this.flame(p.x + rnd(-14, 14), p.y + rnd(10, 80), 1, '#c9a6ff');
    if (b.tailwind > 0 && Math.random() < dt * 14) this.parts.push({ k: 'spark', x: p.x + rnd(-18, 18), y: p.y + rnd(4, 40), vx: -p.face * 160, vy: 20, g: 0, life: 0.3, max: 0.3, size: 2, color: '#d6ffec', rot: 0, vr: 0 });
    if (b.static > 0 && Math.random() < dt * 9) this.arc(p.x + rnd(-14, 14), p.y + rnd(30, 80), p.x + rnd(-22, 22), p.y + rnd(20, 90), '#fff27a', 1.6, 0.12);

    const haste = (b.tailwind > 0 ? 1.28 : 1) * (b.gate > 0 ? 1.18 : 1);
    const speed = 232 * c.speed * haste * (p.slow > 0 ? 0.6 : 1);
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);

    switch (p.state) {
      case 'idle': case 'run': case 'air': case 'charge': case 'block': case 'win':
        this.playerFree(dt, dir, speed);
        break;
      case 'attack': {
        const a = p.atk;
        if (!a) { this.set(p, 'idle'); break; }
        if (!p.atkHit && p.st >= a.at) {
          p.atkHit = true;
          this.playerHit(a);
        }
        if (p.st >= a.at + 0.04) {
          if (this.specBuf > 0 && this.trySpecial()) break;
          if (this.punchBuf > 0 && p.onGround && this.comboIdx < c.punch.hits.length - 1) {
            this.punchBuf = 0;
            this.comboIdx++;
            this.startPunch(dir);
            break;
          }
        }
        if (p.st >= p.dur) {
          this.set(p, p.onGround ? 'idle' : 'air');
          this.comboIdx = 0;
        }
        break;
      }
      case 'cast':
        if (!p.onGround) p.vy = Math.max(p.vy, -40);
        if (this.pending && p.st >= this.pendingAt) {
          const m = this.pending;
          this.pending = null;
          this.fx(m);
        }
        if (p.state === 'cast' && p.st >= p.dur) this.set(p, p.onGround ? 'idle' : 'air');
        break;
      case 'dash':
        this.stepDash(p, dt);
        break;
      case 'slam':
        this.stepSlam(p);
        break;
      default:
        this.pending = null;
    }
  }

  private playerFree(dt: number, dir: number, speed: number) {
    const p = this.player, inp = this.input, c = this.char;
    if (this.phase === 'clear' && this.phaseT > 0.9 && p.onGround) {
      if (p.state !== 'win') this.set(p, 'win');
      p.vx *= 0.8;
      return;
    }
    if (p.state === 'win') this.set(p, 'idle');
    const g = p.onGround;
    if (g) this.jumps = c.jumps + (this.buff.tailwind > 0 ? 1 : 0);
    if (dir) p.face = dir as 1 | -1;
    if (g && inp.block) {
      if (p.state !== 'block') {
        this.set(p, 'block');
        p.blockT = 0;
        if (!dir) this.autoFace(240);
      }
      p.blockT += dt;
      p.vx *= Math.exp(-14 * dt);
      if (!dir) {
        // guard assist: turn to face whoever is about to strike
        let bd = 230, tx = 0;
        for (const e of this.fighters) {
          if (e.team !== 1 || e.dead || (e.state !== 'attack' && e.state !== 'dash')) continue;
          const d = Math.abs(e.x - p.x);
          if (d < bd) { bd = d; tx = e.x; }
        }
        if (!tx) {
          for (const q of this.projs) {
            if (q.team !== 1 || (q.x - p.x) * q.vx > 0) continue;
            const d = Math.abs(q.x - p.x);
            if (d < bd) { bd = d; tx = q.x; }
          }
        }
        if (tx) p.face = tx >= p.x ? 1 : -1;
      }
      return;
    }
    if (p.state === 'block') this.set(p, 'idle');
    if (this.specBuf > 0 && this.trySpecial()) return;
    if (this.punchBuf > 0) {
      this.punchBuf = 0;
      this.comboIdx = 0;
      this.startPunch(dir);
      return;
    }
    if (this.jumpBuf > 0 && this.jumps > 0) {
      this.jumpBuf = 0;
      this.jumps--;
      p.vy = 690 * (this.buff.tailwind > 0 ? 1.1 : 1);
      p.y = Math.max(p.y, 1);
      p.onGround = false;
      this.set(p, 'air');
      this.dust(p.x, g ? 4 : 0);
      if (!g) this.ring(p.x, p.y, 26, '#ffffff', 0.25);
      sfx.play('jump');
    }
    if (p.onGround && inp.down && !dir) {
      if (p.state !== 'charge') this.set(p, 'charge');
      p.vx *= Math.exp(-14 * dt);
      this.chargeT -= dt;
      if (this.chargeT <= 0) {
        this.chargeT = 0.11;
        sfx.play('charge', Math.floor(this.chakra / 25));
        this.flame(p.x + rnd(-22, 22), p.y + rnd(0, 30), 1, c.glow);
      }
      return;
    }
    p.vx = approach(p.vx, dir * speed, (p.onGround ? 2800 : 1700) * dt);
    const ns: FState = !p.onGround ? 'air' : dir ? 'run' : 'idle';
    if (p.state !== ns) {
      p.state = ns;
      p.st = 0;
    }
    if (ns === 'run' && Math.random() < dt * 9) this.dust(p.x - p.face * 10, 1);
  }

  private startPunch(dir: number) {
    const p = this.player, c = this.char, b = this.buff;
    if (dir) p.face = dir as 1 | -1;
    else this.autoFace(180);
    const base = p.onGround ? c.punch.hits[this.comboIdx] : AIR_KICK;
    const haste = (b.tailwind > 0 ? 1.22 : 1) * (b.gate > 0 ? 1.2 : 1);
    this.set(p, 'attack', base.dur / haste);
    p.atk = haste === 1 ? base : { ...base, at: base.at / haste, dur: base.dur / haste };
    p.atkHit = false;
    if (p.onGround) p.vx = p.face * base.lunge;
    else p.vx = p.face * Math.max(Math.abs(p.vx), 170);
    sfx.play('whoosh');
    // enemies may raise their guard
    const pl = this.plan;
    for (const e of this.fighters) {
      if (e.team !== 1 || e.dead || !e.def || !e.def.blocks || !e.onGround) continue;
      if (e.state !== 'idle' && e.state !== 'run') continue;
      const dx = e.x - p.x;
      if (dx * p.face < 0 || Math.abs(dx) > 120) continue;
      if (Math.random() < pl.blockChance * e.def.blocks) {
        this.set(e, 'block', rnd(0.4, 0.75));
        e.face = dx > 0 ? -1 : 1;
      }
    }
  }

  private playerHit(a: AtkDef) {
    const p = this.player, pm = this.power();
    const hit = this.melee(p, a, a.dmg * pm * (this.buff.static > 0 ? 1.4 : 1));
    if (hit) {
      this.chakra = Math.min(100, this.chakra + 2.5);
      if (this.buff.static > 0) {
        let o: Fighter | null = null, bd = 240;
        for (const e of this.fighters) {
          if (e.team !== 1 || e.dead || e === hit || e.state === 'spawn') continue;
          const d = Math.abs(e.x - hit.x);
          if (d < bd) { bd = d; o = e; }
        }
        if (o) {
          this.arc(hit.x, hit.y + 50, o.x, o.y + 50 * o.scale, '#fff27a', 3, 0.2);
          this.damage(o, p, 5 * pm, (o.x > hit.x ? 1 : -1) * 60, 0, { el: 'bolt', stun: 0.3 });
        }
      }
    }
    if (a.quake) {
      const x = clamp(p.x + p.face * 62, 20, ARENA_W - 20);
      this.blast(0, x, 10, 100, 8 * pm, 220, 400, { launch: true, el: 'earth' });
      this.rocks(x, 8);
      this.ring(x, 4, 90, '#ffe2a6', 0.3);
      this.shake = Math.max(this.shake, 9);
      sfx.play('earth');
    }
  }

  private trySpecial(): boolean {
    const p = this.player, sp = this.char.special;
    this.specBuf = 0;
    if (this.specialCd > 0) return false;
    if (this.chakra < sp.cost) {
      this.fizzle('NOT ENOUGH CHAKRA');
      return false;
    }
    this.chakra -= sp.cost;
    this.specialCd = sp.cd;
    if (!this.input.left && !this.input.right) this.autoFace(460);
    this.text(p.x, p.y + 132, sp.name.toUpperCase() + '!', this.char.glow, 21, 1.1);
    sfx.play('special');
    const pm = this.power();
    if (sp.kind === 'orb') {
      this.startDash(p, { speed: 880, dur: 0.34, dmg: 38 * pm, kx: 740, ky: 340, once: true, pose: 'dash', fx: 'orb', inv: false, stun: 0, unblock: true });
      p.invuln = Math.max(p.invuln, 0.2);
    } else if (sp.kind === 'sparks') {
      this.startDash(p, { speed: 1500, dur: 0.27, dmg: 26 * pm, kx: 150, ky: 0, once: false, pose: 'lunge', fx: 'sparks', inv: true, stun: 0.9, unblock: true });
      sfx.play('bolt');
    } else {
      const g = p.onGround;
      this.set(p, 'slam', 1.4);
      p.flag = 0;
      p.vy = g ? 610 : Math.max(p.vy, 280);
      p.vx = p.face * 240;
      p.y = Math.max(p.y, 1);
      p.onGround = false;
      p.armor = true;
      p.invuln = Math.max(p.invuln, 0.3);
    }
    return true;
  }

  private startDash(f: Fighter, d: Omit<Dash, 'hit'>) {
    this.set(f, 'dash', d.dur);
    f.dash = { ...d, hit: new Set() };
    f.vx = f.face * d.speed;
    f.vy = 0;
    if (d.inv) f.invuln = Math.max(f.invuln, d.dur + 0.12);
  }

  private stepDash(f: Fighter, dt: number) {
    const d = f.dash;
    if (!d) { this.set(f, 'idle'); return; }
    f.vx = f.face * d.speed;
    f.vy = 0;
    const cy = f.y + 50 * f.scale;
    if (Math.random() < dt * 40) this.parts.push({ k: 'ghost', x: f.x, y: f.y, vx: 0, vy: 0, g: 0, life: 0.22, max: 0.22, size: 1, color: d.fx === 'fire' ? '#ff8a2b' : d.fx === 'sparks' ? '#bfe9ff' : f.look.body, rot: 0, vr: 0, ghost: { pose: f.pose.slice(), face: f.face, look: f.look, scale: f.scale, rot: f.rot } });
    if (d.fx === 'fire') this.flame(f.x - f.face * 10, cy + rnd(-30, 30), 2, '#ff8a2b');
    else if (d.fx === 'sparks') this.arc(f.x - f.face * 40, cy + rnd(-30, 30), f.x + f.face * 20, cy + rnd(-20, 20), '#bfe9ff', 2.5, 0.16);
    for (const t of this.fighters) {
      if (t.team === f.team || t.dead || t.state === 'spawn' || d.hit.has(t.id)) continue;
      if (Math.abs(t.x - f.x) > 36 + 16 * t.scale || Math.abs(t.y + 45 * t.scale - cy) > 85) continue;
      d.hit.add(t.id);
      const ok = this.damage(t, f, d.dmg, f.face * d.kx, d.ky, { launch: d.ky > 0, unblock: d.unblock, stun: d.stun, heavy: true, el: d.fx === 'fire' ? 'fire' : d.fx === 'sparks' ? 'bolt' : d.fx === 'orb' ? 'wind' : undefined, melee: f.team === 1 });
      if (ok && d.burn) t.burn = Math.max(t.burn, d.burn);
      if (f.state !== 'dash') return; // e.g. parried
      if (d.once) {
        this.ring(t.x, cy, 110, '#d6f4ff', 0.35);
        this.blast(f.team, t.x, cy, 100, d.dmg * 0.45, 420, 300, { launch: true, el: 'wind' });
        this.shake = Math.max(this.shake, 13);
        this.flash = Math.max(this.flash, 0.25);
        sfx.play('boom');
        f.vx = -f.face * 90;
        this.set(f, f.onGround ? 'idle' : 'air');
        return;
      }
    }
    if (f.st >= f.dur) {
      f.vx *= 0.2;
      this.set(f, f.onGround ? 'idle' : 'air');
    }
  }

  private stepSlam(p: Fighter) {
    if (!p.flag && p.st > 0.1 && p.vy <= 120) {
      p.flag = 1;
      p.vy = -1300;
      p.vx = p.face * 110;
    }
    p.armor = true;
    if ((p.onGround && p.st > 0.12) || p.st >= p.dur) {
      const pm = this.power(), x = clamp(p.x + p.face * 22, 20, ARENA_W - 20);
      this.blast(0, x, 20, 178, 32 * pm, 320, 640, { launch: true, unblock: true, heavy: true, el: 'earth' });
      for (const d of [-1, 1]) this.shot({ kind: 'shock', x: p.x + d * 30, y: 0, vx: d * 540, r: 34, hug: true, dmg: 12 * pm, kx: 220, ky: 430, life: 0.55, pierce: 99, el: 'earth', launch: true });
      this.rocks(x, 16);
      this.ring(x, 6, 180, '#ffb3c8', 0.4);
      this.shake = 18;
      this.flash = 0.3;
      this.hitstop = 0.06;
      sfx.play('boom');
      this.set(p, 'cast', 0.34);
      p.castPose = 'slam';
      p.flag = 0;
      this.pending = null;
    }
  }

  // ------------------------------------------------------------------ jutsu effects

  private shot(o: Partial<Proj> & { kind: string; x: number; y: number; vx: number }) {
    const q: Proj = {
      team: 0, owner: null, vy: 0, g: 0, r: 12, dmg: 10, kx: 120, ky: 0, life: 1.8, t: 0, pierce: 0, hit: new Map(),
      rehit: 0, burn: 0, slow: 0, stun: 0, bind: 0, boom: 0, boomDmg: 0, hug: false, ret: 0, back: false, home: false,
      noHit: false, delay: 0, el: '', launch: false, unblock: false, ground: false, wave: false, sweep: false, seed: Math.random() * 100,
      ...o,
    };
    if (q.team === 0 && !q.owner) q.owner = this.player;
    this.projs.push(q);
    return q;
  }

  private zone(o: Partial<Zone> & { kind: string; x: number; w: number; h: number }) {
    const z: Zone = {
      team: 0, delay: 0, life: 0.3, t: 0, dmg: 0, kx: 0, ky: 0, tick: 0, hit: new Map(), vx: 0, fired: false, launch: false,
      unblock: false, stun: 0, burn: 0, el: '', wall: false, pull: false, radial: false, seed: Math.random() * 100,
      ...o,
    };
    this.zones.push(z);
    return z;
  }

  private bindF(e: Fighter, dur: number, kind: string) {
    if (e.dead) return;
    if (e.kind === 'boss') dur *= 0.5;
    this.set(e, 'bound', dur);
    e.bindKind = kind;
    e.vx = 0;
    e.vy = 0;
  }

  private fx(m: MoveDef) {
    const p = this.player, f = p.face, set = SETS[m.set];
    const pw = this.power() * (this.char.affinity.includes(m.set) ? 1.25 : 1);
    const hx = p.x + f * 34, hy = p.y + 58, mx = p.x + f * 24, my = p.y + 76;
    const foes = this.foes();
    const el = set.id;
    switch (m.id) {
      // ---------------- fire
      case 'ember':
        this.shot({ kind: 'fire', x: mx, y: my, vx: f * 640, r: 16, dmg: 16 * pw, kx: 200, ky: 120, burn: 3, boom: 48, boomDmg: 6 * pw, el });
        sfx.play('fire');
        break;
      case 'flurry':
        for (let i = -1; i <= 1; i++) this.shot({ kind: 'fire', x: mx, y: my, vx: f * 590 * Math.cos(i * 0.17), vy: 590 * Math.sin(i * 0.17) + 30, r: 11, dmg: 9 * pw, kx: 140, ky: 80, burn: 2, delay: (i + 1) * 0.07, el });
        sfx.play('fire');
        break;
      case 'flamedash':
        this.startDash(p, { speed: 1100, dur: 0.3, dmg: 20 * pw, kx: 240, ky: 430, once: false, pose: 'dash', fx: 'fire', inv: true, stun: 0, burn: 3 });
        sfx.play('fire');
        break;
      case 'flamewave':
        this.shot({ kind: 'flamewave', x: p.x + f * 40, y: 0, vx: f * 430, r: 48, hug: true, dmg: 22 * pw, kx: 260, ky: 340, burn: 3, pierce: 99, life: 1.4, el, launch: true });
        sfx.play('fire');
        break;
      case 'pillar': {
        const tg = foes.filter((e) => Math.abs(e.x - p.x) < 640).slice(0, 3);
        const xs = tg.length ? tg.map((e) => e.x + e.vx * 0.3) : [p.x + f * 170];
        xs.forEach((x, i) => this.zone({ kind: 'pillar', x: clamp(x, 30, ARENA_W - 30), w: 80, h: 260, delay: 0.42 + i * 0.1, life: 0.4, dmg: 26 * pw, ky: 650, burn: 3, launch: true, el }));
        break;
      }
      case 'meteor': {
        const tx = clamp(foes.length ? foes[0].x : p.x + f * 280, 90, ARENA_W - 90);
        this.shot({ kind: 'meteor', x: tx - f * 336, y: 660, vx: f * 420, vy: -800, r: 46, dmg: 0, pierce: 99, life: 3, boom: 240, boomDmg: 60 * pw, burn: 4, ground: true, noHit: true, el });
        this.darken = 1.3;
        break;
      }
      // ---------------- water
      case 'bullet':
        this.shot({ kind: 'water', x: hx, y: hy, vx: f * 780, r: 13, dmg: 13 * pw, kx: 470, ky: 160, slow: 2, el });
        sfx.play('water');
        break;
      case 'healrain':
        this.buff.regen = 3.5;
        p.burn = 0;
        this.ring(p.x, p.y + 50, 70, set.light, 0.4);
        sfx.play('water');
        break;
      case 'tidal':
        this.shot({ kind: 'tidal', x: p.x - f * 70, y: 0, vx: f * 410, r: 62, hug: true, dmg: 18 * pw, kx: 580, ky: 250, slow: 2.5, pierce: 99, life: 1.6, el, sweep: true, launch: true });
        sfx.play('water');
        break;
      case 'prison':
        this.shot({ kind: 'bubble', x: hx, y: hy, vx: f * 340, r: 22, dmg: 6 * pw, kx: 1, ky: 0, bind: 3.2, life: 2, el });
        sfx.play('water');
        break;
      case 'leviathan':
        this.shot({ kind: 'dragon', x: p.x + f * 30, y: 62, vx: f * 580, r: 42, dmg: 34 * pw, kx: 420, ky: 460, pierce: 99, life: 2.4, ret: 1.0, el, launch: true, unblock: true, wave: true, sweep: true });
        sfx.play('water');
        this.shake = 8;
        break;
      // ---------------- wind
      case 'gale':
        this.shot({ kind: 'gale', x: hx, y: hy, vx: f * 940, r: 24, dmg: 10 * pw, kx: 170, ky: 0, pierce: 3, life: 0.9, el });
        sfx.play('wind');
        break;
      case 'tailwind':
        this.buff.tailwind = 8;
        this.ring(p.x, p.y + 30, 80, set.light, 0.35);
        sfx.play('wind');
        break;
      case 'vacuum':
        this.blast(0, p.x, p.y + 45, 205, 16 * pw, 680, 420, { launch: true, el, unblock: true });
        this.ring(p.x, p.y + 45, 210, set.light, 0.35);
        this.ring(p.x, p.y + 45, 130, '#ffffff', 0.28);
        for (const q of this.projs) if (q.team === 1 && Math.abs(q.x - p.x) < 230) q.life = 0;
        this.shake = 9;
        sfx.play('wind');
        break;
      case 'twister':
        this.zone({ kind: 'twister', x: p.x + f * 70, w: 100, h: 280, life: 2.6, vx: f * 200, tick: 0.3, dmg: 7 * pw, ky: 410, pull: true, launch: true, el });
        sfx.play('wind');
        break;
      case 'stormshuriken':
        this.shot({ kind: 'shuriken', x: hx, y: hy, vx: f * 700, r: 46, dmg: 13 * pw, kx: 60, ky: 150, pierce: 99, life: 2.2, ret: 0.75, rehit: 0.2, el, unblock: true, home: true, sweep: true });
        sfx.play('wind');
        break;
      // ---------------- earth
      case 'rock':
        this.shot({ kind: 'rock', x: hx, y: hy + 12, vx: f * 570, vy: 210, g: 900, r: 17, dmg: 18 * pw, kx: 290, ky: 100, stun: 0.9, ground: true, el });
        sfx.play('earth');
        break;
      case 'armor':
        this.buff.shield = 45;
        this.buff.shieldT = 12;
        this.rocks(p.x, 6);
        this.ring(p.x, p.y + 45, 60, set.light, 0.3);
        sfx.play('earth');
        break;
      case 'spikes':
        for (let i = 0; i < 4; i++) this.zone({ kind: 'spikes', x: clamp(p.x + f * (72 + i * 78), 20, ARENA_W - 20), w: 68, h: 118, delay: 0.06 + i * 0.11, life: 0.5, dmg: 20 * pw, kx: f * 90, ky: 550, launch: true, el });
        break;
      case 'wall':
        this.zone({ kind: 'wall', x: clamp(p.x + f * 94, 40, ARENA_W - 40), w: 46, h: 150, life: 6, dmg: 12 * pw, kx: f * 320, ky: 430, launch: true, wall: true, el });
        break;
      case 'quake':
        this.zone({ kind: 'quake', x: p.x, w: 2000, h: 48, delay: 0.3, life: 0.3, dmg: 50 * pw, ky: 670, launch: true, unblock: true, radial: true, el });
        break;
      // ---------------- lightning
      case 'spark':
        this.shot({ kind: 'spark', x: hx, y: hy, vx: f * 1380, r: 10, dmg: 9 * pw, kx: 80, ky: 0, stun: 0.45, life: 0.6, el });
        sfx.play('bolt');
        break;
      case 'static':
        this.buff.static = 9;
        this.ring(p.x, p.y + 50, 60, set.light, 0.3);
        sfx.play('bolt');
        break;
      case 'thunderstep': {
        const e = foes.find((o) => Math.abs(o.x - p.x) < 680);
        const ox = p.x, oy = p.y + 50;
        this.parts.push({ k: 'ghost', x: p.x, y: p.y, vx: 0, vy: 0, g: 0, life: 0.4, max: 0.4, size: 1, color: '#fff27a', rot: 0, vr: 0, ghost: { pose: p.pose.slice(), face: p.face, look: p.look, scale: 1, rot: 0 } });
        if (e) {
          const side = e.face;
          p.x = clamp(e.x - side * 50, 30, ARENA_W - 30);
          p.y = e.y;
          p.onGround = p.y <= 0;
          p.face = e.x >= p.x ? 1 : -1;
          this.damage(e, p, 24 * pw, p.face * 330, 450, { launch: true, unblock: true, el, heavy: true });
        } else p.x = clamp(p.x + f * 230, 30, ARENA_W - 30);
        this.arc(ox, oy, p.x, p.y + 50, '#fff27a', 4, 0.25);
        p.invuln = Math.max(p.invuln, 0.4);
        sfx.play('bolt');
        break;
      }
      case 'chain': {
        let fx = hx, fy = hy, dmg = 22 * pw, n = 0;
        const done = new Set<number>();
        let cand: Fighter | undefined = foes.find((e) => (e.x - p.x) * f > -40 && Math.abs(e.x - p.x) < 560) || foes.find((e) => Math.abs(e.x - p.x) < 300);
        while (cand && n < 4) {
          const ty = cand.y + 50 * cand.scale;
          this.arc(fx, fy, cand.x, ty, '#fff27a', 4, 0.28);
          this.damage(cand, p, dmg, (cand.x >= fx ? 1 : -1) * 60, 0, { stun: 0.6, el, unblock: true });
          done.add(cand.id);
          fx = cand.x;
          fy = ty;
          dmg *= 0.8;
          n++;
          cand = foes.filter((e) => !done.has(e.id) && !e.dead && Math.abs(e.x - fx) < 290).sort((a, b) => Math.abs(a.x - fx) - Math.abs(b.x - fx))[0];
        }
        if (!n) this.arc(fx, fy, fx + f * 260, fy + 30, '#fff27a', 4, 0.25);
        this.flash = 0.15;
        sfx.play('bolt');
        break;
      }
      case 'thunderdrop': {
        const tg = foes.filter((e) => Math.abs(e.x - p.x) < 740).slice(0, 3);
        const xs = tg.length ? tg.map((e) => e.x) : [p.x + f * 200];
        xs.forEach((x, i) => this.zone({ kind: 'bolt', x, w: 78, h: 720, delay: 0.36 + i * 0.12, life: 0.16, dmg: 28 * pw, stun: 1.0, unblock: true, el }));
        break;
      }
      case 'raijin':
        this.storm = 3.2;
        this.stormT = 0;
        this.stormPw = 15 * pw;
        this.darken = 3.4;
        break;
      // ---------------- shadow
      case 'kunai':
        for (let i = -1; i <= 1; i++) this.shot({ kind: 'kunai', x: hx, y: hy, vx: f * 860 * Math.cos(i * 0.11), vy: 860 * Math.sin(i * 0.11), r: 7, dmg: 7 * pw, kx: 90, ky: 0, life: 0.9, el });
        sfx.play('whoosh');
        break;
      case 'vanish': {
        this.smoke(p.x, p.y + 45, 12);
        this.zone({ kind: 'log', x: p.x, w: 250, h: 150, delay: 0.55, life: 0.15, dmg: 14 * pw, ky: 470, launch: true, radial: true, el: 'fire' });
        p.x = clamp(p.x - f * 250, 30, ARENA_W - 30);
        p.invuln = Math.max(p.invuln, 0.7);
        this.smoke(p.x, p.y + 45, 8);
        sfx.play('poof');
        break;
      }
      case 'clones': {
        // at most four clones on the field: the oldest pair makes way
        const old = this.fighters.filter((c) => c.kind === 'clone' && !c.dead).sort((a, b) => a.life - b.life);
        if (old.length >= 4) for (const c of old.slice(0, 2)) c.life = 0;
        for (const d of [-1, 1]) this.spawnClone(p.x + d * 54);
        sfx.play('poof');
        break;
      }
      case 'bind': {
        let n = 0;
        for (const e of foes) {
          if (Math.abs(e.x - p.x) < 410 && e.y < 70) {
            this.bindF(e, 2.6, 'shadow');
            n++;
          }
        }
        this.zone({ kind: 'shadow', x: p.x, w: 820, h: 10, life: 0.5 });
        if (!n) this.text(p.x, p.y + 110, 'NO TARGET', '#c9d3e6', 14);
        sfx.play('shadow');
        break;
      }
      case 'gate':
        this.buff.gate = 10;
        this.blast(0, p.x, p.y + 45, 150, 12 * pw, 440, 320, { launch: true, el });
        this.ring(p.x, p.y + 45, 160, set.light, 0.4);
        this.shake = 12;
        this.flash = 0.3;
        sfx.play('boom');
        break;
    }
  }

  // ------------------------------------------------------------------ NPCs

  private stepNpc(f: Fighter, dt: number) {
    if (f.dead) return;
    if (f.kind === 'clone') {
      this.stepClone(f, dt);
      return;
    }
    const d = f.def!, pl = this.plan;
    if (f.kind === 'boss' && !f.enrage && f.hp < f.maxHp * 0.4) {
      f.enrage = true;
      this.text(f.x, f.y + 170, 'ENRAGED!', '#ff5a5a', 20, 1.2);
      this.ring(f.x, f.y + 60, 120, '#ff5a5a', 0.4);
    }
    switch (f.state) {
      case 'attack':
        this.npcAttack(f, dt);
        return;
      case 'block':
        f.vx *= Math.exp(-12 * dt);
        if (f.st >= f.dur) this.set(f, 'idle');
        return;
      case 'dash':
        this.stepDash(f, dt);
        return;
      case 'idle': case 'run': case 'air':
        break;
      default:
        return;
    }
    const tg = this.nearest(f, 0);
    if (!tg || this.phase === 'over') {
      f.vx = approach(f.vx, 0, 900 * dt);
      if (f.state === 'run') f.state = 'idle';
      return;
    }
    const dx = tg.x - f.x, adx = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
    f.face = dir;
    f.ai.cd -= dt;
    const spd = d.speed * pl.spdMul * (f.slow > 0 ? 0.5 : 1) * (f.enrage ? 1.25 : 1);
    const reach = d.reach * f.scale;
    const ready = f.ai.cd <= 0 && this.attackers < pl.maxAttackers && f.onGround;
    let want = 0;
    if (d.range > 0) {
      if (ready && adx < d.range * 1.35 && adx > 90) { this.npcStart(f, ''); return; }
      if (ready && adx <= 90) { this.npcStart(f, 'punch'); return; }
      if (adx < d.range * 0.55) want = -dir;
      else if (adx > d.range * 1.1) want = dir;
      if (d.kind === 'mystic' && adx < 115 && f.ai.tele <= 0) {
        this.smoke(f.x, f.y + 45, 8);
        const side = tg.x > ARENA_W / 2 ? -1 : 1;
        f.x = clamp(tg.x + side * rnd(330, 420), 60, ARENA_W - 60);
        this.smoke(f.x, f.y + 45, 8);
        sfx.play('poof');
        f.ai.tele = 4.5;
        return;
      }
    } else {
      if (ready && adx < reach * 0.92 && Math.abs(tg.y - f.y) < 80) { this.npcStart(f, ''); return; }
      if (ready && (d.kind === 'blade' || d.kind === 'boss') && adx > 150 && adx < 340 && Math.random() < dt * 2.5) { this.npcStart(f, 'dash'); return; }
      if (ready && d.kind === 'boss' && adx > 190 && Math.random() < dt * 1.6) { this.npcStart(f, Math.random() < 0.5 ? 'fan' : 'quake'); return; }
      if (ready && d.kind === 'brute' && adx > 120 && adx < 320 && Math.random() < dt * 1.2) { this.npcStart(f, 'quake'); return; }
      const hold = ready || f.ai.cd < 0.35 ? reach * 0.8 : reach + 40 + f.ai.slot * 34;
      if (adx > hold + 10) want = dir;
      else if (adx < hold - 36) want = -dir * 0.7;
    }
    for (const o of this.fighters) {
      if (o !== f && o.team === 1 && !o.dead && o.id < f.id && Math.abs(o.x - f.x) < 30) want += f.x >= o.x ? 0.5 : -0.5;
    }
    f.vx = approach(f.vx, want * spd, 1500 * dt);
    if (f.onGround) f.state = Math.abs(want) > 0.1 ? 'run' : 'idle';
  }

  private npcStart(f: Fighter, v: string) {
    const d = f.def!, k = d.kind;
    let a: NpcAtk;
    if (v === 'dash') a = { type: 'dash', dur: 0.9, at: 0.48, pose: 'slash', wind: 'slashW', kx: 320, ky: 200 };
    else if (v === 'fan') a = { type: 'fan', dur: 0.8, at: 0.45, pose: 'throw', wind: 'throwW', kx: 120, ky: 0 };
    else if (v === 'quake') a = { type: 'quake', dur: 1.15, at: 0.68, pose: 'slam', wind: 'slamW', kx: 220, ky: 420 };
    else if (v === 'punch') a = { type: 'melee', dur: 0.7, at: 0.4, pose: 'jab', wind: 'jabW', kx: 210, ky: 0 };
    else if (k === 'thrower') a = { type: 'throw', dur: 0.78, at: 0.44, pose: 'throw', wind: 'throwW', kx: 120, ky: 0 };
    else if (k === 'mystic') a = { type: 'cast', dur: 0.95, at: 0.56, pose: 'cast', wind: 'castUp', kx: 200, ky: 120 };
    else if (k === 'brute') a = { type: 'melee', dur: 1.15, at: 0.66, pose: 'slam', wind: 'slamW', kx: 520, ky: 380, launch: true, heavy: true };
    else if (k === 'blade' || k === 'boss') a = { type: 'melee', dur: 0.62, at: 0.33, pose: 'slash', wind: 'slashW', kx: 280, ky: 0 };
    else a = { type: 'melee', dur: 0.72, at: 0.42, pose: 'jab', wind: 'jabW', kx: 210, ky: 0 };
    const fast = f.enrage ? 0.78 : 1;
    this.set(f, 'attack', a.dur * fast);
    f.na = fast === 1 ? a : { ...a, dur: a.dur * fast, at: a.at * fast };
    f.atkHit = false;
    f.armor = !!d.armor || (k === 'boss' && a.type !== 'melee');
    this.parts.push({ k: 'text', x: f.x, y: f.y + 112 * f.scale, vx: 0, vy: 20, g: 0, life: a.at * fast, max: a.at * fast, size: 22, color: a.heavy || a.type === 'quake' || a.type === 'dash' ? '#ff5a3c' : '#ffd93b', rot: 0, vr: 0, text: '!' });
    sfx.play('alert');
  }

  private npcAttack(f: Fighter, dt: number) {
    const a = f.na, d = f.def!, pl = this.plan;
    if (!a) { this.set(f, 'idle'); return; }
    f.vx *= Math.exp(-10 * dt);
    if (!f.atkHit && f.st >= a.at) {
      f.atkHit = true;
      const dmg = d.dmg * pl.dmgMul;
      const hx = f.x + f.face * 30 * f.scale, hy = f.y + 58 * f.scale;
      switch (a.type) {
        case 'melee':
          f.vx = f.face * 170;
          this.melee(f, { reach: d.reach, kx: a.kx, ky: a.ky, launch: a.launch, heavy: a.heavy }, dmg);
          sfx.play('whoosh');
          if (a.heavy) { this.dust(f.x + f.face * 50, 5); this.shake = Math.max(this.shake, 5); }
          break;
        case 'throw':
          this.shot({ team: 1, owner: f, kind: 'ekunai', x: hx, y: hy, vx: f.face * 540, r: 8, dmg, kx: 120, ky: 0, life: 1.6, el: 'shadow' });
          sfx.play('whoosh');
          break;
        case 'cast':
          this.shot({ team: 1, owner: f, kind: 'efire', x: hx, y: hy, vx: f.face * 400, r: 15, dmg, kx: 200, ky: 120, burn: 1.5, life: 2.4, el: 'fire' });
          sfx.play('fire');
          break;
        case 'fan':
          for (let i = -1; i <= 1; i++) this.shot({ team: 1, owner: f, kind: 'ekunai', x: hx, y: hy, vx: f.face * 560 * Math.cos(i * 0.2), vy: 560 * Math.sin(i * 0.2) + 40, r: 8, dmg: dmg * 0.7, kx: 120, ky: 0, life: 1.6, el: 'shadow' });
          sfx.play('whoosh');
          break;
        case 'quake':
          for (const s of [-1, 1]) this.shot({ team: 1, owner: f, kind: 'shock', x: f.x + s * 30, y: 0, vx: s * 440, r: 30, hug: true, dmg: dmg * 0.7, kx: 220, ky: 420, life: 0.75, pierce: 99, el: 'earth', launch: true });
          this.rocks(f.x + f.face * 40, 8);
          this.shake = Math.max(this.shake, 10);
          sfx.play('earth');
          break;
        case 'dash':
          f.ai.cd = d.cd * pl.aggro * rnd(0.8, 1.3);
          this.startDash(f, { speed: 760, dur: 0.3, dmg: dmg * 1.25, kx: 320, ky: 200, once: false, pose: 'slash', fx: 'slash', inv: false, stun: 0 });
          sfx.play('whoosh');
          return;
      }
    }
    if (f.st >= f.dur) {
      f.ai.cd = d.cd * pl.aggro * rnd(0.75, 1.35) * (f.enrage ? 0.7 : 1);
      this.set(f, 'idle');
    }
  }

  private stepClone(f: Fighter, dt: number) {
    f.life -= dt;
    if (f.life <= 0) {
      this.smoke(f.x, f.y + 45, 9);
      sfx.play('poof');
      f.gone = true;
      return;
    }
    if (f.state === 'attack') {
      const a = f.na;
      if (a && !f.atkHit && f.st >= a.at) {
        f.atkHit = true;
        this.melee(f, { reach: 56, kx: 120, ky: 0 }, 5 * this.power());
      }
      if (f.st >= f.dur) {
        this.set(f, 'idle');
        f.ai.cd = 0.22;
      }
      return;
    }
    if (f.state !== 'idle' && f.state !== 'run' && f.state !== 'air') return;
    f.ai.cd -= dt;
    const tg = this.nearest(f, 1), p = this.player;
    let want = 0;
    if (tg) {
      const dx = tg.x - f.x, adx = Math.abs(dx);
      f.face = dx >= 0 ? 1 : -1;
      if (adx < 52 && f.ai.cd <= 0 && f.onGround) {
        this.set(f, 'attack', 0.3);
        f.na = { type: 'melee', dur: 0.3, at: 0.1, pose: Math.random() < 0.5 ? 'jab' : 'cross', wind: 'jabW', kx: 120, ky: 0 };
        f.atkHit = false;
        f.vx = f.face * 120;
        return;
      }
      want = adx > 44 ? f.face : 0;
    } else if (Math.abs(p.x - f.x) > 110) {
      want = p.x > f.x ? 1 : -1;
      f.face = want as 1 | -1;
    }
    f.vx = approach(f.vx, want * 250, 2200 * dt);
    if (f.onGround) f.state = want ? 'run' : 'idle';
  }

  // ------------------------------------------------------------------ combat

  private melee(src: Fighter, a: { reach: number; kx: number; ky: number; launch?: boolean; stop?: number; heavy?: boolean }, dmg: number): Fighter | null {
    const reach = a.reach * src.scale;
    const x0 = Math.min(src.x, src.x + src.face * reach) - 8, x1 = Math.max(src.x, src.x + src.face * reach) + 8;
    let first: Fighter | null = null;
    for (const t of this.fighters) {
      if (t.team === src.team || t.dead || t.state === 'spawn') continue;
      const w = 15 * t.scale;
      if (t.x + w < x0 || t.x - w > x1) continue;
      if (t.y > src.y + 96 * src.scale || t.y + 92 * t.scale < src.y - 26) continue;
      const ok = this.damage(t, src, dmg, src.face * a.kx, a.ky, { launch: a.launch, stop: a.stop, heavy: a.heavy, melee: true });
      if (ok && !first) first = t;
    }
    return first;
  }

  private blast(team: 0 | 1, x: number, y: number, r: number, dmg: number, kx: number, ky: number, o: HitOpts = {}) {
    for (const t of this.fighters) {
      if (t.team === team || t.dead) continue;
      const dx = t.x - x, dy = t.y + 45 * t.scale - y;
      if (dx * dx + dy * dy > (r + 14) * (r + 14)) continue;
      const ok = this.damage(t, team === 0 ? this.player : null, dmg, (dx >= 0 ? 1 : -1) * Math.max(1, kx), ky, o);
      if (ok && o.burn) t.burn = Math.max(t.burn, o.burn);
    }
  }

  damage(t: Fighter, src: Fighter | null, dmg: number, kx: number, ky: number, o: HitOpts = {}): boolean {
    if (t.dead || t.invuln > 0 || t.state === 'spawn') return false;
    const p = this.player, isP = t === p;
    const dir = kx > 0 ? 1 : kx < 0 ? -1 : src ? (t.x >= src.x ? 1 : -1) : 1;
    const cx = t.x, cy = t.y + 55 * t.scale;

    // ---- guard
    if (t.state === 'block' && !o.unblock && t.face === -dir) {
      const perfect = isP && t.blockT < 0.2;
      const chip = isP ? (perfect ? 0 : dmg * this.char.block.chip) : dmg * 0.15;
      t.hp = Math.max(1, t.hp - chip);
      t.vx = dir * (perfect ? 30 : 150);
      this.spark(cx - dir * 14 * t.scale, cy, perfect ? '#ffffff' : '#bcd7ff', perfect ? 14 : 6);
      sfx.play(perfect ? 'parry' : 'block');
      if (isP) {
        this.chakra = Math.min(100, this.chakra + (perfect ? 14 : 3));
        const perk = this.char.block.perk;
        const foe = src && src.team === 1 && o.melee && !src.dead ? src : null;
        if (perfect) {
          this.text(cx, t.y + 124, 'PERFECT!', '#fff3a8', 20, 0.9);
          this.ring(cx - dir * 14, cy, 46, '#ffffff', 0.25);
          this.addScore(50);
          this.hitstop = 0.08;
          if (foe) {
            this.set(foe, 'stun', 0.95);
            foe.vx = -dir * 60;
          }
          if (perk === 'swap' && foe) {
            this.parts.push({ k: 'log', x: p.x, y: p.y + 40, vx: -dir * 40, vy: 160, g: 900, life: 0.8, max: 0.8, size: 1, color: '#8a5a33', rot: 0.2, vr: 5 * dir });
            this.smoke(p.x, p.y + 45, 10);
            p.x = clamp(foe.x - foe.face * 52, 30, ARENA_W - 30);
            p.face = foe.x >= p.x ? 1 : -1;
            p.invuln = Math.max(p.invuln, 0.5);
            this.smoke(p.x, p.y + 45, 6);
            sfx.play('poof');
          }
          if (perk === 'stone') {
            p.hp = Math.min(p.maxHp, p.hp + 5);
            this.text(cx, t.y + 104, '+5', '#8dffb0', 15);
            if (foe) foe.vx = -dir * 520;
          }
        }
        if (perk === 'static' && foe) {
          this.arc(cx, cy, foe.x, foe.y + 55 * foe.scale, '#bfe9ff', 3, 0.22);
          this.raw(foe, 5 * this.power());
          if (!foe.dead && foe.state !== 'stun') this.set(foe, 'stun', 0.5);
          sfx.play('bolt');
        }
      }
      return false;
    }

    // ---- stone armor soaks damage
    if (isP && this.buff.shield > 0) {
      const ab = Math.min(this.buff.shield, dmg);
      this.buff.shield -= ab;
      dmg -= ab;
      this.spark(cx, cy, '#ffe2a6', 6);
      if (this.buff.shield <= 0) this.rocks(cx, 6);
      if (dmg <= 0.5) {
        sfx.play('block');
        t.flash = 0.6;
        return false;
      }
    }
    if (isP && this.buff.gate > 0) dmg *= 0.75;
    dmg = Math.max(1, Math.round(dmg));
    t.hp -= dmg;
    t.flash = 1;

    // ---- feedback
    const col = (o.el && EL_COLOR[o.el]) || '#ffffff';
    this.parts.push({ k: 'hit', x: cx - dir * 6, y: cy + rnd(-12, 12), vx: 0, vy: 0, g: 0, life: 0.16, max: 0.16, size: o.heavy ? 34 : 22, color: col, rot: Math.random() * 6, vr: 0 });
    this.spark(cx, cy, col, o.heavy ? 9 : 5, dir);
    this.text(cx + rnd(-10, 10), t.y + 100 * t.scale, String(dmg), isP ? '#ff7a7a' : o.heavy ? '#ffd93b' : '#ffffff', o.heavy ? 20 : 15);
    sfx.play(isP ? 'hurt' : o.heavy ? 'heavy' : 'punch');
    this.hitstop = Math.max(this.hitstop, o.stop ?? (o.heavy ? 0.055 : 0.03));
    this.shake = Math.max(this.shake, o.heavy ? 8 : 3.5);
    if (isP) {
      this.lv.hurt += dmg;
      this.combo = 0;
      this.chain = [];
      this.pending = null;
      this.shake = Math.max(this.shake, 8);
      this.flash = Math.max(this.flash, 0.12);
    } else if (t.team === 1 && src && src.team === 0) {
      this.combo++;
      this.comboT = 2.6;
      if (this.combo > this.lv.maxCombo) this.lv.maxCombo = this.combo;
      this.addScore(Math.round(dmg * 2 * this.mul()));
    }
    if (t.hp <= 0) {
      this.kill(t, dir, ky);
      return true;
    }

    // ---- reaction
    if (t.armor && !o.unblock) return true;
    if (t.kind === 'boss' && !o.heavy && !o.unblock && !o.launch && Math.random() < 0.5) return true;
    if (t.state === 'bound' && !o.launch) return true;
    if (o.launch || ky > 300 || !t.onGround) {
      this.set(t, 'launch');
      t.vx = kx * (t.kind === 'boss' || t.kind === 'brute' ? 0.6 : 1);
      t.vy = Math.max(ky, 280) * (t.kind === 'boss' ? 0.75 : 1);
      t.y = Math.max(t.y, 1);
      t.onGround = false;
    } else if (o.stun) {
      this.set(t, 'stun', o.stun * (t.kind === 'boss' ? 0.5 : 1));
      t.vx = kx;
    } else {
      this.set(t, 'hurt', isP ? 0.28 : 0.34);
      t.vx = kx;
    }
    return true;
  }

  private kill(t: Fighter, dir: number, ky: number) {
    t.hp = 0;
    t.dead = true;
    this.set(t, 'dead');
    t.vx = dir * rnd(260, 420);
    t.vy = Math.max(ky, 400);
    t.y = Math.max(t.y, 1);
    t.onGround = false;
    if (t === this.player) {
      this.phase = 'over';
      this.phaseT = 0;
      this.slowmo = 1.2;
      this.chain = [];
      this.storm = 0;
      this.saveBest();
      sfx.play('over');
      this.syncHud(0, true);
    } else if (t.team === 1 && t.def) {
      this.kos++;
      const pts = Math.round(t.def.score * (1 + 0.1 * (this.level - 1)));
      this.addScore(pts);
      this.text(t.x, t.y + 122 * t.scale, '+' + pts, '#ffe27a', 18, 1);
      sfx.play('ko');
      this.hitstop = Math.max(this.hitstop, t.kind === 'boss' ? 0.25 : 0.09);
      const r = Math.random();
      if (t.kind === 'boss' || r < 0.17) this.pickups.push({ x: t.x, y: t.y + 60, vy: 300, kind: 'heal', t: 0 });
      else if (r < 0.34) this.pickups.push({ x: t.x, y: t.y + 60, vy: 300, kind: 'chakra', t: 0 });
      let alive = 0;
      for (const f of this.fighters) if (f.team === 1 && !f.dead) alive++;
      if (alive === 0 && !this.queue.length) this.slowmo = 0.9;
    }
  }

  // ------------------------------------------------------------------ projectiles / zones

  private impact(q: Proj) {
    const y = Math.max(0, q.y);
    if (q.boom > 0) {
      const big = q.boom > 100;
      this.blast(q.team, q.x, y, q.boom, q.boomDmg || q.dmg * 0.5, big ? 480 : 200, big ? 620 : 240, { launch: big, el: q.el, unblock: big, heavy: big, burn: q.burn });
      this.ring(q.x, y, q.boom, '#ffd27a', big ? 0.5 : 0.3);
      this.flame(q.x, y + 10, big ? 30 : 8, '#ff8a2b', big ? 520 : 220);
      if (big) {
        this.ring(q.x, y, q.boom * 0.6, '#ffffff', 0.35);
        this.rocks(q.x, 18);
        this.shake = 24;
        this.flash = 0.6;
        this.hitstop = 0.1;
        sfx.play('boom');
      } else sfx.play('fire');
    } else if (q.kind === 'rock') {
      this.rocks(q.x, 7);
      sfx.play('earth');
    } else this.spark(q.x, y, EL_COLOR[q.el] || '#fff', 5);
  }

  private stepProjs(dt: number) {
    const p = this.player;
    for (const q of this.projs) {
      if (q.delay > 0) {
        q.delay -= dt;
        continue;
      }
      q.t += dt;
      q.life -= dt;
      q.vy -= q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.hug) q.y = 0;
      if (q.wave) q.y = 64 + Math.sin(q.t * 8) * 26;
      if (q.ret && !q.back && q.t >= q.ret) {
        q.back = true;
        q.vx = -q.vx;
        q.hit.clear();
      }
      if (q.back && q.home) {
        q.vx = (p.x > q.x ? 1 : -1) * Math.abs(q.vx);
        q.y += (p.y + 55 - q.y) * Math.min(1, dt * 6);
        if (Math.abs(p.x - q.x) < 36) q.life = 0;
      }
      // trails
      const k = q.kind;
      if ((k === 'fire' || k === 'efire' || k === 'meteor') && Math.random() < dt * (k === 'meteor' ? 90 : 40)) this.flame(q.x + rnd(-q.r, q.r) * 0.5, q.y + rnd(-q.r, q.r) * 0.5, 1, k === 'efire' ? '#ff5a8a' : '#ff8a2b', 60);
      else if ((k === 'flamewave') && Math.random() < dt * 60) this.flame(q.x + rnd(-30, 30), rnd(0, 70), 1, '#ff8a2b', 120);
      else if ((k === 'water' || k === 'tidal' || k === 'dragon' || k === 'bubble') && Math.random() < dt * (k === 'water' || k === 'bubble' ? 30 : 70)) this.parts.push({ k: 'dot', x: q.x + rnd(-q.r, q.r), y: q.y + rnd(0, q.r * 1.4), vx: -q.vx * 0.1 + rnd(-40, 40), vy: rnd(40, 200), g: 900, life: 0.5, max: 0.5, size: rnd(1.5, 3.5), color: '#a8e6ff', rot: 0, vr: 0 });
      else if ((k === 'shock' || k === 'rock') && Math.random() < dt * 40) this.rocks(q.x, 1);
      else if (k === 'spark' && Math.random() < dt * 60) this.arc(q.x, q.y, q.x - Math.sign(q.vx) * 46, q.y + rnd(-12, 12), '#fff27a', 2, 0.1);

      if (q.ground && q.y - q.r * 0.5 <= 0) {
        this.impact(q);
        q.life = -1;
        continue;
      }
      if (q.sweep) for (const e of this.projs) if (e.team !== q.team && Math.abs(e.x - q.x) < q.r + 12 && e.y < 150) e.life = 0;
      if (q.team === 1) {
        for (const z of this.zones) {
          if (z.wall && z.t >= z.delay && z.t < z.delay + z.life && Math.abs(q.x - z.x) < z.w / 2 + q.r && q.y < z.h) {
            q.life = -1;
            this.spark(q.x, q.y, '#ffe2a6', 5);
          }
        }
      }
      if (!q.noHit && q.life > 0) {
        for (const t of this.fighters) {
          if (t.team === q.team || t.dead || t.state === 'spawn' || t.invuln > 0) continue;
          const last = q.hit.get(t.id);
          if (last !== undefined && (!q.rehit || q.t - last < q.rehit)) continue;
          const w = 15 * t.scale, h = 92 * t.scale;
          const cx = clamp(q.x, t.x - w, t.x + w), cy = clamp(q.y, t.y, t.y + h);
          if ((q.x - cx) * (q.x - cx) + (q.y - cy) * (q.y - cy) > q.r * q.r) continue;
          q.hit.set(t.id, q.t);
          const dir = q.vx >= 0 ? 1 : -1;
          const ok = this.damage(t, q.owner, q.dmg, dir * q.kx, q.ky, { launch: q.launch, unblock: q.unblock, stun: q.stun, el: q.el, heavy: q.r > 30 });
          if (ok) {
            if (q.burn) t.burn = Math.max(t.burn, q.burn);
            if (q.slow) t.slow = Math.max(t.slow, q.slow);
            if (q.bind && !t.dead) this.bindF(t, q.bind, 'water');
          }
          if (q.boom) {
            this.impact(q);
            q.life = -1;
            break;
          }
          if (--q.pierce < 0) {
            q.life = -1;
            if (!ok) this.spark(q.x, q.y, '#ffffff', 3);
            break;
          }
        }
      }
      if (q.x < -90 || q.x > ARENA_W + 90 || q.y > 1000) q.life = -1;
    }
    let n = 0;
    for (const q of this.projs) if (q.life > 0) this.projs[n++] = q;
    this.projs.length = n;
  }

  private zoneFire(z: Zone) {
    switch (z.kind) {
      case 'pillar':
        this.flame(z.x, 20, 14, '#ff8a2b', 420);
        this.shake = Math.max(this.shake, 8);
        sfx.play('fire');
        break;
      case 'spikes':
        this.rocks(z.x, 5);
        this.shake = Math.max(this.shake, 6);
        sfx.play('earth');
        break;
      case 'wall':
        this.rocks(z.x, 10);
        this.shake = Math.max(this.shake, 8);
        sfx.play('earth');
        break;
      case 'bolt':
        this.flash = Math.max(this.flash, 0.22);
        this.shake = Math.max(this.shake, 7);
        this.spark(z.x, 6, '#fff27a', 9);
        this.ring(z.x, 4, 50, '#fff27a', 0.2);
        sfx.play('bolt');
        break;
      case 'quake':
        this.shake = 26;
        this.flash = 0.4;
        this.hitstop = 0.08;
        for (let i = 0; i < 12; i++) this.rocks(clamp(z.x + rnd(-520, 520), 0, ARENA_W), 3);
        sfx.play('boom');
        break;
      case 'log':
        this.flame(z.x, 30, 16, '#ff8a2b', 380);
        this.ring(z.x, 30, 125, '#ffd27a', 0.3);
        this.shake = Math.max(this.shake, 12);
        sfx.play('boom');
        break;
    }
  }

  private stepZones(dt: number) {
    for (const z of this.zones) {
      z.t += dt;
      if (z.t < z.delay) continue;
      if (!z.fired) {
        z.fired = true;
        this.zoneFire(z);
      }
      z.x += z.vx * dt;
      if (z.kind === 'twister' && Math.random() < dt * 30) this.parts.push({ k: 'spark', x: z.x + rnd(-50, 50), y: rnd(0, 240), vx: rnd(-200, 200), vy: rnd(100, 300), g: 0, life: 0.35, max: 0.35, size: 2, color: '#d6ffec', rot: 0, vr: 0 });
      if (z.dmg <= 0 || z.t - z.delay > z.life) continue;
      for (const t of this.fighters) {
        if (t.team === z.team || t.dead || t.state === 'spawn') continue;
        if (Math.abs(t.x - z.x) > z.w / 2 + 14 * t.scale || t.y > z.h) continue;
        const last = z.hit.get(t.id);
        if (last !== undefined && (!z.tick || z.t - last < z.tick)) continue;
        z.hit.set(t.id, z.t);
        const side = t.x >= z.x ? 1 : -1;
        let kx = z.kx || side * 60;
        if (z.pull) kx = clamp((z.x - t.x) * 5, -300, 300) || side;
        if (z.radial) kx = side * 300;
        const ok = this.damage(t, z.team === 0 ? this.player : null, z.dmg, kx, z.ky, { launch: z.launch, unblock: z.unblock, stun: z.stun, el: z.el, heavy: z.kind !== 'twister' });
        if (ok && z.burn) t.burn = Math.max(t.burn, z.burn);
      }
    }
    let n = 0;
    for (const z of this.zones) if (z.t < z.delay + z.life + 0.4) this.zones[n++] = z;
    this.zones.length = n;
  }

  private stepMisc(dt: number) {
    const p = this.player;
    // raijin storm
    if (this.storm > 0) {
      this.storm -= dt;
      this.stormT -= dt;
      if (this.stormT <= 0) {
        this.stormT = 0.16;
        const foes = this.foes();
        const x = foes.length && Math.random() < 0.72 ? foes[Math.floor(Math.random() * foes.length)].x + rnd(-20, 20) : p.x + rnd(-440, 440);
        this.zone({ kind: 'bolt', x: clamp(x, 10, ARENA_W - 10), w: 86, h: 720, delay: 0.12, life: 0.15, dmg: this.stormPw, stun: 0.4, unblock: true, el: 'bolt' });
      }
    }
    // arcs
    let n = 0;
    for (const a of this.arcs) {
      a.life -= dt;
      if (a.life > 0) this.arcs[n++] = a;
    }
    this.arcs.length = n;
    // pickups
    n = 0;
    for (const k of this.pickups) {
      k.t += dt;
      if (k.y > 0 || k.vy > 0) {
        k.vy -= GRAV * 0.6 * dt;
        k.y = Math.max(0, k.y + k.vy * dt);
        if (k.y === 0) k.vy = 0;
      }
      let keep = k.t < 14;
      if (!p.dead && Math.abs(p.x - k.x) < 36 && p.y < 70 && k.t > 0.3) {
        keep = false;
        if (k.kind === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + 20);
          this.text(k.x, 90, '+20 HP', '#8dffb0', 17, 1);
        } else {
          this.chakra = Math.min(100, this.chakra + 35);
          this.text(k.x, 90, '+35 CHAKRA', '#8fd0ff', 17, 1);
        }
        this.ring(k.x, 20, 40, k.kind === 'heal' ? '#8dffb0' : '#8fd0ff', 0.3);
        sfx.play('pickup');
      }
      if (keep) this.pickups[n++] = k;
    }
    this.pickups.length = n;
  }

  private stepParts(dt: number) {
    let n = 0;
    for (const q of this.parts) {
      q.life -= dt;
      if (q.life <= 0) continue;
      q.vy -= q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += q.vr * dt;
      if (q.k === 'shard' && q.y < 0) {
        q.y = 0;
        q.vy = -q.vy * 0.35;
        q.vx *= 0.6;
      }
      if (q.k === 'smoke' || q.k === 'flame') {
        q.vx *= Math.exp(-3 * dt);
        q.vy *= Math.exp(-2 * dt);
      }
      this.parts[n++] = q;
    }
    this.parts.length = n;
  }

  // ------------------------------------------------------------------ particle helpers

  private room() {
    return this.parts.length < 460;
  }

  text(x: number, y: number, text: string, color: string, size: number, life = 0.75) {
    this.parts.push({ k: 'text', x, y, vx: 0, vy: 58, g: 0, life, max: life, size, color, rot: 0, vr: 0, text });
  }

  private spark(x: number, y: number, color: string, n: number, dir = 0) {
    for (let i = 0; i < n && this.room(); i++) {
      const a = Math.random() * Math.PI * 2, v = rnd(120, 420);
      this.parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v + dir * 160, vy: Math.sin(a) * v + 60, g: 700, life: rnd(0.15, 0.35), max: 0.35, size: rnd(1.5, 3), color, rot: 0, vr: 0 });
    }
  }

  private smoke(x: number, y: number, n: number) {
    for (let i = 0; i < n && this.room(); i++) {
      const a = Math.random() * Math.PI * 2, v = rnd(30, 190);
      this.parts.push({ k: 'smoke', x: x + rnd(-8, 8), y: y + rnd(-20, 20), vx: Math.cos(a) * v, vy: Math.sin(a) * v + 40, g: -60, life: rnd(0.35, 0.7), max: 0.7, size: rnd(12, 26), color: '#eef1f6', rot: 0, vr: 0 });
    }
  }

  private dust(x: number, n: number) {
    for (let i = 0; i < n && this.room(); i++) {
      this.parts.push({ k: 'smoke', x: x + rnd(-10, 10), y: rnd(0, 6), vx: rnd(-90, 90), vy: rnd(10, 60), g: -30, life: rnd(0.25, 0.45), max: 0.45, size: rnd(5, 11), color: '#e9dcc4', rot: 0, vr: 0 });
    }
  }

  private flame(x: number, y: number, n: number, color: string, v = 90) {
    for (let i = 0; i < n && this.room(); i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(0.2, 1) * v;
      this.parts.push({ k: 'flame', x: x + rnd(-6, 6), y, vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s + 50, g: -260, life: rnd(0.3, 0.6), max: 0.6, size: rnd(6, 13), color, rot: 0, vr: 0 });
    }
  }

  private rocks(x: number, n: number) {
    for (let i = 0; i < n && this.room(); i++) {
      this.parts.push({ k: 'shard', x: x + rnd(-24, 24), y: rnd(2, 14), vx: rnd(-200, 200), vy: rnd(200, 560), g: 1500, life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 8), color: Math.random() < 0.5 ? '#b08a56' : '#7a5f3c', rot: Math.random() * 6, vr: rnd(-9, 9) });
    }
  }

  private ring(x: number, y: number, r: number, color: string, life: number) {
    this.parts.push({ k: 'ring', x, y, vx: 0, vy: 0, g: 0, life, max: life, size: r, color, rot: 0, vr: 0 });
  }

  private arc(x0: number, y0: number, x1: number, y1: number, color: string, w: number, life: number) {
    if (this.arcs.length < 60) this.arcs.push({ x0, y0, x1, y1, life, max: life, color, w, seed: Math.random() * 1000 });
  }

  // ------------------------------------------------------------------ HUD

  syncHud(rdt: number, force = false) {
    this.hudT -= rdt;
    if (!force && this.hudT > 0) return;
    this.hudT = 0.07;
    const p = this.player, b = this.buff;
    let boss: Fighter | null = null, left = this.queue.length;
    for (const f of this.fighters) {
      if (f.team === 1 && !f.dead) {
        left++;
        if (f.kind === 'boss') boss = f;
      }
    }
    const buffs: { id: string; t: number }[] = [];
    if (b.gate > 0) buffs.push({ id: 'gate', t: Math.ceil(b.gate) });
    if (b.tailwind > 0) buffs.push({ id: 'tailwind', t: Math.ceil(b.tailwind) });
    if (b.static > 0) buffs.push({ id: 'static', t: Math.ceil(b.static) });
    if (b.regen > 0) buffs.push({ id: 'regen', t: Math.ceil(b.regen) });
    if (b.shield > 0) buffs.push({ id: 'shield', t: Math.ceil(b.shield) });
    const h: Hud = {
      phase: this.phase, level: this.level, title: this.plan.title, boss: this.plan.boss, bossTitle: this.plan.bossName,
      total: this.plan.queue.length, threat: Math.round(this.plan.hpMul * 100), newFoe: this.plan.intro ? ENEMIES[this.plan.intro].name : '',
      score: this.score, best: this.best.score, bestLevel: this.best.level,
      hp: Math.max(0, Math.ceil(p.hp)), maxHp: p.maxHp, chakra: Math.floor(this.chakra), shield: Math.ceil(b.shield),
      combo: this.combo, mul: Math.round(this.mul() * 10) / 10, left,
      setIdx: this.setIdx, chain: this.chain,
      specialCd: Math.ceil((this.specialCd / this.char.special.cd) * 20) / 20, canSpecial: this.chakra >= this.char.special.cost, ultCd: Math.ceil(this.ultCd),
      buffs, bossHp: boss ? Math.max(0, boss.hp / boss.maxHp) : -1, bossName: boss ? this.plan.bossName : '',
      used: this.used.size, kos: this.kos, clear: this.clear, paused: this.paused,
    };
    const key = JSON.stringify(h);
    if (key === this.hudKey) return;
    this.hudKey = key;
    this.onHud({ ...h, chain: this.chain.slice() });
  }
}
