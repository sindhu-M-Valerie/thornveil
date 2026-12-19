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
      <div className="title-art">
        <div className="title-ui">
        <nav className="main-menu" aria-label="Main menu">
          <button className="menu-button primary" onClick={() => { setPanel(''); setScreen('game'); }}>Play Realm I</button>
          <button className="menu-button" onClick={() => setPanel('story')}>Story</button>
          <button className="menu-button" onClick={() => setPanel('settings')}>Settings</button>
          <button className="menu-button" onClick={() => setPanel('credits')}>Credits</button>
        </nav>
        </div>
      </div>
      {panel && <div className="modal-backdrop" onMouseDown={() => setPanel('')}>
        <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
          <button className="close" onClick={() => setPanel('')} aria-label="Close">×</button>
          {panel === 'story' && <><p className="eyebrow">THE OLD KINGDOM</p><h2>A kingdom reclaimed by thorns</h2><p>Beyond the ruined archways lies a kingdom lost to time. Its dungeons are silent, its fairy gardens forgotten, and an ancient guardian sleeps beneath the cathedral.</p><p>Follow the rose-marked paths, gather the relics, and uncover what waits at the heart of Thornveil.</p></>}
          {panel === 'settings' && <><p className="eyebrow">GAME OPTIONS</p><h2>Settings</h2><p>Use A / D or the Left / Right Arrow keys to move. Press Space, W or Up Arrow to jump.</p></>}
          {panel === 'credits' && <><p className="eyebrow">A WORLD IN THE MAKING</p><h2>THORNVEIL</h2><p>An independent gothic fantasy game project. Built with React, Vite and HTML Canvas.</p></>}
          <button className="menu-button primary modal-action" onClick={() => setPanel('')}>Return</button>
        </section>
      </div>}
    </section> : <section className="game-screen">
      <header className="game-hud"><div><p className="eyebrow">REALM I</p><h2>The Thornbound Ruins</h2></div><div className="hud-right"><span>MOVE A / D OR ← / →</span><span>JUMP SPACE / W / ↑</span><span>RESTART R</span><button onClick={() => setScreen('title')}>Main menu</button></div></header>
      <div className="canvas-wrap"><canvas ref={canvasRef} aria-label="Playable Realm I: The Thornbound Ruins. Move with A and D or arrow keys; jump with Space." /><p className="prototype-label">REALM I · THE THORNBOUND RUINS</p></div>
    </section>}
  </main>;
}
