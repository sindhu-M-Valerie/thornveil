import { createPlayer, updatePlayer, WORLD_WIDTH, WORLD_HEIGHT } from './Physics.js';

export const platforms = [
  { x: 0, y: 590, width: 780, height: 130, type: 'stone' },
  { x: 860, y: 590, width: 760, height: 130, type: 'stone' },
  { x: 1700, y: 590, width: 700, height: 130, type: 'stone' },
  { x: 2480, y: 590, width: 650, height: 130, type: 'stone' },
  { x: 3210, y: 590, width: 770, height: 130, type: 'stone' },
  { x: 4060, y: 590, width: 740, height: 130, type: 'stone' },
  { x: 980, y: 500, width: 170, height: 24, type: 'stone' },
  { x: 1210, y: 430, width: 150, height: 24, type: 'stone' },
  { x: 1430, y: 500, width: 150, height: 24, type: 'stone' },
  { x: 1780, y: 500, width: 180, height: 24, type: 'bridge' },
  { x: 2040, y: 440, width: 150, height: 24, type: 'bridge' },
  { x: 2270, y: 375, width: 170, height: 24, type: 'bridge' },
  { x: 2520, y: 440, width: 190, height: 24, type: 'bridge' },
  { x: 2790, y: 505, width: 190, height: 24, type: 'bridge' },
  { x: 3310, y: 510, width: 190, height: 24, type: 'stone' },
  { x: 3580, y: 445, width: 180, height: 24, type: 'stone' },
  { x: 3840, y: 510, width: 150, height: 24, type: 'stone' },
];

const checkpoints = [
  { x: 100, y: 522, area: 'The Forgotten Path' },
  { x: 920, y: 522, area: 'The Thorn Corridor' },
  { x: 1730, y: 522, area: 'The Broken Bridge' },
  { x: 2510, y: 522, area: 'The Rose Courtyard' },
  { x: 3240, y: 522, area: 'The Sealed Gate' },
];

const hazards = [
  { x: 1120, y: 570, width: 110, height: 20 },
  { x: 1960, y: 570, width: 90, height: 20 },
  { x: 2740, y: 570, width: 120, height: 20 },
  { x: 3460, y: 570, width: 120, height: 20 },
  { x: 4200, y: 570, width: 100, height: 20 },
];

const moonFragments = [
  { x: 540, y: 510 }, { x: 1030, y: 450 }, { x: 1285, y: 380 }, { x: 1498, y: 450 },
  { x: 1865, y: 450 }, { x: 2115, y: 390 }, { x: 2355, y: 325 }, { x: 2615, y: 390 },
  { x: 2875, y: 455 }, { x: 3378, y: 460 }, { x: 3670, y: 395 }, { x: 4380, y: 510 },
];

