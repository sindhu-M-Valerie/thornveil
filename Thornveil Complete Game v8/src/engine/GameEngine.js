import { createPlayer, updatePlayer, WORLD_HEIGHT } from './Physics.js';
import { FAIRY, loadSprites, drawFairy } from './Sprites.js';
import { LEVELS, TOTAL_FRAGMENTS, TOTAL_ROSES } from '../levels/index.js';
import { IMG } from '../levels/assets.js';
import { writeSave, clearSave, loadBest, recordBest, formatTime, loadEndings, recordEnding } from './Save.js';
import { REBORN_FRAGMENTS, TALK, TALK_REBORN, CHOICES, ENDINGS } from './Ending.js';

const GROUND = 590;
const MAX_HEARTS = 5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

// the short illustrated prologue shown before Realm I of a new game
const STORY = [
  { head: 'THE OLD KINGDOM', text: 'Thornveil was a kingdom of light, until the moon cracked and the roses rose up to claim what was left.' },
  { head: 'THE BROKEN MOON', text: 'Its pieces lie scattered through three realms. Gather them, and the old magic may wake again.' },
  { head: 'THE GUARDIAN', text: 'But beneath the Hollow Cathedral something ancient sleeps, and it has felt you come.' },
];

const RANKS = [[5600, 'Moonbound Sovereign'], [4500, 'Rose Warden'], [3000, 'Thornwalker'], [0, 'Wanderer']];

