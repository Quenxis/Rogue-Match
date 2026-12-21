# Rogue-Match — Technical Debt & Audit Status

Verified against `dev` (`6527ecf`+ docs base, `624fe3e` code base), `docs/AUDIT_PHASE1.md`, `git log`, and current source files on `2026-12-21`.

> **Historical baseline:** The original pre-fix audit report is archived in `docs/AUDIT_PHASE1.md`. Statuses below reflect the **current** state of each finding after the 13 stabilization fixes (`1c832d7`–`624fe3e`).

---

## 1. Audit Findings `B1`–`B21`

| ID | Status | Commit | Summary & Evidence |
| :--- | :--- | :--- | :--- |
| `B1` | `OPEN` | — | `index.html:9` loads Phaser `3.80.1` exclusively from `cdnjs.cloudflare.com` with no local `phaser` package, SRI, fallback, or bundler (blocks offline / Steam packaging). |
| `B2` | `FIXED` | `1c832d7` | Defined missing `EVENTS.GAME_OVER` (`'game:over'`) and `EVENTS.VICTORY_GAME` (`'game:victory'`) in `src/core/Constants.js`, and added `_assertValidEventName` in `src/core/EventBus.js` (`tests/EventBus.test.js`). *(Note: `VICTORY_GAME` still has no subscriber; see Section 4.)* |
| `B3` | `FIXED` | `715ee35` | `CombatManager.endTurn()` now aborts immediately if `checkToxinOverdose()` or `EVENTS.TURN_END` hooks (e.g. `greed_pact`) end combat or kill an entity (`src/combat/CombatManager.js`, `tests/CombatManager.test.js`). |
| `B4` | `FIXED` | `7646a11` | `RewardScene` now runs a two-stage draft (`RELIC` stage then `MASTERY` stage) for Elite/Boss rewards and preserves `tier: 0` instead of falling back to `1` (`src/scenes/BattleScene.js`, `src/scenes/RewardScene.js`, `tests/RewardScene.test.js`). *See Section 2 for open RELIC->MASTERY double-click follow-up.* |
| `B5` | `FIXED` | `bf7058e` | `Entity.takeDamage()` now subtracts HP, sets `isDead`, emits `ENTITY_DAMAGED`, and only invokes `statusManager.onHit()` (Thorns) if the entity survived (`src/combat/entities/Entity.js`, `tests/Entity.test.js`). |
| `B6` | `FIXED` | `6f267a0` | Bounded `GridData.reshuffle()` / `deadlockPurge()` recursion depth and added safe grid rebuild fallback (`src/logic/GridData.js`, `tests/GridData.test.js`). |
| `B7` | `FIXED` | `4e134af` | Merged duplicate `CombatManager.destroy()`, cancelled `turnTimer` / `autoturnTimer` / `autoTurnRetryTimer` / `enemyTurnPollTimer`, unsubscribed `GRID_REFILLED`, and guarded `window.combat` cleanup (`src/combat/CombatManager.js`, `tests/CombatManager.test.js`). |
| `B8` | `FIXED` | `5788abe` | Fixed EventBus/input listener leaks and duplicates across `GridView` (removed duplicate `GRID_GRAVITY` and unused pointer listener, added `unlockTimer` cleanup), `CombatView`, `CombatLogView`, `TopBar` (removed duplicate `createGuideOverlay()`), `BattleScene`, and `MapScene` (`tests/ListenerCleanup.test.js`). |
| `B9` | `FIXED` | `88697ab` | Added `isDestroyed` guards and duplicate-settlement guards on async continuations and `setTimeout` callbacks in `CombatManager`, `SkillSystem`, `GridData`, and `BattleScene` (`tests/CombatManager.test.js`, `tests/GridData.test.js`, `tests/SkillSystem.test.js`). |
| `B10` | `FIXED` | `da763eb` | Prevented Midas Touch target ID loss (`GridData.transmuteRandomGems`), added settlement/timeout guards (`MasteryManager`), and added null-scene / single-callback guards in `CombatAnimations` (`tests/CombatAnimations.test.js`). *See Section 2 for two open animation follow-ups.* |
| `B11` | `FIXED` | `854dfb9` | Rewired `spiked_shield` in `RelicSystem` from unemitted `ENEMY_ATTACK` to `ENTITY_DAMAGED` with pre-mitigation `hadBlock` flag (`src/combat/RelicSystem.js`, `src/combat/entities/Entity.js`, `src/data/relics.js`, `tests/RelicSystem.test.js`). |
| `B12` | `FIXED` | `5fc50a0` | Wired Act 2 enemy pool (`ACTS[1].enemies`) into `RunManager._assignEnemyToNode()` and reassigned `enemyId` when `_ensureFairness()` converts nodes to `BATTLE` (`src/core/RunManager.js`, `tests/RunManager.test.js`). |
| `B13` | `FIXED` | `5fc50a0` | Redirected invalid `'thief'` event battle ID in `src/data/events.json` to `'slime'` and added 0 HP defeat handling in `src/scenes/EventScene.js` (`tests/EventData.test.js`). |
| `B14` | `FIXED` | `624fe3e` | Added `hasActed` / `hasContinued` and `bg.disableInteractive()` double-click guards in `src/scenes/RestScene.js` (`tests/RestScene.test.js`). |
| `B15` | `OPEN` | (`5fc50a0` partial) | UI/text vs. code mismatches: Guide Page 1 outdated and `ability_1` unloaded (`TopBar.js`, `BootScene.js`); `potion_strength` & `corrupted_flask` mismatches (`NEEDS DESIGN DECISION`); `sword_rare_parry` `Match-3` vs `MATCH_4` (`MasteryManager.js:82-92`); `AIMED_SHOT` badge `< 9` vs `<= 9` (`CombatView.js:1259`, `SkillSystem.js:189`); `SHIELD_SLAM` `"Spend your block"` vs `-6` Block (`Constants.js:114`, `SkillSystem.js:77-78`); enemy attack tooltip double-counts Strength (`CombatManager.js:1012-1019,1070-1078` + `CombatView.js:847-848`); `BuffStrength(4)` says `"3 Turns"` (`enemies.js:12-13,178`); `Enemy.getStrength()` ignores `value` (`Enemy.js:10-17`). *(Only `'thief'` in `events.json` was fixed in `5fc50a0`.)* |
| `B16` | `OPEN` | — | Duplicate status keys `WEAKNESS` and `INVULNERABLE` in `src/core/Constants.js:184-192` and `src/combat/StatusEffectManager.js:17,22` (`INVULNERABLE` `max: 1` is silently overwritten by `max: 99`). |
| `B17` | `OPEN` | — | `crimson_hourglass` (`src/data/relics.js:76-106`): an invalid swap on the 4th move (or after move refunds via `quiver_of_plenty`/`blade_waltz`) can remove `6` `BLEED` even if application hit the cap or was triggered earlier. |
| `B18` | `OPEN` | — | `EXTRACTION` (`src/combat/skills/SkillSystem.js:100-104`) heals `200%` of pre-mitigation `dmg` instead of the actual damage returned by `enemy.takeDamage(...)`. |
| `B19` | `FIXED` | `ddcd847` | `CombatManager.startPlayerTurn()` now checks `STATUS_TYPES.BARRICADE` before `enduring_guard` (`src/combat/CombatManager.js`, `tests/CombatManager.test.js`). |
| `B20` | `OPEN` | — | `DebugView` (`` ` `` / `Shift+D`) and `window.cheats` are always initialized in `src/core/Game.js:46-49`; `DebugView` overwrites `window.onmousemove`/`window.onmouseup` (`lines 80-85`) and leaks `EventBus` listeners (`lines 133-138`); `window.cheats.unlockMap()` (`src/core/DebugTools.js:122-128`) calls non-existent `map.mapManager` / `map.createMapVisuals()`. |
| `B21` | `FIXED` | `255b6e7`, `e2ffb73` | Replaced failing legacy runner expectations by installing Vitest (`package.json`, `vitest.config.js`, `tests/setup.js`), updating outdated assertions, and converting `ActTransition` / `SkillSystem` scripts to Vitest. *(Legacy `tests/TestRunner.html` remains unremoved.)* |

---

## 2. Open QA Follow-Ups (High / Medium Priority)

All four items below were directly confirmed in the codebase as `OPEN`:

1. **`regeneration_stone` missing destroy/dead guard (`OPEN`)**
   - **Location:** `src/data/relics.js` (`hooks.onTurnStart`, lines `225`–`244`)
   - **Issue:** Schedules a `500ms` delayed callback via `combat.manager.scene.time.delayedCall` (or `setTimeout` fallback) that calls `combat.player.heal(2)`, `combat.emitEvent(...)`, and `combat.emitState()`. It does not check `combat.manager.isDestroyed` or `combat.player.isDead` (and in `CombatManager.destroy()`, `this.player` and `this.scene` are set to `null`), risking post-combat crashes or phantom heals if combat ends within 500 ms.
2. **`RewardScene` double-click from `RELIC` to `MASTERY` stage (`OPEN`)**
   - **Location:** `src/scenes/RewardScene.js` (`handleChoice`, lines `130`–`150`; `renderCurrentStage`, lines `70`–`73`)
   - **Issue:** When selecting a choice in `stage === 'RELIC'`, `handleChoice()` sets `this.hasChosen = true`, updates `this.stage = 'MASTERY'`, and synchronously calls `this.renderCurrentStage()`, which immediately resets `this.hasChosen = false` on line `72` and spawns new cards at the same screen positions before input settles.
3. **`animatePrismaticResonance` missing `data.onComplete` in missing-grid branch (`OPEN`)**
   - **Location:** `src/view/CombatAnimations.js` (`lines 824`–`827`)
   - **Issue:** When `this.scene.gridView` or `window.grid` is missing, the `else` branch invokes `if (onComplete) onComplete();` and returns without calling `if (data && data.onComplete) data.onComplete();`. This leaves `CombatManager`'s `MANA_CONVERT` promise stalled until its `3000ms` safety `setTimeout` fires.
4. **`animateOutbreak` with empty `targets` (`OPEN`)**
   - **Location:** `src/view/CombatAnimations.js` (`lines 586`, `626`–`629`)
   - **Issue:** `const count = (targets && targets.length > 0) ? targets.length : 3;` defaults to `3` when `targets` is empty `[]`, spawning 3 potion projectiles aimed at the center of the screen instead of completing immediately like `animateMidasTouch` and `animatePrismaticResonance`.

---

## 3. Items Needing Design Decisions (`NEEDS DESIGN DECISION`)

See `docs/DECISIONS.md` for full context on each item.

- **Progression identity (`NEEDS DESIGN DECISION`):** Gem Mastery (`MasteryManager`) vs. runes (`src/logic/runes/` empty directory) vs. skill-deck drafting.
- **Bow / Huntress build support (`NEEDS DESIGN DECISION`):** `BOW` gems spawn for all heroes (`GridData.js`), `MasteryManager.js` has 0 Bow traits (`CombatManager.js` line `609` TODO), and `TopBar.js` Guide (`line 466`) documents unimplemented Match-4/5 Vulnerable bonuses on Bow.
- **`potion_strength` text vs. code (`NEEDS DESIGN DECISION`):** `ShopScene.js` (`line 77`) and `DebugTools.js` (`line 188`) describe `+2 Str for Combat`, but `CombatManager.js` (`line 378`) consumes all `STRENGTH` stacks on the first Sword match and `StatusEffectManager.js` (`line 114`) decays `STRENGTH` by 1 per turn.
- **`corrupted_flask` text vs. code (`NEEDS DESIGN DECISION`):** `src/data/relics.js` (`line 149`) states `Match 5: +8 ☣️` and `reset ☣️ to 0`, while `CombatManager.js` (`lines 484`–`485`, `735`–`736`) awards `5` Toxin for `size >= 4` and subtracts `12` (`stacks -= 12`, preserving overflow).
- **Stacking Match-3/4/5 triggers (`NEEDS DESIGN DECISION`):** `CombatManager.resolveMatchGroup()` executes `PASSIVE`, `MATCH_3`, `MATCH_4`, and `MATCH_5` cumulatively on a Match-5.
- **Power curve & Act 2 scaling (`NEEDS DESIGN DECISION`):** No per-tier enemy scaling exists; Act 2 regular enemies deal lower damage than Act 1 `orc` / `skeleton`; Mana and extra moves (`currentMoves`) are uncapped.
- **Map Treasure reachability (`NEEDS DESIGN DECISION`):** `tests/RunManager.test.js:104` (`should ensure every Start Node can reach at least one Treasure`) is `it.skip` pending a map-balance decision.
- **Save scope & target platforms (`NEEDS DESIGN DECISION`):** No mid-run save/resume or meta-progression exists; target desktop/web distribution and Steamworks integration are undecided.

---

## 4. Other Open Technical Debt (Medium & Low)

### Medium Priority (`OPEN`)
- **Combat Log `-6 block` sign & `CombatView` UI bugs (`OPEN`):** `Entity.addBlock(-6)` logs `Player gained -6 block.` during `SHIELD_SLAM` (`src/combat/entities/Entity.js:102-105`); `CombatView` stops `btn.pulseTween` immediately after creating it (`src/view/CombatView.js:1054-1069`), looks up enemy config by display name (`line 675`), and overwrites `intent` text/enemy position on `UI_UPDATE`.
- **Combat timing & AI edge cases (`OPEN`):** `MANA_DEVOUR` async continuation runs after `enemy.statusManager.onTurnEnd()` (`src/combat/CombatManager.js:712,849-918`); `corrupted_treant` uses weighted random selection instead of a 4-turn pattern (`src/combat/CombatManager.js:1034-1063`); `phoenix_feather` returns early before checking enemy death on mutual kills (`src/combat/CombatManager.js:1110`); `AudioManager.playBGM()` overwrites `this.currentKey` before checking if the same track is playing (`src/core/AudioManager.js:34,47`); `RunManager.resetRun()` does not clear relics, potions, gold, or masteries (`src/core/RunManager.js:44-49`).
- **Unhandled `EVENTS.VICTORY_GAME` & hardcoded act length (`OPEN`):** `RunManager.handleActCompletion()` emits `EVENTS.VICTORY_GAME` (`src/core/RunManager.js:765`), which has no subscriber; victory UI relies on `MapScene.create()` checking `runManager.currentTier >= tiers.length` (`src/scenes/MapScene.js:63`). Meanwhile, `ACTS[0].length` (`10`) in `src/data/acts.js` is ignored by `RunManager.generateMap()` (`tierCount = 12`).
- **Map-context potions incomplete (`OPEN`):** `MapScene.handlePotionUse()` (`src/scenes/MapScene.js:295`–`307`) only handles `potion_heal` (hardcoding `20` instead of `POTION_DATA.HEAL.value`, even at full HP) and ignores `potion_mana` / `potion_strength`.
- **Scene interaction & lifecycle gaps (`OPEN`):**
  - `ShopScene` (`src/scenes/ShopScene.js`) lacks double-click guards on `Leave Shop` and `buyItem`, has no `shutdown` cleanup, and creates an orphaned unparented `circle` on the scene at `line 116` before creating the container-attached `circle` at `line 118` (also `line 92` comment says `Y = 600` while `line 95` renders at `550`).
  - `CombatAnimations.animateOutbreak()` (`src/view/CombatAnimations.js:600`) reads `data.onComplete` without null-checking `data` first in the missing-grid branch.
  - `TreasureScene` (`src/scenes/TreasureScene.js:76`–`80`) creates two overlapping icon text objects in `showReward()` (the first at scale `0` is never animated or destroyed).
  - `EventScene` (`src/scenes/EventScene.js:162`, `179`) schedules `1000ms` `delayedCall` callbacks without checking if the scene is still active.
- **Dead `MasteryManager.getTraitsForGem()` & `sword_rare_parry` mismatch (`OPEN`):** `MasteryManager.getTraitsForGem()` (`src/logic/MasteryManager.js:385`–`413`) calls CommonJS `require('../core/RunManager.js')` in an ES module and returns `[]`. Trait `sword_rare_parry` (`lines 82`–`92`) uses `TRIGGERS.MATCH_4` while its description says `Match-3`.
- **Outdated Guide & missing `ability_1` load (`OPEN`):** `TopBar` Guide (`src/view/TopBar.js:460`–`467`) shows removed Match-4/5 tier bonuses; `BootScene.js` omits loading `'ability_1'` (`assets/abilities/fireball.png`) referenced in `Constants.js:94` and `TopBar.js:509`.
- **Placeholder Act 2 enemy art & missing SFX (`OPEN`):** Act 2 enemies reuse Act 1 textures (`src/data/enemies.js:132, 144, 156, 169`); zero SFX assets exist (`AudioManager.playSFX()` has no callers).
- **Global mutable state & Phaser coupling (`OPEN`):** `CombatManager`, `GridData`, and `SkillSystem` read/write `window.grid` / `window.combat` and `RunManager` singleton; `CombatManager` couples directly to `scene.time.delayedCall`, `scene.gridView`, and `scene.combatView`.

*Additional low-level view/audio/persistence items (`GridView`, `CombatLogView`, `RelicSystem`, `RichTextHelper`, `CombatAnimations.animateGridShake` referencing `gridView.container` instead of `tokenContainer`) are archived in `docs/AUDIT_PHASE1.md`.*

### Low Priority (`OPEN`)
- **Duplicate keys and dead declarations (`OPEN`):**
  - `STATUS_TYPES` in `src/core/Constants.js:184`–`192` declares `WEAKNESS` twice and `INVULNERABLE` twice; `StatusEffectManager.js:17, 22` declares `CONFIG[STATUS_TYPES.INVULNERABLE]` twice (`max: 1` is overwritten by `max: 99`).
  - `CombatManager.js` has duplicate `this.player.gold = savedPlayer.gold;` (`lines 38`–`39`), duplicate `this.onEntityDied` binding (`lines 73`–`75`), redundant nested `if (size >= 5)` inside `if (size >= 5)` (`lines 410, 421`), and `return; return;` (`lines 1132`–`1133`).
  - `RelicSystem.js:60`–`63` defines `get currentMoves` / `set currentMoves` twice.
  - `Constants.js:196`–`206` defines unused `MATCH_MASTERY`.
  - `Enemy.js:19`–`62` retains unused fallback `generateIntent()` / `executeIntent()`.
- **Debug tooling leaks & broken cheat (`OPEN`):** `DebugView` (`src/view/DebugView.js:80`–`85`, `133`–`138`) overwrites `window.onmousemove` / `window.onmouseup` and never unsubscribes `EventBus` listeners; `window.cheats.unlockMap()` (`src/core/DebugTools.js:122`) references non-existent `map.mapManager`.
- **Legacy `tests/TestRunner.html` (`OPEN`):** Imports only 3 test files and mocks `window.EventBus` instead of the ES module `EventBus` (replaced by Vitest in `255b6e7` / `e2ffb73`).
- **Unused assets on disk (`OPEN`):** `assets/icons/anvil.png` and `assets/abilities/fireball.png` are not loaded in `BootScene.js`.
