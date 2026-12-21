import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine.js';
import { GameAudio } from './engine/Audio.js';
import { loadSave, clearSave } from './engine/Save.js';
import { LEVELS } from './levels/index.js';

const NUMERALS = ['I', 'II', 'III'];

const params = new URLSearchParams(window.location.search);
const devLevel = params.has('level') ? Math.min(Math.max(Number(params.get('level')) - 1, 0), LEVELS.length - 1) : null;

// one shared sound system for the whole page; it wakes up on the first click or key press
const audio = new GameAudio();

export default function App() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const launchRef = useRef({ resume: null, story: false });
  const [screen, setScreen] = useState(devLevel !== null || params.has('finale') || params.has('epilogue') ? 'game' : 'title');
  const [realm, setRealm] = useState(LEVELS[devLevel ?? (params.has('finale') || params.has('epilogue') ? LEVELS.length - 1 : 0)]);
  const [panel, setPanel] = useState('');
  const [rotateOk, setRotateOk] = useState(false);
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|Snapchat|LinkedInApp|Line\//i.test(navigator.userAgent || '');
  const [copied, setCopied] = useState(false);
  const copyLink = () => { try { navigator.clipboard.writeText(window.location.href.split('?')[0]).then(() => setCopied(true)); } catch (e) { setCopied(false); } };
  const [muted, setMuted] = useState(audio.muted);
  const [touch, setTouch] = useState(() => {
    try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; }
  });

  // stop the browser from zooming or pinching when two fingers are on the screen (move + jump) or on rapid double taps
  useEffect(() => {
    const stop = e => e.preventDefault();
    const multi = e => { if (e.touches && e.touches.length > 1) e.preventDefault(); };
    let lastEnd = 0;
    const end = e => { const n = Date.now(); if (n - lastEnd < 350) e.preventDefault(); lastEnd = n; };
    const opt = { passive: false };
    ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach(t => document.addEventListener(t, stop, opt));
    document.addEventListener('touchstart', multi, opt);
    document.addEventListener('touchmove', multi, opt);
    document.addEventListener('touchend', end, opt);
    return () => {
      ['gesturestart', 'gesturechange', 'gestureend', 'dblclick'].forEach(t => document.removeEventListener(t, stop, opt));
      document.removeEventListener('touchstart', multi, opt);
      document.removeEventListener('touchmove', multi, opt);
      document.removeEventListener('touchend', end, opt);
    };
  }, []);

  useEffect(() => {
    const onTouch = () => setTouch(true);
    window.addEventListener('touchstart', onTouch, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', onTouch);
  }, []);

  useEffect(() => {
    if (screen !== 'game' || !canvasRef.current) return;
    const launch = launchRef.current;
    const engine = new GameEngine(canvasRef.current, {
      startLevel: devLevel ?? (params.has('finale') || params.has('epilogue') ? LEVELS.length - 1 : 0),
      startX: params.has('x') ? Number(params.get('x')) : undefined,
      finale: params.has('finale'),
      ending: params.get('ending') || undefined,
      epilogue: params.has('epilogue'),
      skipIntro: params.has('skipintro'),
      t: params.has('t') ? Number(params.get('t')) : undefined,
      resume: launch.resume,
      story: launch.story,
      audio,
      onMute: setMuted,
      onLevelChange: level => setRealm(level),
    });
    engineRef.current = engine;
    if (params.has('debug')) window.__engine = engine;
    engine.start();
    return () => { engine.stop(); engineRef.current = null; };
  }, [screen]);

  // on phones: go fullscreen and ask for landscape (Android Chrome supports both; iPhones ignore it quietly)
  const goLandscape = () => {
    try {
      const el = document.documentElement;
      if (touch && !document.fullscreenElement && el.requestFullscreen) {
        Promise.resolve(el.requestFullscreen()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
      }
    } catch (e) { /* not supported */ }
  };
  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else document.documentElement.requestFullscreen?.()?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
    } catch (e) { /* not supported */ }
  };

  const startGame = (resume) => {
    audio.unlock();
    goLandscape();
    launchRef.current = { resume, story: !resume };
    setPanel('');
    setScreen('game');
  };

  const onPlay = () => {
    audio.unlock();
    const saved = loadSave();
    if (saved && saved.level > 0) setPanel('continue'); else startGame(null);
  };

  const toggleSound = () => { audio.unlock(); setMuted(audio.toggle()); };

  // touch buttons act like held keys
  const hold = key => ({
    onContextMenu: e => e.preventDefault(),
    onPointerDown: e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); engineRef.current?.virtualKey(key, true); },
    onPointerUp: () => engineRef.current?.virtualKey(key, false),
    onPointerCancel: () => engineRef.current?.virtualKey(key, false),
    onLostPointerCapture: () => engineRef.current?.virtualKey(key, false),
  });

  const saved = panel === 'continue' ? loadSave() : null;

  return <main className={`app-shell${rotateOk ? ' portrait-ok' : ''}`}>
    {!rotateOk && <div className="rotate-hint" role="alert">
      <span className="rot-icon" aria-hidden="true">📱</span>
      <h3>Turn your phone sideways</h3>
      <p>Thornveil plays best in landscape. Rotate your phone to continue. If it will not turn, switch off your phone's rotation lock.</p>
      {inApp && <p className="inapp-tip">Opened from Instagram or another app? Its built-in browser often cannot rotate. Tap the ⋯ menu and choose “Open in browser”, or copy the link below and paste it into Chrome or Safari.</p>}
      {inApp && <button onClick={copyLink}>{copied ? 'Link copied ✓' : 'Copy game link'}</button>}
      <button onClick={() => setRotateOk(true)}>Play anyway</button>
    </div>}
    {screen === 'title' ? <section className="title-screen">
      <div className="title-art">
        <div className="title-ui">
        <nav className="main-menu" aria-label="Main menu">
          <button className="hotspot hs-play" aria-label="Play" onClick={onPlay}><span>Play</span></button>
          <button className="hotspot hs-story" aria-label="Story" onClick={() => setPanel('story')}><span>Story</span></button>
          <button className="hotspot hs-settings" aria-label="Settings" onClick={() => setPanel('settings')}><span>Settings</span></button>
          <button className="hotspot hs-credits" aria-label="Credits" onClick={() => setPanel('credits')}><span>Credits</span></button>
        </nav>
        </div>
      </div>
      {panel && <div className="modal-backdrop" onMouseDown={() => setPanel('')}>
        <section className="modal" role="dialog" aria-modal="true" onMouseDown={e => e.stopPropagation()}>
          <button className="close" onClick={() => setPanel('')} aria-label="Close">×</button>
          {panel === 'continue' && saved && <>
            <p className="eyebrow">YOUR JOURNEY</p><h2>Welcome back</h2>
            <p>Your progress is saved. You reached Realm {NUMERALS[saved.level]}: {LEVELS[saved.level].title}.</p>
            <button className="menu-button primary modal-action" onClick={() => startGame(saved)}>Continue · Realm {NUMERALS[saved.level]}</button>
            <button className="menu-button modal-action" onClick={() => { clearSave(); startGame(null); }}>New game</button>
          </>}
          {panel === 'story' && <><p className="eyebrow">THE OLD KINGDOM</p><h2>A kingdom reclaimed by thorns</h2><p>Thornveil was a kingdom of light, until the moon cracked and the roses rose up to claim what was left. Its pieces lie scattered through three realms.</p><p>Gather the moon fragments, find the blood roses that hide off the beaten path, and carry the old magic toward the Hollow Cathedral, where something ancient sleeps.</p></>}
          {panel === 'settings' && <><p className="eyebrow">GAME OPTIONS</p><h2>Settings</h2><p>Move with A / D or the Left / Right arrows. Jump with Space, W or Up. Once the mourning fairy has blessed you, jump again in mid-air to leap twice.</p><p>Press M at any time to mute or unmute the sound. On a phone or tablet, use the on-screen buttons.</p><button className="menu-button modal-action" onClick={toggleSound}>Sound: {muted ? 'off' : 'on'}</button></>}
          {panel === 'credits' && <><p className="eyebrow">A WORLD IN THE MAKING</p><h2>THORNVEIL</h2><p>An independent gothic fantasy game project. Built with React, Vite and HTML Canvas. All sound is generated live in your browser.</p><p>© 2026 Sindhu. All rights reserved. THORNVEIL™ and its story, art direction and code may not be copied or reused without written permission.</p></>}
          {panel !== 'continue' && <button className="menu-button primary modal-action" onClick={() => setPanel('')}>Return</button>}
        </section>
      </div>}
    </section> : <section className="game-screen">
      <header className="game-hud"><div><p className="eyebrow">REALM {realm.numeral}</p><h2>{realm.title}</h2></div><div className="hud-right"><span>MOVE A / D OR ← / →</span><span>JUMP SPACE / W / ↑ (AGAIN IN AIR AFTER THE FAIRY'S BLESSING)</span><span>RISE AGAIN R</span><button onClick={toggleSound} aria-label="Toggle sound">Sound: {muted ? 'off' : 'on'}</button>{document.fullscreenEnabled && <button className="fs-btn" onClick={toggleFullscreen} aria-label="Toggle fullscreen">⛶</button>}<button onClick={() => setScreen('title')}>Menu</button></div></header>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} onPointerDown={e => { audio.unlock(); const r = e.currentTarget.getBoundingClientRect(); engineRef.current?.tapAt(e.clientX - r.left, e.clientY - r.top); }} aria-label={`Playable Realm ${realm.numeral}: ${realm.title}. Move with A and D or arrow keys; jump with Space.`} />
        <p className="prototype-label">REALM {realm.numeral} · {realm.title.toUpperCase()}</p>
        {touch && <div className="touch-controls">
          <div className="touch-left">
            <button className="touch-btn" aria-label="Move left" {...hold('a')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg>
            </button>
            <button className="touch-btn" aria-label="Move right" {...hold('d')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
            </button>
          </div>
          <div className="touch-right">
            <button className="touch-btn touch-jump" aria-label="Jump" {...hold('w')}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 11 6-6 6 6" /><path d="m6 18 6-6 6 6" /></svg>
            </button>
          </div>
        </div>}
      </div>
    </section>}
  </main>;
}
