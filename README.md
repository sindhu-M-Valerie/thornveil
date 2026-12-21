# THORNVEIL
###  Where the roses remember and the moon forgives

*A forgotten kingdom. Three haunted realms. A moon that cracked, and a secret buried beneath the thorns.*

**[▶ Play it in your browser](https://sindhu-m-valerie.github.io/thornveil/)** · desktop or phone (landscape) · free · no install

![THORNVEIL title screen](Thornveil%20Complete%20Game%20v8/public/assets/backgrounds/title-screen.webp)

---

## The story

Thornveil was a kingdom of light. Its lanterns burned all night, its gardens never slept, and above its cathedral hung a great silver moon that every child in the kingdom could name.

Then the moon cracked.

No one remembers exactly how. The old stories say the sky split like glass, and the pieces fell into the places the kingdom loved most. The roses answered. They climbed out of the ground, over the arches, through the windows and across the stones, until the whole kingdom was wrapped in thorns and still, silver night.

You are a small silver-haired fairy, one of the last who remember what Thornveil used to be. Something is calling you across the ruins: the scattered fragments of the broken moon, each one holding a memory of the kingdom it fell on. If you can gather them, perhaps the moon can be made whole. But the thorns have their own reasons for holding the kingdom still, and at the heart of the Hollow Cathedral, something ancient is sleeping.

> *"The fairy wept so long the roses learned her name."*

## The three realms

| | Realm | What waits there |
|---|---|---|
| **I** | **The Thornbound Ruins** | Forgotten corridors, broken stairs and rose-swallowed arches. The moon remembers: *"Every arch was a promise, and every promise a door."* |
| **II** | **The Forgotten Fairy Garden** | An abandoned courtyard where the old magic still stirs. Here a fairy gives you a blessing that lets you leap twice. |
| **III** | **The Hollow Cathedral** | The last sanctuary, and the place where the guardian sleeps. Survive its fury, if you can. |

Each realm hides **12 moon fragments** and **2 blood roses**. A fragment is a memory. A blood rose is something rarer: carrying one lets your heart hold a little more.

## The people of Thornveil

- **The Heroine** – a silver-haired gothic fairy with translucent veined wings and a dark lace dress. She is small, quick and stubborn.
- **The Mourning Fairy** – she has waited among the roses for a hundred years. She knows more than she says.
- **The Keeper of Thornveil** – a quiet owl who watches over the ruins and the first steps of every traveller.
- **The Guardian** – an ancient dragon curled around the last cathedral. Is it the kingdom's jailer, or its oldest friend?

## Three endings

When the guardian falls, you walk to the broken moon, speak with the Mourning Fairy and make a choice that decides what Thornveil becomes. Every ending has its own illustrated scene, its own music and its own last line.

- **The Moon Mended**
- **The Rose-Crowned Guardian**
- **A hidden third ending** that only opens for those who gather nearly every fragment and every blood rose. *Where the moon and the roses meet, something is waiting to bloom.*

Your ending, score and rank are saved on your device, so you can come back and find the others.

## What's in the game

- Three hand-illustrated gothic realms, with fog, falling petals, wisps, thorn vines and drifting rose petals.
- A fairy with a full sprite atlas, a double-jump blessing, and lives shown as rose buds.
- Moon fragments that shimmer, and a moon meter that fills as you gather them.
- A final guardian fight where you survive rose-flame columns, shockwaves and falling stone.
- Three illustrated endings with typed-out story text.
- A live-synthesised soundtrack: a different mood for every realm, a tense theme for the boss, wind-chime sounds for the fragments, and a separate theme for each ending. Press **M** to mute.
- Lanterns that save your progress, best times, score and ranks.
- Touch controls for phones. Hold the jump button for an automatic double jump.

## Controls

| | Keyboard | Phone |
|---|---|---|
| Move | A / D or ← / → | ◀ ▶ buttons |
| Jump | Space, W or ↑ | Jump button |
| Double jump (after the fairy's blessing) | Jump again in the air | Tap twice, or hold Jump |
| Rise again at a lantern | R | Tap the screen |
| Mute | M | Sound button |
| Continue story or dialogue | Enter, Space or click | Tap |

On a phone, turn the device sideways for the best view. If you open the link inside Instagram or another app, use **Open in browser** for the full experience.

## Art direction

A single palette runs through every realm, so the whole kingdom feels like one painting. No pixel art, no neon.

| Colour | HEX |
|---|---|
| Slate Stone | `#343B40` |
| Charcoal | `#20272B` |
| Weathered Grey | `#51494A` |
| Deep Burgundy | `#57252F` |
| Dried Rose | `#702F3A` |
| Dark Foliage | `#292F2D` |
| Silver Mist | `#858789` |
| Moonlight | `#B1A8A3` |

Titles and text use **Cinzel**, a classical engraved typeface. See [the art direction guide](Thornveil%20Complete%20Game%20v8/docs/ART_DIRECTION.md) for details.

## Tech stack

React 18 · Vite 5 · JavaScript · HTML5 Canvas 2D · CSS · Web Audio API. All sound is generated live in the browser, so there are no audio files. Deployed with GitHub Pages and GitHub Actions.

## Run locally

```bash
cd "Thornveil Complete Game v8"
npm install
npm run dev
```

Open the local URL printed by Vite. Build the production files with `npm run build`.

## Project structure

```text
Thornveil Complete Game v8/
  public/assets/    Illustrations, sprites and effects
  src/              React application (menus, panels, touch controls)
  src/engine/       Canvas game loop, physics, audio, save data and the endings
  src/levels/       The content of each realm
  docs/             Art direction, game design and roadmap
```

## More

[Game design](Thornveil%20Complete%20Game%20v8/docs/GAME_DESIGN.md) · [Roadmap](Thornveil%20Complete%20Game%20v8/docs/DEVELOPMENT_ROADMAP.md)

---

*A kingdom forgotten. A world reclaimed by thorns. A guardian waiting to awaken.*

## Copyright and licence

© 2026 Sindhu. All rights reserved.

THORNVEIL™ — including its source code, story, dialogue, level design and art direction — is published here so it can be viewed and played. It is not open source. You may not copy, modify, redistribute or use any part of it in your own projects, commercial or otherwise, without written permission. See [LICENSE](LICENSE).
*A forgotten kingdom. Three haunted realms. A moon that cracked, and a secret buried beneath the thorns.*

**[▶ Play it in your browser](https://sindhu-m-valerie.github.io/thornveil/)** · desktop or phone  · free · no install

## About
THORNVEIL is a 2D side-scrolling gothic fantasy platform adventure set in an abandoned medieval kingdom swallowed by ancient magic. Explore forgotten dungeons, a mysterious fairy garden and a ruined cathedral. Discover relics, encounter gothic fairies and uncover the secret of the ancient guardian.

## The Three Realms
| Level | Realm | Description |
|---|---|---|
| I | The Thornbound Ruins | Abandoned dungeons, forgotten corridors and rose-covered arches. |
| II | The Forgotten Fairy Garden | Enchanted gardens, ancient bridges and mysterious fairies. |
| III | The Hollow Cathedral | The final cathedral and the awakening of the ancient dragon. |

## Official colour palette
| Colour | HEX |
|---|---|
| Slate Stone | `#343B40` |
| Charcoal | `#20272B` |
| Weathered Grey | `#51494A` |
| Deep Burgundy | `#57252F` |
| Dried Rose | `#702F3A` |
| Dark Foliage | `#292F2D` |
| Silver Mist | `#858789` |
| Moonlight | `#B1A8A3` |

Every realm shares this palette and detailed illustrated 2D rendering style. No pixel art, neon colours or unrelated palettes. See [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md).

## Characters
- **The heroine:** a silver-haired gothic fairy with translucent veined wings and a dark lace dress.
- **The Keeper of Thornveil:** a recurring owl companion.
- **The guardian:** an ancient dragon revealed in the final realm.

## Tech stack
React · Vite · JavaScript · HTML5 Canvas · CSS

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite. Build production files with `npm run build`.

## Controls
- Move: A / D or Left / Right Arrow
- Jump: Space, W or Up Arrow

## Project structure
```text
public/assets/       Approved game artwork and references
src/                 React application
src/engine/          Canvas game loop and physics
src/levels/          Realm-specific level content (planned)
docs/                Art direction, game design and roadmap
```

## Development status
**Early development — foundation prototype.** The title screen and first Canvas movement prototype are in place. The playable environment currently uses temporary geometric architecture; it is not final level art. Realm I will be visually approved before work expands to the other realms.

## Roadmap
See [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md).

---
* A kingdom forgotten. A world reclaimed by thorns. A guardian waiting to awaken.*
  
<img width="1232" height="928" alt="COPMUPzRauQ7W_ckSuzu9tUcUbtrm1X1bJYwOWuvU5Zoi7KmXmeHEXR2IAD-bBp8uCTtOSJ1Ig3XgiAn7DPsaqRnS07TCn0TKHkt3hUrNLnGrYgeQBmJi20JnKebORu_ium-DzA6jfX--VN_50B7WambybuvBBYYlXpYZlTOff-SOVNMcal3xCIaEpWFEzWY" src="https://github.com/user-attachments/assets/d42ee9dd-5e00-441c-9504-acf23c67ce1e" />


## Copyright and licence
© 2026 Sindhu. All rights reserved.

THORNVEIL™ — including its source code, story, dialogue, level design and art direction — is published here so it can be viewed and played. It is not open source. You may not copy, modify, redistribute or use any part of it in your own projects, commercial or otherwise, without written permission. See [LICENSE](LICENSE).
