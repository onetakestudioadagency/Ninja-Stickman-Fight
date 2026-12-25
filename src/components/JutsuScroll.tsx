import { useEffect, type ReactNode } from 'react';
import { MOVES, MOVES_BY_SET, SETS, SIGNS, type CharDef } from '../game/data';
import { ElIcon, Icon, SignGlyph, SignSeq } from './Glyphs';

function Modal({ title, sub, onClose, children, wide }: { title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  return (
    <div className="anim-fade fixed inset-0 z-50 grid place-items-center bg-black/75 p-2 sm:p-5" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div
        className={`paper anim-rise relative flex max-h-full w-full flex-col overflow-hidden rounded-2xl border-[3px] border-ink shadow-[0_8px_0_#17121f] ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center gap-3 border-b-[3px] border-ink bg-ink px-4 py-3 text-paper">
          <div className="min-w-0 flex-1">
            <h2 className="display truncate text-3xl text-leaf sm:text-4xl">{title}</h2>
            {sub && <div className="mt-0.5 text-sm font-semibold uppercase tracking-wider text-paper/80">{sub}</div>}
          </div>
          <button className="btn btn-sm shrink-0 px-3 text-xl" onClick={onClose} aria-label="Close">
            {Icon.close}
          </button>
        </header>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3 sm:p-5" style={{ touchAction: 'pan-y' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function JutsuScroll({ onClose, char, mastered }: { onClose: () => void; char?: CharDef; mastered: string[] }) {
  const got = new Set(mastered);
  return (
    <Modal
      wide
      title="Jutsu Scroll"
      onClose={onClose}
      sub={<>6 handsign sets · {MOVES.length} moves · {got.size}/{MOVES.length} performed</>}
    >
      <div className="mb-4 rounded-xl border-2 border-ink/80 bg-white/45 p-3">
        <div className="mb-2 text-sm font-bold uppercase tracking-wider text-ink/70">The handsign column — tap in order, or press the number keys</div>
        <div className="flex flex-wrap gap-2">
          {SIGNS.map((s) => (
            <div key={s.id} className="flex items-center gap-2 rounded-lg border-2 border-ink bg-ink px-2 py-1 text-paper">
              <SignGlyph id={s.id} size={22} />
              <span className="text-base font-bold uppercase leading-none">{s.name}</span>
              <span className="kbd">{s.key}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {SETS.map((set, si) => {
          const aff = char?.affinity.includes(si);
          return (
            <section key={set.id} className="overflow-hidden rounded-xl border-[3px] border-ink bg-white/55">
              <div className="flex items-center gap-2 border-b-[3px] border-ink px-3 py-2 text-ink" style={{ background: set.color }}>
                <ElIcon set={si} size={24} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold uppercase leading-none tracking-widest opacity-80">Set {si + 1} of 6</div>
                  <h3 className="display text-2xl leading-none">{set.style}</h3>
                </div>
                {aff && <span className="rounded-md bg-ink px-2 py-1 text-xs font-bold uppercase tracking-wider text-sun">★ {char?.name}</span>}
                <span className="rounded-md bg-ink/85 px-2 py-1 text-sm font-bold text-paper">{MOVES_BY_SET[si].length} moves</span>
              </div>
              <ul className="divide-y-2 divide-ink/15">
                {MOVES_BY_SET[si].map((m) => {
                  const cost = Math.round(m.cost * (aff ? 0.75 : 1));
                  return (
                    <li key={m.id} className="flex items-center gap-2 px-3 py-2">
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 border-ink text-[11px] ${got.has(m.id) ? 'bg-emerald-400 text-ink' : 'bg-transparent text-transparent'}`}
                        title={got.has(m.id) ? 'Performed' : 'Not performed yet'}
                      >
                        {Icon.check}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-lg font-bold uppercase leading-none text-ink">{m.name}</span>
                          <SignSeq signs={m.signs} color={set.color} big />
                        </div>
                        <p className="mt-0.5 text-[15px] leading-tight text-ink/75">{m.desc}</p>
                      </div>
                      <span className="shrink-0 rounded-md border-2 border-ink bg-[#2ea7ff] px-1.5 py-0.5 text-sm font-bold leading-none text-ink" title="Chakra cost">
                        {cost}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-4 text-center text-[15px] font-semibold text-ink/70">
        Blue number = chakra cost. Four-sign moves are ultimates and share a 9-second recharge. A character's ★ sets cost 25% less chakra and hit 25% harder.
      </p>
    </Modal>
  );
}

const Key = ({ children }: { children: ReactNode }) => <span className="kbd mx-0.5 text-[0.85em]">{children}</span>;

export function HowTo({ onClose }: { onClose: () => void }) {
  const row = 'flex items-baseline justify-between gap-3 border-b border-ink/15 py-1.5 text-[17px]';
  return (
    <Modal title="How to play" sub="Keyboard and touch" onClose={onClose}>
      <div className="grid gap-5 text-ink sm:grid-cols-2">
        <section>
          <h3 className="display mb-1 text-2xl">Keyboard</h3>
          <div className={row}><span>Move</span><span><Key>A</Key><Key>D</Key> or <Key>←</Key><Key>→</Key></span></div>
          <div className={row}><span>Jump / double jump</span><span><Key>W</Key> <Key>↑</Key> <Key>Space</Key></span></div>
          <div className={row}><span>Focus chakra (hold)</span><span><Key>S</Key> or <Key>↓</Key></span></div>
          <div className={row}><span>Punch combo</span><span><Key>J</Key> or <Key>Z</Key></span></div>
          <div className={row}><span>Block (hold)</span><span><Key>K</Key> or <Key>X</Key></span></div>
          <div className={row}><span>Special attack</span><span><Key>L</Key> or <Key>C</Key></span></div>
          <div className={row}><span>Hand signs</span><span><Key>1</Key>–<Key>6</Key></span></div>
          <div className={row}><span>Switch sign set</span><span><Key>Q</Key><Key>E</Key></span></div>
          <div className={row}><span>Pause</span><span><Key>P</Key> or <Key>Esc</Key></span></div>
        </section>
        <section>
          <h3 className="display mb-1 text-2xl">Touch</h3>
          <div className={row}><span>Move</span><span className="text-right font-semibold">Drag the stick left / right</span></div>
          <div className={row}><span>Jump</span><span className="text-right font-semibold">Push the stick up</span></div>
          <div className={row}><span>Focus chakra</span><span className="text-right font-semibold">Hold the stick down</span></div>
          <div className={row}><span>Punch · Block · Special</span><span className="text-right font-semibold">The three preset buttons</span></div>
          <div className={row}><span>Hand signs</span><span className="text-right font-semibold">Tap the sign column</span></div>
          <div className={row}><span>Switch sign set</span><span className="text-right font-semibold">Tap a set tab</span></div>
        </section>
        <section className="sm:col-span-2">
          <h3 className="display mb-1 text-2xl">Weaving jutsu</h3>
          <ol className="list-decimal space-y-1 pl-5 text-[17px] leading-snug">
            <li>Pick one of the <b>six sign sets</b>. Its moves and their sign order are listed on screen.</li>
            <li>Enter the signs in order with the <b>handsign column</b> (or keys 1–6). Lit buttons are the valid next signs.</li>
            <li>The jutsu fires the moment the last sign lands, if you have the chakra. Taking a hit breaks the chain.</li>
            <li>Chakra refills slowly, faster when you land punches, block perfectly, or hold <b>Focus</b>.</li>
            <li>Block just before a hit lands for a <b>Perfect</b> block: it stuns the attacker and triggers your character's guard perk.</li>
          </ol>
        </section>
      </div>
    </Modal>
  );
}
