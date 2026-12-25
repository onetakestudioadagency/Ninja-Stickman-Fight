// ---------------------------------------------------------------------------
// Static game data: hand signs, the six sign sets (32 jutsu), characters,
// enemies, stage themes and the level generator.
// ---------------------------------------------------------------------------

export interface SignDef {
  id: number;
  name: string;
  key: string;
  path: string; // 24x24 stroke glyph
}

export const SIGNS: SignDef[] = [
  { id: 0, name: 'Tiger', key: '1', path: 'M8.5 4 Q5 12 6.5 20 M13.5 4 Q10 12 11.5 20 M18.5 4 Q15 12 16.5 20' },
  { id: 1, name: 'Dragon', key: '2', path: 'M11 14 A2 2 0 0 1 11 10 A4 4 0 0 1 11 18 A6 6 0 0 1 11 6 A8 8 0 0 1 19 14' },
  { id: 2, name: 'Bird', key: '3', path: 'M3 12 Q8 4 12 11 Q16 4 21 12 M8 19 Q10 15.5 12 18.5 Q14 15.5 16 19' },
  { id: 3, name: 'Boar', key: '4', path: 'M7 20 Q4.5 11 10 4.5 M17 20 Q19.5 11 14 4.5 M9.5 15.5 H14.5' },
  { id: 4, name: 'Ox', key: '5', path: 'M4 4.5 Q4.5 13 12 13 Q19.5 13 20 4.5 M9.6 17.8 a2.4 2.4 0 1 0 4.8 0 a2.4 2.4 0 1 0 -4.8 0' },
  { id: 5, name: 'Snake', key: '6', path: 'M17.5 5.5 Q7 4 7 9.5 Q7 13 12 13 Q17 13 17 16.5 Q17 21 6.5 19.5' },
];

export interface SetDef {
  id: string;
  name: string;
  style: string;
  color: string;
  light: string;
  dark: string;
  icon: string;
  iconStroke?: boolean;
  blurb: string;
}

export const SETS: SetDef[] = [
  {
    id: 'fire', name: 'Fire', style: 'Fire Style', color: '#ff6a2b', light: '#ffc65c', dark: '#7a1d0a',
    icon: 'M12 2c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-6 1.5 1 2 2.5 2 2.5S12.5 6 12 2z',
    blurb: 'Burning shots, eruptions and a meteor.',
  },
  {
    id: 'water', name: 'Water', style: 'Water Style', color: '#2ea7ff', light: '#a8e6ff', dark: '#0b3a6e',
    icon: 'M12 2.5c3.5 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-11z',
    blurb: 'Push enemies back, trap them, heal.',
  },
  {
    id: 'wind', name: 'Wind', style: 'Wind Style', color: '#45dba0', light: '#d6ffec', dark: '#0e5a40',
    icon: 'M3 9h10a3 3 0 1 0-3-3M3 15h14a3 3 0 1 1-3 3M3 12h6', iconStroke: true,
    blurb: 'Fast, piercing blades and speed.',
  },
  {
    id: 'earth', name: 'Earth', style: 'Earth Style', color: '#dc9c3a', light: '#ffe2a6', dark: '#5e3a10',
    icon: 'M2 20 9 7l4 6 3-4 6 11z',
    blurb: 'Armor, walls and ground breakers.',
  },
  {
    id: 'bolt', name: 'Lightning', style: 'Lightning Style', color: '#ffd93b', light: '#fffbd0', dark: '#6b5200',
    icon: 'M13 2 5 13.5h5.5L9 22l10-12.5h-6z',
    blurb: 'Instant strikes that stun and chain.',
  },
  {
    id: 'shadow', name: 'Shadow', style: 'Shadow Arts', color: '#a877ff', light: '#e6d7ff', dark: '#2d1466',
    icon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
    blurb: 'Clones, binds, tools and trickery.',
  },
];

export interface MoveDef {
  id: string;
  set: number;
  name: string;
  signs: number[]; // sign ids
  cost: number;
  desc: string;
}

