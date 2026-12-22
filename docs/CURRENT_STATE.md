# Rogue-Match — Current State

Playtest working tree based on dev at `a11a5aa`. See [Sprint 1](SPRINT_1.md) for initial tuning
and [Sprint 2](SPRINT_2.md) for Masteries and draft sampling.

## Summary Snapshot

- **Playtest version** comes from [the generated stamp](../src/core/Version.js). The package remains at 0.3.57.
- **Tech Stack:** Phaser `3.80.1` (CDN in `index.html`), vanilla ES6 modules (`src/`), CSS3 (`style.css`), Vitest `^5.1.2` (`tests/`)
- **Playability:** Both acts run in a browser with a Guide (`?`), build book (📖) and debug console (`Shift+D`).

## Automated tests

The suite contains 278 tests across 27 files, including checkpoints, combat records and match previews.
[Testing strategy](TESTING_STRATEGY.md) lists the covered cases and remaining gaps.

## What Works Today

### Core Loop & Scenes (`src/scenes/`)
All 10 scenes registered in `src/core/Game.js` are wired and navigable:
- `BootScene` (`src/scenes/BootScene.js`) — preloads `src/data/events.json`, entity/item/icon/ability/background images, and `assets/audio/bgm_main.mp3`, initializes `audioManager`, starts `HeroSelectScene`.
- `HeroSelectScene` offers Warrior, Huntress and Plague Doctor. Hover Guardian or Berserker to compare.
  Clicking the Warrior portrait starts Guardian. Old Warrior checkpoints and reports default to Guardian.
  The selected style is recorded in the map checkpoint, build book and Run stats.
- `MapScene` (`src/scenes/MapScene.js`) — renders the 12-tier procedural DAG (`RunManager`), enforces tier progression, handles map-context `potion_heal` use, and displays `'Victory'` when `runManager.currentTier >= tiers.length`.
- `BattleScene` routes ordinary wins to rewards, final victory to the map ending and defeat to hero selection.
- Select a gem and hover over its neighbor for a first-wave preview. A private instance of the combat
  logic resolves connected groups on copied stats. The panel shows net changes after caps and Block,
  active sources and technique changes. Chance-based crits use the non-crit outcome with a warning.
  Random conversions, cascades, end-of-turn effects and victory rewards are outside this preview.
- `RewardScene` grants base gold and offers Masteries, supplies or relics following the [pacing rules](DECISIONS.md).
  Cards compare resource totals, highlight selected relic interactions and identify displaced Mastery tiers.
  At full HP, the Mastery draft replaces bandages with the normal gold option. Healing is capped at missing HP.
- The book lists ranked Masteries and equipped relics. Gem filters show eligible effects for matches of
  3, 4 and 5+ using the combat tier selector. Conditional effects still need their triggers.
  Turn-based relics are in All relics. Opening the book leaves the current draft unchanged.
- `RestScene` offers one choice before each boss. Restore up to 30% max HP or train one owned Mastery
  by one rank, up to III. The book and combat both use the trained rank.
- `ShopScene` (`src/scenes/ShopScene.js`) — offers up to 3 non-starting, unowned Relics (`100` Gold each) and 3 Potions (`30` / `40` / `50` Gold).
  One restock costs 25 Gold and replaces only unsold relics, subject to availability. Confirm a sale
  to receive half the potion price. Both prices are playtest values.
- `TreasureScene` opens a themed chest. Claim one random unowned general relic on the reward screen.
  An empty pool gives 50 Gold. No base battle gold or Mastery draft is added.
- `VaultScene` replaces at most one optional event per act (tiers 3–9, zero-based).
  On a 6×6 board, match across three fixed seals in four swaps. Gems fall and cascade without refills.
  Only valid matches cost swaps. Undo restores one previous position once, even after running out of moves.
  Collect 10 Gold per seal plus 20 for opening all three. No combat effects or regular wins apply.
  The result panel previews the exact payout and purse balance. Collection credits Gold once
  and the map briefly confirms the amount. Undo removes the unclaimed result.
  Each act has four layouts. The map stores the chosen layout, so a reload restarts the same puzzle.
