# THORNVEIL
### A Gothic Fantasy Adventure

*A forgotten kingdom. Three enchanted realms. A secret buried beneath the thorns.*

![THORNVEIL title screen](public/assets/backgrounds/title-screen.webp)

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


## Copyright and licence
© 2026 Sindhu. All rights reserved.

THORNVEIL™ — including its source code, story, dialogue, level design and art direction — is published here so it can be viewed and played. It is not open source. You may not copy, modify, redistribute or use any part of it in your own projects, commercial or otherwise, without written permission. See [LICENSE](LICENSE).
