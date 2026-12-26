# Rogue-Match — Testing Strategy

At v0.4.133, `npm.cmd test` passed all 427 tests across 39 files.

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

### Sprint 3 coverage

At Sprint 3 the suite had 278 tests in 27 files. Vault tests replay eight solutions, reject bad swaps and check
payout, Undo and optional placement. Check the actual board animation and chest in the browser.
RunSave, RunStats, Guide and MatchPreview cover style persistence, Blood Rage discounts,
healing, larger HP pools, mixed attack paths, Thorns and revival.
`Opportunities.test.js` checks scheduling, eligibility, previews,
ordered waves, fixed cells, bonus move and belt caps, lethal swaps, expiry, reports and Spirit text sizing.
It also checks independent Sun and Moon targets, their double reward and the single-swap fallback.
Route tests cover both five-event rotations, trade eligibility, alternate offers, training costs and rank caps.
`RunStats.test.js` covers effective HP changes, revives, fatal Parry,
counter rates, archive limits, checkpoint restoration and missing or denied storage. For browser checks,
copy a report over the reward screen, confirm the reward is still unselected, then choose it and reload.
Continue should show the same battle exactly once. Expand an enemy and compare its entry gear, healing sources,
minimum HP and absorbed damage against Copy report. A consumed Phoenix Feather should appear on the fight
where it triggered, with a minimum of 0 HP.
`DungeonTechniques.test.js` covers the five dungeon counters,
preview isolation and Mana Devour at 6 and 7 gems through turn-end decay. `RunManager.test.js`
checks adjacent regular encounters on both maps, including locked and scripted nodes.
`MasteryRanks.test.js` checks all rank previews, combat effects,
ownership and run isolation. Rest and reward scene tests cover exclusive choices, regular win cadence,
elite and boss rewards and a full potion belt. Midas Touch tests cover conversion before gravity
and one impact per target when projectiles land out of order.
Relic tests cover opening bonuses, once-per-turn effects, end-of-turn order, lethal reflection,
Mana overflow and the same-match interaction between Serrated Edge and Serrated Fang.
Playstyle coverage includes Blade damage after Gold modifiers, Golden Armor before Thorns,
Spellstring on valid casts, lucky gem selection, preview isolation and the shared move cap.

### Knight

`Knight.test.js` checks reserve lifetime, target restrictions, combined Reforge previews and payment,
Focus, Spellstring, Blade Waltz, Thornfall, cancellation and ownership. `RunSave.test.js` covers Knight
and both Guardian checkpoint formats. The balance CLI compares immediate exchanges with adjacent swaps.
In a browser check both click and drag, the first-wave projection, a cancelled equipment drag, and
reforging for the next turn after using the exchange. Compare the projected gem with the one received.
Confirm the normal board still works after cancelling and the next battle starts with a Sword.

### Alchemist

`Alchemy.test.js` covers recipe order, carry-over, double matches, Mana costs,
capped effects, Toxin and non-scoring blast hits. `RunSave.test.js` checks the restored deck.
In a browser check the empty flask, Distill, Overcharge and the recipe highlight before a swap.
Confirm the brew is spent once and Plaguebringer still has Extraction and Outbreak.
Gravity-specific tests are archived with the [prototype](archive/alchemist-gravity-0.4.132.patch).

### Sprint 2 coverage

The 9 cases in `tests/MasteryDraft.test.js` cover Bow tiers, hero effects, draft diversity, pool exhaustion
and reset.
The animation tests cover forest effects, lock visibility, one-shot seed breakup and heal queue cleanup.
One full Doctor idle cycle with a cast checks knee alignment and ankle anchors.
Check the sleeve seams, coat lining, foot placement and bottle alignment visually in a browser.
The other fighters have roster, atlas packing, stance, Slime compression, layer order and effect anchor tests.
Tests sample layer ownership at joint details and check that the Spider lifts its back legs in turn.
In the browser, watch the Warrior's shield, both heroes' knee guards and the bow against the cloak.
Check the Dragon's cheek and neck as the wing opens, the Burrower's knees and claws during a strike,
the Spider's rear tips and the Treant's screen-right fingertips against the roots.
At full extension check for duplicate fangs and gaps between the Huntress's cloak and her front knee.
Check the Rat's paw against its belly, the Skeleton's belt, the Wolf's tail tip and the Guardian's
horns at both ends of the attack. Intentional overlaps need enough backing to hide the joint.
Check the two arms during Guardian Thorns, the wolf's eye and the exposed heart during a lunge.
The 20 cases in `tests/ForestTechniques.test.js` cover seed selection, recoil, Thorns decay, Vulnerable,
late cascades, shutdown, enemy counters, forced attacks, reachable roots, pulse damage,
the one-turn counterattack window and connected matches against Thornfall.
The three cases in `tests/PlaytestVersion.test.js` cover stamping, minor series and page isolation.