- The map and room screens reuse dimmed animated Gaol and Grove backgrounds from combat.
- `EventScene` offers five events per act, with gold, HP, potions, relics and optional encounters.
  The last four completed events are excluded. Lethal options show a warning and cause defeat at 0 HP.
  The Ember Forge trades a spare relic for a known prize or sells it for 85 Gold.
  Hero relics and the backpack are protected. Without a spare, a Strength Potion replaces the trade.
  The Whispering Willow trains an eligible owned Mastery for 12 HP or one Mana Potion.
  The current map checkpoint stores event IDs, named relic prizes, shop stock and reserves.
  Reloading an unfinished node rolls back purchases and choices. The stranger's coin toss is rolled on selection.

### Gameplay Systems & Content (`src/data/`, `src/logic/`, `src/combat/`)
- **Match-3 Grid (`src/logic/GridData.js`):** 8x8 board, 6 gem types (`SWORD`, `SHIELD`, `POTION`, `MANA`, `COIN`, `BOW`), cascade gravity/refill, `LOCKED` and `TRASH` hazards, deadlock detection, bounded `reshuffle` / `deadlockPurge`, and `transmuteRandomGems`.
- **Combat & Statuses (`src/combat/`):** Turn-based Player/Enemy loop, 12 distinct status constants in `STATUS_TYPES` (`BLEED`, `REGEN`, `THORNS`, `FOCUS`, `CRITICAL`, `WEAKNESS`, `INVULNERABLE`, `BARRICADE`, `VULNERABLE`, `STRENGTH`, `GREED_CURSE`, `TOXIN`), forced AI intents after Buff, and Crystal Burrower 4-turn pattern loop (`Earthquake`, `Crystal Spores`, `Prismatic Resonance`, `Mana Devour`).
- **Heroes (`src/data/heroes.js`):** 3 playable heroes (`warrior` 80 HP / `SHIELD_SLAM` / `enduring_guard`; `huntress` 70 HP / `AIMED_SHOT` / `quiver_of_plenty`; `plague_doctor` 65 HP / `EXTRACTION`, `OUTBREAK` / `corrupted_flask`).
  Berserker replaces Enduring Guard and Shield Slam with Blood Rage and Reckoning at the same HP and Gold.
  The relic keeps its `blood_oath` save ID. Reckoning costs 8 Mana before Focus and works at full HP.
  Base damage is `8 + floor(16 × missing HP / max HP)`, evaluated before the hit. No charges are tracked.
  The HUD shows current base damage. Swap previews show a change if the first wave crosses a threshold.
  Healing lowers the bonus. Sword matches are unaffected.
- **Skills (`src/core/Constants.js`, `src/combat/skills/SkillSystem.js`):** 7 implemented skills (`RECKONING`, `FIREBALL`, `HEAL`, `SHIELD_SLAM`, `AIMED_SHOT`, `EXTRACTION`, `OUTBREAK`).
- **Relics (`src/data/relics.js`)** — 4 hero starters and 21 general relics. General relics share
  the standard shop, treasure, event and elite/boss pools. Triggered relic hooks pulse the top bar icon.
  The top bar pages every 15 relics. Spent effects dim and conditional tooltips update in combat.
  Only the live Gambler's Die target appears under the board, until earned or capped.
  Merchant's Blade keeps the first Coin group's Gold and deals that much base damage (up to 8).
  Spellstring adds 5 piercing damage to the first Bow group after casting a skill that turn.
  A gold glint appears under its icon while charged. The icon dims after the bonus is consumed.
  Gambler's Die chooses a matchable gem type at turn start, avoiding a repeat when possible.
  Matching it grants one move within the shared bonus cap. Hover previews reuse the roll.
  Heavy Plating and Mana Battery only apply at battle start. Golden Armor and Serrated Fang
  apply once per player turn. Mirror Armor checks Block after end-of-turn gains and penalties.
  Arcane Overflow only counts excess Mana from Mana gem matches, including Essence Flow.
