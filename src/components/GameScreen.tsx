import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from 'react';
import { CHARS, MOVES, MOVES_BY_SET, SETS, SIGNS, nextSigns, type CharDef, type CharId } from '../game/data';
import { Game, type Hud } from '../game/engine';
import { buildScene, render } from '../game/render';
import { sfx } from '../game/audio';
import { ElIcon, Icon, SignGlyph, SignSeq } from './Glyphs';
import { HowTo, JutsuScroll } from './JutsuScroll';
import { HeadIcon } from './StickCanvas';

type GameRef = RefObject<Game | null>;

/** Press-and-hold bindings that work for touch, pen and mouse (multi-touch safe). */
function hold(onDown: () => void, onUp?: () => void) {
  const up = (e: RPointerEvent<HTMLElement>) => {
    e.currentTarget.removeAttribute('data-on');
    onUp?.();
  };
  return {
    onPointerDown: (e: RPointerEvent<HTMLElement>) => {
      e.preventDefault();
      sfx.unlock();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch { /* not capturable */ }
      e.currentTarget.setAttribute('data-on', 'true');
      onDown();
    },
    onPointerUp: up,
    onPointerCancel: up,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  };
}

function useDelayed(on: boolean, ms: number) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!on) {
      setReady(false);
      return;
    }
    const t = setTimeout(() => setReady(true), ms);
    return () => clearTimeout(t);
  }, [on, ms]);
  return ready;
}

