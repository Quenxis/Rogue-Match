# Rogue-Match — Handoff Documentation

## What the Game Is

**Rogue-Match** is a single-player turn-based Match-3 roguelike built with **Phaser 3** (`3.80.1` via CDN) and **vanilla ES6 JavaScript modules** (`src/`). Players select a hero, navigate a 12-tier branching map across two acts, fight enemies by matching gems on an 8x8 board, cast mana-based hero skills, and collect passive Relics and Match Mastery traits.

## Board and gem art in v0.4.181

The six shared gem icons use the Steel and Leather set. Forged Steel and location frames are the
defaults. Players can change the board surface and toggle the frame from the menu or during battle.
Triples, special creation, beams, Bombs and Novas have new effects. Fall timing and combat rules are unchanged.
See [Board art handoff](docs/BOARD_ART_HANDOFF.md) for controlled layouts, verification and remaining risks.

## Special gems in New run

Since **v0.4.163**, New run uses the approved A1–A4 rules for all three heroes and six styles in both acts.
Choose **New run**. Continue uses map checkpoint format 2. Format 1 runs are ignored and the next
new run replaces the old slot on map entry. Existing combat history remains readable.
The experimental title option is gone. Permanent enchantment fixtures remain for regression tests.

- The glow follows the base gem. The corner diamond shows a horizontal or vertical arrow,
  a round Bomb with a fuse, or a four-point Nova. The book and Gemsmith use the same markers.
- Any gem can carry a shape. Four across or down creates a beam along that line. A T, L or cross
  makes a 3 × 3 Bomb at the intersection. Five or more in line makes a Nova clearing its own type.
  Each intersecting set creates one special, prioritizing Nova, then Bomb, then beam.
- Swaps and Reserve placements pay for the whole match. The new gem appears at the moved cell
  in the winning line or the intersection for a Bomb. Falls use a central cell for a straight line.
  Gravity moves the new gem normally. Preview shows creation before gravity.
- Swap a special with any movable neighbor for one move, even without a match. Two directly swapped
  specials combine at their destinations. Matching or blasting specials fires them individually.
  Locked collateral opens and absorbs the hit. Each tile pays once per wave. Only real matches
  make new specials. Newly created gems can fire from the next wave onward.
- Both Double Draw exchanges can trigger specials, but shots cannot combine them. A real match
  from a Bloodstone step or leap can create a special. An Enrage path or targeted removal alone
  cannot. Player cascades and Outbreak conversions can create specials by default. Shift+C in
  idle combat toggles creation for these automatic matches until toggled again or a new run starts.
  Existing specials still activate in both settings.
  The build book shows the rule when filtering by gem. Enemy refills cannot create specials.
- A4 disables permanent enchants, Midas Touch, Twisted Compass and Phantom Gloves. Blast Buckler
  is available. The second regular win of each act pays battle Gold and offers supplies instead of
  a Gem Bag trade. The third normal win in Act I pays battle Gold directly.
- Once per run at either camp, choose both sides of a single Gem Bag trade instead of resting
  or training. The top row selects the type to increase. Clicking a legal lower card spends the
  action immediately. Back to camp leaves the action available. Keep 5–8 of each type, 36 total.
  An unused trade carries into Act II. Compare the trade against the best available Mastery upgrade.
- The Gemsmith keeps its two-tool puzzle and pays 15, 30 or 45 Gold based on the existing thresholds.
- The workshop previews one randomly selected legal Gem Bag trade on entry. Resetting tools and
  reversing order keep the offer. Break at least half the crystals to choose between full Gold
  and the shown trade plus 15 less Gold. This changes one copy for the rest of the run and costs
  no existing Gold. This is independent of the camp trade. On the map, Shift+D → CHEATS →
  Play GEMSMITH consumes an available node and opens the first puzzle of the current act.
- Two coincident beams form a cross at the first selected gem's destination. Other beams keep their
  lines. A beam widens its partner Bomb to 5 × 3 along the beam axis, centered on the Bomb.
  Two Bombs hit everything within two orthogonal steps of either destination (up to 18 tiles).
  Two Novas of the same gem type clear that type plus the double Bomb area. Other Nova pairs
  fire both original effects. The swap preview shows the combined footprint including chains.
- During idle combat use **Shift+D → BOARD**. Pick a gem type and effect, then click
  cells on the miniature board. Keep the existing type to add or remove a special. Edits are free
  and reject pre-made matches, locked cells, trash and dead boards. The top strip sets a one-shot
  override for the topmost new gem on the next refill of that column. It can cascade immediately.
  Overrides expire with the battle. Close with Shift+D.
- For pacing, compare using a lone special immediately against saving it for a possible combo.