- **Match Masteries** include 30 shared traits and 2 per hero. The 36 definitions cover 11 Sword,
  6 Shield, 5 Potion, 3 Mana, 5 Coin and 6 Bow traits. Each hero can access 32.
- **Acts & Enemies (`src/data/acts.js`, `src/data/enemies.js`):** 2 acts (`act_1_dungeon`, `act_2_forest`) and 11 enemies (4 Act 1 regular, 1 Act 1 elite `dragon`, 1 Act 1 boss `crystal_burrower`, 3 Act 2 regular `spider`/`wolf`/`ent`, 1 Act 2 elite `thorn_guardian`, 1 Act 2 boss `corrupted_treant`).
- **Audio & Settings:** Single BGM track (`assets/audio/bgm_main.mp3`) with `localStorage` persistence for `volume`, `muted`, `autoEndTurn`, `showCombatLog` (`SettingsManager.js`), and log window position/size (`CombatLogView.js`).

### Combat motion

On the combat board, existing and incoming gems share a 200 ms delay and a 400 ms bounce.
Refills start one column-gap height above their destinations so gems stay in order.
The next cascade check follows a 300 ms settling margin. Fast-forward still skips the fall.

See [Preparing fighters for animation](art/CHARACTER_MOTION.md) for art preparation and motion checks.

Warrior, Huntress and all eleven enemies use `src/view/FighterPoses.js`. The masks and pivots use
a 300-unit square. `FighterMotion.js` caches tightly cropped frames on first use and follows the original
sprite during attacks, hits and defensive pulses. Forest effects follow the moving head, torso or arms.
Spider silk stays on the board. The Spider lifts its two rear legs alternately from the hips.
Planted shins pivot around the ankle toward a knee attached to the moving body. The front knee
guards move with the boots. The Huntress's bow and arrow move together independently of the cloak.
The fabric on either side of the arrow shares one pivot. The short hem trails behind the thigh.
The Spider's outer fangs open independently of the small central jaws on the face.
Only the Dragon's near wing opens. The Slime compresses as a single volume. The Treant's
roots stay planted while its arms move. On overlapping pieces, `coveredBy` masks the foreground
ink on the underlying layer once during atlas creation. Recheck contours and effect placement after
changing any source painting.

In both acts, the Plague Doctor breathes, inspects the flask and gestures during Extraction and Outbreak.
`src/view/DoctorMotion.js` builds a shared texture from the 512×512 hero artwork. The masks and pivots
depend on that exact layout. The hips shift over fixed ankles, the front knee bends to match and
the coat hems trail the belt. The feet still follow the original combat sprite during lunges.
Outbreak launches from the moving vial. Hero selection still uses the original images.

### Battle environments

The [Sunken Gaol](art/SUNKEN_GAOL.md) has moving torchlight and embers. The Act 2
[Cursed Grove](art/CURSED_GROVE.md) has pulsing fungi, glowing bark, fireflies and drifting mist.
Both environments animate independently of combat randomness and only appear in battles.

Both acts use the same hover targets, gray inactive icons and first-wave previews.
`src/combat/EnemyTechniques.js` tracks progress and delegates forest outcomes to `ForestTechniques.js`.
Values in `src/data/enemies.js` are experimental. Attack numbers below precede tier scaling and statuses.