### Sprint 1 baseline

15 files and 98 passing tests. See [Sprint 1](SPRINT_1.md) for the separate deterministic benchmark.

---

## 2. What Is Covered

| Test File | Tests | Focus |
| :--- | :---: | :--- |
| `tests/ActTransition.test.js` | 2 | Act 1 Boss -> Act 2 12-tier map transition; non-boss safety check |
| `tests/AutoEndTurn.test.js` | 7 | Cascades, combat queue, falcon actions, Hunt eligibility, refunds, toggle and manual skip |
| `tests/Berserker.test.js` | 17 | Bloodstone, Leap, HP costs, mixed paths, zero-move chains, Focus and relics |
| `tests/Sharpshooter.test.js` | 20 | Shot ranges, Focus, arrows, combined swaps, previews, overlays and Perfect Shot |
| `tests/Falconer.test.js` | 13 | Mixed prey, persistent hunts, target loss, Focus costs, strike preview and cleanup |
| `tests/Balance.test.js` | 11 | Caps, turn refunds, Outbreak, Mastery tiers, Toxin, scaling and drafts |
| `tests/Guide.test.js` | 5 | Guide, skill cost, attack preview and potion offers |
| `tests/CombatAnimations.test.js` | 25 | Callbacks, fighter poses, atlas layout, effect and projectile anchors |
| `tests/CombatManager.test.js` | 18 | Init, intents, strength damage, `endTurn` aborts (`B3`), `BARRICADE` priority (`B19`), `destroy()` cleanup (`B7`), `MANA_DEVOUR` async guard (`B9`) |
| `tests/Entity.test.js` | 6 | `takeDamage` ordering, death before Thorns, full-block Thorns, recursion guard (`B5`) |
| `tests/EventBus.test.js` | 3 | `GAME_OVER` / `VICTORY_GAME` / `DEFEAT` keys, invalid event name rejection (`B2`) |
| `tests/EventData.test.js` | 3 | Battle IDs, Forge fallback and event defeat at 0 HP (`B13`) |
| `tests/GridData.test.js` | 9 | Match-3/4/L-shape detection, gravity, refill, invalid swaps, `reshuffle`/`deadlockPurge` bounds (`B6`), `destroy()` timer guard (`B9`) |
| `tests/ListenerCleanup.test.js` | 9 | View cleanup, hover targets, refill order, shared bounce timing and duplicate `GRID_GRAVITY` removal (`B8`) |
| `tests/RelicSystem.test.js` | 24 | Hook order, turn resets, HUD states, notifications, Spellstring, Blade and reflection |
| `tests/RestScene.test.js` | 3 | Double-click / multi-heal / multi-navigation guards (`B14`) |
| `tests/RewardScene.test.js` | 4 | `tier: 0` preservation, two-stage `RELIC` -> `MASTERY` flow, `GOLD` fallback (`B4`) |
| `tests/RunManager.test.js` | 10 | 12-tier map generation, connectivity, Rest/Boss placement, shop spacing/limits, Act 2 enemy pool (`B12`) |
| `tests/SkillSystem.test.js` | 5 | `FIREBALL`, `SHIELD_SLAM`, unknown skill rejection, `OUTBREAK` `destroy()` guard (`B9`) |

---

## 3. Skipped and todo tests

None. Treasure reachability runs for both acts. A seeded regression also checks narrow tiers.

## 4. What Is NOT Covered Automatically

