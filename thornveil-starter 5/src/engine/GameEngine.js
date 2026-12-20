import { createPlayer, updatePlayer, WORLD_HEIGHT } from './Physics.js';
import { FAIRY, loadSprites, drawFairy } from './Sprites.js';
import { LEVELS, TOTAL_FRAGMENTS } from '../levels/index.js';
import { IMG } from '../levels/assets.js';

const GROUND = 590;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);

export class GameEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = options;
    this.sprites = loadSprites();
    this.images = new Map();
    this.featherCache = new Map();
    this.running = false;
    this.last = 0;
    this.elapsed = 0;
    this.keys = new Set();
    this.jumpPressed = false;
    this.abilities = { doubleJump: false };
    this.levelRelics = [0, 0, 0];
    this.npcDone = new Set();
    this.bursts = [];
    this.frame = this.frame.bind(this);
    this.keyDown = this.keyDown.bind(this);
    this.keyUp = this.keyUp.bind(this);
    this.resize = this.resize.bind(this);
    // pre-load the reference art so levels never pop in
    Object.values(IMG).forEach(src => this.getImage(src));
    this.loadLevel(options.startLevel ?? 0, { x: options.startX });
    if ((options.startLevel ?? 0) >= 2) this.abilities.doubleJump = true; // shortcut links only
    if (options.skipIntro) this.introTime = 10;
    if (options.finale) { this.beginFinale(); this.stateTime = options.t ?? 0; }
  }

  getImage(src) {
    if (!this.images.has(src)) { const i = new Image(); i.src = src; this.images.set(src, i); }
    return this.images.get(src);
  }

  /* ------------------------------------------------------------ lifecycle */
  start() {
    this.resize();
    window.addEventListener('resize', this.resize);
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
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  }

  loadLevel(index, { x } = {}) {
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.platforms = this.level.platforms;
    this.player = createPlayer(this.level.spawn.x, this.level.spawn.y);
    if (x != null) { this.player.x = x; this.player.y = 498; }
    this.health = 3;
    this.invulnerable = 0;
    this.hurtTimer = 0;
    this.landTimer = 0;
    this.checkpoint = 0;
    this.collected = new Set();
    this.state = 'playing';
    this.stateTime = 0;
    this.introTime = 0;
    this.deathTime = 0;
    this.dialogueLine = 0;
    this.cameraX = 0;
    this.anim = 'idle';
    this.animTime = 0;
    this.bursts = [];
    this.petals = Array.from({ length: 56 }, (_, i) => ({
      x: (i * 97) % this.level.worldWidth,
      y: (i * 53) % 540,
      size: 1.5 + (i % 3),
      speed: 14 + (i % 5) * 4,
      phase: i * 1.37,
    }));
    this.jumpPressed = false;
    if (this.options.onLevelChange) this.options.onLevelChange(this.level, index);
  }

  resetGame() {
    this.abilities = { doubleJump: false };
    this.levelRelics = [0, 0, 0];
    this.npcDone = new Set();
    this.loadLevel(0);
  }

  setState(state) { this.state = state; this.stateTime = 0; this.jumpPressed = false; }

  /* -------------------------------------------------------------- input */
  keyDown(event) {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
    const fresh = !this.keys.has(key);
    this.keys.add(key);
    const confirm = key === 'enter' || key === ' ';
    if (this.state === 'dialogue' && confirm && fresh) return this.advanceDialogue();
    if (this.state === 'levelComplete' && confirm && fresh) return this.nextLevel();
    if (key === 'r' && fresh) {
      if (this.state === 'failed') return this.restartFromCheckpoint();
      if (this.state === 'ended') return this.resetGame();
    }
    if ([' ', 'w', 'arrowup'].includes(key) && fresh) this.jumpPressed = true;
  }

  keyUp(event) { this.keys.delete(event.key.toLowerCase()); }

  /* -------------------------------------------------------- state moves */
  restartFromCheckpoint() {
    const cp = this.level.checkpoints[this.checkpoint];
    this.player = createPlayer(cp.x, 480);
    this.health = 3;
    this.invulnerable = 1;
    this.hurtTimer = 0;
    this.setState('playing');
  }

  nextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) this.loadLevel(this.levelIndex + 1);
  }

  advanceDialogue() {
    const npc = this.level.npc;
    this.dialogueLine += 1;
    if (this.dialogueLine >= npc.lines.length) {
      if (npc.grants) this.abilities[npc.grants] = true;
      this.npcDone.add(this.level.id);
      this.health = 3;
      this.burst(npc.x, 500, 'petals', 1.4);
      this.blessingText = npc.grantText;
      this.blessingTime = 5;
      this.setState('playing');
    }
  }

  beginFinale() {
    this.levelRelics[this.levelIndex] = this.collected.size;
    this.setState('finale');
  }

  burst(x, y, kind = 'petals', scale = 1) {
    this.bursts.push({ x, y, kind, scale, t: 0 });
  }

  hurt() {
    if (this.invulnerable > 0 || this.state !== 'playing') return;
    this.health -= 1;
    this.invulnerable = 1.3;
    this.hurtTimer = 0.45;
    this.burst(this.player.x + this.player.width / 2, this.player.y + 40, 'petals', 0.8);
    if (this.health <= 0) {
      this.player.vx = 0;
      this.setState('dying');
    } else {
      this.player.vy = -420;
      this.player.x -= this.player.facing * 30;
    }
  }

  /* ------------------------------------------------------------ the loop */
  frame(now) {
    if (!this.running) return;
    const dt = Math.min((now - this.last) / 1000, 0.04);
    this.last = now;
    this.elapsed += dt;
    this.stateTime += dt;
    this.introTime += dt;
    if (this.blessingTime > 0) this.blessingTime -= dt;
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
    if (this.state === 'playing') this.updatePlaying(dt);
    else if (this.state === 'dying') {
      this.deathTime += dt;
      updatePlayer(this.player, { left: false, right: false, jumpPressed: false }, this.platforms, dt, this.world());
      this.animTime += dt;
      if (this.deathTime > 1.5) this.setState('failed');
    } else if (this.state === 'failed') this.animTime += dt;
    if (this.state === 'playing' || this.state === 'dying') this.updateAnim(dt);
  }

  world() { return { width: this.level.worldWidth, doubleJump: this.abilities.doubleJump }; }

  updatePlaying(dt) {
    const p = this.player;
    const wasGrounded = p.grounded;
    const prevVy = p.vy;
    updatePlayer(p, {
      left: this.keys.has('a') || this.keys.has('arrowleft'),
      right: this.keys.has('d') || this.keys.has('arrowright'),
      jumpPressed: this.jumpPressed,
    }, this.platforms, dt, this.world());
    this.jumpPressed = false;
    if (p.lastJump) {
      this.animTime = 0;
      if (p.lastJump === 'air') this.burst(p.x + p.width / 2, p.y + p.height, 'petals', 0.55);
      p.lastJump = null;
    }
    if (!wasGrounded && p.grounded && prevVy > 380) this.landTimer = 0.26;

    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);

    this.level.checkpoints.forEach((cp, i) => {
      if (i > this.checkpoint && p.x > cp.x) { this.checkpoint = i; this.burst(cp.x + 30, GROUND - 60, 'petals', 0.9); }
    });

    for (const h of this.level.hazards) {
      const bx = h.x + 14, bw = h.width - 28, by = h.y - 30;
      if (p.x + p.width - 6 > bx && p.x + 6 < bx + bw && p.y + p.height > by && p.y + p.height - 20 < h.y) this.hurt();
    }

    this.level.fragments.forEach((f, i) => {
      if (this.collected.has(i)) return;
      const dx = p.x + p.width / 2 - f.x, dy = p.y + p.height / 2 - f.y;
      if (dx * dx + dy * dy < 46 * 46) { this.collected.add(i); this.burst(f.x, f.y, 'petals', 0.5); }
    });

    const npc = this.level.npc;
    if (npc && !this.npcDone.has(this.level.id) && Math.abs(p.x + p.width / 2 - npc.x) < 140 && p.grounded) {
      this.dialogueLine = 0;
      p.vx = 0;
      this.setState('dialogue');
      return;
    }

    if (p.y > WORLD_HEIGHT + 120 && this.state === 'playing') {
      this.health -= 1;
      if (this.health <= 0) { this.setState('dying'); this.deathTime = 0; this.player.y = WORLD_HEIGHT - 150; return; }
      const cp = this.level.checkpoints[this.checkpoint];
      this.player = createPlayer(cp.x, 480);
      this.invulnerable = 1.2;
    }

    const gx = this.level.gate.x;
    if (Math.abs(p.x + p.width / 2 - gx) < 55 && p.y + p.height > 480) {
      this.levelRelics[this.levelIndex] = this.collected.size;
      if (this.level.finale) this.beginFinale();
      else this.setState('levelComplete');
    }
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

    this.drawBackground(viewW);
    this.drawSetPieces(viewW);
    ctx.save();
    ctx.translate(-this.cameraX, 0);
    this.drawPlatforms();
    this.drawCheckpoints();
    this.drawHazards();
    this.drawFragments();
    this.drawNpc();
    this.drawGate();
    this.drawPetals();
    this.drawPlayer();
    this.drawBursts();
    ctx.restore();
    this.drawAtmosphere(viewW);
    this.drawHud(viewW);
    this.drawIntro(viewW);
    this.drawOverlay(viewW);
  }

  drawBackground(viewW) {
    const ctx = this.ctx;
    const bg = this.level.background;
    const img = this.getImage(bg.image);
    if (img.complete && img.naturalWidth) {
      if (bg.mode === 'pan') {
        const s = Math.max(WORLD_HEIGHT / img.naturalHeight, (viewW * 1.15) / img.naturalWidth);
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        const progress = this.cameraX / Math.max(1, this.level.worldWidth - viewW);
        ctx.drawImage(img, -(w - viewW) * progress, -(h - WORLD_HEIGHT) * (bg.anchorY ?? 0.5), w, h);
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
    shade.addColorStop(1, 'rgba(32,39,43,.78)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 380, viewW, WORLD_HEIGHT - 380);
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

  drawPlatforms() {
    const ctx = this.ctx;
    const th = this.level.theme;
    this.platforms.forEach(p => {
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
        const pulse = 0.85 + Math.sin(this.elapsed * 3 + i) * 0.15;
        const glow = ctx.createRadialGradient(x + w / 2, y + h * 0.3, 4, x + w / 2, y + h * 0.3, 120 * pulse);
        glow.addColorStop(0, 'rgba(232,110,100,.34)');
        glow.addColorStop(1, 'rgba(232,110,100,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(x - 120, y - 100, w + 240, 300);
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

  drawFragments() {
    const ctx = this.ctx;
    const moon = this.sprites.moon;
    if (!moon.complete) return;
    this.level.fragments.forEach((f, i) => {
      if (this.collected.has(i)) return;
      const bob = Math.sin(this.elapsed * 2.2 + i) * 6;
      const pulse = 1 + Math.sin(this.elapsed * 2.5 + i) * 0.08;
      const s = 0.5 * pulse, w = moon.naturalWidth * s, h = moon.naturalHeight * s;
      ctx.drawImage(moon, f.x - w / 2, f.y + bob - h / 2, w, h);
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
    const rose = this.sprites.rose;
    this.petals.forEach(petal => {
      const x = (petal.x + Math.sin(this.elapsed + petal.phase) * 24) % this.level.worldWidth;
      const y = (petal.y + this.elapsed * petal.speed) % 580;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(this.elapsed * 1.4 + petal.phase));
      ctx.globalAlpha = 0.42;
      if (rose.complete && rose.naturalWidth) {
        const size = 8 + petal.size * 1.5;
        ctx.drawImage(rose, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = '#702F3A';
        ctx.beginPath(); ctx.arc(0, 0, petal.size * 1.8, 0, Math.PI * 2); ctx.fill();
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

  drawPlayer() {
    const ctx = this.ctx;
    const p = this.player;
    if (this.state === 'dialogue' || this.state === 'levelComplete') this.anim = this.anim === 'run' ? 'idle' : this.anim;
    const flicker = this.invulnerable > 0 && this.state === 'playing' && Math.floor(this.elapsed * 14) % 2 === 0;
    ctx.globalAlpha = flicker ? 0.45 : 1;
    drawFairy(ctx, this.sprites.atlas, this.anim, this.animTime, p.x + p.width / 2, p.y + p.height, p.facing);
    ctx.globalAlpha = 1;
  }

  drawAtmosphere(viewW) {
    const ctx = this.ctx;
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
  }

  drawHud(viewW) {
    const ctx = this.ctx;
    const portrait = this.sprites.portrait;
    ctx.fillStyle = 'rgba(32,39,43,.78)';
    ctx.fillRect(18, 18, 292, 92);
    ctx.strokeStyle = 'rgba(177,168,163,.55)';
    ctx.strokeRect(18.5, 18.5, 291, 91);
    if (portrait.complete && portrait.naturalWidth) {
      const h = 80, w = h * portrait.naturalWidth / portrait.naturalHeight;
      ctx.drawImage(portrait, 26, 24, w, h);
    }
    ctx.fillStyle = '#B1A8A3';
    ctx.font = '13px Georgia';
    ctx.textAlign = 'left';
    const tx = 112;
    ctx.fillText(`Health  ${'◆'.repeat(this.health)}${'◇'.repeat(3 - this.health)}`, tx, 46);
    ctx.fillText(`Moon fragments  ${this.collected.size}/${this.level.fragments.length}`, tx, 68);
    ctx.fillStyle = this.abilities.doubleJump ? '#D9A5AD' : 'rgba(133,135,137,.7)';
    ctx.fillText(this.abilities.doubleJump ? "✦ Fairy's blessing: double jump" : '✧ Blessing not yet found', tx, 90);
    if (this.blessingTime > 0 && this.blessingText) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(32,39,43,.86)';
      ctx.fillRect(viewW / 2 - 260, 120, 520, 44);
      ctx.fillStyle = '#E7D8D2';
      ctx.font = '16px Georgia';
      ctx.fillText(this.blessingText, viewW / 2, 148);
    }
  }

  drawIntro(viewW) {
    if (this.introTime > 3.6 || this.state !== 'playing') return;
    const ctx = this.ctx;
    const a = this.introTime < 0.8 ? this.introTime / 0.8 : this.introTime > 2.8 ? Math.max(0, (3.6 - this.introTime) / 0.8) : 1;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#B1A8A3';
    ctx.font = '600 13px Arial';
    ctx.fillText(`R E A L M   ${this.level.numeral}`, viewW / 2, 250);
    ctx.fillStyle = '#E7D8D2';
    ctx.font = '44px Georgia';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 18;
    ctx.fillText(this.level.title, viewW / 2, 300);
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#B1A8A3';
    ctx.font = 'italic 17px Georgia';
    ctx.fillText(this.level.subtitle, viewW / 2, 336);
    ctx.restore();
  }

  panel(viewW, w, h, y = 250) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(24,29,32,.9)';
    ctx.fillRect(viewW / 2 - w / 2, y, w, h);
    ctx.strokeStyle = 'rgba(177,168,163,.6)';
    ctx.strokeRect(viewW / 2 - w / 2 + .5, y + .5, w - 1, h - 1);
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
        ctx.fillStyle = '#B1A8A3'; ctx.font = '600 12px Arial';
        ctx.fillText(npc.name.toUpperCase().split('').join(' '), tx, y + 44);
        ctx.fillStyle = '#E7D8D2'; ctx.font = '21px Georgia';
        this.wrap(npc.lines[this.dialogueLine], x + w - tx - 28).forEach((l, i) => ctx.fillText(l, tx, y + 84 + i * 30));
        ctx.fillStyle = '#858789'; ctx.font = '13px Arial';
        ctx.fillText(this.dialogueLine + 1 < npc.lines.length ? 'Press Enter or Space  ▸' : 'Press Enter or Space to accept her blessing', tx, y + h - 22);
      }
    }
    if (this.state === 'levelComplete') {
      this.panel(viewW, 460, 190);
      ctx.fillStyle = '#E7D8D2'; ctx.font = '30px Georgia';
      ctx.fillText(`Realm ${this.level.numeral} complete`, viewW / 2, 306);
      ctx.fillStyle = '#B1A8A3'; ctx.font = '16px Georgia';
      ctx.fillText(`Moon fragments  ${this.collected.size} / ${this.level.fragments.length}`, viewW / 2, 346);
      ctx.fillStyle = '#858789'; ctx.font = '14px Arial';
      ctx.fillText(`Press Enter to enter Realm ${LEVELS[this.levelIndex + 1].numeral}`, viewW / 2, 400);
    }
    if (this.state === 'failed') {
      this.panel(viewW, 400, 150, 270);
      ctx.fillStyle = '#E7D8D2'; ctx.font = '28px Georgia';
      ctx.fillText('The thorns claimed you', viewW / 2, 332);
      ctx.fillStyle = '#B1A8A3'; ctx.font = '16px Arial';
      ctx.fillText('Press R to rise again at your last lantern', viewW / 2, 372);
    }
  }

  drawFinale(viewW) {
    const ctx = this.ctx;
    const t = this.stateTime;
    const img = this.getImage(IMG.dragon);
    if (t < 2.4) {
      // the last realm fades away
      this.drawBackground(viewW);
      ctx.fillStyle = `rgba(8,10,12,${ease(clamp(t / 2.4, 0, 1))})`;
      ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
      return;
    }
    ctx.fillStyle = '#080A0C';
    ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);
    if (!(img.complete && img.naturalWidth)) return;
    const k = t - 2.4;
    const fade = ease(clamp(k / 3, 0, 1));
    const zoom = 1 + k * 0.012;
    const s = Math.max(viewW / img.naturalWidth, WORLD_HEIGHT / img.naturalHeight) * zoom;
    const w = img.naturalWidth * s, h = img.naturalHeight * s;
    const shake = k > 6 ? Math.sin(t * 60) * Math.min(3, (k - 6) * 0.8) : 0;
    ctx.save();
    ctx.translate(shake, shake * 0.6);
    ctx.globalAlpha = fade;
    const ix = (viewW - w) / 2, iy = (WORLD_HEIGHT - h) / 2;
    ctx.drawImage(img, ix, iy, w, h);
    ctx.globalAlpha = 1;
    if (k > 3.5) {
      const eyes = ease(clamp((k - 3.5) / 2.5, 0, 1)) * (0.75 + Math.sin(t * 5) * 0.25);
      const ex = ix + w * 0.674, ey = iy + h * 0.282;
      const g = ctx.createRadialGradient(ex, ey, 1, ex, ey, 70);
      g.addColorStop(0, `rgba(255,70,60,${0.95 * eyes})`);
      g.addColorStop(1, 'rgba(255,70,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ex - 80, ey - 80, 160, 160);
    }
    ctx.restore();
    const vg = ctx.createRadialGradient(viewW / 2, WORLD_HEIGHT / 2, 200, viewW / 2, WORLD_HEIGHT / 2, viewW * 0.7);
    vg.addColorStop(0, 'rgba(8,10,12,0)'); vg.addColorStop(1, 'rgba(8,10,12,.7)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, viewW, WORLD_HEIGHT);

    const line = (from, text, y, font, color) => {
      const a = ease(clamp((k - from) / 1.4, 0, 1));
      if (a <= 0) return;
      ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.font = font;
      ctx.shadowColor = '#000'; ctx.shadowBlur = 16;
      ctx.fillText(text, viewW / 2, y);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    };
    line(2.5, 'Beneath the roses, something ancient opens its eyes.', 612, 'italic 22px Georgia', '#D8CFCA');
    line(6.5, 'THE GUARDIAN OF THORNVEIL AWAKENS', 108, '40px Georgia', '#E7D8D2');
    if (k > 11) {
      if (this.state !== 'ended') this.state = 'ended';
      const total = this.levelRelics.reduce((a, b) => a + b, 0);
      line(11, `Moon fragments gathered  ${total} / ${TOTAL_FRAGMENTS}`, 150, '18px Georgia', '#B1A8A3');
      line(12.2, 'Press R to begin again', 186, '15px Arial', '#858789');
    }
  }
}
