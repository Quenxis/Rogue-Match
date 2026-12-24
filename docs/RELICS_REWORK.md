# Relics rework

Design audit of playtest 0.4.89. The owner wants gems and relics to shape builds together,
with occasional rule changes. The audit describes the baseline and proposals.
See [playtest rules](#playtest-rules) for the approved implementation in 0.4.93.

## What is the player deciding?

- Gem Bag changes what is likely to appear. Enchantments change what a tile does.
- Masteries reward a match type and size. Passive effects stack with the best available match tier.
- Give general relics a distinct job. Change what to move, when to spend a resource or what risk to take.
  Keep a few simple safety picks. A player should be able to describe the next move differently after a pick.
- Keep hero starters separate from general loot. They establish the hero's rules before the first draft.

## Evidence

In the owner's unassisted 0.4.74 Huntress victory, 16 fights took 58 rounds. The player chose
enchanted gems deliberately but experienced many chains as surprises. Ten relics including the starter
were equipped at the last boss. Only the last two fights had all ten. The report lists 86 special
activations, 402 collateral clears and 57 cascades in 167 scoring swaps. Of 176 effective healing,
90 came from Potion matches, 37 from blasts, 41 from Regeneration Stone and 8 from Vampire Ring.
The Stone alone supplied 23% of all effective healing despite entering by fight eight. Herb effects
are pooled with Potion matches. This is one run. It measures neither pick preference across players
nor the damage attributable to individual relics. The old run predates other balance changes too.

### Offers are biased before any player choice

[Elite and Act I boss drafts](../src/core/RunManager.js) sort with a random comparator then pop
three items. In two batches of 10,000 calls to `generateEliteRewards()` with the full pool of 21,
Spellstring appeared 512 and 502 times (5.07% pooled), Regeneration Stone 1,862 and 1,906 (18.84%).
A uniform three-card draw would give each 14.29%. These are measured inclusion rates on Node
24.11.1. Exact bias depends on the sorting implementation. They are not player pick rates.

Use sampling without replacement as in [merchant stock](../src/logic/RouteOffers.js) before evaluating
individual picks. Keep the existing three slots, owned and starter exclusions, and 75 Gold fallback.
[Treasure](../src/logic/RewardService.js) rolls a single prize or 50 Gold. Shops show three at 100 Gold
each with a paid restock. Events can name, gamble or trade a relic. Vault grants Gold. A uniform
draft fix does not require changing any of those prices, rooms or reward timings.

### Matched vs blasted

Headless checks with Huntress, Crystal Burrower, no Masteries or initial Block. First true group
via `MATCHES_FOUND` versus isolated collateral via `resolveSpecials`. Excludes the cost and effects
of the initiating blast. End-of-turn checks emit `TURN_END` before any enemy action.

| Three tiles and equipment | True match | Same tiles hit by a blast |
|---|---|---|
| Coins alone | 3 Gold | 3 Gold |
| Coins with Greed Pact, Merchant's Blade and Golden Armor | 9 Gold, 8 damage, 6 Block, Pact safe | 3 Gold, no damage or Block, lose 5 HP at turn end if still unsafe and unblocked |
| Mana at 15 with Arcane Overflow | 6 damage | 0 damage |
| Swords with Tortoise Shell and Mirror Armor | 6 damage, no Shell | 6 damage, then 5 Block and 1 more damage at turn end |

**Confirmed order defect.** Start unblocked with Tortoise Shell, Greed Pact and Mirror Armor.
Match three Bows only. With Shell acquired before Pact, Shell absorbs the 5 penalty and nothing
remains to reflect. With Pact acquired first, the player loses 5 HP, keeps 5 Block and reflects
1 extra damage. [RelicSystem](../src/combat/RelicSystem.js) runs both end hooks in inventory order.
Proposed order for all inventories is Block gains, then penalties, then Mirror Armor if both survive.
Test both orders, a lethal penalty and a consumed Feather. Shell would deliberately cover the Pact
on turns without a Sword match. If that is too strong, revisit this pair after testing a fixed order.

Keep the distinction. The Sword example rewards aiming an explosion. Counting every blast as a match
would remove that choice and multiply unrelated bonuses. Real matches after gravity still qualify.
Only five general relics have an explicit enchanted-gem hint in [BuildGuide](../src/logic/BuildGuide.js).
An existing pairing takes precedence. Without a hint, a reward can show just the new inventory size.
The Greed Pact wording about collecting Gold is particularly misleading. Show **Match Coins this turn**.

### Are there opportunities for board relics?

500 fresh 8×8 boards per setup. A count means at least one opportunity on that opening board.
These are availability checks, not observed use, win rates or predictions about later cascades.

| Bag and enchanted copies | Trigger any special | Prepare a new match | Blast ≥2 Shields | Rotate a line | Adjacent unlike specials |
|---|---:|---:|---:|---:|---:|
| Early Huntress, Bow 2 | 320 | 285 | 187 | 0 | 0 |
| Final Huntress, Bow 2 + Mana 3 | 484 | 434 | 385 | 279 | 281 |
| Even, Sword 2 | 319 | 277 | 166 | 158 | 0 |
| Even, Coin 2 + Shield 3 | 451 | 441 | 0 | 0 | 288 |
| Even, Potion 2 | 324 | 296 | 0 | 0 | 0 |

- Early bag has Sword 5 and Mana 7. Final bag has Sword 5, Shield 5 and Mana 8. Other counts are 6.
  Drawing uses replacement. More base copies alone do not increase the proportion of enchanted draws
  at fixed enchanted counts before match rejection. They can make actual matches easier.
- Use [GridData.initialize](../src/logic/GridData.js) and enumerate 112 adjacent pairs with
  `matchesAfterSwap`. Call [planSpecials](../src/logic/SpecialGems.js) on the swapped board for each
  scoring pair. Count all first-wave triggers including chains. Count only collateral for Shield hits.
- Preparation means swapping a special with an ordinary tile without scoring makes that specific
  previously unmatchable special part of a legal next match. It may have been reachable by a blast.
  Rotation requires the moved Sword to match after vertical movement or Mana after horizontal movement.
  The last column requires a swap of different specials that would not already score.
- No enemy locks, trash, refill or abilities. In-memory Node probes used unsigned 32-bit LCG
  `s = (1664525 * s + 1013904223) mod 2^32`, output `s / 2^32`. Reset to 489 per board setup.
  Draft seeds were 489 and 51981. The probes did not modify the game.

## All 25 relics

[Catalog](../src/data/relics.js) · [combat rules](../src/combat/CombatManager.js) ·
[hooks](../src/combat/RelicSystem.js) · [Masteries](../src/logic/MasteryManager.js)

**Hero starters.** Keep all four through this experiment.

| Relic | Current interaction and risk |
|---|---|
| Enduring Guard | Retains half of leftover Block. Magnetic Shield, Mirror Armor and Countercut support sustained defense. Barricade takes priority and retains all. |
| Blood Rage | Missing HP percentage boosts Reckoning only. Potion blasts and automatic regeneration can undo a deliberate low-HP setup. Keep the damage preview. |
| Quiver of Plenty | Real Bow 4+ refunds one move. A lucky Bow can refund two with the Die. Bow collateral alone gives none. Blade Waltz competes for the same two bonus moves. |
| Corrupted Flask | Potion matches and collateral both supply Toxin at different rates. Plague Flask infection also works for other heroes. Keep overdose and healing rules distinct. |

**General pool.** Keep means retain the mechanic for this pilot. Clarifications do not change power.

| Relic | Current interaction and risk | Proposal |
|---|---|---|
| Merchant's Blade | First Coin group per turn deals up to 8 base damage. Pact triples first, so even three Coins hit the cap. Deep Pockets then adds only Gold. | Keep. Show the cap on the pair. |
| Greed Pact | Triples matched Gold. A real Coin cascade pays the obligation. Blast Gold does not. The 5 damage can consume Block. | Keep. Fix wording and show unsafe state in preview. |
| Golden Armor | First Coin match supplies 6 Block before Blade retaliation. Enables Countercut and Mirror Armor. The full Coin set can replace attack and defense together. | Keep. Watch whether Coins dominate even under threat. |
| Golden Idol | 5 Gold per victory, including late fights with no future shop. Twenty payouts equal the 100 Gold price of one shop relic. No board decision. | First candidate to leave new offers. Do not silently delete existing IDs. |
| Spellstring | Skill then Bow match gives 5 piercing damage once per turn. Battery enables the opener. Recover Arrows can help the next cast. Blast Bows do not spend it. | Keep as the model for readable sequencing. |
| Mana Battery | Starts with 5 Mana. Enables early skills or filling the cap for Overflow. | Keep as simple support. |
| Arcane Overflow | Each excess point from Mana matches deals 2 spell damage. Essence Flow and Mana Surge encourage holding Mana. Blast Mana can fill the bar for the next match. | Keep. Show the cost of casting before a match. |
| Gambler's Die | Reachable match type rerolls each turn. No reward from collateral. Can compete with Blood Hunt and the shared move cap. | Keep. Verify the target after board changes. |
| Phantom Gloves | A non-scoring adjacent swap costs a move. Without a preview it can feel like a misclick. Becomes interesting with a specific blast to line up. | Rework first. See pilot. |
| Crimson Hourglass | Four moves per turn. Spending the last applies 6 Bleed once, even if a later match refunds a move. Stopping early can counter Blood Hunt. | Keep as a high-impact risk pick. Verify last-move behavior with Gloves. |
| Tortoise Shell | No Sword match gives 5 Block at turn end. Skills, Bows and blasted Swords still work. Sword cascades can lose it. | Keep. Explain loss before a direct match. |
| Mirror Armor | Deals 1 damage per 4 remaining Block after turn-end hooks. Rewards Shell, Guard and Golden Armor. Greed penalties can reduce the payout. | Keep. Watch passive kills without attacking. |
| Spiked Shield | Reflects 3 on qualifying enemy hits with prior Block. Similar to Spiked Rim but works with any source of Block. | Keep for comparison. Fold into defensive Masteries only if players see no distinct use. |
| Cracked Shield | First Shield group gets 50% extra Block. An incidental cascade can spend it before a dangerous attack. Overlaps Phalanx. | Test a placement-based alternative in its slot. |
| Heavy Plating | 12 opening Block. Can fuel Guard and Mirror Armor before taking a turn. Often absorbs the full opening threat. | Keep one straightforward defensive pick. Check first-round HP loss. |
| Serrated Fang | First Sword match adds 1 Bleed or 3 if already bleeding. Serrated Edge can prime it on the same hit. | Keep. Show the enhanced trigger. |
| Vampire Ring | Heals 2 per qualifying type per wave. Counts tiles by type, so two disconnected triples of the same type also qualify once. | Align with connected 4+ groups, at most once per wave, or explicitly describe the aggregate. Test first. |
| Healing Herb | Adds 2 healing to Potion matches or deals 2 damage with Corrupted Flask. Larger Flasks instead adds healing or Toxin. | Keep the Doctor distinction. Clarify the card. First merge candidate if healing choices feel identical. |
| Regeneration Stone | Delayed 2 HP at each turn start rewards stalling and disrupts Blood Rage. Large measured contribution in one run. | Separate experiment. Test 2 HP after a turn with no HP loss, once per round, against current behavior. Watch defense snowball. |
| Traveler's Backpack | Grants 25 current and maximum HP on equip. Protected from Forge trading. More survival margin for Blood Rage without a direct multiplier. | Keep as simple safety. Preserve equip-once behavior on load. |
| Phoenix Feather | Consumed to revive at half HP in combat. A safety choice for risky builds. | Keep. Verify preview, consumption and checkpoint. Avoid promising protection from map events. |

## Playtest rules

All acquired relics work together. Greed Pact, Crimson Hourglass and Twisted Compass carry a Major
label to highlight rule changes. There is no equipment limit. Players may skip a displayed relic
reward without payment. After the Act 1 boss, the Mastery choice still follows. A declined relic
can return. Blind event prizes exclude these three and Phantom Gloves.

- Phantom Gloves keep paid adjacent swaps without a match. Once per battle, the first such swap
  between a special and an ordinary gem costs zero. It still needs an available move, respects locks,
  and cannot trigger Crimson Hourglass. Hover shows the price and the actual Bleed gain.
- Blast Buckler replaces Cracked Shield in new offers. Requires an enchanted Sword, Bow or Mana.
  Blasting two or more Shields in a manual swap's first wave grants 4 extra Block once per turn.
  Matched and locked Shields do not count.
- Twisted Compass replaces Golden Idol in new offers. Requires an enchanted Sword or Mana.
  A moved beam gem in the initial match fires along the swap axis. Unmoved, chained and cascade
  specials keep their normal directions. A changed direction appears in the first-wave preview.
- Existing saves retain retired effects. Tortoise Shell pays before Greed Pact and Mirror Armor
  uses remaining Block. Healing, Gemsmith and the shared bonus move cap are unchanged.

Check enchanted copies in the bag when drawing new offers. Board contents and future upgrades do not
count. Unlocking a relic only adds it to the random pool. Existing valid shop stock stays fixed.
Elite choices sample distinct IDs uniformly. With seed 489, three choices and no owned general relics,
19,000 drafts without enchants included each eligible relic in 15.32–16.31% of offers (expected 15.79%).
Neither conditional relic appeared. With one enchanted Mana, 21,000 drafts included Compass 2,976 times
and Buckler 3,031 times (14.17% and 14.43%, expected 14.29%). These figures measure offer frequency,
not player preferences or win rates.

For a short playtest, use Shift+D to enchant Sword and enable Gloves and Compass before a battle.
Hover a non-scoring exchange between a special and a normal gem, then play it. Check the move count.
Try moving a Flaming Sword vertically into a match. Compare the preview and the actual column cleared.
At a chest, skip a displayed relic and confirm the map advances.

### Evidence that would change the recommendation

The strongest case for removing general relics is that passive healing, Block and damage often repeat
Masteries. Merging them would reduce the number of effects the player must remember. That also removes
independent combinations like the Coin trio, skill sequencing and low-HP trade-offs. Moving every effect
to enchanted gems would make a non-Gemsmith route less attractive. One report cannot settle this.

Compare the same prebuilt positions with a normal relic, an improved explanation and a new effect,
one change at a time. Include a conversion-only bag and a hero without enchants. Ask which swap or
skill order changed and why. If the hint alone changes the choice, keep the old mechanic. If players
still pick the same moves and only totals change, trial a smaller general pool before replacing it.
Check if choosing an upgrade changes a later bag trade. Preserve surprise after gravity.

Collect local counts of offers, picks and useful triggers separately from mere ownership. Distinguish
deliberate first-wave actions from cascades. Track capped refunds, effective healing, damage taken and
rounds. Avoid logging every cell. Current reports cannot identify intent. No difficulty changes yet.

### Implementation safeguards

- Share swap validation and geometry between [GridData](../src/logic/GridData.js) and
  [MatchPreview](../src/combat/MatchPreview.js). Only legal Gloves setups get a non-scoring preview.
  Carry coordinates for direct moves only. Verify deadlocks, locks, trash, input unlock and fast-forward.
- Test one hit per tile, ordinary blast refills, Mastery tier rules, Greed before/after Shell,
  order independence, Golden Armor before Blade, Phoenix consumption and end-turn waits.
- [RunSave](../src/core/RunSave.js) validates relic IDs. Retire from new offers first, keep old definitions
  or migrate explicitly. Check shop reserves, event trades, saved maps, guide, report labels and debug menu.
  Do not reuse retired IDs for unrelated effects.
