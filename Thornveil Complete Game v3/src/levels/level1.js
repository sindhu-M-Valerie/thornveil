import { IMG } from './assets.js';

// REALM I — The Thornbound Ruins
export default {
  id: 1,
  numeral: 'I',
  title: 'The Thornbound Ruins',
  subtitle: 'Forgotten corridors, broken stairs and rose-swallowed arches.',
  worldWidth: 4800,
  background: { image: IMG.ruinedArch, mode: 'pan', anchorY: 0.5, tint: 'rgba(20,25,29,.12)' },
  setPieces: [],
  theme: { top: '#858789', mid: '#51494A', low: '#343B40', deep: '#20272B', edge: 'rgba(177,168,163,.48)' },
  spawn: { x: 90, y: 480 },
  platforms: [
    { x: 0, y: 590, width: 780, height: 130 },
    { x: 860, y: 590, width: 760, height: 130 },
    { x: 1700, y: 590, width: 700, height: 130 },
    { x: 2480, y: 590, width: 650, height: 130 },
    { x: 3210, y: 590, width: 770, height: 130 },
    { x: 4060, y: 590, width: 740, height: 130 },
    { x: 980, y: 500, width: 170, height: 24 },
    { x: 1210, y: 430, width: 150, height: 24 },
    { x: 1430, y: 500, width: 150, height: 24 },
    { x: 1780, y: 500, width: 180, height: 24 },
    { x: 2040, y: 440, width: 150, height: 24 },
    { x: 2270, y: 375, width: 170, height: 24 },
    { x: 2520, y: 440, width: 190, height: 24 },
    { x: 2790, y: 505, width: 190, height: 24 },
    { x: 3310, y: 510, width: 190, height: 24 },
    { x: 3580, y: 445, width: 180, height: 24 },
    { x: 3840, y: 510, width: 150, height: 24 },
    // secret ledges (blood roses)
    { x: 2470, y: 285, width: 130, height: 24 },
    { x: 3700, y: 335, width: 120, height: 24 },
  ],
  hazards: [
    { x: 1120, y: 590, width: 110 }, { x: 1960, y: 590, width: 90 }, { x: 2740, y: 590, width: 120 },
    { x: 3460, y: 590, width: 120 }, { x: 4200, y: 590, width: 100 },
  ],
  fragments: [
    { x: 540, y: 510 }, { x: 1030, y: 450 }, { x: 1285, y: 380 }, { x: 1498, y: 450 },
    { x: 1865, y: 450 }, { x: 2115, y: 390 }, { x: 2355, y: 325 }, { x: 2615, y: 390 },
    { x: 2875, y: 455 }, { x: 3378, y: 460 }, { x: 3670, y: 395 }, { x: 4380, y: 510 },
  ],
  // thorn vines that rise and sink on a rhythm: wait for them to sink, or leap over
  vines: [
    { x: 600, width: 110, period: 3.6, phase: 0.0 },
    { x: 1380, width: 110, period: 3.6, phase: 1.2 },
    { x: 2130, width: 100, period: 3.4, phase: 2.0 },
    { x: 3020, width: 100, period: 3.6, phase: 0.6 },
    { x: 3720, width: 110, period: 3.4, phase: 1.8 },
    { x: 4460, width: 100, period: 3.6, phase: 0.9 },
  ],
  wisps: [],
  stones: [],
  // blood roses: hidden off the main path, each restores and permanently adds a heart
  roses: [ { x: 2535, y: 225 }, { x: 3760, y: 275 } ],
  lore: 'The moon remembers the ruins: "Every arch was a promise, and every promise a door."',
  beat: 'The ruins fall silent behind you. Somewhere ahead, a garden still remembers the sound of wings.',
  par: 95,
  checkpoints: [
    { x: 100, area: 'The Forgotten Path' }, { x: 920, area: 'The Thorn Corridor' },
    { x: 1730, area: 'The Broken Bridge' }, { x: 2510, area: 'The Rose Courtyard' },
    { x: 3240, area: 'The Sealed Gate' },
  ],
  gate: { x: 4610 },
  npc: null,
};