export class GameEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.running = false;
    this.last = 0;
    this.elapsed = 0;
    this.cameraX = 0;
    this.player = createPlayer();
    this.keys = new Set();
    this.jumpPressed = false;
    this.health = 3;
    this.invulnerable = 0;
    this.checkpoint = 0;
    this.collected = new Set();
    this.state = 'playing';
    this.levelReference = new Image();
    this.levelReference.src = '/assets/reference/levels/level-1-thorn-arch.webp';
    this.fairyReference = new Image();
    this.fairyReference.src = '/assets/reference/characters/fairy-concept.webp';
    this.fairySide = new Image();
    this.fairySide.src = '/assets/characters/fairy-side-placeholder.svg';
    this.roseSprite = new Image();
    this.roseSprite.src = '/assets/effects/falling-rose.svg';
    this.petals = Array.from({ length: 56 }, (_, i) => ({
      x: (i * 97) % WORLD_WIDTH,
      y: (i * 53) % 540,
      size: 1.5 + (i % 3),
      speed: 14 + (i % 5) * 4,
      phase: i * 1.37,
    }));
    this.frame = this.frame.bind(this);
    this.keyDown = this.keyDown.bind(this);
    this.keyUp = this.keyUp.bind(this);
    this.resize = this.resize.bind(this);
  }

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

  keyDown(event) {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowleft', 'arrowright', 'arrowup'].includes(key)) event.preventDefault();
    if ([' ', 'w', 'arrowup'].includes(key) && !this.keys.has(key)) this.jumpPressed = true;
    if (key === 'r' && (this.state === 'failed' || this.state === 'complete')) this.restart();
    this.keys.add(key);
  }

  keyUp(event) { this.keys.delete(event.key.toLowerCase()); }

  restart() {
    this.player = createPlayer(checkpoints[this.checkpoint].x, checkpoints[this.checkpoint].y);
    this.health = 3;
    this.invulnerable = 0;
    this.state = 'playing';
  }

  frame(now) {
    if (!this.running) return;
    const dt = Math.min((now - this.last) / 1000, 0.04);
    this.last = now;
    this.elapsed += dt;
    if (this.state === 'playing') {
      updatePlayer(
        this.player,
        {
          left: this.keys.has('a') || this.keys.has('arrowleft'),
          right: this.keys.has('d') || this.keys.has('arrowright'),
          jumpPressed: this.jumpPressed,
        },
        platforms,
        dt,
      );
      this.jumpPressed = false;
      this.updateLevel(dt);
    }
    const viewWidth = this.canvas.clientWidth;
    this.cameraX = Math.max(0, Math.min(WORLD_WIDTH - viewWidth, this.player.x - viewWidth * 0.35));
    this.render(viewWidth, this.canvas.clientHeight);
    requestAnimationFrame(this.frame);
  }

  updateLevel(dt) {
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    checkpoints.forEach((checkpoint, index) => {
      if (index > this.checkpoint && this.player.x > checkpoint.x) this.checkpoint = index;
    });

    for (const hazard of hazards) {
      const overlaps = this.player.x + this.player.width > hazard.x &&
        this.player.x < hazard.x + hazard.width &&
        this.player.y + this.player.height > hazard.y &&
        this.player.y < hazard.y + hazard.height;
      if (overlaps && this.invulnerable === 0) {
        this.health -= 1;
        this.invulnerable = 1.2;
        this.player.vy = -420;
        this.player.vx = this.player.facing * -220;
        if (this.health <= 0) this.state = 'failed';
      }
    }

    moonFragments.forEach((fragment, index) => {
      if (this.collected.has(index)) return;
      const dx = this.player.x + this.player.width / 2 - fragment.x;
      const dy = this.player.y + this.player.height / 2 - fragment.y;
      if (dx * dx + dy * dy < 38 * 38) this.collected.add(index);
    });

    if (this.player.y > WORLD_HEIGHT + 120) {
      this.health -= 1;
      if (this.health <= 0) {
        this.state = 'failed';
      } else {
        const checkpoint = checkpoints[this.checkpoint];
        this.player = createPlayer(checkpoint.x, checkpoint.y);
        this.invulnerable = 1;
      }
    }

    if (this.player.x > 4560 && this.player.y + this.player.height > 500) {
      this.state = 'complete';
    }
  }

  render(viewWidth, viewHeight) {
    const ctx = this.ctx;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewWidth, viewHeight);
    const scaleY = viewHeight / WORLD_HEIGHT;
    ctx.save();
    ctx.scale(1, scaleY);

    this.drawSky(viewWidth);
    this.drawMidground(viewWidth);
    ctx.save();
    ctx.translate(-this.cameraX, 0);
    this.drawForeground();
    this.drawPlatforms();
    this.drawHazards();
    this.drawFragments();
    this.drawGate();
    this.drawPetals();
    this.drawPlayer();
    ctx.restore();
    this.drawAtmosphere(viewWidth);
    this.drawHud(viewWidth);
    ctx.restore();
  }

  drawSky(viewWidth) {
    const ctx = this.ctx;
    const gradient = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    gradient.addColorStop(0, '#20272B');
    gradient.addColorStop(0.58, '#343B40');
    gradient.addColorStop(1, '#20272B');
    ctx.fillStyle = gradient;
    ctx.fillRect(-WORLD_WIDTH, 0, WORLD_WIDTH * 3, WORLD_HEIGHT);
    ctx.save();
    ctx.translate(-(this.cameraX * 0.12), 0);
    ctx.fillStyle = '#20272B';
    for (let x = -500; x < viewWidth + 900; x += 420) {
      ctx.beginPath();
      ctx.moveTo(x, 590);
      ctx.lineTo(x + 55, 300);
      ctx.lineTo(x + 95, 300);
      ctx.lineTo(x + 145, 590);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const moonX = viewWidth * 0.78 + Math.sin(this.elapsed * 0.08) * 18 - this.cameraX * 0.05;
    const moon = ctx.createRadialGradient(moonX, 120, 12, moonX, 120, 170);
    moon.addColorStop(0, 'rgba(177,168,163,.28)');
    moon.addColorStop(1, 'rgba(177,168,163,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(moonX - 180, -50, 360, 350);
  }

  drawMidground(viewWidth) {
    const ctx = this.ctx;
    if (this.levelReference.complete) {
      ctx.save();
      ctx.translate(-(this.cameraX * 0.72));
      ctx.globalAlpha = 0.82;
      ctx.drawImage(this.levelReference, 260, -70, 760, 760);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(-(this.cameraX * 0.48));
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#292F2D';
    for (let x = -300; x < viewWidth + 900; x += 260) {
      ctx.beginPath();
      ctx.moveTo(x, 590);
      ctx.quadraticCurveTo(x + 35, 410, x + 64, 590);
      ctx.quadraticCurveTo(x + 85, 350, x + 118, 590);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawForeground() {
    const ctx = this.ctx;
    ctx.fillStyle = '#292F2D';
    for (let x = 70; x < WORLD_WIDTH; x += 520) {
      ctx.beginPath();
      ctx.moveTo(x, 590);
      ctx.bezierCurveTo(x + 8, 540, x + 26, 510, x + 38, 590);
      ctx.fill();
    }
    ctx.strokeStyle = '#292F2D';
    ctx.lineWidth = 8;
    for (let x = 180; x < WORLD_WIDTH; x += 760) {
      ctx.beginPath();
      ctx.moveTo(x, 590);
      ctx.bezierCurveTo(x + 35, 530, x + 10, 470, x + 55, 420);
      ctx.stroke();
    }
    const rosePositions = [330, 1450, 2330, 3140, 4010];
    rosePositions.forEach((x, index) => {
      ctx.strokeStyle = '#292F2D';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x - 35, 590);
      ctx.bezierCurveTo(x - 20, 520, x + 18, 500, x + 48, 448 - (index % 2) * 24);
      ctx.stroke();
      if (this.roseSprite.complete) {
        ctx.save();
        ctx.translate(x + 48, 448 - (index % 2) * 24);
        ctx.drawImage(this.roseSprite, -18, -18, 36, 36);
        ctx.restore();
      }
    });
  }

  drawPlatforms() {
    const ctx = this.ctx;
    platforms.forEach(platform => {
      const stone = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.height);
      stone.addColorStop(0, '#858789');
      stone.addColorStop(0.11, '#51494A');
      stone.addColorStop(0.62, '#343B40');
      stone.addColorStop(1, '#20272B');
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(platform.x, platform.y + 3);
      ctx.lineTo(platform.x + platform.width * 0.18, platform.y);
      ctx.lineTo(platform.x + platform.width * 0.39, platform.y + 2);
      ctx.lineTo(platform.x + platform.width * 0.61, platform.y - 1);
      ctx.lineTo(platform.x + platform.width * 0.84, platform.y + 3);
      ctx.lineTo(platform.x + platform.width, platform.y);
      ctx.lineTo(platform.x + platform.width, platform.y + platform.height);
      ctx.lineTo(platform.x, platform.y + platform.height);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(32,39,43,.32)';
      for (let x = platform.x + 11; x < platform.x + platform.width; x += 47) {
        ctx.fillRect(x, platform.y + 22 + ((x / 47) % 3) * 9, 2, Math.max(8, platform.height - 28));
      }
      ctx.strokeStyle = 'rgba(177,168,163,.48)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(platform.x, platform.y + 1);
      ctx.lineTo(platform.x + platform.width, platform.y + 1);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(32,39,43,.65)';
      ctx.lineWidth = 1;
      for (let y = platform.y + 28; y < platform.y + platform.height; y += 34) {
        ctx.beginPath();
        ctx.moveTo(platform.x, y);
        ctx.lineTo(platform.x + platform.width, y);
        ctx.stroke();
      }
    });
  }

  drawHazards() {
    const ctx = this.ctx;
    hazards.forEach(hazard => {
      ctx.fillStyle = '#292F2D';
      for (let x = hazard.x; x < hazard.x + hazard.width; x += 15) {
        ctx.beginPath();
        ctx.moveTo(x, hazard.y + hazard.height);
        ctx.lineTo(x + 7, hazard.y - 16 - ((x / 15) % 3) * 3);
        ctx.lineTo(x + 14, hazard.y + hazard.height);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#702F3A';
      ctx.beginPath();
      ctx.arc(hazard.x + hazard.width * 0.5, hazard.y - 5, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawFragments() {
    const ctx = this.ctx;
    moonFragments.forEach((fragment, index) => {
      if (this.collected.has(index)) return;
      const pulse = 1 + Math.sin(this.elapsed * 2.5 + index) * 0.12;
      ctx.save();
      ctx.translate(fragment.x, fragment.y);
      ctx.scale(pulse, pulse);
      ctx.rotate(this.elapsed * 0.35);
      ctx.fillStyle = '#B1A8A3';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  drawGate() {
    const ctx = this.ctx;
    const x = 4610;
    ctx.fillStyle = '#343B40';
    ctx.fillRect(x - 90, 280, 180, 310);
    ctx.fillStyle = '#20272B';
    ctx.beginPath();
    ctx.moveTo(x - 66, 590);
    ctx.lineTo(x - 66, 380);
    ctx.quadraticCurveTo(x, 230, x + 66, 380);
    ctx.lineTo(x + 66, 590);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#858789';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = '#292F2D';
    ctx.fillRect(x - 18, 390, 36, 200);
  }

  drawPetals() {
    const ctx = this.ctx;
    this.petals.forEach(petal => {
      const x = (petal.x + Math.sin(this.elapsed + petal.phase) * 24) % WORLD_WIDTH;
      const y = (petal.y + this.elapsed * petal.speed) % 580;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(this.elapsed * 1.4 + petal.phase));
      ctx.globalAlpha = 0.42;
      if (this.roseSprite.complete) {
        const size = 8 + petal.size * 1.5;
        ctx.drawImage(this.roseSprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = '#702F3A';
        ctx.beginPath();
        ctx.arc(0, 0, petal.size * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  drawPlayer() {
    const ctx = this.ctx;
    const player = this.player;
    if (this.invulnerable > 0 && Math.floor(this.elapsed * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    ctx.save();
    ctx.translate(player.x + player.width / 2, player.y + player.height);
    ctx.scale(player.facing, 1);
    if (this.fairySide.complete) ctx.drawImage(this.fairySide, -36, -108, 72, 108);
    else if (this.fairyReference.complete) ctx.drawImage(this.fairyReference, 500, 0, 780, 1060, -36, -108, 72, 108);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawAtmosphere(viewWidth) {
    const ctx = this.ctx;
    for (let i = 0; i < 5; i++) {
      const x = ((i * 310 + this.elapsed * (8 + i * 2)) % (viewWidth + 400)) - 200;
      const y = 560 + Math.sin(this.elapsed * 0.18 + i) * 8;
      const fog = ctx.createRadialGradient(x, y, 10, x, y, 170);
      fog.addColorStop(0, 'rgba(177,168,163,.11)');
      fog.addColorStop(1, 'rgba(177,168,163,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(x - 170, y - 55, 340, 110);
    }

    const vignette = ctx.createRadialGradient(viewWidth / 2, WORLD_HEIGHT / 2, 160, viewWidth / 2, WORLD_HEIGHT / 2, viewWidth * 0.72);
    vignette.addColorStop(0, 'rgba(32,39,43,0)');
    vignette.addColorStop(1, 'rgba(32,39,43,.58)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, viewWidth, WORLD_HEIGHT);
  }

  drawHud(viewWidth) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(32,39,43,.78)';
    ctx.fillRect(18, 18, 230, 68);
    ctx.strokeStyle = 'rgba(177,168,163,.55)';
    ctx.strokeRect(18.5, 18.5, 229, 67);
    ctx.fillStyle = '#B1A8A3';
    ctx.font = '13px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`Health ${'◆'.repeat(this.health)}${'◇'.repeat(3 - this.health)}`, 34, 43);
    ctx.fillText(`Moon fragments ${this.collected.size}/${moonFragments.length}`, 34, 68);

    ctx.textAlign = 'center';
    if (this.state === 'failed') {
      ctx.fillStyle = 'rgba(32,39,43,.88)';
      ctx.fillRect(viewWidth / 2 - 180, 270, 360, 150);
      ctx.fillStyle = '#B1A8A3';
      ctx.font = '28px Georgia';
      ctx.fillText('The thorns claimed you', viewWidth / 2, 330);
      ctx.font = '16px Arial';
      ctx.fillText('Press R to restart', viewWidth / 2, 370);
    }
    if (this.state === 'complete') {
      ctx.fillStyle = 'rgba(32,39,43,.88)';
      ctx.fillRect(viewWidth / 2 - 180, 270, 360, 150);
      ctx.fillStyle = '#B1A8A3';
      ctx.font = '28px Georgia';
      ctx.fillText('Realm I complete', viewWidth / 2, 330);
      ctx.font = '16px Arial';
      ctx.fillText(`Moon fragments ${this.collected.size}/${moonFragments.length}`, viewWidth / 2, 370);
    }
  }
}
