# Rogue-Match

> **A Strategic Match-3 Roguelike Prototype**

**Rogue-Match** combines turn-based Match-3 puzzle combat with roguelike map progression, active hero skills, passive Relics, and Match Mastery traits.

[Current playtest version](src/core/Version.js)
![Tech](https://img.shields.io/badge/tech-Phaser%203-orange.svg)

## Game Overview

In **Rogue-Match**, an 8x8 gem grid drives tactical combat:

- **Swords:** Deal direct damage to the enemy.
- **Shields:** Gain Block to absorb incoming attacks.
- **Potions:** Restore HP (or apply Toxin with the Plague Doctor's Corrupted Flask).
- **Mana:** Generate Mana to cast active Hero Skills.
- **Coins:** Earn Gold to spend in Shops and Events.
- **Bow:** Deal Piercing damage (ignores Block).

Navigate a 12-tier branching map across two acts (`The Dark Dungeon` and `The Cursed Forest`), draft Match Mastery traits after battles, collect Relics from Elites, Bosses, Treasures, Events, and Shops, and adapt your strategy to each encounter.

## Implemented Features

- **3 Playable Heroes:** Warrior, Huntress, and Plague Doctor, each with starting Skills and a hero-specific Relic.
- **Turn-Based Match-3 Combat:** 3 base moves per turn, cascading matches, enemy intents, Lock/Trash board hazards, and status effects (Bleed, Regen, Thorns, Focus, Critical, Strength, Vulnerable, Weakness, Toxin, Barricade, Invulnerable).
- **Progression Loop:** Procedural 12-tier map per act with Battle, Elite, Boss, Event, Shop, Treasure, and Rest nodes.
- **Relics & Match Masteries:** 15 Relics and 25 Match Mastery traits modifying gem match behavior.
- **Audio & Settings:** Background music (`bgm_main.mp3`) with volume slider, auto-end-turn toggle, and combat log toggle persisted in `localStorage`. Sound effects are not yet implemented.
- **In-Game Guide & Debug Tools:** Built-in Guide overlay (`?`), Mastery Deck viewer, and a DOM debug console (`` ` `` / `Shift+D`).

## Technology Stack

- **Engine:** Phaser 3 (`3.80.1`, loaded via CDN in `index.html`)
- **Language:** Vanilla JavaScript (ES6 Modules)
- **Styling:** CSS3 (`style.css`)
- **Tests:** Vitest (`npm.cmd test`)

## How to Run

Because ES6 modules and JSON data fail CORS checks over `file://`, serve the repository root with a local HTTP server:

```powershell
node tools/serve.mjs
```

Open [the local playtest](http://127.0.0.1:8766/). The tab title and bottom-right label identify the
loaded version. See [playtest versioning](HANDOFF.md#how-to-run-the-game) for details.

## How to Test

```powershell
npm.cmd test
```

*(On macOS/Linux, run `npm test`.)*

See `HANDOFF.md` and `docs/` for architecture, current state, technical debt, and design decisions.
