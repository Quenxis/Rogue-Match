# Rogue-Match — Testing Strategy

Verified against `package.json`, `vitest.config.js`, and `tests/` on `2026-12-21`.

---

## 1. How Tests Run

The automated suite uses **Vitest** (`^5.1.2`) configured in `vitest.config.js`:
- Environment: `node`
- Globals: `true` (`describe`, `it`, `expect`)
- Setup file: `tests/setup.js` (defines `globalThis.window = globalThis` and resets `EventBus.events = {}` in `beforeEach`)
- Test match pattern: `tests/**/*.test.js`

### Commands (Windows PowerShell)

```powershell
npm.cmd test
```

Watch mode during development:

```powershell
npm.cmd run test:watch
```

> **Note:** `tests/TestRunner.html` is a legacy browser test page from before Vitest was added (`255b6e7`, `e2ffb73`). It only imports 3 test files (`GridData.test.js`, `RunManager.test.js`, `CombatManager.test.js`) and stubs `window.EventBus` instead of the ES module `EventBus`. Use `npm.cmd test` as the source of truth.

### Current Baseline (`2026-12-21`)
- **Test Files:** `13 passed (13)`
- **Tests:** `64 passed | 1 skipped | 0 todo (65 total)`

---

## 2. What Is Covered

| Test File | Tests | Focus |
| :--- | :---: | :--- |
| `tests/ActTransition.test.js` | 2 | Act 1 Boss -> Act 2 12-tier map transition; non-boss safety check |
| `tests/CombatAnimations.test.js` | 4 | `CombatAnimations` callback completion and null-scene safety (`B10`) |
| `tests/CombatManager.test.js` | 11 | Init, intents, strength damage, `endTurn` aborts (`B3`), `BARRICADE` priority (`B19`), `destroy()` cleanup (`B7`), `MANA_DEVOUR` async guard (`B9`) |
| `tests/Entity.test.js` | 5 | `takeDamage` ordering, death before Thorns, full-block Thorns, recursion guard (`B5`) |
| `tests/EventBus.test.js` | 3 | `GAME_OVER` / `VICTORY_GAME` / `DEFEAT` keys, invalid event name rejection (`B2`) |
| `tests/EventData.test.js` | 2 | `events.json` `start_battle` validation against `ENEMIES`, `EventScene` 0 HP defeat (`B13`) |
| `tests/GridData.test.js` | 9 | Match-3/4/L-shape detection, gravity, refill, invalid swaps, `reshuffle`/`deadlockPurge` bounds (`B6`), `destroy()` timer guard (`B9`) |
| `tests/ListenerCleanup.test.js` | 4 | View EventBus/input cleanup and duplicate `GRID_GRAVITY` removal (`B8`) |
| `tests/RelicSystem.test.js` | 6 | `spiked_shield` via `ENTITY_DAMAGED` + `hadBlock` (`B11`, `B5+B11`), `destroy()` |
| `tests/RestScene.test.js` | 3 | Double-click / multi-heal / multi-navigation guards (`B14`) |
| `tests/RewardScene.test.js` | 4 | `tier: 0` preservation, two-stage `RELIC` -> `MASTERY` flow, `GOLD` fallback (`B4`) |
| `tests/RunManager.test.js` | 8 (1 skipped) | 12-tier map generation, connectivity, Rest/Boss placement, shop spacing/limits, Act 2 enemy pool (`B12`) |
| `tests/SkillSystem.test.js` | 4 | `FIREBALL`, `SHIELD_SLAM`, unknown skill rejection, `OUTBREAK` `destroy()` guard (`B9`) |

---

## 3. Skipped & Todo Tests

- **Skipped (`1`):** `tests/RunManager.test.js` (`line 104`) — `it.skip('should ensure every Start Node can reach at least one Treasure')`. Skipped because `RunManager._ensureFairness()` does not currently guarantee a Treasure node on every starting path (fails randomly depending on map generation).
- **Todo (`0`):** None (`0` `.todo` tests exist in `tests/`).

---

## 4. What Is NOT Covered Automatically

- **Phaser scenes & visual rendering:** `BootScene`, `HeroSelectScene`, `MapScene`, `BattleScene`, `ShopScene`, and `TreasureScene` have no automated tests; `RestScene`, `RewardScene`, `EventScene`, `CombatAnimations`, and view cleanup tests run with mocked Phaser objects.
- **Audio & `localStorage` persistence:** `AudioManager`, `SettingsManager`, and `CombatLogView` persistence (`localStorage` is undefined in the Node Vitest environment, producing expected `SettingsManager` warnings on stderr).
- **Detailed gameplay matrix:** Individual `MasteryManager` trait effects (`25` traits), `RewardService` rarity rolls, `CombatManager.resolveMatchGroup()` per gem type, `checkToxinOverdose()`, `Crystal Burrower` 4-turn pattern, and most Relics (`crimson_hourglass`, `phoenix_feather`, `regeneration_stone`, `tortoise_shell`, `cracked_shield`, `healing_herb`, `vampire_ring`, `golden_idol`, `travelers_backpack`, `phantom_gloves`).
- **Debug tools:** `DebugView` and `DebugTools` (`window.cheats`).

---

## 5. Manual Browser Smoke Pass

Run before merging gameplay or UI changes (`AGENTS.md`):

1. Start local server: `python -m http.server 8765` and open `http://localhost:8765` with DevTools Console open.
2. **Console check:** Confirm zero uncaught errors on boot (`BootScene` -> `HeroSelectScene`). Note any missing texture warnings (e.g. `ability_1` in Guide if opened).
3. **Hero & Map:** Select each hero (`warrior`, `huntress`, `plague_doctor`), verify starting HP/Relic/Skill in TopBar and BattleScene, and verify the 12-tier map renders with glowing `AVAILABLE` nodes at Tier 0.
4. **Match-3 & Combat:** Perform valid and invalid swaps, trigger cascades, cast a Skill (`SHIELD_SLAM`, `AIMED_SHOT`, `EXTRACTION` / `OUTBREAK`), end turn, and confirm enemy intents execute and animations do not stall.
5. **Overlays:** Toggle TopBar Mastery Deck (`📖`), Guide (`?`), Settings (`⚙️` — volume, Auto End Turn, Combat Log), and Debug Console (`` ` `` / `Shift+D`).
6. **Non-combat nodes:** Visit `EventScene` (verify options, gamble, and battle transition), `ShopScene` (buy Potion/Relic, verify Gold and inventory limit), `TreasureScene`, `RestScene` (verify single heal), and Elite/Boss `RewardScene` (verify `RELIC` stage followed by `MASTERY` stage).
7. **Act transition & end states:** Use normal play or `DebugView` (`Jump to Next Act`, `Win Combat`) to verify Act 1 Boss -> Act 2 (`The Cursed Forest` enemies `spider`/`wolf`/`ent`/`corrupted_treant`), Act 2 Victory screen, and 0 HP Defeat -> `HeroSelectScene` clean reset (no stale listeners or duplicate turn banners on next run).

---

## 6. What Cannot Be Verified Automatically (in Current Setup)

- Visual layout, sprite scaling, z-order/depth, text overlap, and RichText inline icon alignment (`1920x1080` `Phaser.Scale.FIT` canvas)
- Real pointer/drag responsiveness, tween timing, and animation queue smoothness under user double-clicks
- Browser audio autoplay unlock and BGM playback (`AudioManager`)
- Real `localStorage` persistence across browser reloads
- End-to-end game feel, pacing, and balance across full runs