// T=Tiger D=Dragon B=Bird R=Boar O=Ox S=Snake  (keys 1..6)
const T = 0, D = 1, B = 2, R = 3, O = 4, S = 5;

export const MOVES: MoveDef[] = [
  // ---- Set 1 · Fire (6)
  { id: 'ember', set: 0, name: 'Ember Shot', signs: [O, T], cost: 12, desc: 'A quick fireball that burns.' },
  { id: 'flurry', set: 0, name: 'Phoenix Flurry', signs: [B, T], cost: 18, desc: 'Three scattering fire seeds.' },
  { id: 'flamedash', set: 0, name: 'Flame Dash', signs: [S, O, T], cost: 26, desc: 'Blaze through enemies, untouchable.' },
  { id: 'flamewave', set: 0, name: 'Dragon Flame Wave', signs: [D, S, T], cost: 32, desc: 'A rolling wall of fire along the ground.' },
  { id: 'pillar', set: 0, name: 'Blaze Pillar', signs: [R, B, T], cost: 34, desc: 'Fire erupts under the nearest foes.' },
  { id: 'meteor', set: 0, name: 'Crimson Meteor', signs: [S, D, R, T], cost: 60, desc: 'Ultimate. A meteor levels the field.' },
  // ---- Set 2 · Water (5)
  { id: 'bullet', set: 1, name: 'Water Bullet', signs: [T, D], cost: 12, desc: 'Fast shot with a heavy push.' },
  { id: 'healrain', set: 1, name: 'Healing Rain', signs: [B, D], cost: 22, desc: 'Restores health over a few seconds.' },
  { id: 'tidal', set: 1, name: 'Tidal Wave', signs: [O, R, D], cost: 30, desc: 'Sweeps everyone away and slows them.' },
  { id: 'prison', set: 1, name: 'Water Prison', signs: [S, T, D], cost: 28, desc: 'A bubble that traps the first foe hit.' },
  { id: 'leviathan', set: 1, name: 'Leviathan Surge', signs: [O, S, B, D], cost: 60, desc: 'Ultimate. A water dragon charges twice.' },
  // ---- Set 3 · Wind (5)
  { id: 'gale', set: 2, name: 'Gale Slash', signs: [S, B], cost: 10, desc: 'A piercing crescent of wind.' },
  { id: 'tailwind', set: 2, name: 'Tailwind', signs: [T, B], cost: 20, desc: 'Move and strike faster for 8s.' },
  { id: 'vacuum', set: 2, name: 'Vacuum Burst', signs: [O, D, B], cost: 26, desc: 'Blasts everything around you away.' },
  { id: 'twister', set: 2, name: 'Twister', signs: [D, R, B], cost: 32, desc: 'A tornado that juggles foes.' },
  { id: 'stormshuriken', set: 2, name: 'Storm Shuriken', signs: [R, T, S, B], cost: 58, desc: 'Ultimate. A giant blade that returns.' },
  // ---- Set 4 · Earth (5)
  { id: 'rock', set: 3, name: 'Rock Shot', signs: [O, R], cost: 12, desc: 'A lobbed boulder that stuns.' },
  { id: 'armor', set: 3, name: 'Stone Armor', signs: [D, R], cost: 22, desc: 'A shield that soaks up 45 damage.' },
  { id: 'spikes', set: 3, name: 'Earth Spikes', signs: [T, S, R], cost: 28, desc: 'A line of spikes launches foes.' },
  { id: 'wall', set: 3, name: 'Mud Wall', signs: [B, O, R], cost: 24, desc: 'A wall blocks enemies and shots.' },
  { id: 'quake', set: 3, name: 'Quake Breaker', signs: [S, B, T, R], cost: 60, desc: 'Ultimate. Shatters all grounded foes.' },
  // ---- Set 5 · Lightning (6)
  { id: 'spark', set: 4, name: 'Spark Dart', signs: [T, O], cost: 10, desc: 'Near-instant bolt that staggers.' },
  { id: 'static', set: 4, name: 'Static Charge', signs: [S, O], cost: 20, desc: 'Punches hit harder and arc for 9s.' },
  { id: 'thunderstep', set: 4, name: 'Thunder Step', signs: [B, T, O], cost: 24, desc: 'Blink behind a foe and strike.' },
  { id: 'chain', set: 4, name: 'Chain Lightning', signs: [D, B, O], cost: 30, desc: 'Jumps between up to four foes.' },
  { id: 'thunderdrop', set: 4, name: 'Thunder Drop', signs: [R, S, O], cost: 32, desc: 'Sky bolts stun the three nearest.' },
  { id: 'raijin', set: 4, name: 'Raijin Storm', signs: [B, R, D, O], cost: 62, desc: 'Ultimate. A storm of bolts for 3s.' },
  // ---- Set 6 · Shadow (5)
  { id: 'kunai', set: 5, name: 'Kunai Fan', signs: [B, S], cost: 8, desc: 'Three thrown blades. Cheap poke.' },
  { id: 'vanish', set: 5, name: 'Smoke Vanish', signs: [R, S], cost: 14, desc: 'Escape and leave a tagged log behind.' },
  { id: 'clones', set: 5, name: 'Shadow Clones', signs: [T, D, S], cost: 34, desc: 'Two clones fight beside you.' },
  { id: 'bind', set: 5, name: 'Shadow Bind', signs: [O, B, S], cost: 28, desc: 'Freezes every grounded foe nearby.' },
  { id: 'gate', set: 5, name: 'Inner Gate', signs: [D, O, T, S], cost: 55, desc: 'Ultimate. 10s of raw power and speed.' },
];

