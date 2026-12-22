# Rogue-Match — Technical Debt & Audit Status

Sprint 1 working tree based on dev at `a11a5aa`. Historical line numbers refer to the original audit.

> **Historical baseline:** The original pre-fix audit report is archived in `docs/AUDIT_PHASE1.md`. Statuses below reflect the **current** state of each finding after the 13 stabilization fixes (`1c832d7`–`624fe3e`).

---

## 1. Audit Findings `B1`–`B21`

| ID | Status | Commit | Summary & Evidence |
| :--- | :--- | :--- | :--- |
| `B1` | `OPEN` | — | `index.html:9` loads Phaser `3.80.1` exclusively from `cdnjs.cloudflare.com` with no local `phaser` package, SRI, fallback, or bundler (blocks offline / Steam packaging). |
| `B2` | `FIXED` | `1c832d7` | Defined missing `EVENTS.GAME_OVER` (`'game:over'`) and `EVENTS.VICTORY_GAME` (`'game:victory'`) in `src/core/Constants.js`, and added `_assertValidEventName` in `src/core/EventBus.js` (`tests/EventBus.test.js`). *(Note: `VICTORY_GAME` still has no subscriber; see Section 4.)* |
| `B2a` | `MITIGATED` | v0.3.75 | An undefined match group event left the board locked after clearing tiles on node 9-2. Event names are now frozen. Failed group notifications are logged and refill continues without replaying damage. The original cause of the missing name is unknown. |
| `B3` | `FIXED` | `715ee35` | `CombatManager.endTurn()` now aborts immediately if `checkToxinOverdose()` or `EVENTS.TURN_END` hooks (e.g. `greed_pact`) end combat or kill an entity (`src/combat/CombatManager.js`, `tests/CombatManager.test.js`). |
| `B4` | `FIXED` | `7646a11` | `RewardScene` now runs a two-stage draft (`RELIC` stage then `MASTERY` stage) for Elite/Boss rewards and preserves `tier: 0` instead of falling back to `1` (`src/scenes/BattleScene.js`, `src/scenes/RewardScene.js`, `tests/RewardScene.test.js`). |
| `B5` | `FIXED` | `bf7058e` | `Entity.takeDamage()` now subtracts HP, sets `isDead`, emits `ENTITY_DAMAGED`, and only invokes `statusManager.onHit()` (Thorns) if the entity survived (`src/combat/entities/Entity.js`, `tests/Entity.test.js`). |
| `B6` | `FIXED` | `6f267a0` | Bounded `GridData.reshuffle()` / `deadlockPurge()` recursion depth and added safe grid rebuild fallback (`src/logic/GridData.js`, `tests/GridData.test.js`). |
| `B7` | `FIXED` | `4e134af` | Merged duplicate `CombatManager.destroy()`, cancelled `turnTimer` / `autoturnTimer` / `autoTurnRetryTimer` / `enemyTurnPollTimer`, unsubscribed `GRID_REFILLED`, and guarded `window.combat` cleanup (`src/combat/CombatManager.js`, `tests/CombatManager.test.js`). |
| `B8` | `FIXED` | `5788abe` | Fixed EventBus/input listener leaks and duplicates across `GridView` (removed duplicate `GRID_GRAVITY` and unused pointer listener, added `unlockTimer` cleanup), `CombatView`, `CombatLogView`, `TopBar` (removed duplicate `createGuideOverlay()`), `BattleScene`, and `MapScene` (`tests/ListenerCleanup.test.js`). |
| `B9` | `FIXED` | `88697ab` | Added `isDestroyed` guards and duplicate-settlement guards on async continuations and `setTimeout` callbacks in `CombatManager`, `SkillSystem`, `GridData`, and `BattleScene` (`tests/CombatManager.test.js`, `tests/GridData.test.js`, `tests/SkillSystem.test.js`). |
| `B10` | `FIXED` | `da763eb` | Prevented Midas Touch target ID loss (`GridData.transmuteRandomGems`), added settlement/timeout guards (`MasteryManager`), and added null-scene / single-callback guards in `CombatAnimations` (`tests/CombatAnimations.test.js`). *See Section 2 for the two animation fixes.* |
| `B11` | `FIXED` | `854dfb9` | Rewired `spiked_shield` in `RelicSystem` from unemitted `ENEMY_ATTACK` to `ENTITY_DAMAGED` with pre-mitigation `hadBlock` flag (`src/combat/RelicSystem.js`, `src/combat/entities/Entity.js`, `src/data/relics.js`, `tests/RelicSystem.test.js`). |
| `B12` | `FIXED` | `5fc50a0` | Wired Act 2 enemy pool (`ACTS[1].enemies`) into `RunManager._assignEnemyToNode()` and reassigned `enemyId` when `_ensureFairness()` converts nodes to `BATTLE` (`src/core/RunManager.js`, `tests/RunManager.test.js`). |
| `B13` | `FIXED` | `5fc50a0` | Redirected invalid `'thief'` event battle ID in `src/data/events.json` to `'slime'` and added 0 HP defeat handling in `src/scenes/EventScene.js` (`tests/EventData.test.js`). |
| `B14` | `FIXED` | `624fe3e` | Added `hasActed` / `hasContinued` and `bg.disableInteractive()` double-click guards in `src/scenes/RestScene.js` (`tests/RestScene.test.js`). |
| `B15` | `PARTIAL` | Sprint 1 | Guide, skill costs, intent preview, Parry, potions and Flask aligned. Fireball remains unassigned and its sprite is not preloaded. |
| `B16` | `FIXED` | Sprint 1 | Unique status keys and a one-hit Invulnerability cap. |
| `B17` | `FIXED` | Sprint 1 | Reverting a swap undoes only Bleed from that swap, including at the cap and after refunds. |
| `B18` | `FIXED` | Sprint 1 | Extraction and Vampiric Blade use actual HP removed. |
| `B19` | `FIXED` | `ddcd847` | `CombatManager.startPlayerTurn()` now checks `STATUS_TYPES.BARRICADE` before `enduring_guard` (`src/combat/CombatManager.js`, `tests/CombatManager.test.js`). |
| `B20` | `OPEN` | — | `DebugView` (`` ` `` / `Shift+D`) and `window.cheats` are always initialized in `src/core/Game.js:46-49`; `DebugView` overwrites `window.onmousemove`/`window.onmouseup` (`lines 80-85`) and leaks `EventBus` listeners (`lines 133-138`); `window.cheats.unlockMap()` (`src/core/DebugTools.js:122-128`) calls non-existent `map.mapManager` / `map.createMapVisuals()`. |
| `B21` | `FIXED` | `255b6e7`, `e2ffb73` | Replaced failing legacy runner expectations by installing Vitest (`package.json`, `vitest.config.js`, `tests/setup.js`), updating outdated assertions, and converting `ActTransition` / `SkillSystem` scripts to Vitest. *(Legacy `tests/TestRunner.html` remains unremoved.)* |

---

## 2. Sprint 1 QA follow-ups

All four have regression coverage. Regeneration Stone ignores terminated encounters and dead players.
The reward scene ignores input for 400 ms after relic selection. Prismatic Resonance settles both
callbacks without a grid. Outbreak with no targets finishes immediately and pending transmutation
blocks another spell, swap or turn end. Run reset clears progression and inventory.
Two Focus stacks now grant one free cast.

## 3. Balance experiments

See [Sprint 1](SPRINT_1.md) and [decisions](DECISIONS.md). The map generator reads act length
but the layout, challenge window and recovery routine assume 12 tiers and at most four starts.
Changing these constraints requires revisiting generation, UI and tests.

## 4. Other Open Technical Debt (Medium & Low)

### Medium Priority (`OPEN`)
- **Combat Log `-6 block` sign & `CombatView` UI bugs (`OPEN`):** `Entity.addBlock(-6)` logs `Player gained -6 block.` during `SHIELD_SLAM` (`src/combat/entities/Entity.js:102-105`); `CombatView` looks up enemy config by display name (`line 675`), and overwrites `intent` text/enemy position on `UI_UPDATE`.
- **Combat timing and audio edge cases (`OPEN`)** — In `src/combat/CombatManager.js`, the `MANA_DEVOUR`
  async continuation runs after `enemy.statusManager.onTurnEnd()` and `phoenix_feather` returns early
  before checking enemy death on mutual kills. In `src/core/AudioManager.js`, `playBGM()` overwrites
  `this.currentKey` before checking if the same track is playing.
- **Unhandled `EVENTS.VICTORY_GAME` (`OPEN`):** `RunManager.handleActCompletion()` emits `EVENTS.VICTORY_GAME` (`src/core/RunManager.js:765`), which has no subscriber; victory UI relies on `MapScene.create()` checking `runManager.currentTier >= tiers.length` (`src/scenes/MapScene.js:63`).
- **Map-context potions incomplete (`OPEN`):** `MapScene.handlePotionUse()` (`src/scenes/MapScene.js:295`–`307`) only handles `potion_heal` and ignores `potion_mana` / `potion_strength`.
- **Scene interaction & lifecycle gaps (`OPEN`):**
  - Check Shop leave and buy interactions under rapid repeated input.
  - `TreasureScene` (`src/scenes/TreasureScene.js:76`–`80`) creates two overlapping icon text objects in `showReward()` (the first at scale `0` is never animated or destroyed).
  - Check event transitions if another scene interrupts the delayed result or encounter start.
- **Placeholder Act 2 enemy art & missing SFX (`OPEN`):** Act 2 enemies reuse Act 1 textures (`src/data/enemies.js:132, 144, 156, 169`); zero SFX assets exist (`AudioManager.playSFX()` has no callers).
- **Global mutable state & Phaser coupling (`OPEN`):** `CombatManager`, `GridData`, and `SkillSystem` read/write `window.grid` / `window.combat` and `RunManager` singleton; `CombatManager` couples directly to `scene.time.delayedCall`, `scene.gridView`, and `scene.combatView`.

*Additional low-level view/audio/persistence items (`GridView`, `CombatLogView`, `RelicSystem`, `RichTextHelper`, `CombatAnimations.animateGridShake` referencing `gridView.container` instead of `tokenContainer`) are archived in `docs/AUDIT_PHASE1.md`.*

### Low Priority (`OPEN`)
- **Duplicate keys and dead declarations (`OPEN`):**
  - `RelicSystem.js:60`–`63` defines `get currentMoves` / `set currentMoves` twice.
  - `Constants.js:196`–`206` defines unused `MATCH_MASTERY`.
  - `Enemy.js:19`–`62` retains unused fallback `generateIntent()` / `executeIntent()`.
- **Debug tooling leaks & broken cheat (`OPEN`):** `DebugView` (`src/view/DebugView.js:80`–`85`, `133`–`138`) overwrites `window.onmousemove` / `window.onmouseup` and never unsubscribes `EventBus` listeners; `window.cheats.unlockMap()` (`src/core/DebugTools.js:122`) references non-existent `map.mapManager`.
- **Legacy `tests/TestRunner.html` (`OPEN`):** Imports only 3 test files and mocks `window.EventBus` instead of the ES module `EventBus` (replaced by Vitest in `255b6e7` / `e2ffb73`).
- **Unused assets on disk (`OPEN`):** `assets/icons/anvil.png` and `assets/abilities/fireball.png` are not loaded in `BootScene.js`.
