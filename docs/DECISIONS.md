# Rogue-Match — Design & Project Decisions

Recorded from owner directives and verified against the codebase as of `2026-12-21`.

Per `AGENTS.md`, the human project owner is the final authority on game direction, core gameplay, art direction, scope, priorities, and major architectural changes.

---

## 1. Decided by Owner

| Decision | Outcome & Implementation Status | Evidence |
| :--- | :--- | :--- |
| **Elite / Boss victory rewards** | Give a Relic **in addition to** the Match Mastery draft (two-stage `RewardScene`: `RELIC` stage first, then `MASTERY` stage). **Implemented.** | `src/scenes/BattleScene.js`, `src/scenes/RewardScene.js` (`7646a11`), `tests/RewardScene.test.js` |
| **Thorns vs. full Block** | Thorns keep firing even when an incoming attack is fully absorbed by Block (`actualDamage === 0`), provided the defender survives. **Implemented.** | `src/combat/entities/Entity.js`, `src/combat/StatusEffectManager.js` (`bf7058e`), `tests/Entity.test.js` |
| **`thief` event encounter** | Redirected `'thief'` in `events.json` (`mysterious_stranger`) to `'slime'` for now; the `mysterious_stranger` event remains design-unfinished. **Implemented.** | `src/data/events.json` (`5fc50a0`), `tests/EventData.test.js` |
| **0 HP in an event** | Reaching 0 HP from an event outcome triggers a standard run defeat (`resetRun()` + return to `HeroSelectScene`). **Implemented.** | `src/scenes/EventScene.js` (`5fc50a0`), `tests/EventData.test.js` |

---

## 2. Open Decisions (Owner Input Required)

### 2.1 Core Progression & Game Direction (`OPEN`)
- **Question:** What should the primary run-building progression system be — **Gem Mastery** (`MasteryManager`), **runes** (empty `src/logic/runes/` directory), or a **skill-deck**?
- **Owner's stated direction:** Build variety in the spirit of *Hades*, with **Match-3 replacing cards** and **hero skills acting as the "hand"**.
- **Current state in code:** Only Gem Mastery (`src/logic/MasteryManager.js`, 25 traits) and fixed starting Hero Skills (`src/data/heroes.js`) are implemented; no rune system (`src/logic/runes/` is empty) and no skill acquisition/upgrade system exist yet.

### 2.2 Bow / Huntress Build Support (`OPEN`)
- **Question:** Should `BOW` gems remain global or become Huntress-exclusive, and how should Bow Match Mastery traits (`MATCH_MASTERY.BOW_RUPTURE`, `CombatManager.js` line `609` TODO) and Bow Match-4/5 bonuses work?
- **Current state in code:** `GridData.js` spawns `BOW` gems for all heroes; `MasteryManager.js` has `0` Bow traits; `TopBar.js` Guide claims unimplemented Vulnerable bonuses on Bow Match-4/5.

### 2.3 `potion_strength` and `corrupted_flask` Text vs. Code (`OPEN`)
- **`potion_strength`:** `ShopScene.js` (`line 77`) and `DebugTools.js` (`line 188`) describe `'+2 Str for Combat'`, whereas `CombatManager.js` (`line 378`) consumes all `STRENGTH` stacks on the first Sword match and `StatusEffectManager.js` (`line 114`) decays `STRENGTH` by `1` per turn end. Decide whether to rewrite the potion description/effect or introduce combat-persistent Strength.
- **`corrupted_flask`:** `src/data/relics.js` (`line 149`) describes `Match 3: +3 ☣️ / Match 4: +5 ☣️ / Match 5: +8 ☣️` and `reset ☣️ to 0`, whereas `CombatManager.js` (`lines 484`–`485`, `735`–`736`) awards `3` Toxin for Match 3, `5` Toxin for all `size >= 4`, and subtracts `12` (`stacks -= 12`, preserving overflow). Decide whether Match 5 should grant `+8` Toxin and reset vs. overflow, or update the text.

### 2.4 Target Platforms & Build Packaging (`OPEN`)
- **Question:** Which platforms will be targeted for the Steam release (Windows only, or Windows/macOS/Linux; web demo?), and what packaging stack (e.g., Vite + Electron/Tauri) should replace the CDN Phaser setup (`index.html`)?

### 2.5 Save & Persistence Scope (`OPEN`)
- **Question:** What persistence is required — mid-run save/resume across sessions, meta-progression unlocks (e.g. unlocking hero slot 4), run history/statistics, and Steam Cloud support?
- **Current state in code:** Only user settings (`SettingsManager.js`) and Combat Log window layout (`CombatLogView.js`) persist in `localStorage`.

### 2.6 Other Pending Design Questions (`OPEN`)
- **Map Treasure guarantee:** `tests/RunManager.test.js:104` is skipped because `RunManager._ensureFairness()` does not guarantee every start node can reach a Treasure.
- **Act lengths:** `src/data/acts.js` specifies `length: 10` for Act 1 and `12` for Act 2, while `RunManager.generateMap()` hardcodes `12` tiers for all acts.
- **`sword_rare_parry` trigger tier:** `MasteryManager.js` registers `TRIGGERS.MATCH_4` while its description says `Match-3`.

---

## 3. Owner-Observed Balance & Variability Problems

### Owner Observations (Playtest Feedback)
- Too little run-to-run variability
- Heroes feel too strong
- Runs are too easy
- Player power level rises too fast

### Design-Phase Analysis Findings (Code-Verified Status)

| Finding | Classification | Verification from Current Code & Data |
| :--- | :--- | :--- |
| **No per-tier enemy scaling** | `MEASURED` | Verified in `src/core/RunManager.js` (`_assignEnemyToNode`, lines `565`–`590`) and `src/combat/CombatManager.js` (`lines 45`–`56`): `Enemy` is created directly from static `ENEMIES[enemyId].maxHP` and `moveset` with zero scaling by `tier` or `currentActIndex`. |
| **Weak Act 2 enemy damage** | `MEASURED` | Verified in `src/data/enemies.js`: Act 2 regular enemies deal `8` (`spider`), `14` (`wolf`), and `10` (`ent`), compared to Act 1 `rat` (`10`), `skeleton` (`12` / `18`), and `orc` (`15`). |
| **Uncapped Mana & extra moves** | `MEASURED` | Verified in `src/combat/entities/Player.js` (`addMana` has no cap) and `src/combat/CombatManager.js` / `src/logic/MasteryManager.js` / `src/combat/skills/SkillSystem.js` (`currentMoves++` from `quiver_of_plenty`, `sword_rare_blade_waltz`, and `OUTBREAK` has no cap). |
| **Stacking Match-3/4/5 triggers** | `MEASURED` | Verified in `src/combat/CombatManager.js` (`resolveMatchGroup`, lines `393`–`619`): `if (size >= 3)`, `if (size >= 4)`, and `if (size >= 5)` are separate non-exclusive `if` blocks, so a Match-5 fires `PASSIVE` + `MATCH_3` + `MATCH_4` + `MATCH_5` traits cumulatively. |
| **Win-rate / power-curve impact** | `ESTIMATED` | No automated run simulator or balance telemetry exists in the repository; the quantitative pacing calculations derived from code/data in `docs/DESIGN_ANALYSIS_ROUND1.md` are marked `[ESTIMATED]` (alongside what cannot be determined without live simulation). |