export class GameEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = options;
    this.audio = options.audio || null;
    this.sprites = loadSprites();
    this.images = new Map();
    this.featherCache = new Map();
    this.running = false;
    this.last = 0;
    this.elapsed = 0;
    this.keys = new Set();
    this.jumpPressed = false;
    this.abilities = { doubleJump: false };
    this.epi = null;
    this.ending = null;
    this.page = 0;
    this.typeT = 0;
    this.typeChars = 0;
    this.levelRelics = [0, 0, 0];
    this.levelRoses = [0, 0, 0];
    this.levelTimes = [0, 0, 0];
    this.maxHealth = 3;
    this.deaths = 0;
    this.npcDone = new Set();
    this.bursts = [];
    this.fx = [];
    this.toasts = [];
    this.shake = 0; this.shakeX = 0; this.shakeY = 0;
    this.flash = 0;
    this.stepT = 0; this.dustT = 0;
    this.bgEye = null;
    this.storyPage = 0;
    this.summary = null;
    this.frame = this.frame.bind(this);
    this.keyDown = this.keyDown.bind(this);
    this.keyUp = this.keyUp.bind(this);
    this.resize = this.resize.bind(this);
    // pre-load the reference art so levels never pop in
    Object.values(IMG).forEach(src => this.getImage(src));
    const sv = options.resume;
    if (sv) {
      this.abilities = { doubleJump: !!(sv.abilities && sv.abilities.doubleJump) };
      this.levelRelics = sv.levelRelics || this.levelRelics;
      this.levelRoses = sv.levelRoses || this.levelRoses;
      this.levelTimes = sv.levelTimes || this.levelTimes;
      this.maxHealth = clamp(sv.maxHealth || 3, 3, MAX_HEARTS);
      this.deaths = sv.deaths || 0;
    }
    const startLevel = sv ? clamp(sv.level, 0, LEVELS.length - 1) : (options.startLevel ?? 0);
    this.loadLevel(startLevel, { x: options.startX });
    if (!sv && startLevel >= 2) this.abilities.doubleJump = true; // shortcut links only
    if (options.skipIntro) this.introTime = 10;
    else if (options.story && !sv && startLevel === 0) { this.state = 'story'; this.storyPage = 0; }
    if (options.finale) { this.ending = options.ending || 'mend'; this.beginFinale(); this.stateTime = options.t ?? 0; }
    else if (options.epilogue) { this.beginEpilogue(); }
  }

  getImage(src) {
    if (!this.images.has(src)) { const i = new Image(); i.src = src; this.images.set(src, i); }
    return this.images.get(src);
  }

  sfx(name, arg) { if (this.audio) this.audio.play(name, arg); }

  /* ------------------------------------------------------------ lifecycle */
  start() {
    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', this.resize);
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(this.resize); this.ro.observe(this.canvas); }
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.keyDown);
    window.removeEventListener('keyup', this.keyUp);
    window.removeEventListener('orientationchange', this.resize);
    if (this.ro) { this.ro.disconnect(); this.ro = null; }
    if (this.audio) { this.audio.stopMusic(); this.audio.setBoss(false); }
  }

  /* phones: the HUD is drawn bigger, and kept clear of the notch */
  isCompact() { return this.canvas.clientHeight < 520; }
  safeLeft() {
    if (this._safeProbe === undefined) {
      try {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-left:env(safe-area-inset-left,0px)';
        document.body.appendChild(d);
        this._safeProbe = parseFloat(getComputedStyle(d).paddingLeft) || 0;
        d.remove();
      } catch (e) { this._safeProbe = 0; }
    }
    return this._safeProbe / (this.canvas.clientHeight / WORLD_HEIGHT);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  }

  loadLevel(index, { x } = {}) {
    if (index >= 2 && !this.abilities.doubleJump) { this.abilities.doubleJump = true; this.blessingFollows = true; }
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.platforms = this.level.platforms;
    this.player = createPlayer(this.level.spawn.x, this.level.spawn.y);
    if (x != null) { this.player.x = x; this.player.y = 498; }
    this.health = this.maxHealth;
    this.invulnerable = 0;
    this.hurtTimer = 0;
    this.landTimer = 0;
    this.checkpoint = 0;
    this.collected = new Set();
    this.rosesGot = new Set();
    this.levelTime = 0;
    this.state = 'playing';
    this.stateTime = 0;
    this.introTime = 0;
    this.deathTime = 0;
    this.dialogueLine = 0;
    this.cameraX = 0;
    this.anim = 'idle';
    this.animTime = 0;
    this.bursts = [];
    this.fx = [];
    this.toasts = [];
    this.completeInfo = null;
    this.petals = Array.from({ length: 56 }, (_, i) => ({
      x: (i * 97) % this.level.worldWidth,
      y: (i * 53) % 540,
      size: 1.5 + (i % 3),
      speed: 14 + (i % 5) * 4,
      phase: i * 1.37,
    }));
    this.jumpPressed = false;
    this.resetDynamic();
    if (this.audio) { this.audio.setBoss(false); this.audio.music(index + 1); }
    if (this.options.onLevelChange) this.options.onLevelChange(this.level, index);
  }

  /* wisps, falling stones and the guardian start fresh at every (re)spawn */
  resetDynamic() {
    this.wisps = (this.level.wisps || []).map((w, i) => ({ ...w, hx: w.x, hy: w.y, x: w.x, y: w.y, t: i * 2.1, phase: i * 1.9, alert: false }));
    this.stones = (this.level.stones || []).map(s => ({ ...s, prevPh: 0, impact: 0 }));
    this.vineLive = new Set();
    this.boss = this.level.boss ? { state: 'idle', t: 0, left: this.level.boss.duration, attacks: [], next: 1.4, n: 0 } : null;
    if (this.audio) this.audio.setBoss(false);
    if (this.blessingFollows) { this.blessingFollows = false; this.say("THE FAIRY'S BLESSING", 'Jump, then jump again in the air', 6); }
  }

  resetGame() {
    this.epi = null; this.ending = null; this.page = 0;
    this.abilities = { doubleJump: false };
    this.levelRelics = [0, 0, 0];
    this.levelRoses = [0, 0, 0];
    this.levelTimes = [0, 0, 0];
    this.maxHealth = 3;
    this.deaths = 0;
    this.summary = null;
    this.npcDone = new Set();
    clearSave();
    this.loadLevel(0);
  }

  setState(state) {
    if (state === 'dying' && this.state !== 'dying') {
      this.deaths += 1;
      this.sfx('death');
      this.shake = Math.max(this.shake, 0.5);
      this.flash = 0.7;
    }
    this.state = state;
    this.stateTime = 0;
    this.jumpPressed = false;
  }

  say(title, sub = null, secs = 4.5) {
    this.toasts.push({ title, sub, t: secs, max: secs });
    if (this.toasts.length > 2) this.toasts.shift();
  }

  /* -------------------------------------------------------------- input */
  keyDown(event) {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key) && event.preventDefault) event.preventDefault();
    const fresh = !this.keys.has(key);
    this.keys.add(key);
    if (this.audio) this.audio.unlock();
    if (key === 'm' && fresh) { if (this.audio && this.options.onMute) this.options.onMute(this.audio.toggle()); return; }
    if (this.state === 'epilogue' && this.epi && this.epi.phase === 'choice' && fresh) {
      const n = this.epi.options.length;
      if (key === 'arrowleft' || key === 'a') { this.epi.sel = (this.epi.sel + n - 1) % n; this.sfx('blip'); return; }
      if (key === 'arrowright' || key === 'd') { this.epi.sel = (this.epi.sel + 1) % n; this.sfx('blip'); return; }
      if (key === '1' || key === '2' || key === '3') { const k = Number(key) - 1; if (k < n) { this.epi.sel = k; this.choose(); } return; }
    }
    if (this.state === 'story' && key === 'escape') return this.endStory();
    if ((key === 'enter' || key === ' ') && fresh && this.confirm()) return;
    if (key === 'r' && fresh && this.rise()) return;
    if ([' ', 'w', 'arrowup'].includes(key) && fresh) this.jumpPressed = true;
  }

  keyUp(event) { this.keys.delete(event.key.toLowerCase()); }

  /* Enter / Space / tap: advance whatever is on screen. true = it was used up */
  confirm() {
    if (this.state === 'story') { this.advanceStory(); return true; }
    if (this.state === 'dialogue') { this.advanceDialogue(); return true; }
    if (this.state === 'levelComplete') { this.nextLevel(); return true; }
    if (this.state === 'epilogue' && this.epi) {
      if (this.epi.phase === 'talk') { this.advanceTalk(); return true; }
      if (this.epi.phase === 'choice') { this.choose(); return true; }
      return false;
    }
    if (this.state === 'ending') { this.advanceEnding(); return true; }
    return false;
  }

  /* R / tap: rise again, or begin again */
  rise() {
    if (this.state === 'failed') { this.restartFromCheckpoint(); return true; }
    if (this.state === 'ended') { this.resetGame(); return true; }
    return false;
  }

  // touch buttons feed the same key handlers the keyboard uses
  virtualKey(key, down) {
    // every touch is a brand-new press, even if the last release was missed (this is what makes the quick second tap of a double jump count)
    // the JUMP button also means "continue" whenever a story page, a dialogue or a result card is showing
    if (down && key === 'w' && this.state !== 'playing' && this.state !== 'dying' && !(this.state === 'epilogue' && this.epi && this.epi.phase === 'walk')) { this.tap(); return; }
    if (key === 'w') { this.touchJump = down; if (down) this.autoDJ = true; }
    if (down) { this.keys.delete(key); this.keyDown({ key, preventDefault() {} }); } else this.keyUp({ key });
  }

  tap() { return this.confirm() || this.rise(); }

  /* a tap or click at (x, y) in canvas pixels: tapping an ending card chooses it */
  tapAt(px, py) {
    if (this.state === 'epilogue' && this.epi && this.epi.phase === 'choice' && this.epi.rects) {
      const scale = this.canvas.clientHeight / WORLD_HEIGHT;
      const gx = px / scale, gy = py / scale;
      const hit = this.epi.rects.findIndex(r => gx >= r.x && gx <= r.x + r.w && gy >= r.y && gy <= r.y + r.h);
      if (hit >= 0) { this.epi.sel = hit; this.choose(); return true; }
      return true;
    }
    return this.tap();
  }

  advanceStory() {
    this.sfx('blip');
    this.storyPage += 1;
    if (this.storyPage >= STORY.length) this.endStory();
  }

  endStory() {
    this.state = 'playing';
    this.introTime = 0;
    this.stateTime = 0;
    this.jumpPressed = false;
  }

  /* -------------------------------------------------------- state moves */
  restartFromCheckpoint() {
    const cp = this.level.checkpoints[this.checkpoint];
    this.player = createPlayer(cp.x, 480);
    this.health = this.maxHealth;
    this.invulnerable = 1;
    this.hurtTimer = 0;
    this.resetDynamic();
    this.fx = [];
    this.setState('playing');
  }

  nextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) this.loadLevel(this.levelIndex + 1);
  }

  advanceDialogue() {
    const npc = this.level.npc;
    this.sfx('blip');
    this.dialogueLine += 1;
    if (this.dialogueLine >= npc.lines.length) {
      if (npc.grants) this.abilities[npc.grants] = true;
      this.npcDone.add(this.level.id);
      this.health = this.maxHealth;
      this.burst(npc.x, 500, 'petals', 1.4);
      this.say(npc.grantText, null, 6);
      this.sfx('bless');
      this.setState('playing');
    }
  }

  /* reaching the gate (or beating the guardian): tally the realm, save, move on */
  completeLevel() {
    const i = this.levelIndex;
    this.levelRelics[i] = this.collected.size;
    this.levelRoses[i] = this.rosesGot.size;
    this.levelTimes[i] = this.levelTime;
    const newBest = recordBest(i + 1, this.levelTime);
    this.completeInfo = { time: this.levelTime, newBest, best: loadBest()[i + 1], full: this.collected.size === this.level.fragments.length };
    if (this.level.finale) { this.beginEpilogue(); return; }
    writeSave({
      level: i + 1, abilities: this.abilities, levelRelics: this.levelRelics, levelRoses: this.levelRoses,
      levelTimes: this.levelTimes, maxHealth: this.maxHealth, deaths: this.deaths,
    });
    this.sfx('gate');
    this.setState('levelComplete');
  }

  levelScore(i) {
    const frag = this.levelRelics[i] * 100;
    const rose = this.levelRoses[i] * 250;
    const bonus = this.levelTimes[i] > 0 ? Math.max(0, Math.round((LEVELS[i].par - this.levelTimes[i]) * 5)) : 0;
    return frag + rose + bonus;
  }

  beginFinale() {
    this.levelRelics[this.levelIndex] = this.collected.size;
    this.levelRoses[this.levelIndex] = this.rosesGot.size;
    if (!this.levelTimes[this.levelIndex]) this.levelTimes[this.levelIndex] = this.levelTime;
    let score = 0;
    LEVELS.forEach((_, i) => { score += this.levelScore(i); });
    score = Math.max(0, score - this.deaths * 75);
    const rank = RANKS.find(([min]) => score >= min)[1];
    const newBest = recordBest('score', score, false);
    this.summary = {
      fragments: this.levelRelics.reduce((a, b) => a + b, 0),
      roses: this.levelRoses.reduce((a, b) => a + b, 0),
      deaths: this.deaths,
      time: this.levelTimes.reduce((a, b) => a + b, 0),
      score, rank, newBest, best: loadBest().score,
    };
    this.ending = this.ending || 'mend';
    this.summary.ending = this.ending;
    this.summary.endingsFound = loadEndings().length;
    this.summary.hasReborn = loadEndings().includes('reborn');
    clearSave();
    if (this.audio) { this.audio.setBoss(false); if (!this.options.finale || this.options.noMusic) { /* keep the ending music playing */ } }
    this.setState('finale');
  }

  /* ------------------------------------------------ the walk to the broken moon */
  beginEpilogue() {
    this.levelRelics[this.levelIndex] = this.collected.size;
    this.levelRoses[this.levelIndex] = this.rosesGot.size;
    const frag = this.levelRelics.reduce((a, b) => a + b, 0);
    const roses = this.levelRoses.reduce((a, b) => a + b, 0);
    this.epi = { phase: 'walk', line: 0, sel: 0, options: [], rects: [], altarX: Math.min(this.level.worldWidth - 340, 5560), frag, roses };
    this.epi.canReborn = frag >= REBORN_FRAGMENTS && roses >= TOTAL_ROSES;
    this.epi.lines = this.epi.canReborn ? [...TALK, TALK_REBORN] : TALK;
    this.typeT = 0; this.typeChars = 0;
    if (this.boss) { this.boss.attacks = []; this.boss.state = 'defeated'; }
    this.invulnerable = 99;
    this.setState('epilogue');
    this.spawnFx('petal', this.cameraX + 900, 230, 70, { colors: ['#9b1c2c', '#c43a4c', '#5b1620', '#e0455c'], spread: 380, gravity: 140, size: 9, life: 3.2 });
    this.say('THE GUARDIAN FALLS', 'Walk to the broken moon', 6);
  }

  updateEpilogue(dt) {
    const p = this.player, E = this.epi;
    if (!E) return;
    const walking = E.phase === 'walk';
    updatePlayer(p, {
      left: walking && (this.keys.has('a') || this.keys.has('arrowleft')),
      right: walking && (this.keys.has('d') || this.keys.has('arrowright')),
      jumpPressed: walking && this.jumpPressed,
    }, this.platforms, dt, this.world());
    this.jumpPressed = false;
    p.x = clamp(p.x, this.level.boss ? this.level.boss.arenaLeft : 0, this.level.worldWidth - p.width);
    this.updateAnim(dt);
    if (walking && p.x + p.width / 2 > E.altarX - 120) {
      E.phase = 'talk'; E.line = 0; this.typeT = 0; this.typeChars = 0; p.vx = 0;
      this.sfx('bless'); this.shake = 0.2;
    }
    this.tickTyping(dt, E.phase === 'talk' ? E.lines[E.line].text : '');
  }

  /* typed-out text: a letter every 1/45 s, with a soft blip now and then */
  tickTyping(dt, text) {
    this.typeT += dt;
    const n = Math.min(text.length, Math.floor(this.typeT * 45));
    if (n > this.typeChars) { if (n % 6 === 0) this.sfx('blip'); this.typeChars = n; }
  }

  advanceTalk() {
    const E = this.epi, text = E.lines[E.line].text;
    if (this.typeChars < text.length) { this.typeT = 999; this.typeChars = text.length; return; }
    E.line += 1; this.typeT = 0; this.typeChars = 0; this.sfx('blip');
    if (E.line >= E.lines.length) {
      E.phase = 'choice'; this.toasts = [];
      E.options = E.canReborn ? [CHOICES.mend, CHOICES.keep, CHOICES.reborn] : [CHOICES.mend, CHOICES.keep];
      E.sel = E.canReborn ? 2 : 0;
      if (E.canReborn) this.sfx('moonFull');
    }
  }

  choose() {
    const E = this.epi;
    if (!E || E.phase !== 'choice') return;
    this.beginEnding(E.options[E.sel].key);
  }

  beginEnding(key) {
    this.ending = key;
    this.page = 0; this.typeT = 0; this.typeChars = 0;
    recordEnding(key);
    this.flash = 0.8;
    this.setState('ending');
    if (this.audio) { this.audio.stopMusic(); this.audio.music(ENDINGS[key].music); this.audio.play(ENDINGS[key].sfx); }
  }

  advanceEnding() {
    const E = ENDINGS[this.ending], text = E.pages[this.page].text;
    if (this.typeChars < text.length) { this.typeT = 999; this.typeChars = text.length; return; }
    this.page += 1; this.typeT = 0; this.typeChars = 0; this.sfx('blip');
    if (this.page >= E.pages.length) this.beginFinale();
  }

  burst(x, y, kind = 'petals', scale = 1) {
    this.bursts.push({ x, y, kind, scale, t: 0 });
  }

  hurt() {
    if (this.invulnerable > 0 || this.state !== 'playing') return;
    this.health -= 1;
    this.invulnerable = 1.3;
    this.hurtTimer = 0.45;
    this.shake = Math.max(this.shake, 0.32);
    this.flash = 0.55;
    this.sfx('hurt');
    this.spawnFx('petal', this.player.x + this.player.width / 2, this.player.y + 40, 10, { colors: ['#9b1c2c', '#c43a4c', '#5b1620'], spread: 260 });
    this.burst(this.player.x + this.player.width / 2, this.player.y + 40, 'petals', 0.8);
    if (this.health <= 0) {
      this.player.vx = 0;
      this.setState('dying');
    } else {
      this.player.vy = -420;
      this.player.x -= this.player.facing * 30;
    }
  }

  /* ------------------------------------------------------------ particles */
  spawnFx(kind, x, y, n = 1, o = {}) {
    for (let i = 0; i < n; i++) {
      const spread = o.spread || 120;
      const colors = o.colors || ['#f4d6e2', '#e7a3b8', '#c85b77'];
      this.fx.push({
        kind, x: x + rand(-8, 8), y: y + rand(-8, 8),
        vx: rand(-spread, spread), vy: rand(-spread * (o.up ?? 1.1), -spread * 0.1),
        g: o.gravity ?? (kind === 'dust' ? -20 : 160), t: 0, max: rand(0.5, 1.1) * (o.life || 1),
        size: (o.size || 5) * rand(0.7, 1.3), rot: rand(0, 6.28), vr: rand(-5, 5),
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
    if (this.fx.length > 400) this.fx.splice(0, this.fx.length - 400);
  }

  updateFx(dt) {
    for (const f of this.fx) {
      f.t += dt;
      f.vy += f.g * dt;
      f.vx *= 1 - Math.min(1, dt * (f.kind === 'dust' ? 3 : 0.8));
      f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
    }
    this.fx = this.fx.filter(f => f.t < f.max);
  }

  /* ------------------------------------------------------------ the loop */
  frame(now) {
    if (!this.running) return;
    const dt = Math.min((now - this.last) / 1000, 0.04);
    this.last = now;
    this.elapsed += dt;
    this.stateTime += dt;
    this.introTime += dt;
    this.update(dt);
    const scale = this.canvas.clientHeight / WORLD_HEIGHT;
    const viewW = this.canvas.clientWidth / scale;
    this.cameraX = clamp(this.player.x - viewW * 0.35, 0, Math.max(0, this.level.worldWidth - viewW));
    this.render(viewW, scale);
    requestAnimationFrame(this.frame);
  }

  update(dt) {
    this.bursts.forEach(b => { b.t += dt; });
    this.bursts = this.bursts.filter(b => b.t < 1.6);
    this.toasts.forEach(t => { t.t -= dt; });
    this.toasts = this.toasts.filter(t => t.t > 0);
    this.updateFx(dt);
    this.shake = Math.max(0, this.shake - dt);
    const mag = Math.min(1, this.shake * 2.4) * 9;
    this.shakeX = this.shake > 0 ? rand(-mag, mag) : 0;
    this.shakeY = this.shake > 0 ? rand(-mag, mag) * 0.6 : 0;
    this.flash = Math.max(0, this.flash - dt);
    if (this.state === 'playing') this.updatePlaying(dt);
    else if (this.state === 'dying') {
      this.deathTime += dt;
      updatePlayer(this.player, { left: false, right: false, jumpPressed: false }, this.platforms, dt, this.world());
      this.animTime += dt;
      if (this.deathTime > 1.5) this.setState('failed');
    } else if (this.state === 'failed') this.animTime += dt;
    else if (this.state === 'epilogue') this.updateEpilogue(dt);
    else if (this.state === 'ending') this.tickTyping(dt, ENDINGS[this.ending].pages[this.page].text);
    if (this.state === 'playing' || this.state === 'dying') this.updateAnim(dt);
  }

  world() { return { width: this.level.worldWidth, doubleJump: this.abilities.doubleJump }; }

  /* the player's body, a little smaller than the sprite so hits feel fair */
  hitbox() {
    const p = this.player;
    return { x: p.x + 5, y: p.y + 8, w: p.width - 10, h: p.height - 12 };
  }

  updatePlaying(dt) {
    const p = this.player;
    const wasGrounded = p.grounded;
    const prevVy = p.vy;
    this.levelTime += dt;
    // phone assist: keep JUMP held and you double jump by yourself at the top of the first jump
    if (this.touchJump && this.autoDJ && this.abilities.doubleJump && !p.grounded && p.jumpsUsed === 1 && p.vy > -140) { this.jumpPressed = true; this.autoDJ = false; }
    if (p.grounded) this.autoDJ = !!this.touchJump;
    updatePlayer(p, {
      left: this.keys.has('a') || this.keys.has('arrowleft'),
      right: this.keys.has('d') || this.keys.has('arrowright'),
      jumpPressed: this.jumpPressed,
    }, this.platforms, dt, this.world());
    this.jumpPressed = false;
    const cx = p.x + p.width / 2;
    if (p.lastJump) {
      this.animTime = 0;
      if (p.lastJump === 'air') {
        this.burst(cx, p.y + p.height, 'petals', 0.55);
        this.spawnFx('spark', cx - p.facing * 14, p.y + 34, 18, { colors: ['#fff1d8', '#f8c7d6', '#ffe08a'], spread: 190, gravity: 40, size: 6, life: 1.2 });
        this.sfx('doubleJump');
      } else {
        this.spawnFx('dust', cx, p.y + p.height - 2, 4, { spread: 70, size: 7 });
        this.sfx('jump');
      }
      p.lastJump = null;
    }
    if (!wasGrounded && p.grounded && prevVy > 380) {
      this.landTimer = 0.26;
      this.spawnFx('dust', cx, p.y + p.height - 2, 6, { spread: 110, size: 8 });
      this.sfx('land');
    }
    if (p.grounded && Math.abs(p.vx) > 10) {
      this.stepT -= dt; this.dustT -= dt;
      if (this.stepT <= 0) { this.stepT = 0.27; this.sfx('step'); }
      if (this.dustT <= 0) { this.dustT = 0.075; this.spawnFx('dust', cx - p.facing * 12, p.y + p.height - 3, 1, { spread: 40, size: 5, up: 0.7 }); }
    }

    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);

    this.level.checkpoints.forEach((cp, i) => {
      if (i > this.checkpoint && p.x > cp.x) {
        this.checkpoint = i;
        this.burst(cp.x + 30, GROUND - 60, 'petals', 0.9);
        this.spawnFx('spark', cp.x + 40, GROUND - 90, 12, { colors: ['#ffd9b0', '#ffb089', '#fff1d8'], spread: 120, gravity: -10, size: 5, life: 1.5 });
        this.sfx('lantern');
      }
    });

    const box = this.hitbox();
    for (const h of this.level.hazards) {
      const bx = h.x + 14, bw = h.width - 28, by = h.y - 30;
      if (p.x + p.width - 6 > bx && p.x + 6 < bx + bw && p.y + p.height > by && p.y + p.height - 20 < h.y) this.hurt();
    }

    this.updateVines(dt, p);
    this.updateWisps(dt, box);
    this.updateStones(dt, box);
    this.updateBoss(dt, box);
    if (this.state !== 'playing') return;

    this.level.fragments.forEach((f, i) => {
      if (this.collected.has(i)) return;
      const dx = cx - f.x, dy = p.y + p.height / 2 - f.y;
      if (dx * dx + dy * dy < 46 * 46) {
        this.collected.add(i);
        // the fragment dissolves into petals and a rising chime
        this.spawnFx('petal', f.x, f.y, 16, { colors: ['#fbe7ee', '#f0b7c9', '#d0647f'], spread: 150, gravity: 60, size: 6, life: 1.5 });
        this.spawnFx('spark', f.x, f.y, 6, { colors: ['#ffffff', '#ffe9f0'], spread: 100, gravity: -20, size: 5 });
        this.sfx('chime', this.collected.size - 1);
        if (this.collected.size === this.level.fragments.length) {
          this.say('THE MOON IS WHOLE', this.level.lore, 7.5);
          this.sfx('moonFull');
          this.spawnFx('petal', cx, p.y + 20, 30, { colors: ['#fbe7ee', '#f0b7c9', '#ffffff'], spread: 260, gravity: 40, size: 7, life: 2 });
        }
      }
    });

    (this.level.roses || []).forEach((r, i) => {
      if (this.rosesGot.has(i)) return;
      const dx = cx - r.x, dy = p.y + p.height / 2 - r.y;
      if (dx * dx + dy * dy < 50 * 50) {
        this.rosesGot.add(i);
        this.maxHealth = Math.min(MAX_HEARTS, this.maxHealth + 1);
        this.health = Math.min(this.maxHealth, this.health + 1);
        this.spawnFx('petal', r.x, r.y, 26, { colors: ['#7d0f22', '#b3203a', '#e04c63', '#f58a9a'], spread: 230, gravity: 90, size: 7, life: 1.7 });
        this.spawnFx('spark', r.x, r.y, 10, { colors: ['#ffd1d8', '#ffffff'], spread: 160, gravity: -10, size: 6 });
        this.say('BLOOD ROSE', 'Your heart grows stronger: +1 heart', 4.5);
        this.sfx('rose');
      }
    });

    const npc = this.level.npc;
    if (npc && !this.npcDone.has(this.level.id) && Math.abs(cx - npc.x) < 170) {
      this.dialogueLine = 0;
      p.vx = 0;
      this.setState('dialogue');
      return;
    }

    if (p.y > WORLD_HEIGHT + 120 && this.state === 'playing') {
      this.health -= 1;
      this.flash = 0.5;
      if (this.health <= 0) { this.setState('dying'); this.deathTime = 0; this.player.y = WORLD_HEIGHT - 150; return; }
      this.sfx('hurt');
      const cp = this.level.checkpoints[this.checkpoint];
      this.player = createPlayer(cp.x, 480);
      this.invulnerable = 1.2;
    }

    // realms with a guardian end with its defeat, not the gate
    if (!this.level.boss) {
      const gx = this.level.gate.x;
      if (Math.abs(cx - gx) < 55 && p.y + p.height > 480) this.completeLevel();
    }
  }

  /* ------------------------------------------------------------ obstacles */
  vineState(v) {
    const ph = ((this.levelTime + v.phase) % v.period) / v.period;
    if (ph < 0.36) return { h: 0.14, deadly: false, warn: 0 };
    if (ph < 0.54) return { h: 0.14 + ((ph - 0.36) / 0.18) * 0.34, deadly: false, warn: (ph - 0.36) / 0.18 };
    if (ph < 0.92) return { h: 1, deadly: true, warn: 0 };
    return { h: lerp(1, 0.14, (ph - 0.92) / 0.08), deadly: false, warn: 0 };
  }

  updateVines(dt, p) {
    (this.level.vines || []).forEach((v, i) => {
      const s = this.vineState(v);
      const near = Math.abs(p.x - v.x) < 650;
      if (s.deadly && !this.vineLive.has(i)) { this.vineLive.add(i); if (near) this.sfx('vine'); }
      if (!s.deadly) this.vineLive.delete(i);
      if (s.warn > 0 && near && Math.random() < dt * 3) this.sfx('warn');
      if (s.deadly) {
        const bx = v.x + 14, bw = v.width - 28, y = v.y ?? GROUND, by = y - 34;
        if (p.x + p.width - 6 > bx && p.x + 6 < bx + bw && p.y + p.height > by && p.y + p.height - 20 < y) this.hurt();
      }
    });
  }

  updateWisps(dt, box) {
    const pcx = box.x + box.w / 2, pcy = box.y + box.h / 2;
    for (const w of this.wisps) {
      if (Math.abs(pcx - w.hx) > 1500) continue;
      w.t += dt;
      let tx = w.hx + Math.sin(w.t * 0.7 + w.phase) * w.range;
      let ty = w.hy + Math.sin(w.t * 1.3 + w.phase) * 38;
      const aggro = Math.hypot(pcx - w.x, pcy - w.y) < 290 && Math.abs(pcx - w.hx) < w.leash + 120;
      if (aggro) { tx = pcx; ty = pcy; }
      const ox = tx - w.hx, oy = ty - w.hy, od = Math.hypot(ox, oy);
      if (od > w.leash) { tx = w.hx + (ox / od) * w.leash; ty = w.hy + (oy / od) * w.leash; }
      const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy) || 1;
      const speed = aggro ? 105 : 55;
      const step = Math.min(d, speed * dt);
      w.x += (dx / d) * step; w.y += (dy / d) * step;
      if (aggro && !w.alert) this.sfx('wisp');
      w.alert = aggro;
      if (Math.random() < dt * 14) this.spawnFx('spark', w.x, w.y + 6, 1, { colors: ['#f7d3ea', '#c9a0e8'], spread: 14, gravity: 24, size: 3, life: 0.8 });
      // circle vs the player's body
      const nx = clamp(w.x, box.x, box.x + box.w), ny = clamp(w.y, box.y, box.y + box.h);
      if (Math.hypot(w.x - nx, w.y - ny) < 17) this.hurt();
    }
  }

  stoneState(s) {
    const ph = (this.levelTime + s.phase) % s.period;
    const warnStart = s.period - 1.2, fallStart = s.period - 0.28;
    if (ph >= fallStart) { const f = (ph - fallStart) / 0.28; return { mode: 'fall', f, y: lerp(-70, GROUND - 32, f * f), ph }; }
    if (ph >= warnStart) return { mode: 'warn', k: (ph - warnStart) / (fallStart - warnStart), ph };
    if (ph < 0.5) return { mode: 'rubble', k: ph / 0.5, ph };
    return { mode: 'idle', ph };
  }

  updateStones(dt, box) {
    for (const s of this.stones) {
      if (Math.abs(box.x - s.x) > 1500) continue;
      const st = this.stoneState(s);
      if (st.ph < s.prevPh) { // wrapped round: it just hit the ground
        this.spawnFx('dust', s.x, GROUND - 6, 12, { spread: 190, size: 9 });
        this.spawnFx('ember', s.x, GROUND - 20, 6, { colors: ['#6a6460', '#8b827b'], spread: 160, gravity: 500, size: 4 });
        if (Math.abs(box.x - s.x) < 800) { this.sfx('stone'); this.shake = Math.max(this.shake, 0.18); }
      }
      s.prevPh = st.ph;
      if (st.mode === 'warn' && st.k < 0.05 && Math.abs(box.x - s.x) < 700) this.sfx('warn');
      let hit = false;
      if (st.mode === 'fall' && st.f > 0.35) hit = box.x + box.w > s.x - 34 && box.x < s.x + 34 && box.y + box.h > st.y - 32 && box.y < st.y + 32;
      if (st.mode === 'rubble' && st.ph < 0.16) hit = box.x + box.w > s.x - 40 && box.x < s.x + 40 && box.y + box.h > GROUND - 56;
      if (hit) this.hurt();
    }
  }

  /* ---------------------------------------------------------- the guardian */
  updateBoss(dt, box) {
    const B = this.boss;
    if (!B) return;
    const cfg = this.level.boss, p = this.player;
    if (B.state === 'idle') {
      if (p.x > cfg.triggerX) {
        B.state = 'intro'; B.t = 0;
        this.sfx('roar');
        if (this.audio) this.audio.setBoss(true);
        this.shake = 2.4; this.flash = 0.6;
        this.invulnerable = Math.max(this.invulnerable, 2.6);
      }
      return;
    }
    if (p.x < cfg.arenaLeft) p.x = cfg.arenaLeft; // the way back crumbles
    B.t += dt;
    if (B.state === 'intro') {
      if (B.t > 2.6) { B.state = 'fight'; B.t = 0; }
      return;
    }
    if (B.state === 'fight') {
      B.left -= dt;
      B.next -= dt;
      if (B.next <= 0) this.spawnBossAttack(box);
      this.updateBossAttacks(dt, box);
      if (B.left <= 0) {
        B.state = 'defeated'; B.t = 0; B.attacks = [];
        this.sfx('roar'); this.shake = 2.0; this.flash = 0.8;
        if (this.audio) this.audio.setBoss(false);
        this.invulnerable = 8;
      }
      return;
    }
    if (B.state === 'defeated' && B.t > 3.4) { this.sfx('victory'); this.completeLevel(); }
  }

  spawnBossAttack(box) {
    const B = this.boss, cfg = this.level.boss;
    const prog = 1 - B.left / cfg.duration;
    const L = cfg.arenaLeft + 40, R = this.level.worldWidth - 40;
    const px = box.x + box.w / 2;
    const pattern = ['cols', 'wave', 'rain', 'cols', 'wave', 'rain'][B.n % 6];
    B.n += 1;
    if (pattern === 'cols') {
      [-210, 0, 210].forEach(o => {
        const x = clamp(px + o + rand(-22, 22), L, R);
        B.attacks.push({ type: 'col', x, t: 0, warn: 0.95, burn: 0.7, fired: false });
      });
      this.sfx('warn');
    } else if (pattern === 'wave') {
      const dir = px < (L + R) / 2 ? -1 : 1;
      B.attacks.push({ type: 'wave', dir, x: dir < 0 ? R + 60 : L - 60, t: 0, warn: 1.1, speed: 330 + prog * 70, fired: false });
      this.sfx('warn');
    } else {
      [-300, -40, 270].forEach(o => B.attacks.push({ type: 'rock', x: clamp(px + o + rand(-40, 40), L, R), t: 0, warn: 0.9, hit: false }));
      this.sfx('warn');
    }
    B.next = (pattern === 'wave' ? 3.0 : 2.7) - prog * 0.8;
  }

  updateBossAttacks(dt, box) {
    const B = this.boss, cfg = this.level.boss;
    const L = cfg.arenaLeft, R = this.level.worldWidth;
    for (const a of B.attacks) {
      a.t += dt;
      if (a.type === 'col') {
        if (a.t >= a.warn && !a.fired) {
          a.fired = true; this.sfx('fire'); this.shake = Math.max(this.shake, 0.15);
          this.spawnFx('ember', a.x, GROUND - 40, 10, { colors: ['#ffb36b', '#ff7a45', '#ffe0a8'], spread: 150, gravity: -60, size: 4, life: 1.1 });
        }
        if (a.t >= a.warn && a.t < a.warn + a.burn && box.x + box.w > a.x - 42 && box.x < a.x + 42 && box.y < GROUND) this.hurt();
        a.dead = a.t > a.warn + a.burn + 0.25;
      } else if (a.type === 'wave') {
        if (a.t >= a.warn) {
          if (!a.fired) { a.fired = true; this.sfx('fire'); }
          a.x += a.dir * a.speed * dt;
          if (Math.random() < dt * 40) this.spawnFx('ember', a.x, GROUND - rand(5, 55), 1, { colors: ['#ffb36b', '#ff7a45', '#ffe0a8'], spread: 50, gravity: -120, size: 4, life: 0.8 });
          if (box.x + box.w > a.x - 40 && box.x < a.x + 40 && box.y + box.h > GROUND - 60) this.hurt();
        }
        a.dead = a.t > a.warn && (a.x < L - 140 || a.x > R + 140);
      } else {
        const fallT = 0.26;
        const f = clamp((a.t - a.warn) / fallT, 0, 1);
        a.y = lerp(-70, GROUND - 32, f * f);
        if (a.t >= a.warn + fallT && !a.hit) {
          a.hit = true; this.sfx('stone'); this.shake = Math.max(this.shake, 0.22);
          this.spawnFx('dust', a.x, GROUND - 6, 12, { spread: 190, size: 9 });
        }
        if (a.t >= a.warn + 0.12 && a.t < a.warn + fallT + 0.18 && box.x + box.w > a.x - 36 && box.x < a.x + 36 && box.y + box.h > a.y - 30 && box.y < a.y + 36) this.hurt();
        a.dead = a.t > a.warn + fallT + 0.9;
      }
    }
    B.attacks = B.attacks.filter(a => !a.dead);
  }

  updateAnim(dt) {
    const p = this.player;
    let next;
    if (this.state === 'dying' || this.state === 'failed') next = 'death';
    else if (this.hurtTimer > 0) next = 'hurt';
    else if (!p.grounded) next = p.vy < 0 ? 'jump' : 'fall';
    else if (this.landTimer > 0) next = 'land';
    else if (Math.abs(p.vx) > 10) next = 'run';
    else next = 'idle';
    if (next !== this.anim) { this.anim = next; this.animTime = 0; }
    this.animTime += dt;
  }

  /* ------------------------------------------------------------- render */
  render(viewW, scale) {
    const ctx = this.ctx;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.clearRect(0, 0, viewW, WORLD_HEIGHT);
    ctx.fillStyle = '#20272B';
    ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);

    if (this.state === 'finale' || this.state === 'ended') {
      this.drawFinale(viewW);
      return;
    }
    if (this.state === 'ending') {
      this.drawEndingScene(viewW, this.ending, this.stateTime);
      this.drawEndingText(viewW);
      this.drawFlash(viewW);
      return;
    }

    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);
    this.drawBackground(viewW);
    this.drawBossEyes();
    this.drawSetPieces(viewW);
    ctx.save();
    ctx.translate(-this.cameraX, 0);
    this.drawPlatforms();
    this.drawGroundRoses();
    this.drawHangingVines();
    this.drawCheckpoints();
    this.drawHazards();
    this.drawVines();
    this.drawStones();
    this.drawBossAttacks();
    this.drawFragments();
    this.drawRoses();
    this.drawNpc();
    this.drawAltar();
    this.drawGate();
    this.drawPetals();
    this.drawWisps();
    this.drawPlayer();
    this.drawBursts();
    this.drawFx();
    ctx.restore();
    ctx.restore();
    this.drawAtmosphere(viewW);
    this.drawFlash(viewW);
    this.drawHud(viewW);
    this.drawBossHud(viewW);
    if (!(this.state === 'epilogue' && this.epi && this.epi.phase !== 'walk')) this.drawToasts(viewW);
    this.drawIntro(viewW);
    this.drawOverlay(viewW);
  }

  drawBackground(viewW) {
    const ctx = this.ctx;
    const bg = this.level.background;
    const img = this.getImage(bg.image);
    this.bgEye = null;
    if (img.complete && img.naturalWidth) {
      if (bg.mode === 'pan') {
        const s = Math.max(WORLD_HEIGHT / img.naturalHeight, (viewW * 1.15) / img.naturalWidth);
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        const progress = this.cameraX / Math.max(1, this.level.worldWidth - viewW);
        const ox = -(w - viewW) * progress, oy = -(h - WORLD_HEIGHT) * (bg.anchorY ?? 0.5);
        ctx.drawImage(img, ox, oy, w, h);
        if (bg.image === IMG.dragon) this.bgEye = { x: ox + w * 0.674, y: oy + h * 0.282 };
      } else {
        const tileW = img.naturalWidth * (WORLD_HEIGHT / img.naturalHeight);
        const off = (this.cameraX * bg.par) % (tileW * 2);
        for (let i = Math.floor(off / tileW); i * tileW - off < viewW; i++) {
          const x = i * tileW - off;
          ctx.save();
          if (((i % 2) + 2) % 2 === 1) { ctx.translate(x + tileW, 0); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, tileW, WORLD_HEIGHT); }
          else ctx.drawImage(img, x, 0, tileW, WORLD_HEIGHT);
          ctx.restore();
        }
      }
    }
    ctx.fillStyle = bg.tint;
    ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
    const shade = ctx.createLinearGradient(0, 380, 0, WORLD_HEIGHT);
    shade.addColorStop(0, 'rgba(32,39,43,0)');
    shade.addColorStop(1, 'rgba(32,39,43,.50)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 380, viewW, WORLD_HEIGHT - 380);
  }

  /* the dragon's eye smoulders more as the fight goes on */
  drawBossEyes() {
    if (!this.bgEye || !this.level.boss) return;
    const ctx = this.ctx, B = this.boss;
    let a = 0.18;
    if (B) {
      if (B.state === 'intro') a = 0.4 + Math.min(0.6, B.t / 2);
      else if (B.state === 'fight') a = 0.85 + Math.sin(this.elapsed * 6) * 0.15;
      else if (B.state === 'defeated') a = Math.max(0, 0.9 - B.t * 0.3);
    }
    const { x, y } = this.bgEye;
    const g = ctx.createRadialGradient(x, y, 1, x, y, 50);
    g.addColorStop(0, `rgba(255,80,66,${0.8 * a})`);
    g.addColorStop(0.4, `rgba(255,60,50,${0.3 * a})`);
    g.addColorStop(1, 'rgba(255,60,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 60, y - 60, 120, 120);
  }

  feathered(src, size) {
    const key = `${src}@${size}`;
    if (this.featherCache.has(key)) return this.featherCache.get(key);
    const img = this.getImage(src);
    if (!img.complete || !img.naturalWidth) return null;
    const c = document.createElement('canvas');
    const w = size, h = Math.round(size * img.naturalHeight / img.naturalWidth);
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const mask = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.18, w / 2, h / 2, Math.min(w, h) * 0.5);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mask;
    g.fillRect(0, 0, w, h);
    this.featherCache.set(key, c);
    return c;
  }

  drawSetPieces(viewW) {
    const ctx = this.ctx;
    for (const piece of this.level.setPieces) {
      const c = this.feathered(piece.image, piece.size);
      if (!c) continue;
      const x = piece.x - this.cameraX * piece.par;
      if (x > viewW || x + c.width < 0) continue;
      ctx.globalAlpha = piece.alpha;
      ctx.drawImage(c, x, piece.y);
      ctx.globalAlpha = 1;
    }
  }

  /* rose vines drooping from the top of the screen, in front of the backdrop */
  drawHangingVines() {
    const art = this.sprites.roseHang;
    if (!art || !art.complete || !art.naturalWidth) return;
    const ctx = this.ctx, L = this.level;
    const w = 330, h = w * art.naturalHeight / art.naturalWidth;
    const stopAt = L.boss ? L.boss.arenaLeft - 120 : L.worldWidth;
    const camL = this.cameraX - 400, camR = this.cameraX + 2000;
    ctx.save(); ctx.globalAlpha = 0.9;
    for (let i = 0, x = 60; x < stopAt; i++, x += 470 + (i % 3) * 90) {
      if (x + w < camL || x > camR) continue;
      const sway = Math.sin(this.elapsed * 0.9 + i) * 2.5;
      ctx.save(); ctx.translate(x + w / 2, -6); ctx.scale(i % 2 ? -1 : 1, 1); ctx.rotate(sway * Math.PI / 180);
      ctx.drawImage(art, -w / 2, 0, w, h); ctx.restore();
    }
    ctx.restore();
  }

  /* rose thickets growing along the ground, kept clear of hazards, lanterns, the fairy and the gate */
  drawGroundRoses() {
    const art = this.sprites.roseCluster;
    if (!art || !art.complete || !art.naturalWidth) return;
    const ctx = this.ctx, L = this.level;
    const avoid = [];
    (L.hazards || []).forEach(h => avoid.push([h.x - 40, h.x + (h.width || 80) + 40]));
    (L.checkpoints || []).forEach(c => avoid.push([c.x - 110, c.x + 110]));
    (L.vines || []).forEach(v => avoid.push([v.x - 80, v.x + 80]));
    (L.stones || []).forEach(v => avoid.push([v.x - 80, v.x + 80]));
    if (L.npc) avoid.push([L.npc.x - 150, L.npc.x + 150]);
    if (L.gate) avoid.push([L.gate.x - 160, L.gate.x + 260]);
    if (L.spawn) avoid.push([L.spawn.x - 120, L.spawn.x + 160]);
    const sc = 0.82, w = art.naturalWidth * sc, h = art.naturalHeight * sc;
    this.platforms.forEach(p => {
      if (p.height < 100) return;
      for (let cx = p.x + 330; cx < p.x + p.width - 200; cx += 640) {
        if (avoid.some(([a, b]) => cx + w * 0.5 > a && cx - w * 0.5 < b)) continue;
        if (this.boss && cx > (this.level.boss ? this.level.boss.arenaLeft - 300 : 1e9)) continue;
        const flip = Math.floor(cx / 640) % 2 ? -1 : 1;
        ctx.save(); ctx.translate(cx, p.y + 8); ctx.scale(flip, 1);
        ctx.globalAlpha = 0.96; ctx.drawImage(art, -w / 2, -h, w, h);
        ctx.restore();
      }
      const vine = this.sprites.roseVine;
      if (vine && vine.complete && vine.naturalWidth) {
        const vs = 0.46, vw = vine.naturalWidth * vs, vh = vine.naturalHeight * vs;
        for (let cx = p.x + 650; cx < p.x + p.width - 260; cx += 640) {
          if (avoid.some(([a, b]) => cx + vw * 0.5 > a && cx - vw * 0.5 < b)) continue;
          if (L.boss && cx > L.boss.arenaLeft - 320) continue;
          const flip = Math.floor(cx / 640) % 2 ? 1 : -1;
          ctx.save(); ctx.translate(cx, p.y + 12); ctx.scale(flip, 1); ctx.globalAlpha = 0.95;
          ctx.drawImage(vine, -vw / 2, -vh, vw, vh); ctx.restore();
        }
      }
    });
    ctx.globalAlpha = 1;
  }

  drawPlatforms() {
    const ctx = this.ctx;
    const th = this.level.theme;
    const ledgeArt = this.sprites.roseLedge;
    const ledgeReady = ledgeArt && ledgeArt.complete && ledgeArt.naturalWidth;
    this.platforms.forEach(p => {
      if (ledgeReady && p.height <= 40) {
        // slab of rose-covered ruin; the walkable top lies on the platform's top edge
        const sc = (p.width * 1.14) / 312;
        const lw = ledgeArt.naturalWidth * sc, lh = ledgeArt.naturalHeight * sc;
        ctx.drawImage(ledgeArt, p.x - 8 * sc - p.width * 0.07, p.y - 30 * sc + 3, lw, lh);
        return;
      }
      const stone = ctx.createLinearGradient(0, p.y, 0, p.y + p.height);
      stone.addColorStop(0, th.top);
      stone.addColorStop(0.11, th.mid);
      stone.addColorStop(0.62, th.low);
      stone.addColorStop(1, th.deep);
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 3);
      ctx.lineTo(p.x + p.width * 0.18, p.y);
      ctx.lineTo(p.x + p.width * 0.39, p.y + 2);
      ctx.lineTo(p.x + p.width * 0.61, p.y - 1);
      ctx.lineTo(p.x + p.width * 0.84, p.y + 3);
      ctx.lineTo(p.x + p.width, p.y);
      ctx.lineTo(p.x + p.width, p.y + p.height);
      ctx.lineTo(p.x, p.y + p.height);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(32,39,43,.32)';
      for (let x = p.x + 11; x < p.x + p.width; x += 47) ctx.fillRect(x, p.y + 22 + ((x / 47) % 3) * 9, 2, Math.max(8, p.height - 28));
      ctx.strokeStyle = th.edge;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y + 1); ctx.lineTo(p.x + p.width, p.y + 1); ctx.stroke();
      if (th.moss) {
        ctx.fillStyle = th.moss;
        for (let x = p.x; x < p.x + p.width; x += 18) {
          const d = 5 + ((x / 18) % 4) * 3;
          ctx.beginPath(); ctx.moveTo(x, p.y); ctx.lineTo(x + 18, p.y); ctx.lineTo(x + 9, p.y + d + 4); ctx.closePath(); ctx.fill();
        }
      }
      if (th.burgundy && p.height > 40) {
        ctx.strokeStyle = th.burgundy; ctx.lineWidth = 2;
        for (let x = p.x + 30; x < p.x + p.width; x += 120) {
          ctx.beginPath(); ctx.moveTo(x, p.y + 6); ctx.bezierCurveTo(x + 10, p.y + 40, x - 12, p.y + 70, x + 6, p.y + 110); ctx.stroke();
        }
      }
      ctx.strokeStyle = 'rgba(32,39,43,.65)';
      ctx.lineWidth = 1;
      for (let y = p.y + 28; y < p.y + p.height; y += 34) { ctx.beginPath(); ctx.moveTo(p.x, y); ctx.lineTo(p.x + p.width, y); ctx.stroke(); }
    });
  }

  drawCheckpoints() {
    const ctx = this.ctx;
    const lamp = this.sprites.lantern;
    if (!lamp.complete) return;
    this.level.checkpoints.forEach((cp, i) => {
      if (i === 0) return;
      const lit = i <= this.checkpoint;
      const s = 0.8, w = lamp.naturalWidth * s, h = lamp.naturalHeight * s;
      const x = cp.x + 10, y = GROUND - h + 6;
      if (lit) {
        const t = this.elapsed;
        // a candle never burns evenly: a slow swell plus quick random-looking flutter
        const pulse = 0.85 + Math.sin(t * 3 + i) * 0.1 + Math.sin(t * 13.1 + i * 2) * 0.06 + Math.sin(t * 23.7 + i * 5) * 0.04;
        const glow = ctx.createRadialGradient(x + w / 2, y + h * 0.3, 4, x + w / 2, y + h * 0.3, 120 * pulse);
        glow.addColorStop(0, `rgba(240,120,100,${0.34 * pulse + 0.06})`);
        glow.addColorStop(1, 'rgba(232,110,100,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 130, y - 110, w + 260, 320);
      }
      const pile = this.sprites.rosePile;
      if (pile && pile.complete && pile.naturalWidth) {
        const pw = 120, ph = pw * pile.naturalHeight / pile.naturalWidth;
        ctx.globalAlpha = lit ? 1 : 0.55;
        ctx.drawImage(pile, x + w / 2 - pw / 2 - 18, GROUND - ph + 8, pw, ph);
      }
      ctx.globalAlpha = lit ? 1 : 0.5;
      ctx.drawImage(lamp, x, y, w, h);
      ctx.globalAlpha = 1;
    });
  }

  drawHazards() {
    const ctx = this.ctx;
    const thorn = this.sprites.thorn;
    this.level.hazards.forEach(h => {
      if (thorn.complete && thorn.naturalWidth) {
        const s = (h.width + 10) / thorn.naturalWidth;
        ctx.drawImage(thorn, h.x - 5, h.y - thorn.naturalHeight * s + 4, thorn.naturalWidth * s, thorn.naturalHeight * s);
      } else {
        ctx.fillStyle = '#292F2D';
        ctx.fillRect(h.x, h.y - 20, h.width, 20);
      }
    });
  }

  /* thorn vines: a stub, then a shaking warning, then they spring up */
  drawVines() {
    const ctx = this.ctx;
    const thorn = this.sprites.thorn;
    (this.level.vines || []).forEach(v => {
      const st = this.vineState(v);
      const y = v.y ?? GROUND;
      if (!(thorn.complete && thorn.naturalWidth)) return;
      const s = (v.width + 10) / thorn.naturalWidth;
      const w = thorn.naturalWidth * s, H = thorn.naturalHeight * s * 1.08 * st.h;
      const jitter = st.warn > 0 ? Math.sin(this.elapsed * 60) * 2.2 : 0;
      if (st.warn > 0 || st.deadly) {
        const a = st.deadly ? 0.4 : 0.15 + st.warn * 0.3;
        const g = ctx.createRadialGradient(v.x + v.width / 2, y, 4, v.x + v.width / 2, y, 90);
        g.addColorStop(0, `rgba(225,50,70,${a})`);
        g.addColorStop(1, 'rgba(225,50,70,0)');
        ctx.fillStyle = g;
        ctx.fillRect(v.x - 90, y - 90, v.width + 180, 120);
      }
      ctx.drawImage(thorn, v.x - 5 + jitter, y - H + 4, w, H);
    });
  }

  drawStones() {
    const ctx = this.ctx;
    for (const s of this.stones) {
      const st = this.stoneState(s);
      if (st.mode === 'warn') {
        const k = st.k;
        ctx.save();
        ctx.translate(s.x, GROUND - 2);
        ctx.scale(1, 0.18);
        ctx.fillStyle = `rgba(20,10,12,${0.25 + k * 0.45})`;
        ctx.beginPath(); ctx.arc(0, 0, 14 + k * 38, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(220,60,70,${0.3 + 0.5 * Math.abs(Math.sin(this.elapsed * 14))})`;
        ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
      } else if (st.mode === 'fall') {
        this.drawRock(s.x, st.y, 1);
      } else if (st.mode === 'rubble') {
        ctx.globalAlpha = 1 - st.k;
        [[-26, 0, 0.35], [-8, -4, 0.28], [14, 0, 0.4], [30, -2, 0.25]].forEach(([dx, dy, sc]) => this.drawRock(s.x + dx, GROUND - 12 + dy, sc));
        ctx.globalAlpha = 1;
      }
    }
  }

  drawRock(x, y, scale) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#4c4745';
    ctx.beginPath();
    ctx.moveTo(-32, 6); ctx.lineTo(-22, -26); ctx.lineTo(4, -34); ctx.lineTo(30, -18); ctx.lineTo(34, 10); ctx.lineTo(8, 32); ctx.lineTo(-20, 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6f6862';
    ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(4, -34); ctx.lineTo(0, -6); ctx.lineTo(-24, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(15,12,14,.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }

  drawBossAttacks() {
    const B = this.boss;
    if (!B) return;
    const ctx = this.ctx;
    for (const a of B.attacks) {
      if (a.type === 'col') {
        if (a.t < a.warn) {
          const k = a.t / a.warn;
          const pulse = 0.35 + 0.35 * Math.abs(Math.sin(this.elapsed * (8 + k * 14)));
          ctx.fillStyle = `rgba(230,60,50,${pulse * (0.4 + k * 0.6)})`;
          ctx.fillRect(a.x - 42, GROUND - 6, 84, 8);
          const g = ctx.createLinearGradient(0, 140, 0, GROUND);
          g.addColorStop(0, 'rgba(230,60,50,0)');
          g.addColorStop(1, `rgba(230,60,50,${0.1 + k * 0.18})`);
          ctx.fillStyle = g; ctx.fillRect(a.x - 42, 140, 84, GROUND - 140);
          // a rose-sigil blazes on the ground before the flame erupts
          const rn = this.sprites.flameRune;
          if (rn && rn.complete && rn.naturalWidth) {
            const rw = 150 + k * 60, rh = rw * rn.naturalHeight / rn.naturalWidth;
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 + k * 0.65;
            ctx.drawImage(rn, a.x - rw / 2, GROUND - rh * 0.78, rw, rh);
            ctx.restore();
          }
        } else if (a.t < a.warn + a.burn) {
          const fade = a.t > a.warn + a.burn - 0.15 ? (a.warn + a.burn - a.t) / 0.15 : 1;
          this.drawFlame(a.x, 140, GROUND, 46, fade);
        }
      } else if (a.type === 'wave') {
        if (a.t < a.warn) {
          const edgeX = a.dir < 0 ? this.level.worldWidth - 80 : this.level.boss.arenaLeft + 40;
          const pulse = 0.35 + 0.5 * Math.abs(Math.sin(this.elapsed * 12));
          ctx.fillStyle = `rgba(240,90,60,${pulse})`;
          ctx.beginPath();
          const d = -a.dir; // arrow points the way the flames will travel
          ctx.moveTo(edgeX + d * -30, GROUND - 90); ctx.lineTo(edgeX + d * 20, GROUND - 60); ctx.lineTo(edgeX + d * -30, GROUND - 30);
          ctx.closePath(); ctx.fill();
        } else {
          this.drawFlame(a.x, GROUND - 78, GROUND, 52, 1);
        }
      } else if (a.type === 'rock') {
        if (a.t < a.warn) {
          const k = a.t / a.warn;
          ctx.save(); ctx.translate(a.x, GROUND - 2); ctx.scale(1, 0.18);
          ctx.fillStyle = `rgba(20,10,12,${0.25 + k * 0.45})`;
          ctx.beginPath(); ctx.arc(0, 0, 14 + k * 34, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(230,70,60,${0.35 + 0.5 * Math.abs(Math.sin(this.elapsed * 14))})`; ctx.lineWidth = 3; ctx.stroke();
          ctx.restore();
        } else if (!a.hit) this.drawRock(a.x, a.y, 0.95);
        else { ctx.globalAlpha = Math.max(0, 1 - (a.t - a.warn - 0.26) / 0.8); this.drawRock(a.x, GROUND - 16, 0.55); ctx.globalAlpha = 1; }
      }
    }
  }

  /* painted rose flame: the rose at the base, tongues of fire stretched up the column, additive so it glows */
  drawFlame(cx, top, bottom, halfW, alpha) {
    const ctx = this.ctx, t = this.elapsed;
    const im = this.sprites.flameAnim, rn = this.sprites.flameRune;
    if (!(im && im.complete && im.naturalWidth)) { this.drawFlameFallback(cx, top, bottom, halfW, alpha); return; }
    const cw = im.naturalWidth / 8, ch = im.naturalHeight;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    // sigil on the ground
    if (rn && rn.complete && rn.naturalWidth) {
      const rw = halfW * 4.6, rh = rw * rn.naturalHeight / rn.naturalWidth;
      ctx.globalAlpha = alpha * 0.75; ctx.drawImage(rn, cx - rw / 2, bottom - rh * 0.78, rw, rh);
    }
    // warm glow along the column
    const H = bottom - top;
    ctx.save(); ctx.translate(cx, bottom); ctx.scale(1, H / 230);
    const lg = ctx.createRadialGradient(0, -115, 5, 0, -115, 120);
    lg.addColorStop(0, 'rgba(255,90,70,.3)'); lg.addColorStop(1, 'rgba(255,90,70,0)');
    ctx.globalAlpha = alpha; ctx.fillStyle = lg; ctx.fillRect(-130, -240, 260, 250);
    ctx.restore();
    // tongues of fire: the upper part of the flame frames, stretched to the full height of the column
    const topPart = Math.floor(ch * 0.62);
    [[0, 1.0, 1.0], [3, 0.82, 0.75], [5, 1.12, 0.55]].forEach(([off, wk, ak], li) => {
      const f = Math.floor(t * 11 + off + cx * 0.013) % 8;
      const w = halfW * 3.4 * wk, sway = Math.sin(t * 5 + li * 1.9 + cx * 0.01) * 7;
      ctx.globalAlpha = alpha * ak;
      // painted on a scratch canvas so its lower edge can melt into the rose instead of ending in a hard line
      const tw = Math.ceil(w), th = Math.ceil(H * 0.8);
      if (!this.flameCv) this.flameCv = document.createElement('canvas');
      const cv = this.flameCv; cv.width = tw; cv.height = th;
      const c2 = cv.getContext('2d');
      c2.drawImage(im, f * cw, 0, cw, topPart, 0, 0, tw, th);
      c2.globalCompositeOperation = 'destination-in';
      const mg = c2.createLinearGradient(0, 0, 0, th);
      mg.addColorStop(0, 'rgba(0,0,0,1)'); mg.addColorStop(0.55, 'rgba(0,0,0,1)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
      c2.fillStyle = mg; c2.fillRect(0, 0, tw, th);
      ctx.globalAlpha = alpha * ak;
      ctx.drawImage(cv, cx - w / 2 + sway, top);
    });
    // the rose itself, burning at the base
    const bf = Math.floor(t * 9 + cx * 0.02) % 8, bw = halfW * 3.6, bh = bw * ch / cw;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, bf * cw, 0, cw, ch, cx - bw / 2, bottom - bh * 0.9, bw, bh);
    // big soft bloom
    const g = ctx.createRadialGradient(cx, bottom - 40, 4, cx, bottom - 40, 190);
    g.addColorStop(0, 'rgba(255,110,80,.38)'); g.addColorStop(1, 'rgba(255,110,80,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 190, bottom - 230, 380, 270);
    ctx.restore();
    if (Math.random() < 0.5) this.spawnFx('ember', cx + rand(-halfW, halfW), bottom - rand(10, H * 0.7), 1, { colors: ['#ff9a7a', '#ff5a4a', '#ffd2b0'], spread: 30, gravity: -110, size: 3, life: 1.1 });
  }

  drawFlameFallback(cx, top, bottom, halfW, alpha) {
    const ctx = this.ctx, t = this.elapsed;
    ctx.save(); ctx.globalAlpha = alpha;
    [[1, 'rgba(120,20,40,.85)'], [0.6, 'rgba(235,70,40,.92)'], [0.25, 'rgba(255,200,120,.95)']].forEach(([k, col], li) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(cx - halfW * k, bottom);
      for (let i = 0; i <= 8; i++) { const u = i / 8; const y = lerp(bottom, top + (1 - k) * 60, Math.sin(u * Math.PI) ** 0.7) + Math.sin(t * 18 + i + li) * 8; ctx.lineTo(cx - halfW * k + u * 2 * halfW * k, y); }
      ctx.lineTo(cx + halfW * k, bottom); ctx.closePath(); ctx.fill();
    });
    ctx.restore();
  }

  drawWisps() {
    const ctx = this.ctx;
    for (const w of this.wisps) {
      const pulse = 1 + Math.sin(this.elapsed * 5 + w.phase) * 0.12;
      const r = 34 * pulse;
      const g = ctx.createRadialGradient(w.x, w.y, 2, w.x, w.y, r);
      g.addColorStop(0, w.alert ? 'rgba(255,230,240,.95)' : 'rgba(245,225,245,.85)');
      g.addColorStop(0.35, w.alert ? 'rgba(235,100,140,.55)' : 'rgba(190,150,225,.45)');
      g.addColorStop(1, 'rgba(120,70,170,0)');
      ctx.fillStyle = g;
      ctx.fillRect(w.x - r, w.y - r, r * 2, r * 2);
      ctx.fillStyle = w.alert ? '#ffd0dc' : '#f4e6f8';
      ctx.beginPath(); ctx.arc(w.x, w.y, 6.5, 0, Math.PI * 2); ctx.fill();
      // two faint eyes so it reads as a creature, not a light
      ctx.fillStyle = w.alert ? '#b3203a' : '#7a4a96';
      ctx.fillRect(w.x - 3.5, w.y - 2, 2, 3); ctx.fillRect(w.x + 1.5, w.y - 2, 2, 3);
    }
  }

  /* the painted crescent moon: kind = 'anim' (8-frame shimmer), 'vines', 'glow' or 'coll'; drawn centred, w px wide */
  moonSprite(kind, x, y, w, alpha = 1, frame = 0) {
    const key = { anim: 'moonAnim', vines: 'moonVines', glow: 'moonGlow', coll: 'moonColl' }[kind];
    const im = this.sprites[key];
    if (!im || !im.complete || !im.naturalWidth) return false;
    const ctx = this.ctx;
    ctx.globalAlpha = alpha;
    if (kind === 'anim') {
      const cw = im.naturalWidth / 8, ch = im.naturalHeight, h = w * ch / cw;
      ctx.drawImage(im, (Math.floor(frame) % 8) * cw, 0, cw, ch, x - w / 2, y - h / 2, w, h);
    } else {
      const h = w * im.naturalHeight / im.naturalWidth;
      ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
    return true;
  }

  drawFragments() {
    const ctx = this.ctx;
    this.level.fragments.forEach((f, i) => {
      if (this.collected.has(i)) return;
      const bob = Math.sin(this.elapsed * 2.2 + i) * 6;
      const pulse = 1 + Math.sin(this.elapsed * 2.5 + i) * 0.06;
      // a soft rose-gold halo, then the shimmering crescent
      const gl = ctx.createRadialGradient(f.x, f.y + bob, 4, f.x, f.y + bob, 54);
      gl.addColorStop(0, 'rgba(255,200,205,.34)'); gl.addColorStop(1, 'rgba(255,200,205,0)');
      ctx.fillStyle = gl; ctx.fillRect(f.x - 56, f.y + bob - 56, 112, 112);
      if (!this.moonSprite('anim', f.x, f.y + bob, 70 * pulse, 1, this.elapsed * 6 + i * 3)) {
        const moon = this.sprites.moon;
        if (moon.complete) { const w = moon.naturalWidth * 0.5, h = moon.naturalHeight * 0.5; ctx.drawImage(moon, f.x - w / 2, f.y + bob - h / 2, w, h); }
      }
    });
  }

  /* one petal cut from the game's own petal artwork (fx-petals.png), so every petal matches the rest of the art */
  drawPetal(size, pick = 0) {
    const ctx = this.ctx;
    const atlas = this.sprites.rosePetals;
    if (atlas && atlas.complete && atlas.naturalWidth) {
      const cells = Math.max(1, Math.round(atlas.naturalWidth / 48));
      const w = size * 2.4;
      ctx.drawImage(atlas, (pick % cells) * 48, 0, 48, 48, -w / 2, -w / 2, w, w);
      return;
    }
    const img = this.sprites.petals;
    const crops = [[40, 24, 19, 15], [3, 44, 13, 13], [21, 10, 10, 8]];
    if (img && img.complete && img.naturalWidth) {
      const [sx, sy, sw, sh] = crops[pick % crops.length];
      const w = size * 2.2, h = w * sh / sw;
      ctx.drawImage(img, sx, sy, sw, sh, -w / 2, -h / 2, w, h);
    }
  }

  /* a blood rose seen from the front: layered, overlapping petals curling into a tight spiral heart, on a short stem with leaves */
  drawRoseIcon(x, y, r, stem = true) {
    const ctx = this.ctx;
    const art = this.sprites.roseBloom;
    if (art && art.complete && art.naturalWidth) {
      // the painted gothic rose with its own leaves (public/assets/sprites/rose-bloom.png) on a thorned stem
      const w = r * 3.6, h = w * art.naturalHeight / art.naturalWidth;
      ctx.save(); ctx.translate(x, y);
      if (stem) {
        const top = h * 0.3, end = r * 2.9;
        const g = ctx.createLinearGradient(0, top, 0, end);
        g.addColorStop(0, '#3a2a26'); g.addColorStop(1, '#1d1614');
        ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.4, r * 0.17); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, top); ctx.bezierCurveTo(r * 0.22, r * 1.1, -r * 0.2, r * 1.9, r * 0.05, end); ctx.stroke();
        ctx.fillStyle = '#2a1d1b';
        [[0.1, 1.2, 1], [-0.1, 1.75, -1], [0.07, 2.35, 1]].forEach(([tx, ty, d]) => {
          ctx.beginPath(); ctx.moveTo(r * tx, r * ty); ctx.lineTo(r * (tx + 0.3 * d), r * (ty - 0.12)); ctx.lineTo(r * tx, r * (ty + 0.14)); ctx.fill();
        });
      }
      ctx.drawImage(art, -w / 2, -h / 2, w, h);
      ctx.restore();
      return;
    }
    const photo = this.sprites.bloodRose;
    if (photo && photo.complete && photo.naturalWidth) {
      const w = r * 3.1, h = w * photo.naturalHeight / photo.naturalWidth;
      ctx.drawImage(photo, x - w / 2, y - h / 2, w, h);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    const lw = Math.max(0.8, r * 0.07);
    // stem and leaves
    ctx.strokeStyle = '#26382c'; ctx.lineWidth = Math.max(1.2, r * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, r * 0.7); ctx.quadraticCurveTo(r * 0.12, r * 1.3, 0, r * 1.75); ctx.stroke();
    const leaf = (dir) => {
      ctx.save(); ctx.translate(0, r * 1.2); ctx.scale(dir, 1); ctx.rotate(-0.9);
      const g = ctx.createLinearGradient(0, 0, r * 1.2, 0); g.addColorStop(0, '#222f27'); g.addColorStop(1, '#4b6853');
      ctx.fillStyle = g; ctx.strokeStyle = '#18221b'; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(r * 0.3, -r * 0.5, r * 0.95, -r * 0.42, r * 1.25, 0);
      ctx.bezierCurveTo(r * 0.95, r * 0.4, r * 0.3, r * 0.45, 0, 0); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.1, 0); ctx.lineTo(r * 1.05, 0); ctx.strokeStyle = 'rgba(170,200,175,.4)'; ctx.stroke();
      ctx.restore();
    };
    leaf(1); leaf(-1);
    // small sepals under the bloom
    ctx.fillStyle = '#2c4034';
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.rotate(i * 1.2566 + 0.3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.16, -r * 0.6, 0, -r * 1.12); ctx.quadraticCurveTo(-r * 0.16, -r * 0.6, 0, 0); ctx.fill(); ctx.restore();
    }
    // one petal: a broad rounded cup shape, lighter at the rim
    const petal = (ang, len, wid, c0, c1, edge) => {
      ctx.save(); ctx.rotate(ang);
      const g = ctx.createRadialGradient(0, -len * 0.95, 0, 0, -len * 0.45, len);
      g.addColorStop(0, c1); g.addColorStop(1, c0);
      ctx.fillStyle = g; ctx.strokeStyle = edge; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(wid * 1.25, -len * 0.12, wid * 1.2, -len * 1.02, 0, -len);
      ctx.bezierCurveTo(-wid * 1.2, -len * 1.02, -wid * 1.25, -len * 0.12, 0, 0);
      ctx.fill(); ctx.stroke(); ctx.restore();
    };
    const layers = [
      { n: 5, len: 1.0, wid: 0.5, off: 0.1, c0: '#4a1a24', c1: '#8f3a4a', e: '#2c0f15' },
      { n: 5, len: 0.8, wid: 0.42, off: 0.1 + Math.PI / 5, c0: '#5e1f2b', c1: '#a84a5c', e: '#35121a' },
      { n: 4, len: 0.6, wid: 0.36, off: 0.5, c0: '#702f3a', c1: '#bd7380', e: '#3d1620' },
      { n: 3, len: 0.4, wid: 0.3, off: 1.2, c0: '#7d3744', c1: '#d08f9a', e: '#451923' },
    ];
    layers.forEach(L => { for (let i = 0; i < L.n; i++) petal(L.off + (i / L.n) * Math.PI * 2, r * L.len, r * L.wid, L.c0, L.c1, L.e); });
    // the tight spiral heart
    ctx.strokeStyle = '#3a141c'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * Math.PI * 3.4 + 0.6, rr = r * (0.04 + t * 0.26); const px = Math.cos(a) * rr, py = Math.sin(a) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.stroke();
    // a soft glint on the upper petals
    ctx.fillStyle = 'rgba(255,225,230,.16)';
    ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.55, r * 0.22, r * 0.1, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawRoses() {
    const ctx = this.ctx;
    (this.level.roses || []).forEach((r, i) => {
      if (this.rosesGot.has(i)) return;
      const bob = Math.sin(this.elapsed * 2 + i * 2) * 5;
      const pulse = 0.75 + Math.sin(this.elapsed * 3 + i) * 0.25;
      const g = ctx.createRadialGradient(r.x, r.y + bob, 3, r.x, r.y + bob, 56);
      g.addColorStop(0, `rgba(235,60,85,${0.55 * pulse})`);
      g.addColorStop(1, 'rgba(235,60,85,0)');
      ctx.fillStyle = g; ctx.fillRect(r.x - 60, r.y + bob - 60, 120, 120);
      this.drawRoseIcon(r.x, r.y + bob, 22);
      if (Math.random() < 0.05) this.spawnFx('spark', r.x, r.y + bob, 1, { colors: ['#ffd1d8', '#ff8095'], spread: 25, gravity: -30, size: 3, life: 1.2 });
    });
  }

  drawNpc() {
    const npc = this.level.npc;
    if (!npc) return;
    const ctx = this.ctx;
    const gone = this.npcDone.has(this.level.id);
    const t = this.elapsed;
    const y = GROUND - 110 + Math.sin(t * 1.6) * 8;
    const glow = ctx.createRadialGradient(npc.x, y, 2, npc.x, y, gone ? 60 : 130);
    glow.addColorStop(0, gone ? 'rgba(177,168,163,.35)' : 'rgba(230,130,130,.55)');
    glow.addColorStop(1, 'rgba(177,168,163,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(npc.x - 140, y - 140, 280, 280);
    ctx.fillStyle = '#E7D8D2';
    ctx.beginPath(); ctx.arc(npc.x, y, 6, 0, Math.PI * 2); ctx.fill();
    if (this.sprites.petals.complete) {
      const p = this.sprites.petals;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(p, npc.x - p.naturalWidth * 0.45, y - 12 + Math.sin(t) * 4, p.naturalWidth * 0.9, p.naturalHeight * 0.9);
      ctx.globalAlpha = 1;
    }
  }

  drawGate() {
    if (this.level.boss) return;
    const ctx = this.ctx;
    const gate = this.sprites.gate;
    const x = this.level.gate.x;
    const pulse = 0.8 + Math.sin(this.elapsed * 2) * 0.2;
    const glow = ctx.createRadialGradient(x, GROUND - 120, 10, x, GROUND - 120, 240);
    glow.addColorStop(0, `rgba(230,120,160,${0.35 * pulse})`);
    glow.addColorStop(1, 'rgba(230,120,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 260, GROUND - 380, 520, 440);
    if (gate.complete && gate.naturalWidth) {
      const s = 1.6, w = gate.naturalWidth * s, h = gate.naturalHeight * s;
      ctx.drawImage(gate, x - w / 2, GROUND - h + 8, w, h);
    }
  }

  drawPetals() {
    const ctx = this.ctx;
    const bloom = this.sprites.roseBloom;
    const atlasReady = this.sprites.rosePetals && this.sprites.rosePetals.complete && this.sprites.rosePetals.naturalWidth;
    if (!atlasReady) return;
    this.petals.forEach((petal, i) => {
      const x = (petal.x + Math.sin(this.elapsed + petal.phase) * 24) % this.level.worldWidth;
      const y = (petal.y + this.elapsed * petal.speed) % 580;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(this.elapsed * 1.4 + petal.phase) * 1.2);
      ctx.globalAlpha = 0.62;
      if (i % 6 === 0 && bloom && bloom.complete && bloom.naturalWidth) {
        // an occasional whole rose drifting down
        const w = 20 + petal.size * 2.2, h = w * bloom.naturalHeight / bloom.naturalWidth;
        ctx.drawImage(bloom, -w / 2, -h / 2, w, h);
      } else {
        this.drawPetal(6 + petal.size * 1.1, i);
      }
      ctx.restore();
    });
  }

  drawBursts() {
    const ctx = this.ctx;
    const petals = this.sprites.petals;
    if (!petals.complete) return;
    this.bursts.forEach(b => {
      const k = b.t / 1.6;
      ctx.globalAlpha = 1 - k;
      const s = b.scale * (0.7 + k * 0.9);
      const w = petals.naturalWidth * s, h = petals.naturalHeight * s;
      ctx.drawImage(petals, b.x - w / 2, b.y - h / 2 - k * 50, w, h);
      ctx.globalAlpha = 1;
    });
  }

  drawFx() {
    const ctx = this.ctx;
    for (const f of this.fx) {
      const k = f.t / f.max;
      const a = 1 - k;
      ctx.save();
      ctx.translate(f.x, f.y);
      if (f.kind === 'dust') {
        ctx.fillStyle = `rgba(196,186,180,${a * 0.4})`;
        ctx.beginPath(); ctx.arc(0, 0, f.size * (0.6 + k * 1.2), 0, Math.PI * 2); ctx.fill();
      } else if (f.kind === 'petal') {
        ctx.rotate(f.rot); ctx.globalAlpha = Math.min(1, a * 1.4);
        ctx.fillStyle = f.color;
        this.drawPetal(f.size * 1.7, Math.floor(f.rot * 7));
      } else if (f.kind === 'spark') {
        ctx.rotate(f.rot); ctx.globalAlpha = a;
        ctx.fillStyle = f.color;
        const s = f.size * (1 - k * 0.5);
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.28, -s * 0.28); ctx.lineTo(s, 0); ctx.lineTo(s * 0.28, s * 0.28);
        ctx.lineTo(0, s); ctx.lineTo(-s * 0.28, s * 0.28); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.28, -s * 0.28);
        ctx.closePath(); ctx.fill();
      } else { // ember / rubble chips
        ctx.globalAlpha = a; ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(0, 0, f.size * (1 - k * 0.4), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  drawPlayer() {
    const ctx = this.ctx;
    const p = this.player;
    if (this.state === 'dialogue' || this.state === 'levelComplete') this.anim = this.anim === 'run' ? 'idle' : this.anim;
    const flicker = this.invulnerable > 0 && this.state === 'playing' && !(this.boss && this.boss.state !== 'fight' && this.invulnerable > 2) && Math.floor(this.elapsed * 14) % 2 === 0;
    ctx.globalAlpha = flicker ? 0.45 : 1;
    drawFairy(ctx, this.sprites.atlas, this.anim, this.animTime, p.x + p.width / 2, p.y + p.height, p.facing);
    ctx.globalAlpha = 1;
  }

  drawAtmosphere(viewW) {
    const ctx = this.ctx;
    // two slow layers of mist drifting at different depths
    for (let layer = 0; layer < 2; layer++) {
      const par = 0.22 + layer * 0.2, y0 = layer ? 520 : 440, r = layer ? 300 : 360;
      for (let i = 0; i < 5; i++) {
        const span = viewW + 900;
        const x = ((((i * 430 - this.cameraX * par + this.elapsed * (7 + layer * 6)) % span) + span) % span) - 450;
        const y = y0 + Math.sin(this.elapsed * 0.2 + i * 1.3 + layer) * 14;
        const fog = ctx.createRadialGradient(x, y, 10, x, y, r);
        fog.addColorStop(0, `rgba(190,182,186,${layer ? 0.09 : 0.06})`);
        fog.addColorStop(1, 'rgba(190,182,186,0)');
        ctx.fillStyle = fog;
        ctx.fillRect(x - r, y - r * 0.5, r * 2, r);
      }
    }
    // low ground mist (as before)
    for (let i = 0; i < 5; i++) {
      const x = ((i * 310 + this.elapsed * (8 + i * 2)) % (viewW + 400)) - 200;
      const y = 560 + Math.sin(this.elapsed * 0.18 + i) * 8;
      const fog = ctx.createRadialGradient(x, y, 10, x, y, 170);
      fog.addColorStop(0, 'rgba(177,168,163,.11)');
      fog.addColorStop(1, 'rgba(177,168,163,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(x - 170, y - 55, 340, 110);
    }
    const v = ctx.createRadialGradient(viewW / 2, WORLD_HEIGHT / 2, 160, viewW / 2, WORLD_HEIGHT / 2, viewW * 0.72);
    v.addColorStop(0, 'rgba(32,39,43,0)');
    v.addColorStop(1, 'rgba(32,39,43,.58)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
    ctx.globalAlpha = 1;
    // the fight turns the whole room red
    if (this.boss && (this.boss.state === 'fight' || this.boss.state === 'intro')) {
      const a = 0.07 + Math.abs(Math.sin(this.elapsed * 2.4)) * 0.06;
      const rv = ctx.createRadialGradient(viewW / 2, WORLD_HEIGHT / 2, 220, viewW / 2, WORLD_HEIGHT / 2, viewW * 0.75);
      rv.addColorStop(0, 'rgba(160,20,30,0)'); rv.addColorStop(1, `rgba(160,20,30,${a * 3})`);
      ctx.fillStyle = rv; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
    }
  }

  drawFlash(viewW) {
    if (this.flash <= 0) return;
    const ctx = this.ctx;
    const a = Math.min(1, this.flash / 0.55) * 0.5;
    const g = ctx.createRadialGradient(viewW / 2, WORLD_HEIGHT / 2, 120, viewW / 2, WORLD_HEIGHT / 2, viewW * 0.62);
    g.addColorStop(0, `rgba(190,20,40,${a * 0.25})`);
    g.addColorStop(1, `rgba(190,20,40,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
  }

  /* ------------------------------------------------------------------ HUD */
  drawHeart(x, y, s, filled) {
    const ctx = this.ctx;
    const buds = this.sprites.roseBuds;
    if (buds && buds.complete && buds.naturalWidth) {
      // a life is a rose bud: bright when you have it, faint when it is lost
      ctx.save();
      ctx.globalAlpha = filled ? 1 : 0.26;
      ctx.drawImage(buds, 120, 0, 60, 96, x - 13, y - 19, 27, 43);
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x, y - s * 0.1, x - s * 0.62, y - s * 0.1, x - s * 0.62, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.62, y + s * 0.62, x - s * 0.15, y + s * 0.82, x, y + s * 1.02);
    ctx.bezierCurveTo(x + s * 0.15, y + s * 0.82, x + s * 0.62, y + s * 0.62, x + s * 0.62, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.62, y - s * 0.1, x, y - s * 0.1, x, y + s * 0.35);
    ctx.closePath();
    if (filled) { ctx.fillStyle = '#e0455c'; ctx.fill(); ctx.strokeStyle = '#ffb3be'; ctx.lineWidth = 1; ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(177,168,163,.55)'; ctx.lineWidth = 1.4; ctx.stroke(); }
  }

  /* a moon that waxes as the fragments are gathered: new moon at 0, full at 12/12 */
  drawMoonPhase(cx, cy, r, frac) {
    const ctx = this.ctx;
    ctx.fillStyle = '#2a3237';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    if (frac > 0.001) {
      ctx.save();
      if (frac >= 0.999) { ctx.shadowColor = 'rgba(255,235,225,.9)'; ctx.shadowBlur = 14; }
      ctx.fillStyle = '#f1e6df';
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
      ctx.ellipse(cx, cy, Math.max(0.01, Math.abs(1 - 2 * frac) * r), r, 0, Math.PI / 2, -Math.PI / 2, frac < 0.5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(177,168,163,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }

  drawHud(viewW) {
    const ctx = this.ctx;
    const compact = this.isCompact();
    ctx.save();
    if (compact) { ctx.translate(this.safeLeft() + 4, 0); ctx.scale(1.4, 1.4); }
    this.drawHudPanel(viewW);
    ctx.restore();
  }

  drawHudPanel(viewW) {
    const ctx = this.ctx;
    const portrait = this.sprites.portrait;
    const PW = 330, PH = 108;
    ctx.fillStyle = 'rgba(32,39,43,.78)';
    ctx.fillRect(18, 18, PW, PH);
    ctx.strokeStyle = 'rgba(177,168,163,.55)';
    ctx.strokeRect(18.5, 18.5, PW - 1, PH - 1);
    if (portrait.complete && portrait.naturalWidth) {
      const h = 80, w = h * portrait.naturalWidth / portrait.naturalHeight;
      ctx.drawImage(portrait, 26, 24, w, h);
    }
    const tx = 112;
    // hearts
    for (let i = 0; i < this.maxHealth; i++) this.drawHeart(tx + 9 + i * 24, 30, 15, i < this.health);
    // timer
    ctx.fillStyle = '#858789'; ctx.font = "13px Cinzel, Georgia, serif"; ctx.textAlign = 'right';
    ctx.fillText(formatTime(this.levelTime), 18 + PW - 12, 44);
    // the waxing moon + count, and roses
    const total = this.level.fragments.length;
    const frac = this.collected.size / total;
    this.moonSprite('coll', tx + 13, 70, 30, 0.35 + 0.65 * frac);
    if (frac >= 1) this.moonSprite('anim', tx + 13, 70, 34, 0.5 + Math.sin(this.elapsed * 3) * 0.25, this.elapsed * 6);
    ctx.textAlign = 'left'; ctx.fillStyle = '#B1A8A3'; ctx.font = "14px Cinzel, Georgia, serif";
    ctx.fillText(`${this.collected.size} / ${total}`, tx + 30, 76);
    const roses = this.level.roses ? this.level.roses.length : 0;
    if (roses) {
      this.drawRoseIcon(tx + 112, 70, 8, false);
      ctx.fillStyle = '#d9a5ad'; ctx.fillText(`${this.rosesGot.size} / ${roses}`, tx + 128, 76);
    }
    ctx.fillStyle = this.abilities.doubleJump ? '#D9A5AD' : 'rgba(133,135,137,.7)';
    ctx.font = "13px Cinzel, Georgia, serif";
    ctx.fillText(this.abilities.doubleJump ? "✦ Fairy's blessing: double jump" : '✧ Blessing not yet found', tx, 108);
  }

  drawBossHud(viewW) {
    const B = this.boss;
    if (!B || B.state === 'idle' || this.state === 'epilogue') return;
    const ctx = this.ctx;
    let w = Math.min(560, viewW - 420), x = viewW / 2 - w / 2 + 70, y = 26;
    if (this.isCompact()) { x = this.safeLeft() + 520; w = Math.max(240, viewW - 400 - x); y = 40; }
    const frac = B.state === 'intro' ? 1 : clamp(B.left / this.level.boss.duration, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E7D8D2'; ctx.font = "600 11px Cinzel, Georgia, serif";
    ctx.fillText('T H E   G U A R D I A N   O F   T H O R N V E I L', x + w / 2, y);
    ctx.fillStyle = 'rgba(20,10,12,.8)'; ctx.fillRect(x, y + 8, w, 12);
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#6e0f20'); g.addColorStop(1, '#d6354b');
    ctx.fillStyle = g; ctx.fillRect(x + 1, y + 9, (w - 2) * frac, 10);
    ctx.strokeStyle = 'rgba(177,168,163,.6)'; ctx.strokeRect(x + .5, y + 8.5, w - 1, 11);
    ctx.fillStyle = '#B1A8A3'; ctx.font = "13px Cinzel, Georgia, serif";
    const msg = B.state === 'fight' ? `Survive its fury  ·  ${Math.ceil(B.left)}s` : B.state === 'defeated' ? 'The guardian recoils…' : 'It stirs…';
    ctx.fillText(msg, x + w / 2, y + 38);
    if (B.state === 'intro') {
      const a = Math.min(1, B.t / 0.5) * Math.min(1, (2.6 - B.t) / 0.6);
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = '#E7D8D2'; ctx.font = '46px Cinzel, Georgia, serif'; ctx.shadowColor = '#000'; ctx.shadowBlur = 20;
      ctx.fillText('THE GUARDIAN STIRS', viewW / 2, 300);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
  }

  drawToasts(viewW) {
    const ctx = this.ctx;
    this.toasts.forEach((t, i) => {
      const a = Math.min(1, t.t / 0.5, (t.max - t.t) / 0.4 + 0.001);
      const w = 660, h = t.sub ? 74 : 44, x = viewW / 2 - w / 2 + 70, y = 130 + i * 84;
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.fillStyle = 'rgba(24,29,32,.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(217,165,173,.7)'; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      ctx.textAlign = 'center';
      ctx.fillStyle = t.sub ? '#E7B6BF' : '#E7D8D2';
      ctx.font = t.sub ? "600 13px Cinzel, Georgia, serif" : "15px Cinzel, Georgia, serif";
      ctx.fillText(t.sub ? t.title.split('').join(' ') : t.title, x + w / 2, y + (t.sub ? 26 : 28));
      if (t.sub) {
        ctx.fillStyle = '#D8CFCA'; ctx.font = "italic 15px Cinzel, Georgia, serif";
        const lines = this.wrap(t.sub, w - 50);
        ctx.fillText(lines[0], x + w / 2, y + 52);
        if (lines[1]) ctx.fillText(lines[1], x + w / 2, y + 70);
      }
      ctx.restore();
    });
  }

  drawIntro(viewW) {
    if (this.introTime > 3.6 || this.state !== 'playing') return;
    const ctx = this.ctx;
    const a = this.introTime < 0.8 ? this.introTime / 0.8 : this.introTime > 2.8 ? Math.max(0, (3.6 - this.introTime) / 0.8) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#B1A8A3';
    ctx.font = "600 13px Cinzel, Georgia, serif";
    ctx.fillText(`R E A L M   ${this.level.numeral}`, viewW / 2, 250);
    ctx.fillStyle = '#E7D8D2';
    ctx.font = '44px Cinzel, Georgia, serif';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 18;
    ctx.fillText(this.level.title, viewW / 2, 300);
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#B1A8A3';
    ctx.font = "italic 16px Cinzel, Georgia, serif";
    ctx.fillText(this.level.subtitle, viewW / 2, 336);
    ctx.restore();
  }

  panel(viewW, w, h, y = 250, ornament = true) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(24,29,32,.92)';
    ctx.fillRect(viewW / 2 - w / 2, y, w, h);
    ctx.strokeStyle = 'rgba(177,168,163,.6)';
    ctx.strokeRect(viewW / 2 - w / 2 + .5, y + .5, w - 1, h - 1);
    const orn = this.sprites.roseOrnament;
    if (ornament && w >= 400 && y >= 200 && orn && orn.complete && orn.naturalWidth) {
      const ow = 210, oh = ow * orn.naturalHeight / orn.naturalWidth;
      ctx.drawImage(orn, viewW / 2 - ow / 2, y - oh * 0.8, ow, oh);
    }
  }

  wrap(text, maxWidth) {
    const words = text.split(' ');
    const lines = []; let line = '';
    words.forEach(w => {
      const test = line ? `${line} ${w}` : w;
      if (this.ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  drawOverlay(viewW) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    this.drawEpilogueUI(viewW);
    if (this.state === 'story') {
      const page = STORY[Math.min(this.storyPage, STORY.length - 1)];
      ctx.fillStyle = 'rgba(8,10,12,.84)'; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
      const art = this.getImage(IMG.fairySeated);
      const w = Math.min(1020, viewW - 40), h = 400, x = viewW / 2 - w / 2, y = 150;
      ctx.fillStyle = 'rgba(24,29,32,.96)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(177,168,163,.65)'; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      let tx = x + 40;
      if (art.complete && art.naturalWidth) {
        const ph = h - 24, pw = Math.min(ph * art.naturalWidth / art.naturalHeight, w * 0.52);
        ctx.drawImage(art, x + 12, y + 12, pw, ph);
        ctx.strokeStyle = 'rgba(177,168,163,.5)'; ctx.strokeRect(x + 12.5, y + 12.5, pw, ph);
        tx = x + 12 + pw + 30;
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#B1A8A3'; ctx.font = "600 11px Cinzel, Georgia, serif";
      ctx.fillText(page.head.split('').join(' '), tx, y + 62);
      ctx.fillStyle = '#E7D8D2'; ctx.font = '25px Cinzel, Georgia, serif';
      this.wrap(page.text, x + w - tx - 32).forEach((l, i) => ctx.fillText(l, tx, y + 118 + i * 38));
      ctx.fillStyle = '#858789'; ctx.font = "13px Cinzel, Georgia, serif";
      ctx.fillText(`${this.storyPage + 1} / ${STORY.length}`, tx, y + h - 56);
      ctx.fillText(this.storyPage + 1 < STORY.length ? 'Press Enter or tap  ▸     Esc to skip' : 'Press Enter or tap to begin', tx, y + h - 28);
      ctx.textAlign = 'center';
    }
    if (this.state === 'dialogue') {
      const npc = this.level.npc;
      const art = this.getImage(IMG.fairySeated);
      const w = 880, h = 210, x = viewW / 2 - w / 2, y = 128;
      ctx.fillStyle = 'rgba(24,29,32,.94)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(177,168,163,.65)'; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      if (art.complete && art.naturalWidth) {
        const ph = h - 24, pw = ph * art.naturalWidth / art.naturalHeight;
        ctx.drawImage(art, x + 12, y + 12, pw, ph);
        ctx.strokeStyle = 'rgba(177,168,163,.5)'; ctx.strokeRect(x + 12.5, y + 12.5, pw, ph);
        ctx.textAlign = 'left';
        const tx = x + 12 + pw + 26;
        ctx.fillStyle = '#B1A8A3'; ctx.font = "600 11px Cinzel, Georgia, serif";
        ctx.fillText(npc.name.toUpperCase().split('').join(' '), tx, y + 44);
        ctx.fillStyle = '#E7D8D2'; ctx.font = "21px Cinzel, Georgia, serif";
        this.wrap(npc.lines[this.dialogueLine], x + w - tx - 28).forEach((l, i) => ctx.fillText(l, tx, y + 84 + i * 30));
        ctx.fillStyle = '#858789'; ctx.font = "13px Cinzel, Georgia, serif";
        ctx.fillText(this.dialogueLine + 1 < npc.lines.length ? 'Press Enter, Space or tap  ▸' : 'Press Enter, Space or tap to accept her blessing', tx, y + h - 22);
      }
    }
    if (this.state === 'levelComplete') {
      const info = this.completeInfo || {};
      const total = this.level.fragments.length, roses = (this.level.roses || []).length;
      const w = 660, h = 380, y = 150;
      this.panel(viewW, w, h, y);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E7D8D2'; ctx.font = '32px Cinzel, Georgia, serif';
      ctx.fillText(`Realm ${this.level.numeral} complete`, viewW / 2, y + 56);
      ctx.fillStyle = '#B1A8A3'; ctx.font = "15px Cinzel, Georgia, serif";
      ctx.fillText(`Time  ${formatTime(info.time || 0)}${info.best != null ? `   ·   Best  ${formatTime(info.best)}` : ''}${info.newBest ? '   ·   NEW BEST' : ''}`, viewW / 2, y + 94);
      ctx.fillText(`Moon fragments  ${this.collected.size} / ${total}      Blood roses  ${this.rosesGot.size} / ${roses}`, viewW / 2, y + 124);
      let ly = y + 164;
      if (info.full && this.level.lore) {
        ctx.font = "italic 15px Cinzel, Georgia, serif"; ctx.fillStyle = '#E7B6BF';
        ctx.fillText('THE MOON IS WHOLE', viewW / 2, ly); ly += 26;
        ctx.fillStyle = '#D8CFCA';
        this.wrap(this.level.lore, w - 90).forEach(l => { ctx.fillText(l, viewW / 2, ly); ly += 24; });
        ly += 10;
      }
      if (this.level.beat) {
        ctx.font = "italic 15px Cinzel, Georgia, serif"; ctx.fillStyle = '#9a9290';
        this.wrap(this.level.beat, w - 90).forEach(l => { ctx.fillText(l, viewW / 2, ly); ly += 23; });
      }
      ctx.fillStyle = '#858789'; ctx.font = "14px Cinzel, Georgia, serif";
      ctx.fillText(`Press Enter or tap to enter Realm ${LEVELS[this.levelIndex + 1].numeral}`, viewW / 2, y + h - 26);
    }
    if (this.state === 'failed') {
      this.panel(viewW, 400, 150, 270, false);
      const wil = this.sprites.roseWilted;
      if (wil && wil.complete && wil.naturalWidth) { const ww = 74, wh = ww * wil.naturalHeight / wil.naturalWidth; ctx.drawImage(wil, viewW / 2 - ww / 2, 270 - wh + 14, ww, wh); }
      ctx.fillStyle = '#E7D8D2'; ctx.font = '28px Cinzel, Georgia, serif';
      ctx.fillText(this.boss && this.boss.state !== 'idle' ? 'The guardian prevails' : 'The thorns claimed you', viewW / 2, 332);
      ctx.fillStyle = '#B1A8A3'; ctx.font = "15px Cinzel, Georgia, serif";
      ctx.fillText('Press R or tap to rise again at your last lantern', viewW / 2, 372);
    }
  }

  /* ------------------------------------------------ the broken moon altar (world space) */
  drawAltar() {
    const E = this.epi;
    if (!E || this.state !== 'epilogue') return;
    const ctx = this.ctx, ax = E.altarX, t = this.elapsed;
    const cy = GROUND - 200;
    // stone steps
    ctx.fillStyle = '#3a3f44'; ctx.fillRect(ax - 150, GROUND - 16, 300, 16);
    ctx.fillStyle = '#4a5056'; ctx.fillRect(ax - 110, GROUND - 32, 220, 16);
    ctx.fillStyle = '#5a6168'; ctx.fillRect(ax - 70, GROUND - 48, 140, 16);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(ax - 150, GROUND - 4, 300, 4);
    // glow behind the moon
    const lit = E.canReborn ? 'rgba(255,224,140,' : 'rgba(231,182,191,';
    const g = ctx.createRadialGradient(ax, cy, 10, ax, cy, 260);
    g.addColorStop(0, lit + (0.38 + Math.sin(t * 1.5) * 0.06) + ')'); g.addColorStop(1, lit + '0)');
    ctx.fillStyle = g; ctx.fillRect(ax - 270, cy - 270, 540, 540);
    // the great crescent, wound in thorns
    if (!this.moonSprite('vines', ax, cy, 230, 0.95)) { ctx.fillStyle = '#e8dfd2'; ctx.beginPath(); ctx.arc(ax, cy, 70, 0, 7); ctx.fill(); }
    if (E.canReborn) this.moonSprite('glow', ax, cy, 236, 0.35 + Math.sin(t * 2) * 0.15);
    // 36 fragments orbit in three rings; the ones you carried are lit
    const total = 36, got = Math.min(total, E.frag);
    for (let i = 0; i < total; i++) {
      const ring = Math.floor(i / 12), k = i % 12;
      const rad = 120 + ring * 44, ang = t * (0.28 - ring * 0.07) * (ring === 1 ? -1 : 1) + k * Math.PI * 2 / 12 + ring;
      const fx = ax + Math.cos(ang) * rad * 1.15, fy = cy + Math.sin(ang) * rad * 0.62;
      const have = i < got;
      if (have) {
        const gl = ctx.createRadialGradient(fx, fy, 1, fx, fy, 22);
        gl.addColorStop(0, 'rgba(255,225,230,.6)'); gl.addColorStop(1, 'rgba(255,225,230,0)');
        ctx.fillStyle = gl; ctx.fillRect(fx - 22, fy - 22, 44, 44);
        this.moonSprite('anim', fx, fy, 34, 1, t * 5 + i);
      } else {
        ctx.fillStyle = 'rgba(160,150,150,.22)'; ctx.beginPath(); ctx.arc(fx, fy, 3, 0, 7); ctx.fill();
      }
    }
    // roses at the altar's feet
    const cl = this.sprites.roseCluster;
    if (cl && cl.complete && cl.naturalWidth) {
      [-1, 1].forEach(sd => { const w = 150, h = w * cl.naturalHeight / cl.naturalWidth; ctx.drawImage(cl, ax + sd * 170 - w / 2, GROUND - h + 10, w, h); });
    }
    // the fairy's light
    const fy2 = GROUND - 110 + Math.sin(t * 1.6) * 8, fx2 = ax - 200;
    const fg = ctx.createRadialGradient(fx2, fy2, 2, fx2, fy2, 110);
    fg.addColorStop(0, 'rgba(240,160,170,.6)'); fg.addColorStop(1, 'rgba(240,160,170,0)');
    ctx.fillStyle = fg; ctx.fillRect(fx2 - 120, fy2 - 120, 240, 240);
    ctx.fillStyle = '#F6E7E1'; ctx.beginPath(); ctx.arc(fx2, fy2, 6, 0, 7); ctx.fill();
    if (this.sprites.petals.complete) {
      const pt = this.sprites.petals; ctx.globalAlpha = 0.85;
      ctx.drawImage(pt, fx2 - pt.naturalWidth * 0.45, fy2 - 12 + Math.sin(t) * 4, pt.naturalWidth * 0.9, pt.naturalHeight * 0.9);
      ctx.globalAlpha = 1;
    }
  }

  /* a dialogue / choice layer for the walk to the moon */
  drawEpilogueUI(viewW) {
    const E = this.epi, ctx = this.ctx;
    if (!E || this.state !== 'epilogue') return;
    ctx.textAlign = 'center';
    if (E.phase === 'talk') {
      const L = E.lines[E.line];
      const w = Math.min(860, viewW - 40), h = 170, x = viewW / 2 - w / 2, y = WORLD_HEIGHT - h - 24;
      ctx.fillStyle = 'rgba(14,16,19,.9)'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(231,182,191,.6)'; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#E7B6BF'; ctx.font = "600 13px Cinzel, Georgia, serif"; ctx.fillText(L.who.split('').join(' '), x + 28, y + 32);
      ctx.fillStyle = '#E7D8D2'; ctx.font = "18px Cinzel, Georgia, serif";
      this.wrap(L.text.slice(0, this.typeChars), w - 56).forEach((ln, i) => ctx.fillText(ln, x + 28, y + 68 + i * 27));
      ctx.textAlign = 'right'; ctx.fillStyle = '#858789'; ctx.font = "13px Cinzel, Georgia, serif";
      const done = this.typeChars >= L.text.length;
      if (!done || Math.sin(this.elapsed * 5) > -0.3) ctx.fillText(done ? 'Enter / Space / tap' : '...', x + w - 22, y + h - 16);
      ctx.textAlign = 'center';
    } else if (E.phase === 'choice') {
      ctx.fillStyle = 'rgba(8,10,12,.62)'; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
      ctx.fillStyle = '#E7D8D2'; ctx.font = '34px Cinzel, Georgia, serif'; ctx.shadowColor = '#000'; ctx.shadowBlur = 14;
      ctx.fillText('WHAT WILL THORNVEIL BECOME?', viewW / 2, 150); ctx.shadowBlur = 0;
      const n = E.options.length, gap = 24, cw = Math.min(300, (viewW - 40 - gap * (n - 1)) / n), ch = 270;
      const x0 = viewW / 2 - (cw * n + gap * (n - 1)) / 2, y0 = 210;
      E.rects = [];
      E.options.forEach((o, i) => {
        const x = x0 + i * (cw + gap), sel = i === E.sel, gold = o.key === 'reborn';
        E.rects.push({ x, y: y0, w: cw, h: ch });
        const pulse = sel ? 0.5 + Math.sin(this.elapsed * 4) * 0.2 : 0;
        ctx.fillStyle = gold ? 'rgba(46,36,16,.95)' : 'rgba(22,26,30,.95)'; ctx.fillRect(x, y0, cw, ch);
        ctx.lineWidth = sel ? 3 : 1;
        ctx.strokeStyle = gold ? `rgba(255,214,120,${sel ? 0.7 + pulse * 0.3 : 0.5})` : `rgba(231,182,191,${sel ? 0.9 : 0.35})`;
        ctx.strokeRect(x + .5, y0 + .5, cw - 1, ch - 1); ctx.lineWidth = 1;
        if (sel) { ctx.shadowColor = gold ? '#ffd678' : '#E7B6BF'; ctx.shadowBlur = 18; ctx.strokeRect(x + .5, y0 + .5, cw - 1, ch - 1); ctx.shadowBlur = 0; }
        ctx.fillStyle = gold ? '#FFD678' : '#E7B6BF'; ctx.font = "600 10px Cinzel, Georgia, serif";
        ctx.fillText(gold ? 'H I D D E N   P A T H' : `P A T H   ${['I', 'II'][i]}`, x + cw / 2, y0 + 36);
        this.drawRoseIcon(x + cw / 2, y0 + 96, gold ? 24 : 18, false);
        ctx.fillStyle = gold ? '#FFE9B0' : '#E7D8D2'; ctx.font = "22px Cinzel, Georgia, serif";
        this.wrap(o.name, cw - 30).forEach((ln, j) => ctx.fillText(ln, x + cw / 2, y0 + 160 + j * 26));
        ctx.fillStyle = '#B1A8A3'; ctx.font = "14px Cinzel, Georgia, serif";
        this.wrap(o.blurb, cw - 40).forEach((ln, j) => ctx.fillText(ln, x + cw / 2, y0 + 196 + j * 20));
      });
      ctx.fillStyle = '#858789'; ctx.font = "14px Cinzel, Georgia, serif";
      ctx.fillText('\u2190 \u2192 to choose  \u00b7  Enter, Space or tap to decide', viewW / 2, y0 + ch + 44);
    }
  }

  /* the illustrated scene behind each ending */
  drawEndingScene(viewW, key, t) {
    const ctx = this.ctx;
    const src = key === 'mend' ? IMG.gardenDoor : key === 'keep' ? IMG.dragon : IMG.arches;
    const img = this.getImage(src);
    ctx.fillStyle = '#080A0C'; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
    const fade = ease(clamp(t / 1.6, 0, 1));
    let ix = 0, iy = 0, w = viewW, h = WORLD_HEIGHT;
    if (img.complete && img.naturalWidth) {
      const s = Math.max(viewW / img.naturalWidth, WORLD_HEIGHT / img.naturalHeight) * (1 + Math.min(t, 40) * 0.004);
      w = img.naturalWidth * s; h = img.naturalHeight * s; ix = (viewW - w) / 2; iy = (WORLD_HEIGHT - h) / 2;
      ctx.globalAlpha = fade; ctx.drawImage(img, ix, iy, w, h); ctx.globalAlpha = 1;
    }
    // colour grade
    const grade = key === 'mend' ? 'rgba(255,214,140,.22)' : key === 'keep' ? 'rgba(150,20,40,.26)' : 'rgba(150,235,225,.2)';
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = grade; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = grade; ctx.globalAlpha = 0.35; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT); ctx.globalAlpha = 1;
    const mx = viewW * 0.5, my = 190;
    const rays = (col, n, a) => {
      ctx.save(); ctx.translate(mx, my); ctx.globalAlpha = a * fade;
      for (let i = 0; i < n; i++) {
        const ang = t * 0.05 + i * Math.PI * 2 / n, wd = 0.07;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang - wd) * 1100, Math.sin(ang - wd) * 1100); ctx.lineTo(Math.cos(ang + wd) * 1100, Math.sin(ang + wd) * 1100); ctx.fill();
      }
      ctx.restore();
    };
    const orb = (r, c0) => {
      const g = ctx.createRadialGradient(mx, my, 4, mx, my, r * 2.6);
      g.addColorStop(0, c0); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.fillRect(mx - r * 3, my - r * 3, r * 6, r * 6); ctx.globalAlpha = 1;
      const kind = key === 'keep' ? 'vines' : key === 'reborn' ? 'glow' : 'anim';
      this.moonSprite(kind, mx, my, r * 3.1, fade, t * 4);
      if (key === 'reborn') this.moonSprite('anim', mx, my, r * 3.1, fade * (0.4 + Math.sin(t * 2) * 0.2), t * 4);
    };
    if (key === 'mend') {
      rays('rgba(255,236,180,.12)', 9, 1);
      orb(80, 'rgba(255,240,200,.65)');
    } else if (key === 'keep') {
      orb(70, 'rgba(255,120,120,.32)');
      const ex = ix + w * 0.674, ey = iy + h * 0.282, pulse = 0.7 + Math.sin(t * 1.4) * 0.15;
      const g = ctx.createRadialGradient(ex, ey, 1, ex, ey, 80);
      g.addColorStop(0, `rgba(255,190,90,${0.9 * pulse * fade})`); g.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = g; ctx.fillRect(ex - 90, ey - 90, 180, 180);
    } else {
      rays('rgba(255,224,150,.1)', 12, 1);
      orb(86, 'rgba(255,248,225,.7)');
      const cl = this.sprites.roseCluster;
      if (cl && cl.complete && cl.naturalWidth) {
        const cw = 190, ch = cw * cl.naturalHeight / cl.naturalWidth, bl = ease(clamp((t - 2) / 4, 0, 1));
        ctx.globalAlpha = bl * fade;
        [0.1, 0.9].forEach((fx, i) => ctx.drawImage(cl, viewW * fx - cw / 2, WORLD_HEIGHT - ch * (0.7 + bl * 0.3), cw, ch));
        ctx.globalAlpha = 1;
      }
    }
    // drifting petals (crimson) or light motes (gold / teal)
    const N = 26;
    for (let i = 0; i < N; i++) {
      const seed = i * 97.13, sp = 14 + (i % 7) * 5;
      if (key === 'mend' || key === 'reborn') {
        const x = (Math.sin(seed) * 0.5 + 0.5) * viewW + Math.sin(t * 0.6 + i) * 22;
        const y = WORLD_HEIGHT - ((t * sp + i * 71) % (WORLD_HEIGHT + 40));
        ctx.globalAlpha = 0.55 * fade * (0.5 + Math.sin(t * 2 + i) * 0.5);
        ctx.fillStyle = key === 'mend' ? '#fff0c4' : (i % 3 === 0 ? '#f5b3c0' : '#d8fff6');
        ctx.beginPath(); ctx.arc(x, y, 2 + (i % 3), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      }
      if (key !== 'mend' && i < 14) {
        const x = (Math.sin(seed * 1.7) * 0.5 + 0.5) * viewW + Math.sin(t * 0.8 + i) * 30;
        const y = ((t * (30 + (i % 5) * 10) + i * 83) % (WORLD_HEIGHT + 60)) - 30;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.9 + i); ctx.globalAlpha = 0.9 * fade;
        this.drawPetal(7 + (i % 3) * 2, i); ctx.restore(); ctx.globalAlpha = 1;
      }
    }
    // hanging vines at the top for the rose endings
    if (key !== 'mend') {
      const hv = this.sprites.roseHang;
      if (hv && hv.complete && hv.naturalWidth) {
        const vw = 170, vh = vw * hv.naturalHeight / hv.naturalWidth;
        ctx.globalAlpha = fade;
        for (let x = 20; x < viewW; x += 260) ctx.drawImage(hv, x, -10, vw, Math.min(vh, 240));
        ctx.globalAlpha = 1;
      }
    }
    const vg = ctx.createRadialGradient(viewW / 2, WORLD_HEIGHT / 2, 220, viewW / 2, WORLD_HEIGHT / 2, viewW * 0.72);
    vg.addColorStop(0, 'rgba(8,10,12,0)'); vg.addColorStop(1, 'rgba(8,10,12,.65)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
  }

  drawEndingText(viewW) {
    const ctx = this.ctx, E = ENDINGS[this.ending], pg = E.pages[this.page];
    const t = this.stateTime;
    ctx.textAlign = 'center';
    if (this.page === 0) {
      const a = ease(clamp(t / 1.4, 0, 1)) * (1 - ease(clamp((t - 4.5) / 1.5, 0, 1)));
      ctx.globalAlpha = a; ctx.fillStyle = '#F2E5DE'; ctx.font = '44px Cinzel, Georgia, serif'; ctx.shadowColor = '#000'; ctx.shadowBlur = 18;
      ctx.fillText(E.title, viewW / 2, 96); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    const w = Math.min(880, viewW - 40), h = 190, x = viewW / 2 - w / 2, y = WORLD_HEIGHT - h - 24;
    ctx.fillStyle = 'rgba(10,12,15,.84)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(231,182,191,.5)'; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = this.ending === 'reborn' ? '#FFD678' : '#E7B6BF'; ctx.font = "600 13px Cinzel, Georgia, serif";
    ctx.fillText(pg.head.split('').join(' '), x + 28, y + 32);
    ctx.fillStyle = '#E7D8D2'; ctx.font = "18px Cinzel, Georgia, serif";
    this.wrap(pg.text.slice(0, this.typeChars), w - 56).forEach((ln, i) => ctx.fillText(ln, x + 28, y + 66 + i * 27));
    ctx.textAlign = 'right'; ctx.fillStyle = '#858789'; ctx.font = "13px Cinzel, Georgia, serif";
    const done = this.typeChars >= pg.text.length;
    ctx.fillText(`${this.page + 1} / ${E.pages.length}${done ? '   \u00b7   Enter / Space / tap' : ''}`, x + w - 22, y + h - 16);
    ctx.textAlign = 'center';
  }

  drawFinale(viewW) {
    const ctx = this.ctx;
    const t = this.stateTime;
    const key = this.ending || 'mend';
    const E = ENDINGS[key];
    this.drawEndingScene(viewW, key, t + 8);
    ctx.fillStyle = 'rgba(8,10,12,.45)'; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
    const line = (from, text, y, font, color) => {
      const a = ease(clamp((t - from) / 1.4, 0, 1));
      if (a <= 0) return;
      ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.font = font;
      ctx.shadowColor = '#000'; ctx.shadowBlur = 16;
      ctx.fillText(text, viewW / 2, y);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    };
    line(0.2, E.title, 70, '38px Cinzel, Georgia, serif', '#F2E5DE');
    line(1.0, E.closing, 108, "italic 19px Cinzel, Georgia, serif", '#D8CFCA');
    if (t > 2) {
      if (this.state !== 'ended') this.state = 'ended';
      const a = ease(clamp((t - 2) / 1.4, 0, 1));
      const S = this.summary || { fragments: 0, roses: 0, deaths: 0, time: 0, score: 0, rank: 'Wanderer', newBest: false, best: 0, endingsFound: 1 };
      const pw = 520, ph = 330, py = 150;
      ctx.globalAlpha = a;
      this.panel(viewW, pw, ph, py);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E7B6BF'; ctx.font = "600 11px Cinzel, Georgia, serif";
      ctx.fillText('Y O U R   J O U R N E Y', viewW / 2, py + 34);
      ctx.fillStyle = '#E7D8D2'; ctx.font = '30px Cinzel, Georgia, serif';
      ctx.fillText(S.rank, viewW / 2, py + 76);
      ctx.fillStyle = '#B1A8A3'; ctx.font = "15px Cinzel, Georgia, serif";
      const rows = [
        ['Ending', E.title.charAt(0) + E.title.slice(1).toLowerCase()],
        ['Moon fragments', `${S.fragments} / ${TOTAL_FRAGMENTS}`],
        ['Blood roses', `${S.roses} / ${TOTAL_ROSES}`],
        ['Times fallen', `${S.deaths}`],
        ['Total time', formatTime(S.time)],
        ['Score', `${S.score.toLocaleString()}${S.newBest ? '   NEW BEST' : S.best ? `   (best ${S.best.toLocaleString()})` : ''}`],
        ['Endings found', `${S.endingsFound || 1} / 3`],
      ];
      rows.forEach(([l, v], i) => {
        const yy = py + 112 + i * 27;
        ctx.textAlign = 'left'; ctx.fillStyle = '#9a9290'; ctx.fillText(l, viewW / 2 - 200, yy);
        ctx.textAlign = 'right'; ctx.fillStyle = '#E7D8D2'; ctx.fillText(v, viewW / 2 + 200, yy);
      });
      ctx.textAlign = 'center'; ctx.fillStyle = '#858789'; ctx.font = "14px Cinzel, Georgia, serif";
      ctx.fillText('Press R or tap to begin again', viewW / 2, py + ph - 18);
      if (!S.hasReborn) {
        ctx.fillStyle = 'rgba(231,216,210,.75)'; ctx.font = "italic 14px Cinzel, Georgia, serif";
        ctx.fillText('A hidden third ending waits for those who gather nearly every fragment and every blood rose.', viewW / 2, py + ph + 34);
      }
      ctx.globalAlpha = 1;
    }
  }
}
