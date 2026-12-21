// Thornveil sound: everything is synthesised with the Web Audio API, so the game
// needs no audio files. To use real music later, drop mp3 files in public/assets/audio
// and see the note at the bottom of this file.

const midi = m => 440 * Math.pow(2, (m - 69) / 12);
const MUTE_KEY = 'thornveil.muted';

// one musical mood per realm: root note (MIDI), pad chord (semitones), bell scale
const MOODS = {
  1: { root: 45, chord: [0, 7, 12, 15], scale: [0, 3, 5, 7, 10, 12, 15, 17], bell: 3.6, cutoff: 700 },
  2: { root: 38, chord: [0, 7, 12, 16], scale: [0, 2, 4, 7, 9, 12, 14, 16], bell: 3.1, cutoff: 900 },
  3: { root: 42, chord: [0, 6, 12, 15], scale: [0, 3, 6, 7, 10, 12, 15, 18], bell: 4.2, cutoff: 560 },
  // the three endings: a warm dawn, a slow crimson lullaby, and a bright, blooming major
  mend: { root: 50, chord: [0, 7, 12, 16, 19], scale: [0, 2, 4, 7, 9, 12, 14, 16], bell: 2.2, cutoff: 2400 },
  keep: { root: 38, chord: [0, 7, 12, 15], scale: [0, 3, 5, 7, 10, 12, 15], bell: 5.4, cutoff: 800 },
  reborn: { root: 55, chord: [0, 7, 12, 16, 19, 23], scale: [0, 2, 4, 7, 9, 11, 14, 16], bell: 1.5, cutoff: 3200 },
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    try { this.muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* storage blocked: fine */ }
    this.mood = 0;
    this.boss = false;
    this.nodes = [];
    this.timers = [];
    this.lastPlayed = {};
  }

  /* Browsers only allow sound after a click or key press, so call this from one. */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp); comp.connect(this.ctx.destination);
        this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.55; this.musicBus.connect(this.master);
        this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.8; this.sfxBus.connect(this.master);
        // a soft echo that the bells and chimes share
        this.echoIn = this.ctx.createGain();
        const delay = this.ctx.createDelay(1.5); delay.delayTime.value = 0.43;
        const fb = this.ctx.createGain(); fb.gain.value = 0.38;
        const damp = this.ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 1800;
        this.echoIn.connect(delay); delay.connect(damp); damp.connect(fb); fb.connect(delay); damp.connect(this.master);
        document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
        });
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { this.ctx = null; }
  }

  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch (e) { /* ignore */ }
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  /* -------------------------------------------------------------- building blocks */
  tone({ f, type = 'sine', dur = 0.3, vol = 0.2, slide = 0, delay = 0, attack = 0.005, echo = 0, bus }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || this.sfxBus);
    if (echo) { const e = c.createGain(); e.gain.value = echo; g.connect(e); e.connect(this.echoIn); }
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise({ dur = 0.2, vol = 0.2, freq = 1200, q = 0.7, type = 'lowpass', delay = 0, slide = 0 }) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfxBus);
    s.start(t); s.stop(t + dur + 0.05);
  }

  /* ------------------------------------------------------------------ sound effects */
  play(name, arg = 0) {
    if (!this.ctx || this.muted) return;
    // stop a sound from machine-gunning
    const now = this.ctx.currentTime;
    const gap = { step: 0.2, wisp: 0.4, vine: 0.35, warn: 0.25 }[name] || 0.04;
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < gap) return;
    this.lastPlayed[name] = now;
    const pent = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
    switch (name) {
      case 'step': this.noise({ dur: 0.07, vol: 0.05, freq: 500 + Math.random() * 300 }); break;
      case 'jump': this.tone({ f: 300, slide: 2.2, dur: 0.18, vol: 0.09, type: 'triangle' }); break;
      case 'doubleJump':
        this.tone({ f: 520, slide: 2.4, dur: 0.22, vol: 0.09, type: 'triangle' });
        [0, 1, 2].forEach(i => this.tone({ f: midi(88 + i * 4), dur: 0.35, vol: 0.05, delay: 0.04 * i, echo: 0.4 }));
        break;
      case 'land': this.noise({ dur: 0.14, vol: 0.13, freq: 380 }); this.tone({ f: 110, slide: 0.6, dur: 0.14, vol: 0.12 }); break;
      case 'chime': {
        // a little wind-chime: a bright metallic strike that rises with each fragment, then a tinkling cascade
        const n = pent[Math.min(arg, pent.length - 1)];
        const strike = (semi, delay, vol) => {
          const f = midi(79 + semi);
          this.tone({ f, dur: 1.6, vol, delay, echo: 0.6 });
          this.tone({ f: f * 2.76, dur: 0.9, vol: vol * 0.35, delay, echo: 0.5 });
          this.tone({ f: f * 5.4, dur: 0.45, vol: vol * 0.15, delay, echo: 0.4 });
        };
        strike(n, 0, 0.12);
        [7, 12, 16].forEach((d, i) => strike(n + d, 0.09 + i * 0.075, 0.06));
        break;
      }
      case 'moonFull':
        // a full shower of chimes
        [0, 4, 7, 12, 16, 19, 24, 28].forEach((s, i) => {
          const f = midi(76 + s);
          this.tone({ f, dur: 2.6, vol: 0.09, delay: i * 0.12, echo: 0.7 });
          this.tone({ f: f * 2.76, dur: 1.2, vol: 0.03, delay: i * 0.12, echo: 0.6 });
        });
        break;
      case 'rose':
        [0, 3, 7, 10, 14].forEach((s, i) => this.tone({ f: midi(67 + s), type: 'triangle', dur: 1.1, vol: 0.1, delay: i * 0.08, echo: 0.6 }));
        break;
      case 'hurt':
        this.tone({ f: 220, slide: 0.35, dur: 0.35, vol: 0.18, type: 'sawtooth' });
        this.noise({ dur: 0.25, vol: 0.16, freq: 1500, slide: 0.25 });
        break;
      case 'death':
        [0, 1, 2, 3].forEach(i => this.tone({ f: midi(64 - i * 3), dur: 0.9, vol: 0.12, delay: i * 0.22, type: 'triangle', echo: 0.5 }));
        break;
      case 'lantern':
        this.tone({ f: midi(60), dur: 1.4, vol: 0.14, echo: 0.6 });
        this.tone({ f: midi(67), dur: 1.4, vol: 0.1, delay: 0.1, echo: 0.6 });
        this.noise({ dur: 0.5, vol: 0.05, freq: 600, slide: 3, type: 'bandpass' });
        break;
      case 'blip': this.tone({ f: 640 + Math.random() * 60, dur: 0.05, vol: 0.05, type: 'square' }); break;
      case 'bless':
        [0, 4, 7, 11, 14, 19].forEach((s, i) => this.tone({ f: midi(72 + s), dur: 2.4, vol: 0.09, delay: i * 0.16, echo: 0.7 }));
        break;
      case 'gate':
        [0, 7, 12, 19].forEach((s, i) => this.tone({ f: midi(55 + s), dur: 2.2, vol: 0.1, delay: i * 0.12, type: 'triangle', echo: 0.5 }));
        break;
      case 'wisp': this.tone({ f: 700 + Math.random() * 200, dur: 0.5, vol: 0.03, slide: 0.7, echo: 0.5 }); break;
      case 'vine': this.noise({ dur: 0.18, vol: 0.1, freq: 2200, type: 'bandpass', q: 2 }); this.tone({ f: 180, slide: 1.8, dur: 0.14, vol: 0.06, type: 'sawtooth' }); break;
      case 'warn': this.tone({ f: 330, dur: 0.12, vol: 0.05, type: 'square' }); break;
      case 'stone': this.noise({ dur: 0.35, vol: 0.28, freq: 300 }); this.tone({ f: 70, slide: 0.5, dur: 0.35, vol: 0.2 }); break;
      case 'fire': this.noise({ dur: 0.7, vol: 0.2, freq: 2400, slide: 0.2 }); this.tone({ f: 90, dur: 0.7, vol: 0.1, type: 'sawtooth', slide: 0.6 }); break;
      case 'roar':
        this.tone({ f: 85, dur: 2.2, vol: 0.28, type: 'sawtooth', slide: 0.55 });
        this.tone({ f: 60, dur: 2.2, vol: 0.2, type: 'square', slide: 0.6, delay: 0.05 });
        this.noise({ dur: 2.0, vol: 0.2, freq: 900, slide: 0.25 });
        break;
      case 'victory':
        [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => this.tone({ f: midi(60 + s), dur: 2.6, vol: 0.1, delay: i * 0.14, type: 'triangle', echo: 0.7 }));
        break;
      default: break;
    }
  }

  /* ----------------------------------------------------------------------- music */
  music(realm) {
    this.stopMusic();
    this.mood = realm;
    if (!this.ctx || !MOODS[realm]) return;
    const c = this.ctx, m = MOODS[realm];
    this.musicOut = c.createGain();
    this.musicOut.gain.setValueAtTime(0.0001, c.currentTime);
    this.musicOut.gain.exponentialRampToValueAtTime(1, c.currentTime + 3);
    this.musicOut.connect(this.musicBus);
    // slow breathing filter over a warm drone
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.cutoff; lp.Q.value = 0.8;
    const lfo = c.createOscillator(), lfoGain = c.createGain();
    lfo.frequency.value = 0.07; lfoGain.gain.value = m.cutoff * 0.45;
    lfo.connect(lfoGain); lfoGain.connect(lp.frequency); lfo.start();
    lp.connect(this.musicOut);
    this.nodes.push(lfo);
    m.chord.forEach((s, i) => {
      [-7, 7].forEach(det => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = i % 2 ? 'triangle' : 'sawtooth';
        o.frequency.value = midi(m.root + s); o.detune.value = det;
        g.gain.value = i === 0 ? 0.075 : 0.04;
        o.connect(g); g.connect(lp); o.start();
        this.nodes.push(o);
      });
    });
    // distant bells wander over the scale
    const scheduleBell = () => {
      if (this.muted || !this.ctx) return;
      const step = m.scale[Math.floor(Math.random() * m.scale.length)];
      const octave = Math.random() < 0.35 ? 36 : 24;
      this.tone({ f: midi(m.root + octave + step), dur: 3.2, vol: 0.07, echo: 0.8, bus: this.musicOut, attack: 0.02 });
      if (Math.random() < 0.3) this.tone({ f: midi(m.root + octave + step + 7), dur: 3.0, vol: 0.04, delay: 0.25, echo: 0.8, bus: this.musicOut });
    };
    this.timers.push(setInterval(scheduleBell, m.bell * 1000));
    setTimeout(scheduleBell, 900);
    if (this.boss) this.setBoss(true);
  }

  /* the guardian's war drums: a heartbeat plus an uneasy tritone */
  setBoss(on) {
    this.boss = on;
    if (this.bossTimer) { clearInterval(this.bossTimer); this.bossTimer = null; }
    if (this.bossDrone) { try { this.bossDrone.stop(this.ctx.currentTime + 1); } catch (e) { /* already stopped */ } this.bossDrone = null; }
    if (!on || !this.ctx) return;
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = midi(30); g.gain.value = 0.05;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    o.connect(lp); lp.connect(g); g.connect(this.musicOut || this.musicBus); o.start();
    this.bossDrone = o;
    let beat = 0;
    this.bossTimer = setInterval(() => {
      if (this.muted) return;
      beat++;
      this.tone({ f: 85, slide: 0.4, dur: 0.32, vol: beat % 4 === 0 ? 0.34 : 0.22, bus: this.musicBus });
      if (beat % 4 === 2) this.tone({ f: midi(54), type: 'sawtooth', dur: 0.5, vol: 0.05, bus: this.musicBus, echo: 0.5 });
    }, 520);
  }

  stopMusic() {
    this.timers.forEach(clearInterval); this.timers = [];
    if (this.bossTimer) { clearInterval(this.bossTimer); this.bossTimer = null; }
    const c = this.ctx;
    if (!c) return;
    const nodes = this.nodes; this.nodes = [];
    const out = this.musicOut; this.musicOut = null;
    const drone = this.bossDrone; this.bossDrone = null;
    if (out) out.gain.setTargetAtTime(0.0001, c.currentTime, 0.4);
    setTimeout(() => {
      nodes.forEach(n => { try { n.stop(); } catch (e) { /* ok */ } });
      if (drone) { try { drone.stop(); } catch (e) { /* ok */ } }
    }, 1800);
  }
}

/* Using your own music instead:
   1. put realm1.mp3, realm2.mp3 and realm3.mp3 in public/assets/audio/
   2. in music(realm) above, play new Audio(`${import.meta.env.BASE_URL}assets/audio/realm${realm}.mp3`)
      with loop = true, and keep the sound effects as they are. */