| Enemy | Technique | Response |
| --- | --- | --- |
| Acid Slime | Acid Pool | Match the green-marked gem to cancel the opening hit. Otherwise Block can absorb it. |
| Giant Rat | Pickpocket | A Coin match protects up to 5 Gold. The 9 damage attack still lands. |
| Skeleton | Reassemble | Swords or Bows interrupt up to 8 healing. The Skeleton keeps 10 Block. |
| Orc Warrior | Berserk | A Sword match provokes +3 damage once. At half HP or below +4 replaces that bonus. |
| Young Dragon | Inferno | Every 3 Mana, Coins or Potions matched cut 6 damage from 24. Maximum two reductions. |
| Crystal Burrower | Prismatic Resonance and Mana Devour | Turn three warns of the conversion. Turn four counts Mana on the board. Leave up to 6 for self-damage and Vulnerable. At 7 or more the boss heals and gains Strength. |

Pickpocket and Reassemble require a legal counter when announced. Otherwise the enemy uses its basic action.
Mana Devour previews account for Vulnerable decay. New gems and cascades can change the outcome after a swap.
When a regular win unlocks another regular battle with the same enemy, the new node rerolls within its tier pool.
Events, elites and bosses keep their scripted encounters.

The Slime attacks for 9 on turn two and uses Sticky Spit on turn three. The Rat attacks 60% of the time.
Matching 3 Potions heals 2 HP before bonuses. Groups of 4+ still heal 1 per gem. Toxin is unchanged.

### Tactical difficulty playtest

- Extraction still costs 3 Mana. Heal 150% of the actual HP removed by the skill, rounded down.
- Failed Mana Devour heals the Burrower for 2 per Mana gem and gives +12 attack while Strength lasts.
- Forest non-boss HP grows by 6% per scaling step. Web Bite adds 4 damage per remaining lock (up to two).
  Rotten Ent attacks after either support action. Thorn Guardian follows Cursed Seed with two attacks
  (16 and 12 base damage) before Briar Cage.
- Each remaining Soul Root adds 4 damage. Heart Pulse requires three distinct types, including up to
  two marked types individually reachable on announcement. Cascades count. The badge reserves progress
  slots for missing targets. Thornfall requires a connected 4+ in the first wave of a manual swap.
  Later waves and skill conversions still grant their normal combat effects.

### Living Encounters

The map checkpoint stores a schedule across both acts. One slot per four regular battles starts on
player round one or two. Slots never touch and the four challenges rotate in shuffled sets.
Elite, boss and event battles use no slots. Finishing before the scheduled round skips that opportunity.
The board picks targets from legal swaps on activation. Each target is individually reachable then.
An earlier swap may change the next target's accessibility.

| Opportunity | Goal | Reward |
| --- | --- | --- |
| Golden Gem | Match the gold-marked gem this turn. Its mark follows the gem. | 10 Gold |
| Mysterious Chest | Match gems on both blue cells within two turns. The cells stay fixed. | Mana Potion or 15 Gold with a full belt |
| Forest Spirit | Match the two shown types in order within two turns, one step per wave. | One extra move or 8 Gold if capped, ending the turn or killing the enemy |
| Sun & Moon | Match either marked gem this turn. Both must score in the same wave to earn both prizes. | Sun grants 14 Gold, Moon grants 7 Block |

Sun & Moon prefers pairs with a possible double match and requires two independent scoring moves.
If the board cannot support that choice, a Golden Gem takes its place. Existing saves keep their original schedule.

Player cascades count. First-wave previews simulate progress and rewards. Skipping a challenge has no penalty.
The Opportunity column in Run stats and Copy report records rewards and missed opportunities separately from
enemy counters. Shift+D → Cheats → Next battle on the map forces a first-round test in the next regular battle.
The override is temporary and the report marks the result with [Test].

### Playtest combat records

