import { SPRITE } from '../levels/assets.js';

const img = src => { const i = new Image(); i.src = src; return i; };

// Frame layout of public/assets/sprites/fairy-atlas.png (one animation per row).
export const FAIRY = {
  cell: [158, 173],
  anchor: [79, 170], // feet, centred
  scale: 0.68,
  anims: {
    idle:  { row: 0, frames: 8, fps: 7,  loop: true },
    walk:  { row: 1, frames: 8, fps: 10, loop: true },
    run:   { row: 2, frames: 7, fps: 14, loop: true },
    jump:  { row: 3, frames: 6, fps: 16, loop: false },
    fall:  { row: 4, frames: 4, fps: 8,  loop: true },
    land:  { row: 5, frames: 4, fps: 18, loop: false },
    hurt:  { row: 6, frames: 4, fps: 10, loop: false },
    death: { row: 7, frames: 6, fps: 7,  loop: false },
  },
};

export function loadSprites() {
  return {
    atlas: img(SPRITE('fairy-atlas.png')),
    portrait: img(SPRITE('fairy-portrait.png')),
    moon: img(SPRITE('fx-moon-fragment.png')),
    flameAnim: img(SPRITE('flame-anim.png')),
    flameRune: img(SPRITE('flame-rune.png')),
    moonAnim: img(SPRITE('moon-anim.png')),
    moonVines: img(SPRITE('moon-vines.png')),
    moonGlow: img(SPRITE('moon-glow.png')),
    moonColl: img(SPRITE('moon-coll.png')),
    thorn: img(SPRITE('fx-thorn-hazard.png')),
    petals: img(SPRITE('fx-petals.png')),
    bloodRose: img(SPRITE('blood-rose.png')),
    roseLedge: img(SPRITE('rose-ledge.png')),
    roseBloom: img(SPRITE('rose-bloom.png')),
    roseCluster: img(SPRITE('rose-cluster.png')),
    roseOrnament: img(SPRITE('rose-ornament.png')),
    rosePetals: img(SPRITE('rose-petals.png')),
    roseHang: img(SPRITE('rose-hang0.png')),
    roseVine: img(SPRITE('rose-vine0.png')),
    roseBuds: img(SPRITE('rose-buds.png')),
    roseWilted: img(SPRITE('rose-wilted.png')),
    rosePile: img(SPRITE('rose-pile.png')),
    lantern: img(SPRITE('fx-checkpoint.png')),
    gate: img(SPRITE('fx-exit-gate.png')),
    rose: img(((import.meta.env && import.meta.env.BASE_URL) || '/') + 'assets/effects/falling-rose.svg'),
  };
}

export function animFrame(name, t) {
  const a = FAIRY.anims[name];
  const raw = Math.floor(t * a.fps);
  return a.loop ? raw % a.frames : Math.min(a.frames - 1, raw);
}

export function drawFairy(ctx, atlas, name, t, footX, footY, facing, scale = FAIRY.scale) {
  if (!atlas.complete || !atlas.naturalWidth) return;
  const [cw, ch] = FAIRY.cell;
  const [ax, ay] = FAIRY.anchor;
  const a = FAIRY.anims[name];
  const f = animFrame(name, t);
  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(facing, 1);
  ctx.drawImage(atlas, f * cw, a.row * ch, cw, ch, -ax * scale, -ay * scale, cw * scale, ch * scale);
  ctx.restore();
}
