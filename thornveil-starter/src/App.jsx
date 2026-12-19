import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine.js';

const levels = [
  { numeral: 'I', title: 'The Thornbound Ruins', description: 'Forgotten corridors, broken stairs and rose-swallowed arches.' },
  { numeral: 'II', title: 'The Forgotten Fairy Garden', description: 'An abandoned courtyard where the old magic still stirs.' },
  { numeral: 'III', title: 'The Hollow Cathedral', description: 'The last sanctuary — and the place where the guardian sleeps.' },
];

export default function App() {
  const canvasRef = useRef(null);
  const [screen, setScreen] = useState('title');
  const [panel, setPanel] = useState('');
  useEffect(() => {
    if (screen !== 'game' || !canvasRef.current) return;
    const engine = new GameEngine(canvasRef.current);
    engine.start();
    return () => engine.stop();
  }, [screen]);

  return <main className="app-shell">
    {screen === 'title' ? <section className="title-screen">
      <div className="title-overlay" />
      <div className="title-ui">
        <p className="eyebrow">A GOTHIC FANTASY ADVENTURE</p>
        <h1>THORNVEIL</h1>
        <div className="ornament">❧ ✧ ❧</div>
        <p className="tagline">A forgotten kingdom. A secret beneath the thorns.</p>
        <nav className="main-menu" aria-label="Main menu">
          <button className="menu-button primary" onClick={() => { setPanel(''); setScreen('game'); }}>Play</button>
          <button className="menu-button" onClick={() => setPanel('story')}>Story</button>
          <button className="menu-button" onClick={() => setPanel('realms')}>Realms</button>
          <button className="menu-button" onClick={() => setPanel('credits')}>Credits</button>
        </nav>
        <p className="footer-note">THREE REALMS · ONE FORGOTTEN KINGDOM</p>
      </div>
      {panel && <div className="modal-backdrop" onMouseDown={() => setPanel('')}>
        <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
          <button className="close" onClick={() => setPanel('')} aria-label="Close">×</button>
          {panel === 'story' && <><p className="eyebrow">THE OLD KINGDOM</p><h2>A kingdom reclaimed by thorns</h2><p>Beyond the ruined archways lies a kingdom lost to time. Its dungeons are silent, its fairy gardens forgotten, and an ancient guardian sleeps beneath the cathedral.</p><p>Follow the rose-marked paths, gather the relics, and uncover what waits at the heart of Thornveil.</p></>}
          {panel === 'realms' && <><p className="eyebrow">THE THREE REALMS</p><h2>Choose your path</h2>{levels.map(l => <article className="realm-row" key={l.numeral}><span>{l.numeral}</span><div><h3>{l.title}</h3><p>{l.description}</p></div></article>)}</>}
          {panel === 'credits' && <><p className="eyebrow">A WORLD IN THE MAKING</p><h2>THORNVEIL</h2><p>An independent gothic fantasy game project. Built with React, Vite and HTML Canvas.</p></>}
          <button className="menu-button primary modal-action" onClick={() => setPanel('')}>Return</button>
        </section>
      </div>}
    </section> : <section className="game-screen">
      <header className="game-hud"><div><p className="eyebrow">REALM I</p><h2>The Thornbound Ruins</h2></div><div className="hud-right"><span>MOVE A / D OR ← / →</span><span>JUMP SPACE / W / ↑</span><button onClick={() => setScreen('title')}>Main menu</button></div></header>
      <div className="canvas-wrap"><canvas ref={canvasRef} aria-label="Playable THORNVEIL prototype. Move with A and D or arrow keys; jump with Space." /><p className="prototype-label">ENGINE PROTOTYPE · FINAL ILLUSTRATED LEVEL ART IS BEING INTEGRATED</p></div>
    </section>}
  </main>;
}