Open **Run stats** at the bottom left. The active report lists finished battles, including event encounters.
Map checkpoints include these rows. Resuming a checkpoint restores only the battles saved at that boundary.
Older checkpoints remain playable and start recording at the next fight. Five finished runs are kept locally
under `rogue-match.combat-history`. With storage denied, history lasts until the page closes or reloads.
Copy report exports plain text with the build number for each battle. Nothing is sent automatically.
HP shows entry, lowest HP (including zero before a revive) and exit. Blocked measures damage absorbed,
excluding expired or spent Block. Select an enemy to see effective healing by source and the relics
and Mastery ranks at battle entry. Export repeats the build only when it changes. Old rows use dashes
for measurements that were unavailable.

Dealt and Taken count HP lost on each side, including recoil and status damage, excluding Block and overkill.
Healing includes revivals and excludes gains outside combat. A round starts when the player gets a turn.
Full counters count resolved challenges whose special effect was fully neutralized. A regular attack may remain.
An unfinished intent, a partial reduction or an unavoidable Berserk never counts as a successful counter.
Debug commands can distort these numbers. Use regular play for balance feedback.

## What Is Incomplete or Broken

1. **Hero builds** — The new hero traits and Bow Masteries still need player feedback on build diversity.
2. **Placeholder Art & Unfinished Content:**
   - All five forest enemies have distinct artwork and [signature techniques](SPRINT_2.md).
     Their difficulty and the readability of mid-turn hints still need player feedback.
   - Event illustrations reuse existing gem and enemy textures. The stranger still sends a slime into battle.
   - `BootScene.js` does not load `'ability_1'` (`assets/abilities/fireball.png` exists on disk, and neither `FIREBALL` nor `HEAL` is assigned to any hero in `src/data/heroes.js`).
   - `assets/icons/anvil.png` exists on disk and is unused in `src/`.
   - `src/logic/runes/` is an empty directory.
3. **Unused / Partially Wired Mechanics:**
   - `EVENTS.VICTORY_GAME` is emitted by `RunManager.handleActCompletion()`, but no scene subscribes to it (victory is instead detected by `MapScene` checking `runManager.currentTier >= tiers.length`).
   - `MapScene.handlePotionUse()` only handles `potion_heal`; `potion_mana` and `potion_strength` do nothing outside combat.
   - Hero skills remain fixed. Campfire training upgrades Gem Masteries only.
4. **Tuning** — The new profile is experimental. Full-run pacing, economy and hero parity
   still need human playtests. See [measurements](SPRINT_1.md).

## What Is Missing for a Steam Release

- **Offline Phaser & Build Pipeline:** `index.html` loads Phaser `3.80.1` from `cdnjs.cloudflare.com`; there is no bundler (Vite/Rollup/Webpack), minification/asset pipeline, or local Phaser package in `package.json`.
- **Desktop Packaging & Steamworks Integration:** No Electron/Tauri/NW.js wrapper, no Steamworks SDK (achievements, cloud saves, overlay, Rich Presence), and Windows is the first planned platform (`docs/DECISIONS.md`).
- **Run persistence:** `RunSave.js` saves one versioned `localStorage` slot per browser origin on map entry
  and map potion use. Continue restores the map, inventory, stats, skills, Mastery ranks and draft pacing.
  Death and final victory clear the slot. Unfinished nodes restart from the last map checkpoint.
  Changed slots are protected from stale tabs, but simultaneous writes are not atomic.
  No combat snapshots, cloud sync or persistent meta-progression yet.
- **Audio:** Zero SFX (`audioManager.playSFX()` has no callers and no files exist in `assets/audio/` beyond `bgm_main.mp3`).
- **UI/UX Polish & Menus:** No Main Menu / Title screen, Pause menu, Run Summary / Credits / Defeat screen (defeat jumps straight to `HeroSelectScene`), Settings button outside scenes with `TopBar`, resolution/fullscreen controls, or localization support.
- **Production Hardening:** `DebugView` (`` ` `` / `Shift+D`) and `window.cheats` are always initialized in `Game.js`; `window.grid` and `window.combat` are exposed globally.
- **Content & Balance Pass:** Differentiate enemy mechanics, expand content pools and tune hero builds, difficulty and economy.