export const MOVES_BY_SET: MoveDef[][] = SETS.map((_, i) => MOVES.filter((m) => m.set === i));

/** Which signs may follow the current chain inside a set, and which complete a move. */
export function nextSigns(setIdx: number, chain: number[]): { valid: boolean[]; done: (MoveDef | null)[] } {
  const valid = [false, false, false, false, false, false];
  const done: (MoveDef | null)[] = [null, null, null, null, null, null];
  for (const m of MOVES_BY_SET[setIdx]) {
    if (m.signs.length <= chain.length) continue;
    let ok = true;
    for (let i = 0; i < chain.length; i++) if (m.signs[i] !== chain[i]) { ok = false; break; }
    if (!ok) continue;
    const n = m.signs[chain.length];
    valid[n] = true;
    if (m.signs.length === chain.length + 1) done[n] = m;
  }
  return { valid, done };
}

// ---------------------------------------------------------------------------
// Looks + characters
// ---------------------------------------------------------------------------

export interface Look {
  body: string;
  dark: string;
  hair: 'spiky' | 'duck' | 'pony' | 'short' | 'bald' | 'hat' | 'hood' | 'horns' | 'top';
  hairColor: string;
  band: string | null;
  tails: number; // headband tail length, 0 = none
  eye: string;
  scarf?: string;
  cape?: string;
  mask?: string;
  weapon?: 'sword' | 'club';
}

export interface AtkDef {
  dur: number;
  at: number;
  reach: number;
  dmg: number;
  kx: number;
  ky: number;
  lunge: number;
  pose: string;
  wind?: string;
  launch?: boolean;
  stop?: number;
  quake?: boolean;
  heavy?: boolean;
}

export type CharId = 'hayate' | 'raizo' | 'akane';

export interface CharDef {
  id: CharId;
  name: string;
  title: string;
  quote: string;
  color: string;
  glow: string;
  look: Look;
  hp: number;
  speed: number;
  power: number;
  regen: number;
  jumps: number;
  stats: { power: number; speed: number; vitality: number; chakra: number };
  punch: { name: string; desc: string; hits: AtkDef[] };
  block: { name: string; desc: string; chip: number; perk: 'swap' | 'static' | 'stone' };
  special: { name: string; desc: string; cost: number; cd: number; kind: 'orb' | 'sparks' | 'breaker' };
  affinity: [number, number];
}

