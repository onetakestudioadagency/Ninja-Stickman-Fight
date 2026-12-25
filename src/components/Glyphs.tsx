import { SETS, SIGNS } from '../game/data';

export function SignGlyph({ id, size = 24, stroke = 2.4, className }: { id: number; size?: number | string; stroke?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={SIGNS[id].path} />
    </svg>
  );
}

export function ElIcon({ set, size = 18, className }: { set: number; size?: number | string; className?: string }) {
  const s = SETS[set];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true"
      fill={s.iconStroke ? 'none' : 'currentColor'} stroke={s.iconStroke ? 'currentColor' : 'none'} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d={s.icon} />
    </svg>
  );
}

/** A hand-sign sequence as small chips: glyph + the key / column number. */
export function SignSeq({ signs, lit = 0, color, dim = false, big = false }: { signs: number[]; lit?: number; color: string; dim?: boolean; big?: boolean }) {
  return (
    <span className="inline-flex items-center gap-[3px]" aria-label={signs.map((s) => SIGNS[s].name).join(', ')}>
      {signs.map((s, i) => {
        const on = i < lit;
        return (
          <span
            key={i}
            className={`inline-flex items-center justify-center gap-[1px] rounded-[5px] border font-bold leading-none ${big ? 'h-[24px] px-[4px] text-[14px]' : 'h-[19px] px-[2.5px] text-[12px]'}`}
            style={{
              background: on ? color : '#17121f',
              color: on ? '#17121f' : '#f6ead2',
              borderColor: on ? '#17121f' : dim ? '#3c335c' : color,
              opacity: dim ? 0.45 : 1,
            }}
          >
            <SignGlyph id={s} size={big ? 15 : 12} stroke={2.8} />
            <span>{s + 1}</span>
          </span>
        );
      })}
    </span>
  );
}

export const Icon = {
  punch: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 10a2 2 0 0 1 2-2h8.5A3.5 3.5 0 0 1 19 11.5V14a5 5 0 0 1-5 5H9.5A4.5 4.5 0 0 1 5 14.5z" />
      <path d="M9 8v4M12.3 8v4M15.6 8.4V12M5 13h5.5" />
    </svg>
  ),
  block: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l7 2.8v5.4c0 4.6-3.2 8-7 9.8-3.8-1.8-7-5.2-7-9.8V5.8z" />
      <path d="M12 7.5v9" />
    </svg>
  ),
  special: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 12a2 2 0 1 1 2-2 5 5 0 1 1-6.5 2 8 8 0 1 0 11.5-7" />
    </svg>
  ),
  pause: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.5" height="14" rx="1.2" /><rect x="13.5" y="5" width="4.5" height="14" rx="1.2" /></svg>
  ),
  scroll: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 4h11a2 2 0 0 1 2 2v1h-4M7 4a2 2 0 0 0-2 2v11a3 3 0 0 0 3 3h8a2 2 0 0 0 2-2V7M9 9h5M9 12.5h5M9 16h3" />
    </svg>
  ),
  soundOn: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5h3l5-4v13l-5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </svg>
  ),
  soundOff: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9.5h3l5-4v13l-5-4H4zM16 9.5l5 5M21 9.5l-5 5" />
    </svg>
  ),
  left: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg>
  ),
  right: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.5 5.5L16 12l-6.5 6.5" /></svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
  ),
};

/** Shuriken-and-swirl emblem used as the game's mark. */
export function Emblem({ size = 64 }: { size?: number | string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <g stroke="#17121f" strokeWidth="3" strokeLinejoin="round">
        <path d="M32 3l7 18 22 11-22 11-7 18-7-18L3 32l22-11z" fill="#dfe6ee" />
        <circle cx="32" cy="32" r="12.5" fill="#ff8a1f" />
      </g>
      <path d="M32 32a3 3 0 1 1 3-3 6.5 6.5 0 1 1-9 3 9.5 9.5 0 0 0 14.5 6" fill="none" stroke="#17121f" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
