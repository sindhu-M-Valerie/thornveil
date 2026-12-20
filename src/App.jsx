import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine.js';
import { LEVELS } from './levels/index.js';

const levels = [
  { numeral: 'I', title: 'The Thornbound Ruins', description: 'Forgotten corridors, broken stairs and rose-swallowed arches.' },
  { numeral: 'II', title: 'The Forgotten Fairy Garden', description: 'An abandoned courtyard where the old magic still stirs.' },
  { numeral: 'III', title: 'The Hollow Cathedral', description: 'The last sanctuary — and the place where the guardian sleeps.' },
];

const params = new URLSearchParams(window.location.search);
const devLevel = params.has('level') ? Math.min(Math.max(Number(params.get('level')) - 1, 0), LEVELS.length - 1) : null;

export default function App() {
  const canvasRef = useRef(null);
  const [screen, setScreen] = useState(devLevel !== null || params.has('finale') ? 'game' : 'title');
  const [realm, setRealm] = useState(LEVELS[devLevel ?? (params.has('finale') ? LEVELS.length - 1 : 0)]);
  const [panel, setPanel] = useState('');
  useEffect(() => {
    if (screen !== 'game' || !canvasRef.current) return;
    const engine = new GameEngine(canvasRef.current, {
      startLevel: devLevel ?? (params.has('finale') ? LEVELS.length - 1 : 0),
      startX: params.has('x') ? Number(params.get('x')) : undefined,
      finale: params.has('finale'),
      skipIntro: params.has('skipintro'),
      t: params.has('t') ? Number(params.get('t')) : undefined,
      onLevelChange: level => setRealm(level),
    });
    engine.start();
    return () => engine.stop();
  }, [screen]);

  return <main className="app-shell">
    {screen === 'title' ? <section className="title-screen">
      <div className="title-art">
        <div className="title-ui">
        <nav className="main-menu" aria-label="Main menu">
          <button className="hotspot hs-play" aria-label="Play Realm I" onClick={() => { setPanel(''); setScreen('game'); }}><span>Play</span></button>
          <button className="hotspot hs-story" aria-label="Story" onClick={() => setPanel('story')}><span>Story</span></button>
          <button className="hotspot hs-settings" aria-label="Settings" onClick={() => setPanel('settings')}><span>Settings</span></button>
          <button className="hotspot hs-credits" aria-label="Credits" onClick={() => setPanel('credits')}><span>Credits</span></button>
        </nav>
        </div>
      </div>
      {panel && <div className="modal-backdrop" onMouseDown={() => setPanel('')}>
        <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
          <button className="close" onClick={() => setPanel('')} aria-label="Close">×</button>
          {panel === 'story' && <><p className="eyebrow">THE OLD KINGDOM</p><h2>A kingdom reclaimed by thorns</h2><p>Beyond the ruined archways lies a kingdom lost to time. Its dungeons are silent, its fairy gardens forgotten, and an ancient guardian sleeps beneath the cathedral.</p><p>Follow the rose-marked paths, gather the relics, and uncover what waits at the heart of Thornveil.</p></>}
          {panel === 'settings' && <><p className="eyebrow">GAME OPTIONS</p><h2>Settings</h2><p>Use A / D or the Left / Right Arrow keys to move. Press Space, W or Up Arrow to jump. Once the mourning fairy has blessed you, jump again in mid-air to leap twice.</p></>}
          {panel === 'credits' && <><p className="eyebrow">A WORLD IN THE MAKING</p><h2>THORNVEIL</h2><p>An independent gothic fantasy game project. Built with React, Vite and HTML Canvas.</p></>}
          <button className="menu-button primary modal-action" onClick={() => setPanel('')}>Return</button>
        </section>
      </div>}
    </section> : <section className="game-screen">
      <header className="game-hud"><div><p className="eyebrow">REALM {realm.numeral}</p><h2>{realm.title}</h2></div><div className="hud-right"><span>MOVE A / D OR ← / →</span><span>JUMP SPACE / W / ↑ (AGAIN IN AIR AFTER THE FAIRY'S BLESSING)</span><span>RISE AGAIN R</span><button onClick={() => setScreen('title')}>Main menu</button></div></header>
      <div className="canvas-wrap"><canvas ref={canvasRef} aria-label="Playable Realm I: The Thornbound Ruins. Move with A and D or arrow keys; jump with Space." /><p className="prototype-label">REALM {realm.numeral} · {realm.title.toUpperCase()}</p></div>
    </section>}
  </main>;
}
