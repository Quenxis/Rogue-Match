# Rogue-Match — Current State

Verified against the repository on `docs/handoff` (`624fe3e` base) as of `2026-12-21`.

## Summary Snapshot

- **Version:** `0.3.57` (`package.json`, `src/core/Game.js`)
- **Tech Stack:** Phaser `3.80.1` (CDN in `index.html`), vanilla ES6 modules (`src/`), CSS3 (`style.css`), Vitest `^5.1.2` (`tests/`)
- **Playability:** End-to-end playable run loop in a browser across Act 1 and Act 2, plus built-in Guide (`?`), Mastery Deck viewer, and DOM debug console (`` ` `` / `Shift+D`).

## Automated Test Status (`2026-12-21`)

Command run on Windows PowerShell:

```powershell
npm.cmd test
```

Observed output:

- **Test Files:** `13 passed (13)`
- **Tests:** `64 passed | 1 skipped (65)`
- **Duration:** `393ms`–`525ms` across runs on `2026-12-21`
- **Skipped test:** `tests/RunManager.test.js` (`should ensure every Start Node can reach at least one Treasure`), skipped because `RunManager._ensureFairness()` does not currently guarantee a Treasure on every starting path.

## What Works Today

### Core Loop & Scenes (`src/scenes/`)
All 9 scenes registered in `src/core/Game.js` are wired and navigable:
- `BootScene` (`src/scenes/BootScene.js`) — preloads `src/data/events.json`, entity/item/icon/ability/background images, and `assets/audio/bgm_main.mp3`, initializes `audioManager`, starts `HeroSelectScene`.
- `HeroSelectScene` (`src/scenes/HeroSelectScene.js`) — displays 3 unlocked heroes (`warrior`, `huntress`, `plague_doctor`) and 1 locked slot (`locked_1`, `'Coming Soon'`).
- `MapScene` (`src/scenes/MapScene.js`) — renders the 12-tier procedural DAG (`RunManager`), enforces tier progression, handles map-context `potion_heal` use, and displays `'VICTORY ROYALE!'` when `runManager.currentTier >= tiers.length`.
- `BattleScene` (`src/scenes/BattleScene.js`) — coordinates `GridData`, `GridView`, `CombatManager`, `CombatView`, `CombatLogView`, `RelicSystem`, `TopBar`, and `AssetFactory`; routes Victory to `RewardScene` and Defeat to `HeroSelectScene`.
- `RewardScene` (`src/scenes/RewardScene.js`) — grants base gold, runs a 2-stage flow (`RELIC` stage then `MASTERY` stage) on Elite/Boss victories or 1-stage (`MASTERY`) on normal battles, then advances the map.
- `RestScene` (`src/scenes/RestScene.js`) — heals 30% of `maxHP` (`Math.floor(runManager.player.maxHP * 0.30)`) with double-click protection.
- `ShopScene` (`src/scenes/ShopScene.js`) — offers up to 3 non-starting, unowned Relics (`100` Gold each) and 3 Potions (`30` / `40` / `50` Gold).
- `TreasureScene` (`src/scenes/TreasureScene.js`) — grants a random unowned Relic (or `50` Gold fallback).
- `EventScene` (`src/scenes/EventScene.js`) — loads events from `src/data/events.json`, enforces gold costs, resolves relic gambles and `start_battle`, and triggers standard defeat at `0` HP.

### Gameplay Systems & Content (`src/data/`, `src/logic/`, `src/combat/`)
- **Match-3 Grid (`src/logic/GridData.js`):** 8x8 board, 6 gem types (`SWORD`, `SHIELD`, `POTION`, `MANA`, `COIN`, `BOW`), cascade gravity/refill, `LOCKED` and `TRASH` hazards, deadlock detection, bounded `reshuffle` / `deadlockPurge`, and `transmuteRandomGems`.
- **Combat & Statuses (`src/combat/`):** Turn-based Player/Enemy loop, 12 distinct status constants in `STATUS_TYPES` (`BLEED`, `REGEN`, `THORNS`, `FOCUS`, `CRITICAL`, `WEAKNESS`, `INVULNERABLE`, `BARRICADE`, `VULNERABLE`, `STRENGTH`, `GREED_CURSE`, `TOXIN` — note `WEAKNESS` and `INVULNERABLE` are duplicated in the `STATUS_TYPES` object), forced AI intents after Buff, and Crystal Burrower 4-turn pattern loop (`Earthquake`, `Crystal Spores`, `Prismatic Resonance`, `Mana Devour`).
- **Heroes (`src/data/heroes.js`):** 3 playable heroes (`warrior` 80 HP / `SHIELD_SLAM` / `enduring_guard`; `huntress` 70 HP / `AIMED_SHOT` / `quiver_of_plenty`; `plague_doctor` 65 HP / `EXTRACTION`, `OUTBREAK` / `corrupted_flask`).
- **Skills (`src/core/Constants.js`, `src/combat/skills/SkillSystem.js`):** 6 implemented skills (`FIREBALL`, `HEAL`, `SHIELD_SLAM`, `AIMED_SHOT`, `EXTRACTION`, `OUTBREAK`).
- **Relics (`src/data/relics.js`):** 15 defined Relics (3 hero-specific starting Relics, 12 general Relics).
- **Match Masteries (`src/logic/MasteryManager.js`):** 25 registered traits (`8` Sword, `5` Shield, `4` Potion, `3` Mana, `5` Coin, `0` Bow).
- **Acts & Enemies (`src/data/acts.js`, `src/data/enemies.js`):** 2 acts (`act_1_dungeon`, `act_2_forest`) and 10 enemies (4 Act 1 regular, 1 Act 1 elite `dragon`, 1 Act 1 boss `crystal_burrower`, 3 Act 2 regular `spider`/`wolf`/`ent` with `ent` also reused in `ACTS[1].elites`, 1 Act 2 boss `corrupted_treant`).
- **Audio & Settings:** Single BGM track (`assets/audio/bgm_main.mp3`) with `localStorage` persistence for `volume`, `muted`, `autoEndTurn`, `showCombatLog` (`SettingsManager.js`), and log window position/size (`CombatLogView.js`).

## What Is Incomplete or Broken

1. **Bow / Huntress Mastery & Guide Mismatch:**
   - `Constants.js` defines `MATCH_MASTERY.BOW_RUPTURE`, and `CombatManager.js` (`line 609`) has `// TODO: Add Bow Traits to Match Mastery Logic`, but `MasteryManager.js` registers **0** Bow traits.
   - `BOW` gems spawn in `GridData.js` for all heroes, not only Huntress.
   - In-game Guide (`src/view/TopBar.js`) still displays legacy Match-4/5 tier bonuses (`+Vuln (1)/(2)` on Bow, `+Bleed`, `+Thorns`, etc.) that were moved to Mastery Traits or are unimplemented.
2. **Placeholder Art & Unfinished Content:**
   - Act 2 enemies reuse Act 1 textures (`spider` -> `tex_rat`, `wolf` -> `tex_orc`, `ent` -> `tex_slime`, `corrupted_treant` -> `tex_dragon`).
   - Only 2 events exist in `src/data/events.json` (`shrine_01`, `mysterious_stranger`); `EventScene` renders a gray `[ IMAGE ]` rectangle instead of event art; `mysterious_stranger`'s combat option was temporarily pointed to `'slime'` (`5fc50a0`).
   - 4th hero slot (`locked_1`) is a `'Coming Soon'` placeholder (`HeroSelectScene.js`).
   - `BootScene.js` does not load `'ability_1'` (`assets/abilities/fireball.png` exists on disk, and neither `FIREBALL` nor `HEAL` is assigned to any hero in `src/data/heroes.js`).
   - `assets/icons/anvil.png` exists on disk and is unused in `src/`.
   - `src/logic/runes/` is an empty directory.
3. **Unused / Partially Wired Mechanics:**
   - `EVENTS.VICTORY_GAME` is emitted by `RunManager.handleActCompletion()`, but no scene subscribes to it (victory is instead detected by `MapScene` checking `runManager.currentTier >= tiers.length`).
   - `MapScene.handlePotionUse()` only handles `potion_heal`; `potion_mana` and `potion_strength` do nothing outside combat.
   - `RewardScene` offers Mastery Traits, Gold, Heal, and Max HP; there is no way to acquire, draft, or upgrade Hero Skills during a run.
   - `ACTS[0].length` (`10`) and `ACTS[1].length` (`12`) in `src/data/acts.js` are ignored by `RunManager.generateMap()`, which hardcodes `tierCount = 12`.
4. **Balance & Pacing Issues (Owner-Observed + Code-Verified):**
   - No per-tier enemy HP/damage scaling; Act 2 regular enemies (`spider` 8 DMG, `ent` 10 DMG) deal less damage than Act 1 `orc` (15 DMG) or `skeleton` (12/18 DMG).
   - Mana and extra moves are uncapped (`Player.addMana`, `CombatManager.currentMoves`).
   - `CombatManager.resolveMatchGroup()` stacks `MATCH_3`, `MATCH_4`, and `MATCH_5` triggers cumulatively on a single Match-5.
   - `sword_rare_parry` has `trigger: TRIGGERS.MATCH_4` while its description states `Match-3`.
   - `potion_strength` says `+2 Str for Combat` (`ShopScene.js`, `DebugTools.js`) but `CombatManager` consumes all `STRENGTH` stacks on the first Sword match (and `StatusEffectManager` decays `STRENGTH` by 1 per turn).
   - `corrupted_flask` description states `Match 5: +8 ☣️` and `reset ☣️ to 0`, whereas `CombatManager.js` grants `5` for `size >= 4` (`lines 484`–`485`) and subtracts `12` (`stacks -= 12`, preserving overflow, `lines 735`–`736`).
5. **Open Stability Follow-Ups:**
   - Four QA follow-ups remain open (see `docs/TECHNICAL_DEBT.md` for details).

## What Is Missing for a Steam Release

- **Offline Phaser & Build Pipeline:** `index.html` loads Phaser `3.80.1` from `cdnjs.cloudflare.com`; there is no bundler (Vite/Rollup/Webpack), minification/asset pipeline, or local Phaser package in `package.json`.
- **Desktop Packaging & Steamworks Integration:** No Electron/Tauri/NW.js wrapper, no Steamworks SDK (achievements, cloud saves, overlay, Rich Presence), and no target-platform decision (`docs/DECISIONS.md`).
- **Save / Run Persistence:** Only `SettingsManager` and `CombatLogView` layout use `localStorage`. Closing/refreshing the browser loses the entire active run; there is no mid-run save/resume or meta-progression persistence.
- **Audio:** Zero SFX (`audioManager.playSFX()` has no callers and no files exist in `assets/audio/` beyond `bgm_main.mp3`).
- **UI/UX Polish & Menus:** No Main Menu / Title screen, Pause menu, Run Summary / Credits / Defeat screen (defeat jumps straight to `HeroSelectScene`), Settings button outside scenes with `TopBar`, resolution/fullscreen controls, or localization support.
- **Production Hardening:** `DebugView` (`` ` `` / `Shift+D`) and `window.cheats` are always initialized in `Game.js`; `window.grid` and `window.combat` are exposed globally.
- **Content & Balance Pass:** Complete Act 2 art, expanded enemy/event/relic/skill pools, Bow/Huntress build completion, and full difficulty/economy balancing.