export const CHARS: CharDef[] = [
  {
    id: 'hayate', name: 'Hayate', title: 'The Gale Fist', quote: 'I never go back on my word!',
    color: '#ff8a1f', glow: '#ffd27a',
    look: { body: '#ff8a1f', dark: '#d9650c', hair: 'spiky', hairColor: '#ffd83d', band: '#2f6bff', tails: 30, eye: '#ffffff' },
    hp: 105, speed: 1.12, power: 1.0, regen: 1.45, jumps: 2,
    stats: { power: 3, speed: 5, vitality: 3, chakra: 5 },
    punch: {
      name: 'Gale Combo', desc: '4 lightning-fast hits. The last one launches.',
      hits: [
        { dur: 0.21, at: 0.07, reach: 54, dmg: 7, kx: 70, ky: 0, lunge: 150, pose: 'jab', wind: 'jabW' },
        { dur: 0.21, at: 0.07, reach: 56, dmg: 7, kx: 80, ky: 0, lunge: 150, pose: 'cross' },
        { dur: 0.25, at: 0.09, reach: 66, dmg: 9, kx: 130, ky: 0, lunge: 170, pose: 'kick', wind: 'kickW' },
        { dur: 0.38, at: 0.12, reach: 62, dmg: 14, kx: 170, ky: 580, lunge: 150, pose: 'upper', wind: 'upperW', launch: true, stop: 0.07, heavy: true },
      ],
    },
    block: { name: 'Log Swap', desc: 'Perfect block: vanish behind the attacker.', chip: 0.2, perk: 'swap' },
    special: { name: 'Spiral Gale Orb', desc: 'Dash with a swirling orb. Breaks guard, sends foes flying.', cost: 28, cd: 3.6, kind: 'orb' },
    affinity: [2, 5],
  },
  {
    id: 'raizo', name: 'Raizo', title: 'The Storm Blade', quote: 'Stay out of my way.',
    color: '#4f74ff', glow: '#9fd0ff',
    look: { body: '#4f74ff', dark: '#3350c9', hair: 'duck', hairColor: '#1b1d33', band: '#11132a', tails: 14, eye: '#ffffff', scarf: '#7c4dff' },
    hp: 90, speed: 1.0, power: 1.15, regen: 1.0, jumps: 2,
    stats: { power: 4, speed: 4, vitality: 2, chakra: 4 },
    punch: {
      name: 'Viper Strikes', desc: '3 precise hits ending in a long lunge.',
      hits: [
        { dur: 0.25, at: 0.08, reach: 58, dmg: 7, kx: 90, ky: 0, lunge: 160, pose: 'jab', wind: 'jabW' },
        { dur: 0.28, at: 0.1, reach: 70, dmg: 8, kx: 140, ky: 0, lunge: 170, pose: 'kick', wind: 'kickW' },
        { dur: 0.42, at: 0.14, reach: 80, dmg: 13, kx: 540, ky: 260, lunge: 420, pose: 'cross', wind: 'jabW', launch: true, stop: 0.08, heavy: true },
      ],
    },
    block: { name: 'Static Guard', desc: 'Anyone who strikes your guard gets shocked.', chip: 0.2, perk: 'static' },
    special: { name: 'Thousand Sparks', desc: 'A piercing lightning lunge. Hits and stuns all in its path.', cost: 30, cd: 5, kind: 'sparks' },
    affinity: [4, 0],
  },
  {
    id: 'akane', name: 'Akane', title: 'The Iron Blossom', quote: 'Shannaro! Out of my sight!',
    color: '#ff4f7b', glow: '#ffb3c8',
    look: { body: '#ff4f7b', dark: '#d42f5a', hair: 'pony', hairColor: '#ff9ec4', band: '#c81e3a', tails: 12, eye: '#ffffff' },
    hp: 125, speed: 0.92, power: 1.3, regen: 0.85, jumps: 2,
    stats: { power: 5, speed: 2, vitality: 5, chakra: 3 },
    punch: {
      name: 'Blossom Breaker', desc: '3 heavy blows. The slam cracks the ground.',
      hits: [
        { dur: 0.32, at: 0.12, reach: 58, dmg: 10, kx: 150, ky: 0, lunge: 150, pose: 'cross', wind: 'jabW' },
        { dur: 0.36, at: 0.14, reach: 60, dmg: 12, kx: 110, ky: 380, lunge: 120, pose: 'upper', wind: 'upperW', heavy: true },
        { dur: 0.55, at: 0.22, reach: 82, dmg: 20, kx: 420, ky: 520, lunge: 210, pose: 'slam', wind: 'slamW', launch: true, stop: 0.1, quake: true, heavy: true },
      ],
    },
    block: { name: 'Stone Skin', desc: 'Guard takes zero chip. Perfect block heals.', chip: 0, perk: 'stone' },
    special: { name: 'Mountain Breaker', desc: 'Leap and slam. Shockwaves tear out both ways.', cost: 30, cd: 5.5, kind: 'breaker' },
    affinity: [3, 1],
  },
];

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

