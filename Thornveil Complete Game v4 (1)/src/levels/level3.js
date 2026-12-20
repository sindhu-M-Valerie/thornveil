import { IMG } from './assets.js';

// REALM III — The Hollow Cathedral
// The guardian looms behind the whole level; the gate at the far end wakes it.
export default {
  id: 3,
  numeral: 'III',
  title: 'The Hollow Cathedral',
  subtitle: 'The last sanctuary, and the place where the guardian sleeps.',
  worldWidth: 5900,
  background: { image: IMG.dragon, mode: 'pan', anchorY: 0.42, tint: 'rgba(16,20,24,.24)' },
  setPieces: [],
  theme: { top: '#8B8D8E', mid: '#51494A', low: '#3A2A30', deep: '#1B2024', edge: 'rgba(190,170,170,.45)', burgundy: '#57252F' },
  spawn: { x: 90, y: 480 },
  platforms: [
    { x: 0, y: 590, width: 760, height: 130 },
    { x: 1000, y: 590, width: 460, height: 130 },
    { x: 2260, y: 590, width: 520, height: 130 },
    { x: 3020, y: 590, width: 420, height: 130 },
    { x: 4560, y: 590, width: 1340, height: 130 },
    { x: 1560, y: 500, width: 120, height: 24 },
    { x: 1790, y: 400, width: 120, height: 24 },
    { x: 2020, y: 500, width: 120, height: 24 },
    { x: 3560, y: 440, width: 120, height: 24 },
    { x: 3790, y: 300, width: 120, height: 24 },
    { x: 4020, y: 440, width: 120, height: 24 },
    { x: 4250, y: 330, width: 120, height: 24 },
    // secret ledges (blood roses)
    { x: 1860, y: 270, width: 110, height: 24 },
    { x: 4020, y: 200, width: 110, height: 24 },
    // the guardian's arena: two ledges to dodge from
    { x: 4950, y: 450, width: 170, height: 24 },
    { x: 5420, y: 450, width: 170, height: 24 },
  ],
  hazards: [
    { x: 350, y: 590, width: 120 }, { x: 580, y: 590, width: 100 }, { x: 1150, y: 590, width: 120 },
    { x: 2350, y: 590, width: 120 }, { x: 2600, y: 590, width: 110 }, { x: 3180, y: 590, width: 100 },
    { x: 4700, y: 590, width: 120 },
  ],
  fragments: [
    { x: 500, y: 530 }, { x: 1230, y: 530 }, { x: 1620, y: 440 }, { x: 1850, y: 340 },
    { x: 2080, y: 440 }, { x: 2500, y: 530 }, { x: 2900, y: 440 }, { x: 3620, y: 380 },
    { x: 3850, y: 240 }, { x: 4080, y: 380 }, { x: 4310, y: 270 }, { x: 5000, y: 530 },
  ],
  vines: [],
  wisps: [
    { x: 520, y: 500, range: 120, leash: 220 },
    { x: 3200, y: 500, range: 110, leash: 220 },
    { x: 2500, y: 500, range: 110, leash: 220 },
  ],
  stones: [
    { x: 1300, period: 4.2, phase: 1.0 },
    { x: 2540, period: 4.0, phase: 2.4 },
    { x: 3380, period: 4.2, phase: 0.2 },
  ],
  roses: [ { x: 1915, y: 210 }, { x: 4075, y: 140 } ],
  // survive the Guardian's fury; cross triggerX to wake it
  boss: { triggerX: 4860, arenaLeft: 4830, duration: 30 },
  lore: 'The moon remembers the cathedral: "Even the guardian was once a keeper of light."',
  beat: '',
  par: 150,
  checkpoints: [
    { x: 100, area: 'The Hollow Nave' }, { x: 1010, area: 'The Broken Choir' },
    { x: 2270, area: 'The Ossuary' }, { x: 3030, area: 'The Silent Crypt' },
    { x: 4570, area: "The Guardian's Rest" },
  ],
  gate: { x: 5550 },
  npc: null,
  finale: true,
};
