# Rogue-Match — Glossary

Terms as implemented in the codebase (`src/`).

| Term | Meaning in Rogue-Match | Source |
| :--- | :--- | :--- |
| **Act** | A 12-tier chapter of a run with its own enemy pool, boss, and background (`act_1_dungeon`: *The Dark Dungeon*, `act_2_forest`: *The Cursed Forest*). | `src/data/acts.js`, `src/core/RunManager.js` |
| **Barricade** | Player buff (`STATUS_TYPES.BARRICADE`, max `1` stack) granted by Match-5 Shield Mastery `shield_epic_barricade`. Retains **100%** of Block at player turn start (prioritized over `enduring_guard`), then consumed. | `src/combat/CombatManager.js`, `src/logic/MasteryManager.js` |
| **Bleed** | Debuff (`STATUS_TYPES.BLEED`) dealing damage equal to stack count at entity turn start (`onTurnStart`), decaying by `1` at turn end (`onTurnEnd`). | `src/combat/StatusEffectManager.js` |
| **Block** | Temporary armor (`Entity.block`) that absorbs non-piercing incoming damage before HP. Normally resets to `0` at start of turn unless modified by `BARRICADE` or `enduring_guard`. | `src/combat/entities/Entity.js`, `src/combat/CombatManager.js` |
| **Cascade** | Automatic chain reaction when gravity refills empty grid cells and creates new Match-3+ groups without spending an extra Move. | `src/logic/GridData.js` |
| **Critical** | Player buff (`STATUS_TYPES.CRITICAL`, max `2` stacks). On the next Sword match: `1` stack gives `50%` chance for `1.5x` damage; `2+` stacks guarantee `1.5x` damage. Consumed on Sword match. | `src/combat/CombatManager.js`, `src/combat/StatusEffectManager.js` |
| **Deadlock / Purge** | State where no valid Match-3 swap exists on the grid (`hasPossibleMoves() === false`). Triggers `reshuffle()`; if blocked by Locks/Trash, `deadlockPurge()` clears/unlocks tiles and refills safely. | `src/logic/GridData.js` |
| **Focus** | Player buff (`STATUS_TYPES.FOCUS`, max `2` stacks). Reduces the Mana cost of the next Skill (`1` stack = `50%` cost, `2+` stacks = `0` cost). Consumed when casting a Skill with cost > `0`. | `src/combat/skills/SkillSystem.js`, `src/combat/StatusEffectManager.js` |
| **Gem** | One of 6 playable tile types on the 8x8 grid (`SWORD`, `SHIELD`, `POTION`, `MANA`, `COIN`, `BOW`), plus `EMPTY` and `TRASH` state. | `src/core/Constants.js`, `src/logic/GridDetails.js` |
| **Greed Curse** | Visual marker status (`STATUS_TYPES.GREED_CURSE`) applied on turn start when holding `greed_pact`. `greed_pact` deals `5` damage at `TURN_END` if no Coin match occurred that turn. | `src/data/relics.js`, `src/combat/StatusEffectManager.js` |
| **Hero** | Playable character (`warrior`, `huntress`, `plague_doctor`) defining starting `maxHP`, `gold`, `skills`, and `startingRelics`. | `src/data/heroes.js` |
| **Intent** | Enemy's telegraphed next action (`ATTACK`, `DEFEND`, `BUFF`, `DEBUFF`), chosen from `moveset` weights (or scripted/forced loop) and shown above the enemy sprite. | `src/data/enemies.js`, `src/combat/CombatManager.js` |
| **Invulnerable** | Buff (`STATUS_TYPES.INVULNERABLE`) that completely negates the next incoming hit (`takeDamage` returns `0` and removes `1` stack). Granted by `shield_epic_fortress`. | `src/combat/entities/Entity.js`, `src/logic/MasteryManager.js` |
| **Lock** | Board hazard (`GridItem.isLocked`). Locked gems cannot be swapped directly, but can still be matched and cleared by matching 3+ of the same type. | `src/logic/GridData.js`, `src/logic/GridDetails.js` |
| **Mana** | Per-battle resource (`Player.mana`, resets to `0` at start of each battle) gained from Mana gems/potions and spent to cast Hero Skills. | `src/combat/CombatManager.js`, `src/combat/entities/Player.js` |
| **Mastery (Match Mastery)** | Run-persistent passive or Match-3/4/5 trait (`MasteryManager`, `runManager.matchMasteries`) drafted in `RewardScene` that augments a specific gem type. | `src/logic/MasteryManager.js`, `src/logic/RewardService.js` |
| **Move** | Player swap budget per turn (`GAME_SETTINGS.MAX_MOVES = 3` base; `4` with `crimson_hourglass`). Invalid swaps revert and refund the move unless `phantom_gloves` is owned. | `src/combat/CombatManager.js`, `src/logic/GridData.js` |
| **Node** | A room on the 12-tier act map (`BATTLE`, `ELITE`, `BOSS`, `EVENT`, `SHOP`, `TREASURE`, `REST`) with status `AVAILABLE`, `LOCKED`, or `COMPLETED`. | `src/core/RunManager.js`, `src/scenes/MapScene.js` |
| **Overdose** | Mechanic tied to `corrupted_flask`: at `12+` Toxin stacks on the enemy (checked after Potion matches and at `endTurn`), deals `25` piercing damage and subtracts `12` Toxin stacks. | `src/combat/CombatManager.js`, `src/data/relics.js` |
| **Piercing Damage** | Damage (`options.isPiercing = true`) that bypasses `Block` mitigation (`BOW` gems, `AIMED_SHOT`, Overdose, `Mana Devour` self-damage). | `src/combat/entities/Entity.js` |
| **Potion (Consumable)** | Up to `3` run-inventory items (`runManager.player.potions`: `potion_heal`, `potion_mana`, `potion_strength`) displayed in `TopBar`, distinct from `POTION` grid gems. | `src/core/RunManager.js`, `src/scenes/ShopScene.js` |
| **Regen** | Buff (`STATUS_TYPES.REGEN`) healing HP equal to stacks at entity turn start, decaying by `1` at turn end. | `src/combat/StatusEffectManager.js` |
| **Relic** | Run-wide passive item (`src/data/relics.js`) reacting via `RelicSystem` hooks (`onTurnStart`, `onMatch`, `onDefend`, `onSwap`, `onTurnEnd`, `onVictory`, `onEquip`). | `src/data/relics.js`, `src/combat/RelicSystem.js` |
| **Run** | A single playthrough from `HeroSelectScene` through Act 1 and Act 2 until defeat or victory (`RunManager`). | `src/core/RunManager.js` |
| **Skill** | Active mana-cost ability (`FIREBALL`, `HEAL`, `SHIELD_SLAM`, `AIMED_SHOT`, `EXTRACTION`, `OUTBREAK`) usable during the player's turn even at `0` Moves. | `src/combat/skills/SkillSystem.js`, `src/core/Constants.js` |
| **Strength** | On Player: consumed on the next Sword match to add `+1` damage per gem per stack (also decays by `1` on turn end). On Enemy: adds `strengthMagnitude` (default `5`, Boss `10`) to `ATTACK` intents while stacks > `0`. | `src/combat/CombatManager.js`, `src/combat/entities/Enemy.js` |
| **Thorns** | Buff (`STATUS_TYPES.THORNS`) reflecting damage equal to stacks back to the attacker on hit (if defender survives), even when the attack is fully blocked. Decays by `1` at turn start. | `src/combat/entities/Entity.js`, `src/combat/StatusEffectManager.js` |
| **Tier** | Horizontal column (`0`–`11`) on an act's 12-tier map. Tier `0` is always `BATTLE`, Tier `10` is `REST`, Tier `11` is `BOSS`. | `src/core/RunManager.js` |
| **Toxin** | Persistent debuff (`STATUS_TYPES.TOXIN`, `0` decay, max `999`) applied by Plague Doctor's `corrupted_flask`; consumed by `EXTRACTION` or detonated at `12+` stacks via Overdose. | `src/combat/StatusEffectManager.js`, `src/combat/CombatManager.js` |
| **Trash** | Board hazard (`GridItem.isTrash`, `type === 'TRASH'`). Useless tile that cannot form matches (`getAllMatches` skips it); cleared when adjacent to a match or purged on deadlock. | `src/logic/GridData.js`, `src/logic/GridDetails.js` |
| **Vulnerable** | Debuff (`STATUS_TYPES.VULNERABLE`) increasing incoming damage by `25%` (`GAME_SETTINGS.VULNERABLE_MULTIPLIER = 1.25`, `Math.ceil`), decaying by `1` at turn end. | `src/combat/entities/Entity.js`, `src/core/Constants.js` |
| **Weakness** | Debuff (`STATUS_TYPES.WEAKNESS`) reducing outgoing attack damage by `25%` (`Math.floor(actualDamage * 0.75)`), decaying by `1` at turn end. | `src/combat/entities/Entity.js`, `src/combat/StatusEffectManager.js` |