export type EnemyKind = 'grunt' | 'thrower' | 'blade' | 'brute' | 'mystic' | 'boss';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  dmg: number;
  reach: number;
  cd: number;
  score: number;
  scale: number;
  range: number; // preferred distance for ranged kinds, 0 = melee
  blocks: number; // 0..1 willingness to guard
  armor?: boolean;
  look: Look;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  grunt: {
    kind: 'grunt', name: 'Rogue Genin', hp: 34, speed: 105, dmg: 7, reach: 52, cd: 1.7, score: 100, scale: 1, range: 0, blocks: 0.5,
    look: { body: '#8d93a8', dark: '#6b7187', hair: 'short', hairColor: '#3a3d4d', band: '#59304a', tails: 0, eye: '#ff4343', mask: '#3a3d4d' },
  },
  thrower: {
    kind: 'thrower', name: 'Kunai Scout', hp: 26, speed: 125, dmg: 6, reach: 50, cd: 2.3, score: 150, scale: 0.94, range: 330, blocks: 0,
    look: { body: '#b58ad6', dark: '#8d63b3', hair: 'hood', hairColor: '#4b2a6b', band: null, tails: 0, eye: '#fff36b' },
  },
  blade: {
    kind: 'blade', name: 'Ronin Blade', hp: 48, speed: 150, dmg: 10, reach: 84, cd: 1.9, score: 220, scale: 1.05, range: 0, blocks: 1,
    look: { body: '#6fb7a8', dark: '#4c9485', hair: 'hat', hairColor: '#e2c377', band: null, tails: 0, eye: '#ff4343', weapon: 'sword', scarf: '#2c4a52' },
  },
  brute: {
    kind: 'brute', name: 'Iron Brute', hp: 115, speed: 78, dmg: 17, reach: 76, cd: 2.6, score: 350, scale: 1.38, range: 0, blocks: 0, armor: true,
    look: { body: '#c9795a', dark: '#a35a3f', hair: 'top', hairColor: '#2b1d1a', band: '#2b1d1a', tails: 0, eye: '#ffe14a', weapon: 'club' },
  },
  mystic: {
    kind: 'mystic', name: 'Ash Mystic', hp: 42, speed: 105, dmg: 10, reach: 50, cd: 2.8, score: 300, scale: 1, range: 380, blocks: 0,
    look: { body: '#e8674f', dark: '#bd4a36', hair: 'hood', hairColor: '#3b1414', band: null, tails: 0, eye: '#ffd24a', cape: '#3b1414' },
  },
  boss: {
    kind: 'boss', name: 'Rogue Jonin', hp: 330, speed: 135, dmg: 14, reach: 82, cd: 1.5, score: 1500, scale: 1.5, range: 0, blocks: 1, armor: false,
    look: { body: '#3b3350', dark: '#292339', hair: 'horns', hairColor: '#e9e2d0', band: null, tails: 0, eye: '#ff2d4a', cape: '#8f1226', weapon: 'sword', mask: '#e9e2d0' },
  },
};

