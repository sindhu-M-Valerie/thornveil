import { IMG } from './assets.js';

// REALM II — The Forgotten Fairy Garden
// Meet the mourning fairy at x≈2330: her blessing unlocks the double jump,
// which the tall ledges after her (and all of Realm III) need.
export default {
  id: 2,
  numeral: 'II',
  title: 'The Forgotten Fairy Garden',
  subtitle: 'An abandoned courtyard where the old magic still stirs.',
  worldWidth: 5700,
  background: { image: IMG.gardenDoor, mode: 'pan', anchorY: 0.75, tint: 'rgba(20,25,29,.34)' },
  setPieces: [],
  theme: { top: '#7C8580', mid: '#4A4F4A', low: '#323A38', deep: '#20272B', edge: 'rgba(160,172,160,.42)', moss: '#2C3A31' },
  spawn: { x: 90, y: 480 },
  platforms: [
    { x: 0, y: 590, width: 900, height: 130 },
    { x: 980, y: 590, width: 720, height: 130 },
    { x: 1780, y: 590, width: 780, height: 130 },
    { x: 2700, y: 590, width: 400, height: 130 },
    { x: 3800, y: 590, width: 700, height: 130 },
    { x: 5000, y: 590, width: 700, height: 130 },
    { x: 380, y: 470, width: 150, height: 24 },
    { x: 1120, y: 480, width: 160, height: 24 },
    { x: 1360, y: 410, width: 150, height: 24 },
    { x: 1920, y: 470, width: 150, height: 24 },
    { x: 2140, y: 400, width: 140, height: 24 },
    { x: 3140, y: 430, width: 130, height: 24 },
    { x: 3350, y: 310, width: 130, height: 24 },
    { x: 3560, y: 430, width: 130, height: 24 },
    { x: 4560, y: 440, width: 140, height: 24 },
    { x: 4790, y: 340, width: 140, height: 24 },
  ],
  hazards: [
    { x: 700, y: 590, width: 110 }, { x: 1250, y: 590, width: 120 }, { x: 1500, y: 590, width: 100 },
    { x: 2050, y: 590, width: 120 }, { x: 2900, y: 590, width: 110 }, { x: 3950, y: 590, width: 110 },
    { x: 4200, y: 590, width: 120 }, { x: 5100, y: 590, width: 110 }, { x: 5260, y: 590, width: 100 },
  ],
  fragments: [
    { x: 450, y: 420 }, { x: 850, y: 540 }, { x: 1190, y: 430 }, { x: 1435, y: 360 },
    { x: 1600, y: 540 }, { x: 1995, y: 420 }, { x: 2210, y: 350 }, { x: 3205, y: 380 },
    { x: 3415, y: 260 }, { x: 3625, y: 380 }, { x: 4630, y: 390 }, { x: 4860, y: 290 },
  ],
  checkpoints: [
    { x: 100, area: 'The Garden Gate' }, { x: 990, area: 'The Rose Walk' },
    { x: 1800, area: 'The Fountain Court' }, { x: 2720, area: 'The Whispering Beds' },
    { x: 3820, area: 'The Thorn Orchard' }, { x: 5020, area: 'The Cathedral Steps' },
  ],
  gate: { x: 5450 },
  npc: {
    x: 2330,
    name: 'The Mourning Fairy',
    lines: [
      'You carry the last of the moonlight, little one. The thorns have forgotten you. Most of them.',
      'I cannot mend my own wings, but I can lend you the memory of flight. Leap, and leap again.',
      'The cathedral stands higher than it looks. Go gently, and do not let the roses see you fear.',
    ],
    grants: 'doubleJump',
    grantText: "Fairy's blessing: press jump again in mid-air to double jump.",
  },
};