- **Phaser scenes & visual rendering:** `BootScene`, `HeroSelectScene`, `MapScene`, `BattleScene`, and `TreasureScene` have no automated tests; `ShopScene`, `RestScene`, `RewardScene`, `EventScene`, `CombatAnimations`, and view cleanup tests run with mocked Phaser objects.
- **Audio & `localStorage` persistence:** `AudioManager`, `SettingsManager`, and `CombatLogView` persistence (`localStorage` is undefined in the Node Vitest environment, producing expected `SettingsManager` warnings on stderr).
- **Detailed gameplay matrix** — Some interactions are tested individually. Exhaustive combinations of
  traits and relics, boss patterns and human route selection still require verification.
- **Debug tools:** `DebugView` and `DebugTools` (`window.cheats`).

---

## 5. Manual Browser Smoke Pass

Select the steps affected by the change. Use the full list for release checks, broad risks or explicit requests.
The team checks mechanics and console errors. Give the owner a short scenario for subjective feedback.

1. Run `node tools/serve.mjs` and open `http://127.0.0.1:8766/`. Check the playtest number and DevTools Console.
2. **Console check:** Confirm zero uncaught errors on boot (`BootScene` -> `HeroSelectScene`). Note any missing texture warnings (e.g. `ability_1` in Guide if opened).
3. **Hero & Map:** Select each hero (`warrior`, `huntress`, `plague_doctor`), verify starting HP/Relic/Skill in TopBar and BattleScene, and verify the 12-tier map renders with glowing `AVAILABLE` nodes at Tier 0.
4. **Match-3 & Combat:** Perform valid and invalid swaps, trigger cascades, cast a Skill (`SHIELD_SLAM`, `LONGSHOT` / `DOUBLE_DRAW`, `EXTRACTION` / `OUTBREAK`), end turn, and confirm enemy intents execute and animations do not stall.
5. **Overlays:** Open the book (`📖`) during combat and from a draft. Compare Match 3, 4 and 5+,
   page through relics, then close and verify the same choices remain. Check Guide (`?`), Settings (`⚙️`)
   and Debug Console (`Shift+D`).
6. Visit events, shops and treasure. At the campfire, check that healing excludes training and vice versa.
   Reload the map before visiting a shop and compare stock. Buy one relic, restock once and verify
   that the sold slot stays closed. At the Silk Toll confirm the selected potion is the one traded.
   Confirm the upgraded rank in the deck. Check relic-only elites, both rewards after the first boss,
   supplies on the fourth regular victory, and the final boss ending.
7. **Act transition & end states:** Use normal play or `DebugView` (`Jump to Next Act`, `Win Combat`) to verify Act 1 Boss -> Act 2 (`The Cursed Forest` enemies `spider`/`wolf`/`ent`/`thorn_guardian`/`corrupted_treant`), Act 2 Victory screen, and 0 HP Defeat -> `HeroSelectScene` clean reset (no stale listeners or duplicate turn banners on next run).

---

### Huntress A+ Extended

- Check both shots for plain target outlines. Perfect Shot should appear only after aiming at a qualifying target.
- Compare a green Longshot target with an orange target. Check cost and final first-wave groups before clicking.
- In Double Draw, check that only possible starts have dots and the first pair stays projected.
  Undo with Backspace, cancel with Esc or right-click and check that all resources remain.
- Plan a Sword combination. Drink Strength and check that the damage preview updates. Open the guide
  and confirm Enter cannot fire through it. Close it and fire once. Compare the preview with the first wave.
- End with a base move left. Check the arrow count on the next turn and the two-arrow limit.

## 6. What Cannot Be Verified Automatically (in Current Setup)

- Visual layout, sprite scaling, z-order/depth, text overlap, and RichText inline icon alignment (`1920x1080` `Phaser.Scale.FIT` canvas)
- Real pointer/drag responsiveness, tween timing, and animation queue smoothness under user double-clicks
- Browser audio autoplay unlock and BGM playback (`AudioManager`)
- Real `localStorage` persistence across browser reloads. Pick a reward, confirm the map save,
  reload during the next battle and use Continue. Compare routes, inventory and player stats.
- Select a gem, hover over a legal neighbor, then swap. Check the first wave against the panel
  and repeat with a newly refilled gem. Hover alone must preserve moves, statuses and the log.
- End-to-end game feel, pacing, and balance across full runs