export const BOSS_NAMES = ['Goro the Ash Fang', 'Mizuchi of the Mist', 'Raimei the Thunder Oni', 'Kurokage, Lord of Shadows'];

// ---------------------------------------------------------------------------
// Stage themes
// ---------------------------------------------------------------------------

export interface Theme {
  name: string;
  sky: string[];
  orb: string;
  orbGlow: string;
  orbX: number;
  orbY: number;
  orbR: number;
  far: string;
  far2: string;
  mid: string;
  lit: string | null;
  ground: string;
  ground2: string;
  edge: string;
  deco: string;
  haze: string;
  ambient: 'petal' | 'leaf' | 'firefly' | 'rain' | 'ember';
  ambientColor: string;
  kinds: string[];
}

export const THEMES: Theme[] = [
  {
    name: 'Training Grounds', sky: ['#3f9fe6', '#86cdf5', '#d6f0fb', '#fff0cc'], orb: '#fffbe6', orbGlow: 'rgba(255,244,190,0.6)',
    orbX: 0.76, orbY: 0.3, orbR: 44, far: '#9cc3de', far2: '#74a6c4', mid: '#3d8168', lit: null,
    ground: '#7dba63', ground2: '#3a7644', edge: '#c3e884', deco: '#2f6a3a', haze: 'rgba(255,255,255,0.4)',
    ambient: 'petal', ambientColor: '#ffb7d5', kinds: ['tree', 'post', 'tree', 'torii', 'house', 'tree', 'post'],
  },
  {
    name: 'Sunset Rooftops', sky: ['#2a1a55', '#8a2f6e', '#f0663f', '#ffc56b'], orb: '#ffe9a8', orbGlow: 'rgba(255,170,80,0.65)',
    orbX: 0.3, orbY: 0.66, orbR: 74, far: '#8a3b6c', far2: '#5f2a5b', mid: '#2a1638', lit: '#ffd27a',
    ground: '#51304c', ground2: '#241225', edge: '#ff9a5a', deco: '#1c0d1e', haze: 'rgba(255,150,90,0.28)',
    ambient: 'leaf', ambientColor: '#ffb04a', kinds: ['house', 'pagoda', 'tank', 'pole', 'house', 'pole', 'pagoda'],
  },
  {
    name: 'Moonlit Forest', sky: ['#050b22', '#0d2550', '#1c4f7a', '#3f86a6'], orb: '#f1f6ff', orbGlow: 'rgba(170,210,255,0.5)',
    orbX: 0.7, orbY: 0.3, orbR: 52, far: '#17406a', far2: '#0f2f50', mid: '#07192c', lit: '#ffe08a',
    ground: '#163a55', ground2: '#07141f', edge: '#58bfe6', deco: '#06121d', haze: 'rgba(90,170,220,0.22)',
    ambient: 'firefly', ambientColor: '#d8ff8a', kinds: ['trunk', 'tree', 'trunk', 'lantern', 'trunk', 'tree'],
  },
  {
    name: 'Storm Valley', sky: ['#14171f', '#2c3444', '#566074', '#8a93a3'], orb: '#dfe6f0', orbGlow: 'rgba(220,230,255,0.28)',
    orbX: 0.5, orbY: 0.26, orbR: 36, far: '#4f596c', far2: '#3b4456', mid: '#1f2632', lit: null,
    ground: '#434d5c', ground2: '#171b23', edge: '#a6b3c6', deco: '#12151b', haze: 'rgba(160,175,200,0.24)',
    ambient: 'rain', ambientColor: '#c8d6ea', kinds: ['spire', 'deadtree', 'spire', 'torii', 'spire', 'deadtree'],
  },
  {
    name: 'Crimson Summit', sky: ['#16040a', '#5c0c1c', '#c2301f', '#ff8a3c'], orb: '#ffd9ae', orbGlow: 'rgba(255,90,50,0.6)',
    orbX: 0.5, orbY: 0.56, orbR: 96, far: '#641424', far2: '#430b18', mid: '#17050a', lit: '#ff7a3c',
    ground: '#42121a', ground2: '#120407', edge: '#ff6a3c', deco: '#0d0305', haze: 'rgba(255,90,40,0.22)',
    ambient: 'ember', ambientColor: '#ffb04a', kinds: ['spire', 'torii', 'flag', 'spire', 'flag', 'lantern'],
  },
];