function Joystick({ game }: { game: GameRef }) {
  const knob = useRef<HTMLDivElement>(null);
  const st = useRef({ id: -1, up: false });
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const g = game.current;
    if (!g || st.current.id !== e.pointerId) return;
    const r = e.currentTarget.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const d = Math.hypot(dx, dy), max = R * 0.62;
    if (d > max) {
      dx *= max / d;
      dy *= max / d;
    }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    const th = R * 0.22;
    g.input.left = dx < -th;
    g.input.right = dx > th;
    const up = dy < -R * 0.34;
    if (up && !st.current.up) g.press('jump');
    st.current.up = up;
    g.input.down = dy > R * 0.38 && Math.abs(dx) < R * 0.3;
  };
  const end = (e: RPointerEvent<HTMLDivElement>) => {
    if (st.current.id !== e.pointerId) return;
    st.current = { id: -1, up: false };
    const g = game.current;
    if (g) g.input.left = g.input.right = g.input.down = false;
    if (knob.current) knob.current.style.transform = '';
  };
  return (
    <div
      className="joy"
      aria-label="Movement stick: drag left or right to move, up to jump, down to focus chakra"
      onPointerDown={(e) => {
        e.preventDefault();
        sfx.unlock();
        st.current.id = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch { /* ignore */ }
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="absolute left-[9%] top-1/2 -translate-y-1/2 text-[18px] text-paper/45">{Icon.left}</span>
      <span className="absolute right-[9%] top-1/2 -translate-y-1/2 text-[18px] text-paper/45">{Icon.right}</span>
      <span className="absolute left-1/2 top-[7%] -translate-x-1/2 rotate-90 text-[18px] text-paper/45">{Icon.left}</span>
      <span className="absolute bottom-[6%] left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-wider text-paper/45">focus</span>
      <div ref={knob} className="joy-knob" />
    </div>
  );
}

const BUFF: Record<string, { label: string; color: string }> = {
  gate: { label: 'Inner Gate', color: '#a877ff' },
  tailwind: { label: 'Tailwind', color: '#45dba0' },
  static: { label: 'Static', color: '#ffd93b' },
  regen: { label: 'Healing', color: '#6fd0ff' },
  shield: { label: 'Stone', color: '#dc9c3a' },
};

function Panel({ children, tone = '#ff8a1f', title, sub }: { children: ReactNode; tone?: string; title: string; sub?: ReactNode }) {
  return (
    <div className="anim-fade absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-ink/70 p-3" style={{ touchAction: 'pan-y' }}>
      <div className="anim-pop w-full max-w-[430px] overflow-hidden rounded-2xl border-[3px] border-ink bg-panel shadow-[0_8px_0_#17121f]" role="dialog" aria-modal="true" aria-label={title}>
        <div className="speedlines border-b-[3px] border-ink px-4 py-3 text-center" style={{ background: tone }}>
          <h2 className="sticker text-[2.6rem] text-paper">{title}</h2>
          {sub && <div className="mt-1.5 text-[15px] font-bold uppercase tracking-[0.14em] text-ink">{sub}</div>}
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

const Row = ({ k, v, hi }: { k: string; v: ReactNode; hi?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-3 border-b border-paper/10 py-1.5 text-[18px] ${hi ? 'text-sun' : 'text-paper'}`}>
    <span className="font-semibold uppercase tracking-wide text-paper/75">{k}</span>
    <span className="font-bold tabular-nums">{v}</span>
  </div>
);

export function GameScreen({ charId, onQuit }: { charId: CharId; onQuit: () => void }) {
  const char: CharDef = useMemo(() => CHARS.find((c) => c.id === charId) || CHARS[0], [charId]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const game: GameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [run, setRun] = useState(0);
  const [muted, setMuted] = useState(sfx.muted);
  const [modal, setModal] = useState<'scroll' | 'how' | null>(null);
  const modalRef = useRef(modal);
  modalRef.current = modal;

  // ---- game + render loop
  useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const g = new Game(charId, setHud);
    game.current = g;
    let scene = buildScene(g.plan.theme, g.level), sceneLevel = g.level;
    let w = 1, h = 1, dpr = 1, scale = 1;
    const size = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      scale = g.resize(w, h);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      g.step(dt);
      if (g.level !== sceneLevel) {
        sceneLevel = g.level;
        scene = buildScene(g.plan.theme, g.level);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(g, ctx, w, h, scene, scale);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const vis = () => {
      if (document.hidden && (g.phase === 'fight' || g.phase === 'intro')) g.setPaused(true);
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', vis);
      g.saveBest();
      if (game.current === g) game.current = null;
    };
  }, [charId, run]);

  const toggleMute = () => {
    sfx.unlock();
    sfx.setMuted(!sfx.muted);
    setMuted(sfx.muted);
  };
  const restart = () => setRun((r) => r + 1);
  const pause = (b: boolean) => game.current?.setPaused(b);
  const openModal = (m: 'scroll' | 'how') => {
    const g = game.current;
    if (g && (g.phase === 'fight' || g.phase === 'intro')) g.setPaused(true);
    setModal(m);
  };

  // ---- keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const g = game.current;
      if (!g || modalRef.current || e.metaKey || e.ctrlKey || e.altKey) return;
      const c = e.code;
      let used = true;
      switch (c) {
        case 'KeyA': case 'ArrowLeft': g.input.left = true; break;
        case 'KeyD': case 'ArrowRight': g.input.right = true; break;
        case 'KeyS': case 'ArrowDown': g.input.down = true; break;
        case 'KeyW': case 'ArrowUp': case 'Space': if (!e.repeat) g.press('jump'); break;
        case 'KeyJ': case 'KeyZ': if (!e.repeat) g.press('punch'); break;
        case 'KeyK': case 'KeyX': g.input.block = true; break;
        case 'KeyL': case 'KeyC': if (!e.repeat) g.press('special'); break;
        case 'KeyQ': if (!e.repeat) g.cycleSet(-1); break;
        case 'KeyE': if (!e.repeat) g.cycleSet(1); break;
        case 'Backspace': g.clearChain(); break;
        case 'KeyP': case 'Escape':
          if (!e.repeat && (g.phase === 'fight' || g.phase === 'intro')) g.setPaused(!g.paused);
          break;
        case 'KeyM':
          if (!e.repeat) {
            sfx.setMuted(!sfx.muted);
            setMuted(sfx.muted);
          }
          break;
        case 'Enter':
          if (e.repeat) break;
          if (g.paused) g.setPaused(false);
          else if (g.phase === 'clear' && g.phaseT > 0.5) g.next();
          else if (g.phase === 'over' && g.phaseT > 0.6) setRun((r) => r + 1);
          break;
        default:
          if (/^(Digit|Numpad)[1-6]$/.test(c)) {
            if (!e.repeat) g.pressSign(Number(c.slice(-1)) - 1);
          } else used = false;
      }
      if (used) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      const g = game.current;
      if (!g) return;
      switch (e.code) {
        case 'KeyA': case 'ArrowLeft': g.input.left = false; break;
        case 'KeyD': case 'ArrowRight': g.input.right = false; break;
        case 'KeyS': case 'ArrowDown': g.input.down = false; break;
        case 'KeyK': case 'KeyX': g.input.block = false; break;
      }
    };
    const blur = () => {
      const g = game.current;
      if (g) g.input.left = g.input.right = g.input.down = g.input.block = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const showClear = useDelayed(hud?.phase === 'clear', 1150);
  const showOver = useDelayed(hud?.phase === 'over', 1500);

  const setIdx = hud?.setIdx ?? 0;
  const chain = hud?.chain ?? [];
  const set = SETS[setIdx];
  const moves = MOVES_BY_SET[setIdx];
  const { valid, done } = useMemo(() => nextSigns(setIdx, chain), [setIdx, chain]);
  const aff = char.affinity.includes(setIdx);
  const hpPct = hud ? (hud.hp / hud.maxHp) * 100 : 100;
  const hpCol = hpPct > 50 ? 'linear-gradient(#7dff9a,#2fcf6a)' : hpPct > 25 ? 'linear-gradient(#ffe27a,#ffb02e)' : 'linear-gradient(#ff8a7a,#ff3c4a)';
  const g = game.current;

  return (
    <div className="game" onContextMenu={(e) => e.preventDefault()}>
      <div className="stage">
        <canvas ref={canvasRef} aria-label="Ninja stickman battle arena" />

        {hud && (
          <>
            {/* ---------- top HUD ---------- */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2"
              style={{ paddingTop: 'max(8px, env(safe-area-inset-top))', paddingLeft: 'max(10px, env(safe-area-inset-left))', paddingRight: 'max(10px, env(safe-area-inset-right))' }}
            >
              <div className="flex min-w-0 items-start gap-2">
                <div className="hidden h-12 w-12 shrink-0 overflow-hidden rounded-xl border-[3px] border-ink shadow-[0_3px_0_#17121f] sm:block" style={{ background: `linear-gradient(160deg, ${char.glow}, ${char.look.dark})` }}>
                  <HeadIcon char={char} className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 leading-none">
                    <span className="display text-[1.25rem] text-paper [text-shadow:0_2px_0_#17121f]">{char.name}</span>
                    <span className="text-[13px] font-bold tabular-nums text-paper [text-shadow:0_1px_0_#17121f]">{hud.hp}/{hud.maxHp}</span>
                  </div>
                  <div className="bar ml-1 mt-1 h-[14px] w-[34vw] max-w-[250px]" role="img" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
                    <i style={{ width: `${hpPct}%`, background: '#fff', opacity: 0.55, transition: 'width 0.6s 0.2s' }} />
                    <i style={{ width: `${hpPct}%`, background: hpCol, transition: 'width 0.1s' }} />
                    {hud.shield > 0 && <i style={{ width: `${Math.min(100, (hud.shield / hud.maxHp) * 100)}%`, background: '#dc9c3a', height: 5, top: 'auto' }} />}
                  </div>
                  <div className="bar ml-0.5 mt-[3px] h-[10px] w-[28vw] max-w-[205px]" role="img" aria-label={`Chakra ${hud.chakra} of 100`}>
                    <i style={{ width: `${hud.chakra}%`, background: 'linear-gradient(#8fe0ff,#2e9bff)', transition: 'width 0.1s' }} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {hud.buffs.map((b) => (
                      <span key={b.id} className="rounded-md border-2 border-ink px-1.5 py-[1px] text-[12px] font-bold uppercase leading-tight text-ink" style={{ background: BUFF[b.id].color }}>
                        {BUFF[b.id].label} {b.t}
                      </span>
                    ))}
                  </div>
                  {hud.combo > 1 && (
                    <div key={hud.combo} className="anim-pop sticker mt-1 origin-left text-[1.7rem] text-sun">
                      {hud.combo} hits <span className="text-[1.1rem] text-paper">×{hud.mul.toFixed(1)}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="absolute left-1/2 top-2 -translate-x-1/2 text-center" style={{ top: 'max(6px, env(safe-area-inset-top))' }}>
                <div className="inline-flex items-center gap-1.5 rounded-md border-2 border-ink bg-ink/85 px-2 py-[2px] text-[12px] font-bold uppercase leading-tight tracking-[0.14em] text-paper sm:text-[13px]">
                  <span className="text-leaf">Level {hud.level}</span>
                  <span className="hidden text-paper/70 min-[480px]:inline">· {hud.boss ? 'Boss' : hud.title}</span>
                </div>
                <div className="sticker mt-1 text-[1.9rem] tabular-nums text-paper sm:text-[2.3rem]" aria-label={`Score ${hud.score}`}>
                  {hud.score.toLocaleString()}
                </div>
              </div>

              <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                <span className="rounded-lg border-2 border-ink bg-ink/85 px-2 py-1 text-[14px] font-bold uppercase leading-none tracking-wider text-paper" aria-label={`${hud.left} enemies left`}>
                  Foes <span className="text-[#ff7a6a]">{hud.left}</span>
                </span>
                <button className="btn btn-sm btn-ghost hidden min-h-[40px] px-2.5 text-[1.2rem] sm:inline-flex" onClick={() => openModal('scroll')} aria-label="Jutsu scroll">
                  {Icon.scroll}
                </button>
                <button className="btn btn-sm btn-ghost hidden min-h-[40px] px-2.5 text-[1.2rem] sm:inline-flex" onClick={toggleMute} aria-label={muted ? 'Unmute sound' : 'Mute sound'}>
                  {muted ? Icon.soundOff : Icon.soundOn}
                </button>
                <button className="btn btn-sm min-h-[40px] px-2.5 text-[1.2rem]" onClick={() => pause(true)} aria-label="Pause">
                  {Icon.pause}
                </button>
              </div>
            </div>

            {/* ---------- boss bar + desktop key legend ---------- */}
            {hud.bossHp >= 0 && (
              <div className="anim-rise pointer-events-none absolute bottom-3 left-1/2 z-10 w-[min(520px,44vw)] -translate-x-1/2 text-center">
                <div className="display text-[1.15rem] text-[#ff6a6a] [text-shadow:0_2px_0_#17121f]">{hud.bossName}</div>
                <div className="bar mt-0.5 h-[14px] w-full">
                  <i style={{ width: `${hud.bossHp * 100}%`, background: 'linear-gradient(#ff7a8a,#c8123a)', transition: 'width 0.15s' }} />
                </div>
              </div>
            )}
            <div className="keys-legend pointer-events-none absolute bottom-3 left-3 z-10 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 border-ink bg-ink/75 px-3 py-2 text-[14px] font-semibold text-paper/90" style={{ maxWidth: 'min(330px, 30vw)' }}>
              <span><span className="kbd">A</span> <span className="kbd">D</span> move</span>
              <span><span className="kbd">W</span> jump</span>
              <span><span className="kbd">S</span> focus chakra</span>
              <span><span className="kbd">1</span>–<span className="kbd">6</span> signs</span>
              <span><span className="kbd">Q</span> <span className="kbd">E</span> set</span>
              <span><span className="kbd">P</span> pause</span>
            </div>

            {/* ---------- level banner ---------- */}
            {hud.phase === 'intro' && !hud.paused && (
              <div key={hud.level} className="pointer-events-none absolute inset-x-0 top-[34%] z-20 flex justify-center overflow-hidden">
                <div className="anim-banner border-y-[3px] border-ink px-14 py-2 text-center" style={{ background: hud.boss ? '#c8123a' : '#ff8a1f' }}>
                  <div className="sticker skew-x-[10deg] text-[clamp(2.6rem,9vw,4.6rem)] text-paper">{hud.boss ? 'Boss Fight' : `Level ${hud.level}`}</div>
                  <div className="skew-x-[10deg] text-[clamp(0.95rem,2.6vw,1.25rem)] font-bold uppercase tracking-[0.2em] text-ink">{hud.boss ? hud.bossTitle : hud.title}</div>
                  <div className="mt-1 skew-x-[10deg] whitespace-nowrap text-[clamp(0.8rem,2.1vw,0.95rem)] font-bold uppercase tracking-[0.12em] text-ink/75">
                    {hud.total} foes · strength {hud.threat}%{hud.newFoe && !hud.boss ? ` · new: ${hud.newFoe}` : ''}
                  </div>
                </div>
              </div>
            )}

            {/* ---------- overlays ---------- */}
            {hud.paused && !modal && (
              <Panel title="Paused" sub={`Level ${hud.level} · ${hud.score.toLocaleString()} pts`} tone="#4f74ff">
                <div className="grid gap-2.5">
                  <button className="btn btn-primary" onClick={() => pause(false)} autoFocus>Resume</button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button className="btn btn-ghost btn-sm" onClick={() => setModal('scroll')}>Jutsu Scroll</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setModal('how')}>Controls</button>
                    <button className="btn btn-ghost btn-sm" onClick={toggleMute}>{muted ? 'Sound: off' : 'Sound: on'}</button>
                    <button className="btn btn-ghost btn-sm" onClick={restart}>Restart</button>
                  </div>
                  <button className="btn btn-sm" onClick={onQuit}>Quit to ninja select</button>
                </div>
              </Panel>
            )}
            {showClear && hud.phase === 'clear' && hud.clear && (
              <Panel title="Level clear!" sub={`Level ${hud.clear.level} · ${hud.clear.secs.toFixed(1)}s`} tone="#2fcf6a">
                <Row k="Clear bonus" v={`+${hud.clear.base.toLocaleString()}`} />
                <Row k="Speed bonus" v={`+${hud.clear.time.toLocaleString()}`} />
                <Row k={`Best combo (${hud.clear.maxCombo})`} v={`+${hud.clear.combo.toLocaleString()}`} />
                <Row k="Flawless" v={hud.clear.flawless ? `+${hud.clear.flawless.toLocaleString()}` : '—'} hi={!!hud.clear.flawless} />
                <Row k="Score" v={hud.score.toLocaleString()} hi />
                <p className="mb-3 mt-2 text-center text-[15px] font-semibold text-paper/70">Next: tougher foes. You recover 40% health and 40 chakra.</p>
                <button className="btn btn-primary w-full" onClick={() => game.current?.next()} autoFocus>
                  Next level
                </button>
              </Panel>
            )}
            {showOver && hud.phase === 'over' && (
              <Panel title="Defeated" sub={`${char.name} fell on level ${hud.level}`} tone="#c8123a">
                <Row k="Final score" v={hud.score.toLocaleString()} hi />
                <Row k="Best score" v={Math.max(hud.best, hud.score).toLocaleString()} />
                <Row k="Level reached" v={hud.level} />
                <Row k="Foes defeated" v={hud.kos} />
                <Row k="Jutsu used this run" v={`${hud.used} / ${MOVES.length}`} />
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button className="btn btn-primary" onClick={restart} autoFocus>Retry</button>
                  <button className="btn btn-ghost" onClick={onQuit}>Change ninja</button>
                </div>
              </Panel>
            )}
          </>
        )}
      </div>

      {/* ---------- control deck: presets + handsign column ---------- */}
      {hud && (
        <div className="deck" style={{ '--set': set.color, '--set-dark': set.dark } as CSSProperties}>
          <div className="deck-strip">
            <div role="tablist" aria-label="Handsign sets" className="mb-1 flex gap-1">
              {SETS.map((s, i) => {
                const on = i === setIdx;
                return (
                  <button
                    key={s.id}
                    role="tab"
                    aria-selected={on}
                    aria-label={`Set ${i + 1}: ${s.style}`}
                    onClick={() => game.current?.setSet(i)}
                    className="flex h-[30px] flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-lg border-2 border-ink px-2 text-[13px] font-bold uppercase leading-none tracking-wide transition-colors lg:h-[34px] lg:px-3 lg:text-[15px]"
                    style={{ background: on ? s.color : 'rgba(31,25,52,0.92)', color: on ? '#17121f' : s.color, boxShadow: on ? '0 3px 0 #17121f' : 'none' }}
                  >
                    <ElIcon set={i} size={15} />
                    <span className="hidden min-[720px]:inline">{s.name}</span>
                    {char.affinity.includes(i) && <span aria-hidden="true">★</span>}
                  </button>
                );
              })}
            </div>
            <div className="move-grid gap-1 rounded-xl" aria-label={`${set.style} moves`}>
              {moves.map((m) => {
                let lit = 0;
                for (let i = 0; i < chain.length; i++) {
                  if (m.signs[i] !== chain[i]) { lit = -1; break; }
                  lit = i + 1;
                }
                const dim = chain.length > 0 && lit < 0;
                const cost = Math.round(m.cost * (aff ? 0.75 : 1));
                const poor = hud.chakra < cost;
                const cooling = m.signs.length === 4 && hud.ultCd > 0;
                return (
                  <div
                    key={m.id}
                    className="flex min-w-0 shrink-0 flex-col gap-[3px] rounded-lg border-2 px-1.5 py-1 transition-opacity"
                    style={{ background: 'rgba(23,18,31,0.86)', borderColor: lit > 0 ? set.color : '#17121f', opacity: dim ? 0.4 : cooling ? 0.6 : 1 }}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-[12px] font-bold uppercase leading-none text-paper lg:text-[14px]">{m.name}</span>
                      <span
                        className="shrink-0 text-[12px] font-bold leading-none tabular-nums lg:text-[13px]"
                        style={{ color: cooling ? '#ffd23f' : poor ? '#ff7a6a' : '#8fd8ff' }}
                        title={cooling ? 'Ultimate recharging' : 'Chakra cost'}
                      >
                        {cooling ? `${hud.ultCd}s` : cost}
                      </span>
                    </div>
                    <SignSeq signs={m.signs} lit={Math.max(0, lit)} color={set.color} />
                  </div>
                );
              })}
            </div>
          </div>

          {hud.level === 1 && hud.used === 0 && hud.phase === 'fight' && !hud.paused && (
            <div className="deck-tip anim-rise flex items-center gap-2 whitespace-nowrap rounded-xl border-2 border-sun/70 bg-ink/90 px-3 py-1.5 text-[14px] font-bold text-paper lg:text-[16px]" style={{ animationDelay: '1.2s' }}>
              <span className="text-sun">TIP</span>
              <span>Weave</span>
              <SignSeq signs={moves[0].signs} color={set.color} big />
              <span>to cast {moves[0].name}</span>
            </div>
          )}

          <div className="deck-pad">
            <Joystick game={game} />
          </div>

          <div className="deck-presets grid grid-cols-2 items-end gap-x-2 gap-y-1.5" role="group" aria-label="Presets">
            <button
              className="ctl col-start-2 row-start-1 justify-self-center"
              style={{ width: 'var(--act)', height: 'var(--act)', background: hud.canSpecial ? '#ffd23f' : '#8f8a7a' }}
              aria-label={`Special attack: ${char.special.name}`}
              {...hold(() => game.current?.press('special'))}
            >
              <span className="text-[1.5rem] leading-none">{Icon.special}</span>
              <span className="ctl-label">Special</span>
              <span className="key-hint kbd absolute -right-1 -top-1">L</span>
              {hud.specialCd > 0 && (
                <span className="pointer-events-none absolute inset-0 rounded-full" style={{ background: `conic-gradient(rgba(23,18,31,0.78) ${hud.specialCd * 360}deg, transparent 0)` }} />
              )}
            </button>
            <button
              className="ctl col-start-1 row-start-2"
              style={{ width: 'var(--act)', height: 'var(--act)', background: '#9fc4ff' }}
              aria-label={`Block: ${char.block.name}`}
              {...hold(() => { if (game.current) game.current.input.block = true; }, () => { if (game.current) game.current.input.block = false; })}
            >
              <span className="text-[1.5rem] leading-none">{Icon.block}</span>
              <span className="ctl-label">Block</span>
              <span className="key-hint kbd absolute -right-1 -top-1">K</span>
            </button>
            <button
              className="ctl col-start-2 row-start-2"
              style={{ width: 'var(--punch)', height: 'var(--punch)', background: char.color }}
              aria-label={`Punch: ${char.punch.name}`}
              {...hold(() => game.current?.press('punch'))}
            >
              <span className="text-[1.9rem] leading-none">{Icon.punch}</span>
              <span className="ctl-label">Punch</span>
              <span className="key-hint kbd absolute -right-1 -top-1">J</span>
            </button>
          </div>

          <div className="deck-signs flex flex-col items-center gap-[5px]" role="group" aria-label="Handsign column">
            <div className="sign-head mb-0.5 items-center gap-1">
              <button className="grid h-[26px] w-[calc(var(--sign)/2-2px)] place-items-center rounded-md border-2 border-ink bg-panel2 text-[14px] text-paper" aria-label="Previous sign set" onClick={() => game.current?.cycleSet(-1)}>
                {Icon.left}
              </button>
              <button className="grid h-[26px] w-[calc(var(--sign)/2-2px)] place-items-center rounded-md border-2 border-ink bg-panel2 text-[14px] text-paper" aria-label="Next sign set" onClick={() => game.current?.cycleSet(1)}>
                {Icon.right}
              </button>
            </div>
            {SIGNS.map((s, i) => (
              <button
                key={s.id}
                className="sign-btn"
                data-valid={valid[i] ? 'true' : 'false'}
                data-done={done[i] ? 'true' : 'false'}
                aria-label={`${s.name} sign${done[i] ? `, casts ${done[i]?.name}` : ''}`}
                title={`${s.name} sign — key ${s.key}`}
                {...hold(() => game.current?.pressSign(i))}
              >
                <SignGlyph id={i} size="60%" stroke={2.6} />
                <span className="absolute left-[3px] top-[1px] text-[11px] font-bold leading-none opacity-75">{s.key}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {modal === 'scroll' && <JutsuScroll onClose={() => setModal(null)} char={char} mastered={g ? [...g.mastered] : []} />}
      {modal === 'how' && <HowTo onClose={() => setModal(null)} />}
    </div>
  );
}
