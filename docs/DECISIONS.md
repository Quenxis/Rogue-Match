# Rogue-Match — Design & Project Decisions

Recorded from owner directives through the A4 integration.

Per `AGENTS.md`, the human project owner is the final authority on game direction, core gameplay, art direction, scope, priorities, and major architectural changes.

---

## 1. Decided by Owner

### Special gems after A4

Adopt [A1–A4](../HANDOFF.md#special-gems-in-new-run) in New run for every playable style.
Special gems come from board patterns and can combine. Gem Bag trades change draw weights.
The Gemsmith keeps the puzzle and awards Gold with an optional trade. Camp allows one targeted
trade per run. Retire permanent enchantments, Midas Touch, Twisted Compass and Phantom Gloves
from the playable pool. These rules supersede the earlier gem progression notes below.
Use fresh format 2 checkpoints without migrating unfinished runs. Keep combat history.

Quick Hands belongs to Knight as a rare specialization Mastery in the future progression design.
The integration leaves the current Mastery system in place.

### UI review after hero identity

The owner closed the hero identity chapter at v0.4.133 and chose a full UI review as the next priority.
Keep Knight, Berserker, Huntress and Falconer in their revised forms. Retain the original Plaguebringer
and recipe Alchemist. Revisit [Doctor experiments](DOCTOR_IDEAS.md) later.

Start the next thread with the [team brief](UI_REWORK.md). The goal is a single visual style consistent
with the fighters, environments, tiles and effects. Art direction, title flow and implementation order
remain open. Review a representative in-game sample with the owner before producing a full asset set.

### Design freedom during development

The owner supports proposals to change, replace or retire any part of the game, including previously approved
features, items, interactions, Masteries, hero classes and entire systems. The team can recommend removing
something simply because the game would play better without it, even when no new feature conflicts with it.
Judge proposals by the player experience. Explain the benefit, the trade-off and a simple way to test the idea.
Existing implementation effort alone is no reason to keep a mechanic.

For example, if changing gem frequencies makes Midas Touch too strong, consider reworking or retiring
Midas Touch alongside tuning the frequencies. The team can explore both approaches before making a recommendation.
No specific change to Midas Touch or the board is approved here.

The owner still decides major changes. Current rules remain in effect until superseded by an approved change.
Reviewers should distinguish intentional changes within that scope from unintended regressions.

### Current gameplay decisions

| Decision | Outcome & Implementation Status | Evidence |
| :--- | :--- | :--- |
| **Mastery pacing** | Draft on odd regular wins across acts. The second regular win per act grants supplies and the third in Act I pays Gold only. Elites offer a relic. The Act I boss offers a relic followed by a draft. | `src/logic/RewardService.js`, `tests/RewardScene.test.js` |
| **Campfire** | Choose healing, one Mastery upgrade or a Gem Bag trade. Only one camp trade per run. | `src/scenes/RestScene.js`, `tests/RestScene.test.js` |
| **Thorns vs. full Block** | Thorns keep firing even when an incoming attack is fully absorbed by Block (`actualDamage === 0`), provided the defender survives. **Implemented.** | `src/combat/entities/Entity.js`, `src/combat/StatusEffectManager.js` (`bf7058e`), `tests/Entity.test.js` |
| **`thief` event encounter** | Redirected `'thief'` in `events.json` (`mysterious_stranger`) to `'slime'` for now; the `mysterious_stranger` event remains design-unfinished. **Implemented.** | `src/data/events.json` (`5fc50a0`), `tests/EventData.test.js` |
| **0 HP in an event** | Reaching 0 HP from an event outcome triggers a standard run defeat (`resetRun()` + return to `HeroSelectScene`). **Implemented.** | `src/scenes/EventScene.js` (`5fc50a0`), `tests/EventData.test.js` |

---

## 2. Sprint 1 direction and pending decisions

The owner approved three heroes and two acts, Windows first, autosave after each node,
metaprogression without permanent stat growth, and deferring runes. The browser build saves one
local map checkpoint. Local Phaser and Vite are a separate step. The desktop wrapper,
web demo, Steam Cloud, history and specific unlocks are still open.

Each starting style has fixed skills for the run. The owner approved a Warrior pilot alongside
the Treasure room refresh and a non-combat Match-3 Vault. Guardian keeps the original build.
Berserker is available directly for testing. Both share Warrior Masteries. Unlock requirements remain open.
The owner approved Berserker A+ Unstoppable for playtesting. Converting the whole board produced
large bursts with too little preparation. The player now positions a permanent Bloodstone by spending
HP or casting Blood Leap. Enrage rewards drawing an attack path and choosing when to stop as HP costs
double. Only the drawn gems receive the damage multiplier. Keep the existing Blood Rage save ID.
Damage tuning, Vault frequency and rewards remain open. See [current rules](CURRENT_STATE.md).
Bow stays global for this experiment. Its 3/4/5 piercing damage has no innate Vulnerable bonus.
[Sprint 2](SPRINT_2.md) experiments with five shared Bow traits and two traits per hero.
Skill upgrades and any alternative progression system need further design review.

Sprint 1 tests single-use Strength, 3/5/8 Toxin with overflow, Match-4 Parry,
12 tiers per act and optional Treasure access from every start. These are working rules
under the delegated experiment, separate from the permanent decisions in §1.

## 3. Balance and variability

### Hero identity

The owner restored the recipe Alchemist and deferred both Doctor redesigns in v0.4.133.
See [Doctor design archive](DOCTOR_IDEAS.md) for the alternative mechanics and playtest findings.
For Falconer, reuse the original Huntress and her existing animations. The owner rejected the
environmental resting spots after seeing the Gaol stone and Grove branch in combat. Earlier standalone
perch, shoulder and quiver placements also felt unnatural. The owner approved the in-flight attack.
Use a scouting pass around the enemy, a passing idle shadow and a dive at the selected gem.
The owner selected Hunt C for playtesting. The falcon brakes above the board and a glint travels
from its eye to the target without delaying player input. The dev preview stays visual-only.
The playtest counts Hunt marks toward the same three-catch goal. Talon Strike counts as a direct catch.
The owner selected mixed prey (B) for a playtest. Prefer one immediately matchable gem and two
requiring setup. Carry marks and catch progress across turns. A completed hunt renews next player turn.
Compare how often players choose to delay a catch. Keep damage and skills unchanged and defer combo points.
With no moves left, Hunt requires enough Mana for both Hunt and a
subsequent Talon Strike. Focus discounts only Hunt in this sequence. The tooltip shows the combined
cost and auto end turn uses the same eligibility check. Hunt still spends only its own cost.
Check whether marking enchanted gems creates a worthwhile choice versus matching the initial targets.
Keep the Shadow Falconer concept for possible future artwork.

#### Berserker playtest v0.4.121

The owner enjoyed planning each move, setting up a route and trading real HP for high damage.
The landing cell matters because it starts the next attack. Preserve the choice to stop even when
another path is available. The earlier board conversion produced damage without enough preparation.
Tactical play may feel unusual for a Berserker. Revisit the fantasy later if it bothers players.
These observations come from a few fights. Run balance and external feedback remain open.

Keep the [current rules](CURRENT_STATE.md) for the next playtest. Ask players what made them stop a
chain and whether Rage changed a move before explaining potential changes. Rage currently only discounts
Blood Leap, which consumes the full meter.

**Future options, unapproved.** The owner is interested in combining A and B. Explore the choice
between spending Rage now and keeping a useful threshold. The examples below are alternatives.

- A. Spend 5 Rage for a free step, 10 for one extra tile on the next path, or 20 for another Leap use.
- B. Holding Rage could unlock a third step at 10, paths of up to six gems at 15 or Leap range five at 20.
  Check whether players hoard Rage or avoid Leap to keep these benefits.
- C. Let the stone visibly change as it charges. Try a diagonal opening or skipping one non-attack gem.
- D. Trade Rage for Block on voluntary exit. This could undermine the HP risk that makes stopping meaningful.

Before adding another decision, check whether it changes how players read the board and whether the
extra planning is worth it. Keep damage and HP costs stable when comparing these ideas.

#### Huntress exploration and reusable board ideas

The owner wants to keep **Windrunner (C)** available for Huntress or another part of the game.
Before a swap, choose left, right or up for the first fall and refill only. Later cascades fall down.
Preview where existing gems will land. Check whether players can plan a specific follow-up without
relying on random refills. No hero assignment, resource cost or implementation has been approved.

The owner approved **Sharpshooter A+ Extended** for the playable Huntress.
Once per turn, spend one move on either Longshot (5 Mana, range 2–3 in a straight line) or
Double Draw (7 Mana, two adjacent swaps contributing to the same group of 4+ before resolution).
Perfect Shot adds 9 piercing damage for two separate groups or a group of 5+ on the skill's first wave.
Start with one arrow, carry two and bank at most one unused base move per turn. An arrow discounts
one skill by 3 Mana before Focus. Replace Aimed Shot and Quiver of Plenty.

**Extended Shot experiment, v0.4.121.** Allow spending one arrow on range 4–5 instead of the discount.
In 5,000 paired simulations (500 starts per encounter and build), Perfect Shot went from 56.9% to 56.7%
of early turns and from 82.4% to 83.2% with eight Masteries in Act 2. Damage per turn went from 12.22
to 12.22 and 18.24 to 18.36 respectively. The two Dragon controls are separate from those act averages.
Of 818 extended shots, 787 triggered Perfect Shot. Only 185 had no affordable short-range or Double Draw
alternative for that bonus on the same board. In 500 pairs starting at 35 HP against Corrupted Treant,
wins went from 70.2% to 70.8%. The existing boss advantage and frequent late Perfect Shots remain open.
These are heuristic combat results, not estimates of player win rates. Check if the range choice feels
worthwhile without extra prompts.

**Playtest decision.** Use the extended range automatically on orange targets at the undiscounted Mana
price before Focus. The quiver toggle controls the short-range discount. Double Draw uses four distinct
cells, previews the final board and commits both swaps together. Both placements must contribute to
one connected group of 4+. Retain the old relic ID for existing saves. Audio is deferred.

Elemental arrow combinations (F) could overlap with future Alchemist recipes.

**Trapper (E) is parked for a possible future specialization.** Prepare a limited number of
persistent traps that react during the enemy turn, for example to an attack or board disruption.
Check whether a visible enemy intent makes the choice automatic. Another option is to place traps
on fixed cells and trigger them through planned matches or cascades. Avoid mandatory targets.

#### Knight F and Reforge

The owner chose Knight as the versatile starting Warrior. Keep the first fight focused on the normal
board. The player can complete a match with one stored gem and decide which gem to keep for later.
The exchange counts as a direct match and shares ordinary move refunds, enemy counters and Masteries.
Keep the target mark on the board through resolution. Only the gem type enters the reserve.
Show the first wave and next reserve only when aiming at a specific cell.

The owner selected 6 Mana for Reforge. In 1,500 paired Act 2 fights with eight drafted Masteries,
raising the price from 4 to 6 increased exchanges without reforging from 37% to 48% and reduced
turns with an exchange from 84% to 75%. Mean duration stayed near 13.5 turns versus 10.9 for Guardian.
These are simulated individual fights with the base bag and no extra relics. Check perceived pressure
to exchange every turn, boss pacing and synergy with Blade Waltz and Phalanx in playtests.

**Owner playtest (v0.4.129).** After a few fights, the owner found Knight acceptable as the
starter and chose to keep the current rules for now. Whether players feel compelled to exchange
every turn remains open. Ask about turns where they considered saving the gem and why they used
or kept it. Frequency alone cannot answer that question.

#### Guardian exploration and ideas for later

The owner wants a starter who teaches ordinary Match-3 combat and remains as rewarding and viable
as the other specializations for experienced players. Knight supersedes Guardian for new runs.
Keep these two concepts for future exploration. Neither is assigned to a hero or approved for implementation.

- **Hold the Line (3).** Once per turn, optionally score a horizontal triple in full but clear only
  the middle gem. The two outer gems stay in place. A matching gem above the gap can set up a cascade.
  Check how to preview gravity and handle enchanted gems that survive the match.
- **Commander (4).** A manually formed group of four or more summons an ally for the rest of the battle.
  The original sketch allows up to three allies. Swordsmen attack, shield bearers add Block and archers
  deal piercing damage at turn end. Consider a Necromancer or another summoner for this mechanic.
  Check whether it rewards stalling and whether the party stays readable beside the board.

#### Plague Doctor exploration and reusable ideas

The owner asked to keep these concepts for future design work. None is assigned to a playable
specialization or approved for implementation.

- **Anatomist (C).** Target individual body parts to weaken specific enemy abilities. This could
  also be a boss or elite mechanic available to any hero. For example, disable a spider's web
  attack or damage its fangs to weaken the bite. Keep the choice distinct from ordinary counters.
- **Mad Scientist (D).** Alternate between a human preparing serum and a mutant with different
  board controls. The mutant could consume a 2×2 area and use its contents instead of matching.
  Explore what preparation and recovery cost, and keep it distinct from Berserker's Enrage.
- **Anatomist + Collector (H).** A successful operation weakens the current enemy and yields a
  specimen that grants a related ability. Limited jars force a choice about which abilities to keep.
  This could give players a reason to seek specific enemies on the map.

- **Momentum (B4).** Park this idea for another use. The direction of the first gem moved in a
  manual swap sets gravity for that swap and its cascades. Reversing the selection order makes
  the same match with the opposite fall direction. Show the direction before committing.

#### Alchemist gravity direction

**Historical prototype, v0.4.132.** The owner selected D with Centrifuge at 5 Mana for playtesting.
Start in Equilibrium every battle. Gravity Shift
costs 3 Mana and persists across turns. Centrifuge spends Mana only on a scoring manual swap.
One horizontal fall and refill precede the usual cascades. Both skills can be used again with moves
and Mana remaining. Indicate the pull and preview only the first match. Leave discovery to the player.

The model used Centrifuge in 25% of eligible opening rounds and 51% with the synergistic eight-Mastery
build. Density Shift reached 73% and 88% respectively and displaced Gravity Shift. Stasis was seldom
useful early. These were paired simulations with a heuristic player, not human playtest results.
**Owner playtest (v0.4.132).** Gravity was interesting, but both skills asked the same question about
the next fall. Planning every swap slowed routine fights and did little to sell the Alchemist fantasy.
Keep Equilibrium, Gravity Shift and Centrifuge available for reuse. Possible homes include a Gravity
Mage or Air Elemental, a boss encounter, an event or a puzzle. No destination has been chosen.

**Owner decision, v0.4.133.** Restore Experimental Formula with normal downward gravity and retain
Plaguebringer's existing kit. Keep the four revised styles for Knight, Berserker, Huntress and Falconer.
Both Doctor reworks are on hold. Preserve the [design notes](DOCTOR_IDEAS.md) and
[gravity prototype with tests](archive/alchemist-gravity-0.4.132.patch) for later reuse.

### Build identity and replayability

The owner chose strong synergies with occasional extreme combinations (B with some C).
Prioritize builds that change which moves players seek and how they use their hero's abilities.
Players should be able to discover different strategies on repeat runs with the same hero.
An exceptionally strong combination is acceptable when it takes deliberate choices to assemble
and is not the default outcome of every run.

Following [build research](BUILD_RESEARCH.md), the owner chose Gem Bag option C for the first sprint.
Pick one of three random gem types to increase, then choose which type to reduce. The
[playtest limits and timing](CURRENT_STATE.md#gem-bag-playtest) are experimental.
Skill evolution remains a future idea. Keystones are on hold.

The owner approved six transformations, explosion option B and the Gemsmith puzzle (option C).
Each enchanted copy keeps its base match type. Blast hits pay base resources and chain through
other specials once. Only actual matches count for match bonuses. The workshop uses the same
blast geometry to teach placement and order. The [playtest tuning](CURRENT_STATE.md#special-gems-and-gemsmith)
is provisional, especially the reward pace, automatic Midas conversions and blast refills.

### Relics rework

The owner approved all owned relics being active together, with no slots or toggles.
Major labels flag rule changes only. Players may skip a displayed relic reward, including a chest.
Skipping after the first boss still leads to the Mastery choice.
An eligible enchanted copy in the Gem Bag unlocks normal random offers immediately.
No guaranteed appearance, special weighting, cooldown or one-time offer. Declined items may return.
Use Sword or Mana for Twisted Compass and Sword, Mana or Bow for Blast Buckler.
Blind event prizes exclude Major relics and Phantom Gloves to avoid forcing control changes or costs.
See the [playtest rules and measurements](RELICS_REWORK.md#playtest-rules).

### Tactical difficulty B, v0.4.63

The owner approved a 20–35% first-run win rate as a playtest target for two acts, with harder
challenges later. Only reports from new players can establish that rate. Keep v0.4.61 as the
comparison for the [new rules](CURRENT_STATE.md#tactical-difficulty-playtest).

Run `node tools/balance.mjs 60 current --pressure` and repeat with `v0.4.61` instead of `current`.
Repeat both commands with `--tactical`. Each uses seeds 1–60 per encounter and hero (Guardian,
Huntress and Doctor), full HP, scripted draft counts, no shops or upgrades. The ordinary policy
weighs immediate matches and basic defense. The tactical policy also considers incoming damage,
marked gems, lock removal, Mana Devour and keeping a move against Blood Hunt.

Mean net HP lost including defeats across 180 isolated fights per cell. All 5,760 fights finished.

| Enemy | 0.4.61 ordinary | 0.4.61 tactical | 0.4.63 ordinary | 0.4.63 tactical |
| --- | ---: | ---: | ---: | ---: |
| Slime | 2.5 | 1.3 | 2.5 | 1.3 |
| Dragon | 35.4 | 34.0 | 37.1 | 35.3 |
| Burrower | 22.6 | 18.3 | 27.9 | 22.6 |
| Wolf | 33.6 | 33.4 | 35.8 | 34.9 |
| Guardian | 32.9 | 27.4 | 39.9 | 31.5 |
| Ent | 11.3 | 11.2 | 17.9 | 16.5 |
| Spider | 5.0 | 4.9 | 8.0 | 7.5 |
| Treant | 38.3 | 35.0 | 48.5 | 37.4 |

Treant wins rose from 128 to 148 of 180 when switching to tactical play in v0.4.63.
Watch Warrior attrition and whether keeping a move against the Wolf is worth the lost tempo.

### Earlier experiments

The owner approved optional in-battle events with light animation to vary runs.
The [Living Encounters playtest](CURRENT_STATE.md#living-encounters) keeps the tactical enemy balance.
On 500 two-act routes with uniform choices and seed 98831, 1,545 of 6,197 regular battles scheduled
an opportunity (24.9%, mean 3.09 per run). This measures scheduling only. The second round may never
start in short battles. Use player reports to judge frequency, reward value and changes in play.

The owner selected **tactical difficulty (B)** for the base game, with a path toward more demanding
unlockable challenges (C) later. This playtest changes two enemy decisions, the early attack cadence
and healing on Potion triples. See [current rules and local reports](CURRENT_STATE.md#dark-dungeon-playtest).
Difficulty selection and unlocks remain future work.

Mean HP lost from full health in isolated encounters, including losses, rounded to one decimal.
The comparison used the greedy policy and seeds 1–12 from `tools/balance.mjs` per hero and enemy.
The five scenario tuples below replace the legacy case list for this measurement only.

| Act / tier index / drafts / enemy | v0.3.85 | Tactical |
| --- | ---: | ---: |
| 1 / 0 / 0 / slime | 1.5 | 2.3 |
| 1 / 0 / 0 / rat | 3.2 | 4.0 |
| 1 / 5 / 3 / orc | 29.8 | 35.6 |
| 1 / 5 / 3 / dragon | 34.4 | 37.3 |
| 2 / 4 / 6 / wolf | 38.1 | 38.9 |

The two Orc bonuses initially stacked, costing 38.4 HP on average. The final variant caps the bonus
at 4 to keep this regular fight below the Dragon in this sample. The Warrior still lost 52 HP on average
against the Orc. Check the hero gap in actual runs before raising pressure further.
These small automated samples do not predict player win rates or the difficulty of a full run.

The Dark Dungeon playtest gives each regular enemy and the elite a visible technique.
The first boss retains its four-turn pattern. See [current rules](CURRENT_STATE.md#dark-dungeon-playtest).
Across 1,000 sampled routes per act, adjacent identical regular enemies occurred on 693 dungeon
and 688 forest routes before the change, zero after it. The comparison used seed 98831,
uniform starts and outgoing edges, with rerolls isolated from the route random stream.
This measures encounter variety only.

**Future proposal, pending owner approval.** Try one visible affix per act with a single
rule and a clear player response. Announce it on entry and show its effects in the swap preview.
Consider optional higher difficulty after a victory. No affixes are active in this build.

The Sprint 3 playtest uses three ranks per Mastery. Each campfire allows one rank increase
or healing up to 30% of max HP. Final values are open to tuning. The amount on the preview
and in combat comes from the same rank definition. Removing a Mastery clears its rank.

Non-draft regular wins and event battles offer supplies. Event encounters do not advance
the regular battle counter. Defeating the final boss goes directly to victory with final gold.
On 1,000 simulated two-act routes, mean pre-final draft opportunities fell from 15.121 to 8.457.
Routes used seed 98831 with uniform starting nodes and uniform outgoing edges, assuming every
combat was won. This measures offers, excludes optional event battles and does not predict win rate.

Owner feedback identified repetitive runs, high starting power, fast power growth and low difficulty.
The previous implementation stacked trait tiers, allowed repeated free casts at two Focus,
offered Rare traits from the first reward, and used a regular Ent as a forest elite.

See [Sprint 1 measurements](SPRINT_1.md) for reproduction commands, the selected caps, rarity rolls,
scaling and encounter outcomes for all three heroes. Test complete runs with human players before
freezing the numbers. The observed Warrior gap and limited number of distinct builds remain open.