// ---------------------------------------------------------------------------
// Level generator — every level is tougher than the last.
// ---------------------------------------------------------------------------

export interface LevelPlan {
  level: number;
  boss: boolean;
  bossName: string;
  title: string;
  theme: number;
  queue: EnemyKind[];
  hpMul: number;
  dmgMul: number;
  spdMul: number;
  aggro: number; // attack cooldown multiplier (lower = more attacks)
  maxActive: number;
  maxAttackers: number;
  blockChance: number;
  par: number; // seconds for the time bonus
  intro: EnemyKind | null; // enemy type appearing for the first time
}

export function rng32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INTRO: Partial<Record<number, EnemyKind>> = { 2: 'thrower', 3: 'blade', 4: 'brute', 6: 'mystic' };

export function levelPlan(n: number): LevelPlan {
  const boss = n % 5 === 0;
  const tier = Math.floor((n - 1) / 5);
  const rand = rng32(n * 7919 + 17);
  const queue: EnemyKind[] = [];
  const weights: [EnemyKind, number][] = [
    ['grunt', Math.max(1.2, 6 - n * 0.55)],
    ['thrower', n >= 2 ? 2 : 0],
    ['blade', n >= 3 ? 1.6 + n * 0.2 : 0],
    ['brute', n >= 4 ? 0.9 + n * 0.14 : 0],
    ['mystic', n >= 6 ? 1.2 + n * 0.15 : 0],
  ];
  const total = weights.reduce((s, w) => s + w[1], 0);
  const pick = (): EnemyKind => {
    let r = rand() * total;
    for (const [k, w] of weights) {
      r -= w;
      if (r <= 0) return k;
    }
    return 'grunt';
  };
  if (boss) {
    const minions = Math.min(6, 2 + tier);
    for (let i = 0; i < Math.ceil(minions / 2); i++) queue.push(pick());
    queue.push('boss');
    for (let i = 0; i < Math.floor(minions / 2) + tier; i++) queue.push(pick());
  } else {
    const count = Math.min(16, 3 + n + Math.floor(n / 4));
    for (let i = 0; i < count; i++) queue.push(pick());
    const intro = INTRO[n];
    if (intro) queue[Math.min(1, queue.length - 1)] = intro;
    if (n === 1) queue.fill('grunt');
  }
  // keep the heavy hitters rare early on so the curve stays smooth
  const caps: Partial<Record<EnemyKind, number>> = { brute: Math.max(1, 1 + Math.floor((n - 4) / 2)), mystic: Math.max(1, 1 + Math.floor((n - 6) / 2)) };
  const seen: Partial<Record<EnemyKind, number>> = {};
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i];
    seen[k] = (seen[k] || 0) + 1;
    const cap = caps[k];
    if (cap !== undefined && (seen[k] || 0) > cap) queue[i] = n >= 5 && i % 2 ? 'blade' : 'grunt';
  }
  const theme = (n - 1) % THEMES.length;
  return {
    level: n,
    boss,
    bossName: BOSS_NAMES[tier % BOSS_NAMES.length],
    title: THEMES[theme].name,
    theme,
    queue,
    hpMul: 1 + 0.11 * (n - 1),
    dmgMul: 1 + 0.055 * (n - 1),
    spdMul: Math.min(1.45, 1 + 0.03 * (n - 1)),
    aggro: Math.max(0.42, 1 - 0.055 * (n - 1)),
    maxActive: Math.min(5, 2 + Math.floor(n / 3)),
    maxAttackers: Math.min(4, 1 + Math.floor(n / 4)),
    blockChance: Math.min(0.65, Math.max(0, (n - 2) * 0.07)),
    par: 18 + queue.length * 7,
    intro: INTRO[n] || (n === 5 ? 'boss' : null),
  };
}