## Stability and controls — v0.4.153

Local `main` holds the stable pre-rework build **v0.4.133**. Local `dev` includes **v0.4.153**.
See the [Phase 1 handoff](docs/PHASE_1_HANDOFF.md) for drag swaps, first-wave Mana previews, save and combat
guards, pilot fixes 01 and 02, and the pending Sound Design conflict in `GridView.destroy()`.
Start follow-up work from `dev` in this workspace. Integrate changes into `dev` after approval.
The [desktop playtest](docs/UI_REWORK.md#playable-pilot) opens on the Treant title screen.
All six styles and legacy Guardian saves share the compact combat HUD, intent display, move counter,
skill area, header, build book, guide, settings, map and rooms. Keep board art and transparency unchanged.
Choose New run → Huntress → Falconer to check Hunt, Talon Strike and Marked Prey. Knight keeps reserve
dragging and Reforge controls below the board. The gear opens Settings → Main menu.
Continue restores the last map checkpoint. Leaving a room discards progress since that checkpoint.

## Current State

- Berserker A+ Unstoppable v0.4.121 is on `dev`. Keep this build for external feedback.
  The owner enjoyed planning the route and trading HP for damage. Leave Blood Rage unchanged for now.
  See [playtest notes and options](docs/DECISIONS.md#berserker-playtest-v04121) and
  [current rules](docs/CURRENT_STATE.md).
- Falconer v0.4.115 keeps unfinished hunts between turns. A fresh hunt aims for one immediate match
  and two targets requiring setup. The owner reported more freedom to play other combinations.
- Huntress A+ Extended retains the lighter aiming hints introduced in v0.4.127.
  Legal starts and targets stay highlighted. Perfect Shot appears in the aimed preview and on impact.
  Check whether removing the advance star and gold border leaves enough room to discover combinations.
  [Rules](docs/CURRENT_STATE.md) and [prior simulations](docs/DECISIONS.md#huntress-exploration-and-reusable-board-ideas)
  include the remaining balance questions. Keep Windrunner and Trapper as future options. Sound is deferred.
- Knight F v0.4.129 replaces Guardian for new Warrior runs.
  Start with a Sword. Click or drag the reserve into a match once per turn and keep the replaced gem.
  Click equipment to reforge for 6 Mana, or drag it to preview both actions before paying.
  After a few fights the owner wants to keep Knight as the starter for now. In further playtests,
  ask whether players ever pass up a better board move just to use the exchange before the turn ends.
  [Hold the Line and Commander](docs/DECISIONS.md#guardian-exploration-and-ideas-for-later) are parked for later.

- Auto end turn waits for cascades, board animations, queued combat actions and Falconer attacks
  before the 300 ms grace period. Manual End Turn still fast-forwards the board.
  At zero moves Hunt requires enough Mana to follow up with Talon Strike. Hover Hunt for the
  combined cost. An affordable strike on existing prey still keeps the turn open.

- **v0.4.133** restores the original recipe Alchemist (Experimental Formula, Distill and Overcharge).
  Plaguebringer keeps Corrupted Flask, Extraction and Outbreak. Both Doctor redesigns are deferred.
  Knight, Berserker, Huntress and Falconer keep their new playstyles. See the
  [Doctor design archive](docs/DOCTOR_IDEAS.md) for Contagion, the gravity prototype and other proposals.
- Falconer is playable under Huntress. Compare a natural
  marked match with Hunt followed by Talon Strike on a special gem. Hover before committing mana.
  Shift+D → CHEATS → Preview Talon Strike remains a separate visual-only test.
  See [Hero identity](docs/DECISIONS.md#hero-identity).

- Playtest feedback (v0.4.104) — the owner found Falconer and Alchemist more engaging but very strong.
  Defer tuning. Compare each with its base hero at similar progression, including before the first
  special gem. Track turns to win, HP lost and reasons to choose the base kit.
  Falconer opens with one scouting pass around the enemy. Hunt brakes above the board, flashes the
  falcon's eye and sends a spark to the selected gem. Try targets on both sides and an immediate swap.
  On the third catch, check the enemy strike from a match and from Talon Strike. The latter should
  continue from the gem, with one falcon even on victory.

- [Relics rework](docs/RELICS_REWORK.md#playtest-rules) is playable. All owned relics stay active.
  Check whether Blast Buckler changes which swaps players choose. Players may skip a relic reward.

- [Special gems and Gemsmith](docs/CURRENT_STATE.md#special-gems-and-gemsmith) are playable.
  Try Shift+D → Cheats → Play GEMSMITH on a new map.
  Run stats separates triggered specials and blasted tiles from matches.
  In a 0.4.74 Huntress run the owner deliberately pursued enchanted gems. Explosions and synergies
  often came as surprises, and relics felt like incidental bonuses. Compare against the new placement effects.

- The owner deferred [Orc weight transfer](docs/art/CHARACTER_MOTION.md#deferred-until-final-polish)
  to final polish. Continue with gameplay and mechanics.

- [Gem Bag trades](docs/CURRENT_STATE.md#gem-bag-playtest) are available at camp and the Gemsmith.
  From the map use Shift+D → Cheats → Reshape Gem Bag for a free trade. The book shows counts.
  Run stats includes each battle's starting bag, matched gems and manual cascades.

- Browser loop: three heroes, six specializations and two 12-tier acts. The opening screen explains
  swap previews. The map shows room progress and a legend. Victory, combat defeat and event defeat
  all show the last room and combat totals. View report opens the latest record before choosing a hero.
  On the map, use Shift+D → Cheats → Play VAULT or Play TREASURE. Each consumes one non-boss,
  non-camp node. See [the playtest rules](docs/CURRENT_STATE.md) for seals and Blood Rage.
- **Logic & rendering**: Partially decoupled (`src/logic/` and `src/combat/` run headless in Node under Vitest), though `CombatManager`, `GridData`, and `SkillSystem` still rely on `window.grid` / `window.combat`, `RunManager` singleton, and `scene.time.delayedCall`.
- **Stability**: 13 bug-fix commits across `fix/phase2-stability` (`1c832d7`–`ddcd847`) and `fix/phase2b-stability` (`7646a11`–`624fe3e`) resolved major crashes, listener/timer leaks, turn-end softlocks, and Act 2 enemy wiring. Sprint 1 covers the four subsequent QA follow-ups. See [Sprint 1](docs/SPRINT_1.md).
- [Sprint 2](docs/SPRINT_2.md) adds Bow and hero Masteries, varied drafts and unique art for all five forest enemies.
- Both acts use technique icons, hover hints and first-wave previews. Try the Slime's marked gem,
  the Dragon's second turn and the Burrower's Mana threshold. See [current rules](docs/CURRENT_STATE.md).
- Adjacent regular battles now avoid the last enemy on the chosen route in both acts.
- Ten events split across the two acts. Hover over available events and shops for a hint.
  The merchant buys potions at half price and can restock unsold relics once per visit for 25 Gold.
- **Content & polish gaps** include missing sound effects, dedicated event art and no bundler or Steam packaging.
- The map saves one local checkpoint. Continue on hero selection resumes the last saved map.
- Select a gem and hover over an adjacent gem to see first-wave effects and their sources.
- The [Sprint 3 experiment](docs/DECISIONS.md) spaces out Mastery drafts and offers campfire training.
  From the map use Shift+D → Cheats → Jump to Rest Site (map) after taking a Mastery.
- Six new general relics support Block, Mana and Bleed builds. Ignoring Cursed Seed now grants the
  Guardian both Block and Thorns. These values still need playtesting.
- The book shows the run's Masteries and relics by gem and match size. Reward cards explain
  tier changes, selected pairings and resource totals. Try View your build before picking.
- The [tactical playtest](docs/DECISIONS.md) changes Berserk, Inferno, early pressure and Potion triples.
  Run stats opens the current battle record and five recent finished runs. Copy report for playtest feedback.
- [Living Encounters](docs/CURRENT_STATE.md#living-encounters) adds optional animated challenges in regular battles.
  To try one on the map, use Shift+D → Cheats → Next battle, then enter a regular fight.
- On the map, use Shift+D → Relics to try Merchant's Blade, Spellstring or Gambler's Die.
  Only the active lucky gem sits under the board. See the top bar for conditional relic states.
- [0.4.0 playtest candidate](docs/CHANGELOG_0.4.0.md) includes the Ember Forge, Whispering Willow
  and the Sun & Moon challenge. Use a fresh run for a new challenge schedule.
- Battles use the [Sunken Gaol](docs/art/SUNKEN_GAOL.md) and [Cursed Grove](docs/art/CURSED_GROVE.md).
  Spellstring's icon lights up after a successful cast until the first Bow match or turn end.
- The owner accepted the animation pass at v0.4.43. Before drawing a new fighter, read
  [Preparing fighters for animation](docs/art/CHARACTER_MOTION.md).
- All three heroes and eleven enemies have combat motion. Check the Dire Wolf's eye during
  Blood Hunt and the two moving sets of Guardian thorns after an unresolved Cursed Seed.
- The boots and paws follow the weight shift above a fixed contact point. Watch the Warrior's
  shield rim during guard and the Crystal Burrower's two claws during its attack.
- The Spider alternates its two hind legs. Check the Huntress's bow against her cloak and the
  Young Dragon's cheek against the near wing at full extension.
- **Automated tests** — `npm.cmd test` passed 619 tests in 49 files at v0.4.181.
  Earlier Edge smoke coverage at v0.4.163 included starting all six styles, saving at the map, previewing and firing a
  double Bomb, then recording a defeat. Knight also resumed through Continue after a page reload.
  Full two-act balance across all styles remains unverified.

## How to Run the Game

Because the game uses native ES6 modules (`<script type="module">` in `index.html`) and loads `src/data/events.json` and `assets/` via HTTP, opening `index.html` via `file://` fails CORS checks. Serve the repository root over HTTP:

```powershell
node tools/serve.mjs
```

Open [the local playtest](http://127.0.0.1:8766/). Phaser 3.80.1 still loads from cdnjs.
The tab title and lower-right label show the loaded version. Tabs on the same origin share one save.
Reloading discards unfinished node progress. The server serves the current and previous snapshots under versioned paths
with caching disabled. Restart the server after changing the preview tool itself.

On page load or `node tools/serve.mjs --stamp`, the tool compares the contents of `index.html`,
`style.css`, `src/` and `assets/` with the last fingerprint in `src/core/Version.js`.
Each changed snapshot increments the patch number once. Docs, tests, line-ending differences in text
files and the stamp itself do not bump it. Keep the generated file with its working tree.
Numbering is local to this development line. Static HTTP servers show the last stamp with a
`static` suffix and cannot ensure that loaded modules and assets match it.

Press `` ` `` or `Shift+D` in-game to open the DOM debug console
(`src/view/DebugView.js`), or use `window.cheats` in DevTools (`src/core/DebugTools.js`).
Keep the dev menu enabled on all hosts. Only prepare separate playtest builds or archives
when the owner explicitly requests one.
Reports are shared manually via Run stats → Copy report.

## How to Run Tests

Requirements: Node.js and `npm` (dependencies already listed in `package.json`: `vitest ^5.1.2`).

On Windows PowerShell:

```powershell
npm.cmd test
```

For watch mode:

```powershell
npm.cmd run test:watch
```

*(On macOS/Linux, run `npm test` / `npm run test:watch`.)*

See `docs/TESTING_STRATEGY.md` for test coverage, and manual browser smoke-test steps.

## Where to Read Next

Use these references as needed for the current task.

1. `README.md` — concise public-facing project overview and run instructions
2. `docs/PROJECT_OVERVIEW.md` — concept, target identity, and design pillars
3. `docs/CURRENT_STATE.md` — verified inventory of what works, what is incomplete, and what is missing for Steam
4. `docs/DECISIONS.md` — owner decisions made so far and open design/scope questions
5. `docs/TECHNICAL_DEBT.md` — audit findings, fixed bugs (with commit hashes), and open issues
6. `docs/DEVELOPMENT_PROCESS.md` — workflow rules (`AGENTS.md`), branch history, and agent roles
7. `docs/TESTING_STRATEGY.md` — automated test setup, gaps, and browser verification checklist
8. `docs/GLOSSARY.md` — game and codebase terminology

Historical reference snapshots (captured prior to the stability fixes):
- `docs/AUDIT_PHASE1.md` — original Phase 1 read-only audit + independent review (historical baseline)
- `docs/DESIGN_ANALYSIS_ROUND1.md` — Round 1 data & balance analysis (historical baseline)

## Starting work

1. **Read `AGENTS.md` and `docs/DECISIONS.md`** — align on project ownership rules (never commit/push or make major design changes without owner approval) and open design questions.
2. Check `git status --short --branch`. Preserve existing work and use an isolated branch from `dev` for new tasks.
3. Follow the verification scope in `AGENTS.md`. Use [Sprint 1 measurements](docs/SPRINT_1.md) for balance questions.
   The owner handles subjective playtesting. The team covers technical checks.

## Documentation TODO List

The following larger reference documents are intentionally **not** written yet and remain TODO for the next team once open design decisions are settled:

- [ ] `docs/ARCHITECTURE.md` — detailed module dependency graph, EventBus event catalog, scene lifecycle, and headless vs Phaser boundary
- [ ] `docs/GAME_RULES.md` — complete combat formulas, grid cascade/deadlock rules, status effect stacking/decay, and map generation specification
- [ ] `docs/CONTENT_INVENTORY.md` — full tables of Heroes, Skills, Relics, Mastery Traits, Enemies, Acts, Events, and Potions
- [ ] `docs/ROADMAP.md` — milestone plan toward Steam release (content, balance, audio, UI/UX, save system, build/packaging)
- [ ] `docs/ASSETS.md` — sprite/icon/audio inventory, placeholder list, naming conventions, and target resolutions
