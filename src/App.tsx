import { useCallback, useEffect, useMemo, useState } from 'react';
import { CHARS, type CharId } from './game/data';
import { loadBest, loadMastered } from './game/engine';
import { sfx } from './game/audio';
import { TitleScreen } from './components/TitleScreen';
import { CharacterSelect } from './components/CharacterSelect';
import { GameScreen } from './components/GameScreen';
import { HowTo, JutsuScroll } from './components/JutsuScroll';

type Screen = 'title' | 'select' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [charId, setCharId] = useState<CharId>(() => {
    try {
      const saved = localStorage.getItem('stick-shinobi.char');
      if (CHARS.some((c) => c.id === saved)) return saved as CharId;
    } catch { /* storage unavailable */ }
    return 'hayate';
  });
  const [modal, setModal] = useState<'scroll' | 'how' | null>(null);
  const [scrollChar, setScrollChar] = useState<CharId | null>(null);

  // re-read saved progress whenever we come back to a menu
  const best = useMemo(() => loadBest(), [screen]);
  const mastered = useMemo(() => loadMastered(), [screen, modal]);

  useEffect(() => {
    const unlock = () => sfx.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const go = useCallback((s: Screen) => {
    sfx.play('ui');
    setScreen(s);
  }, []);
  const toSelect = useCallback(() => go('select'), [go]);
  const toTitle = useCallback(() => go('title'), [go]);
  const pick = useCallback((id: CharId) => {
    setCharId(id);
    try {
      localStorage.setItem('stick-shinobi.char', id);
    } catch { /* storage unavailable */ }
    go('game');
  }, [go]);
  const closeModal = useCallback(() => setModal(null), []);

  return (
    <>
      {screen === 'title' && (
        <TitleScreen
          best={best}
          mastered={mastered.length}
          modalOpen={modal !== null}
          onPlay={toSelect}
          onScroll={() => { setScrollChar(null); setModal('scroll'); }}
          onHow={() => setModal('how')}
        />
      )}
      {screen === 'select' && (
        <CharacterSelect
          initial={charId}
          modalOpen={modal !== null}
          onPick={pick}
          onBack={toTitle}
          onScroll={(id) => { setScrollChar(id); setModal('scroll'); }}
        />
      )}
      {screen === 'game' && <GameScreen key={charId} charId={charId} onQuit={toSelect} />}
      {screen !== 'game' && modal === 'scroll' && (
        <JutsuScroll onClose={closeModal} mastered={mastered} char={scrollChar ? CHARS.find((c) => c.id === scrollChar) : undefined} />
      )}
      {screen !== 'game' && modal === 'how' && <HowTo onClose={closeModal} />}
    </>
  );
}
