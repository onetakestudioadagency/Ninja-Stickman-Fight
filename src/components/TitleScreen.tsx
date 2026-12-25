import { useEffect } from 'react';
import { MOVES } from '../game/data';
import { Emblem } from './Glyphs';
import { HeroCanvas } from './StickCanvas';

export function TitleScreen({ onPlay, onScroll, onHow, best, mastered, modalOpen }: {
  onPlay: () => void;
  onScroll: () => void;
  onHow: () => void;
  best: { score: number; level: number };
  mastered: number;
  modalOpen: boolean;
}) {
  useEffect(() => {
    if (modalOpen) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) onPlay();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onPlay, modalOpen]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-night">
      <HeroCanvas theme={1} />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/10 to-transparent" />
      <div className="relative z-10 flex h-full flex-col items-center px-4 pt-[max(14px,4vh)] text-center">
        <div className="anim-rise flex items-center gap-2 rounded-full border-2 border-ink bg-ink/80 py-1 pl-1.5 pr-4">
          <Emblem size={30} />
          <span className="text-[clamp(0.8rem,2vh,1rem)] font-bold uppercase tracking-[0.24em] text-paper">Ninja Stickman Fighting</span>
        </div>
        <h1 className="sticker anim-floaty mt-[1.5vh] text-[min(19vw,15.5vh)] landscape:text-[min(11.5vw,19vh)]">
          <span className="block text-paper landscape:inline">Stick</span>{' '}
          <span className="block text-leaf landscape:inline">Shinobi</span>
        </h1>
        <p className="anim-rise mt-[1.6vh] max-w-lg text-[clamp(1rem,2.6vh,1.3rem)] font-bold leading-tight text-paper [text-shadow:0_2px_0_#17121f,0_0_12px_rgba(23,18,31,0.9)]">
          Weave hand signs, unleash {MOVES.length} jutsu and outlast every level.
        </p>
        <div className="anim-rise mt-[2.4vh] flex flex-wrap items-center justify-center gap-x-3 gap-y-3" style={{ animationDelay: '0.08s' }}>
          <button className="btn btn-primary px-9 text-[1.7rem]" onClick={onPlay} autoFocus>
            Play
          </button>
          <button className="btn btn-ghost" onClick={onScroll}>
            Jutsu Scroll
          </button>
          <button className="btn btn-ghost" onClick={onHow}>
            How to play
          </button>
        </div>
        <div className="anim-rise absolute inset-x-0 bottom-[max(10px,1.6vh)] flex flex-wrap justify-center gap-2 px-3 text-[14px] font-bold uppercase tracking-wider text-paper" style={{ animationDelay: '0.16s' }}>
          <span className="rounded-md border-2 border-ink bg-ink/80 px-2.5 py-1">
            Best <span className="text-sun">{best.score.toLocaleString()}</span>
          </span>
          <span className="rounded-md border-2 border-ink bg-ink/80 px-2.5 py-1">
            Top level <span className="text-sun">{best.level || '–'}</span>
          </span>
          <span className="rounded-md border-2 border-ink bg-ink/80 px-2.5 py-1">
            Jutsu <span className="text-sun">{mastered}/{MOVES.length}</span>
          </span>
        </div>
      </div>
    </main>
  );
}
