import { useEffect, useState, type ReactNode } from 'react';
import { CHARS, MOVES, SETS, SIGNS, type CharDef, type CharId } from '../game/data';
import { ElIcon, Icon, SignGlyph } from './Glyphs';
import { StickPortrait } from './StickCanvas';

function Stat({ label, v, color }: { label: string; v: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[4.2rem] text-[13px] font-bold uppercase tracking-wider text-paper/70">{label}</span>
      <span className="flex flex-1 gap-[3px]" role="img" aria-label={`${label} ${v} of 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className="h-2.5 flex-1 -skew-x-12 rounded-[2px] border border-ink" style={{ background: i <= v ? color : '#3a315a' }} />
        ))}
      </span>
    </div>
  );
}

function Preset({ icon, slot, hint, name, desc, color }: { icon: ReactNode; slot: string; hint: string; name: string; desc: string; color: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border-2 border-ink bg-ink/55 p-2 lg:py-1.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-ink text-[22px] text-ink shadow-[0_3px_0_#17121f]" style={{ background: color }}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[12px] font-bold uppercase leading-none tracking-widest text-paper/65">
          {slot} <span className="kbd">{hint}</span>
        </div>
        <div className="mt-1 text-[19px] font-bold uppercase leading-none text-paper">{name}</div>
        <p className="mt-1 text-[15px] leading-[1.15] text-paper/75">{desc}</p>
      </div>
    </div>
  );
}

function Card({ c, active, onSelect }: { c: CharDef; active: boolean; onSelect: () => void }) {
  return (
    <article
      onClick={onSelect}
      className={`relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-[3px] border-ink bg-panel transition-[transform,box-shadow,opacity] duration-150 ${active ? 'lg:-translate-y-1.5' : 'lg:opacity-80 lg:hover:opacity-100'}`}
      style={{ boxShadow: active ? `0 0 0 3px ${c.color}, 0 9px 0 3px #17121f` : '0 6px 0 #17121f' }}
      aria-label={`${c.name}, ${c.title}`}
    >
      {/* hero band */}
      <div className="speedlines relative flex items-end gap-1 border-b-[3px] border-ink px-3 pt-2" style={{ background: `linear-gradient(160deg, ${c.color} 0%, ${c.look.dark} 70%, #17121f 130%)` }}>
        <StickPortrait char={c} pose={active ? 'sign' : 'idle'} className="h-[124px] w-[104px] shrink-0 sm:h-[136px] sm:w-[114px] lg:h-[112px] lg:w-[96px] [@media(max-height:480px)]:h-[92px] [@media(max-height:480px)]:w-[80px]" />
        <div className="min-w-0 flex-1 pb-2.5">
          <h2 className="sticker text-[2.7rem] text-paper sm:text-[3.1rem] lg:text-[2.7rem]">{c.name}</h2>
          <div className="mt-1.5 text-[15px] font-bold uppercase tracking-[0.16em] text-ink">{c.title}</div>
          <p className="mt-0.5 text-[15px] font-semibold italic leading-tight text-ink/80">“{c.quote}”</p>
        </div>
        {active && (
          <span className="anim-pop absolute right-2 top-2 flex items-center gap-1 rounded-md border-2 border-ink bg-sun px-2 py-0.5 text-[13px] font-bold uppercase tracking-wider text-ink">
            {Icon.check} Selected
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3 lg:gap-2.5 lg:py-2.5">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
          <Stat label="Power" v={c.stats.power} color={c.color} />
          <Stat label="Speed" v={c.stats.speed} color={c.color} />
          <Stat label="Vitality" v={c.stats.vitality} color={c.color} />
          <Stat label="Chakra" v={c.stats.chakra} color={c.color} />
        </div>

        {/* three presets + the handsign column */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2.5">
          <div className="flex flex-col gap-2">
            <div className="text-[12px] font-bold uppercase leading-none tracking-[0.2em] text-paper/60">Presets</div>
            <Preset icon={Icon.punch} slot="Punch" hint="J" name={c.punch.name} desc={c.punch.desc} color={c.color} />
            <Preset icon={Icon.block} slot="Block" hint="K" name={c.block.name} desc={c.block.desc} color="#9fc4ff" />
            <Preset icon={Icon.special} slot="Special Attack" hint="L" name={c.special.name} desc={c.special.desc} color="#ffd23f" />
          </div>
          <div className="flex flex-col items-center gap-2">
            <div className="text-[12px] font-bold uppercase leading-none tracking-[0.2em] text-paper/60">Handsigns</div>
            <div className="flex flex-1 flex-col justify-between gap-1 rounded-xl border-2 border-ink bg-ink/55 p-1.5" role="list" aria-label="Handsign column">
              {SIGNS.map((s) => (
                <div key={s.id} role="listitem" className="relative grid h-[38px] w-[46px] place-items-center rounded-lg border-2 border-ink bg-panel2 text-paper" title={`${s.name} — key ${s.key}`}>
                  <SignGlyph id={s.id} size={22} />
                  <span className="absolute left-[3px] top-[2px] text-[11px] font-bold leading-none text-paper/70">{s.key}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-1.5 text-[14px] font-bold uppercase tracking-wider text-paper/80">
          <span className="text-paper/60">Affinity</span>
          {c.affinity.map((a) => (
            <span key={a} className="flex items-center gap-1 rounded-md border-2 border-ink px-1.5 py-0.5 text-ink" style={{ background: SETS[a].color }}>
              <ElIcon set={a} size={14} /> {SETS[a].name}
            </span>
          ))}
          <span className="ml-auto text-paper/60">6 sets · {MOVES.length} moves</span>
        </div>
      </div>
    </article>
  );
}

export function CharacterSelect({ initial, onPick, onBack, onScroll, modalOpen }: {
  initial: CharId;
  onPick: (id: CharId) => void;
  onBack: () => void;
  onScroll: (id: CharId) => void;
  modalOpen: boolean;
}) {
  const [sel, setSel] = useState(Math.max(0, CHARS.findIndex((c) => c.id === initial)));
  const c = CHARS[sel];

  useEffect(() => {
    if (modalOpen) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd') setSel((s) => (s + 1) % CHARS.length);
      else if (e.key === 'ArrowLeft' || e.key === 'a') setSel((s) => (s + CHARS.length - 1) % CHARS.length);
      else if (e.key === 'Enter') {
        e.preventDefault();
        onPick(CHARS[sel].id);
      } else if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [sel, onPick, onBack, modalOpen]);

  return (
    <main className="speedlines fixed inset-0 flex flex-col overflow-hidden bg-night">
      <header className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-3 sm:px-5 [@media(max-height:480px)]:pb-1 [@media(max-height:480px)]:pt-1.5">
        <button className="btn btn-sm btn-ghost px-3" onClick={onBack} aria-label="Back to title">
          {Icon.left} <span className="hidden sm:inline">Back</span>
        </button>
        <h1 className="sticker flex-1 text-center text-[clamp(1.7rem,6vw,3rem)] text-paper [@media(max-height:480px)]:text-[1.5rem]">
          Choose your <span className="text-leaf">Shinobi</span>
        </h1>
        <button className="btn btn-sm btn-ghost px-3" onClick={() => onScroll(c.id)} aria-label="Open jutsu scroll">
          {Icon.scroll} <span className="hidden sm:inline">Scroll</span>
        </button>
      </header>

      {/* compact picker for small screens */}
      <div role="tablist" aria-label="Characters" className="grid shrink-0 grid-cols-3 gap-2 px-3 pb-2 lg:hidden">
        {CHARS.map((ch, i) => (
          <button
            key={ch.id}
            role="tab"
            aria-selected={i === sel}
            onClick={() => setSel(i)}
            className="display min-h-[46px] rounded-xl border-[3px] border-ink text-[1.35rem] text-ink transition-transform [@media(max-height:480px)]:min-h-[38px]"
            style={{ background: i === sel ? ch.color : '#3a315a', color: i === sel ? '#17121f' : '#f6ead2', boxShadow: i === sel ? '0 4px 0 #17121f' : '0 2px 0 #17121f', transform: i === sel ? 'translateY(-2px)' : 'none' }}
          >
            {ch.name}
          </button>
        ))}
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-2 sm:px-5">
        <div className="mx-auto grid max-w-[1240px] gap-4 lg:grid-cols-3">
          {CHARS.map((ch, i) => (
            <div key={ch.id} className={i === sel ? 'anim-rise' : 'hidden lg:block'}>
              <Card c={ch} active={i === sel} onSelect={() => setSel(i)} />
            </div>
          ))}
        </div>
      </div>

      <footer className="flex shrink-0 justify-center border-t-[3px] border-ink bg-ink/85 px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 [@media(max-height:480px)]:pb-[calc(8px+env(safe-area-inset-bottom))] [@media(max-height:480px)]:pt-1.5">
        <button className="btn btn-primary w-full max-w-md text-[1.6rem] [@media(max-height:480px)]:min-h-[40px] [@media(max-height:480px)]:text-[1.3rem]" onClick={() => onPick(c.id)}>
          Fight as {c.name}
        </button>
      </footer>
    </main>
  );
}
