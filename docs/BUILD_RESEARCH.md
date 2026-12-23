# What makes a second run worth starting?

Design consultation for Rogue-Match v0.4.65. No progression change is approved by this note.
The owner's priorities are build identity, encounter variety and replay, then danger and basic matching.
The desired power curve allows occasional extreme combos. Some changes can have a cost, others can be pure upside.

## What we looked for

We compared first-person accounts, discussions with opposing views, design interviews and one small study.
We looked for a move someone remembered, a reason to start again, and a point where the same system became tedious.
These are selected examples. Community posters self-select, reviewers describe individual experiences, and
developer interviews explain intent. None measures retention for our game or identifies the best reward timing.

## Evidence and counterexamples

**Slay the Spire** [Mega Crit][sts] wanted early experimentation and enemies testing different strategies. In
[one Silent run][silent], a player almost removed Grand Finale before realizing their existing draw control made
it work.
Can an earlier purchase change the value of an unexpected offer?

**Across the Obelisk** In [an early-access thread][town], a player could plan so much in town that most drops
lost interest. The developer valued route planning. In [another thread][duo] a co-op pair ended runs already
planning their next theme.
Can players pursue a theme while leaving the second act open? Co-op discussion itself is absent in solo play.

**Balatro** [A reviewer][poker] describes changing cards into Aces after finding Fibonacci and imagining the
next combination. [LocalThunk][thunk] accepts extreme builds but warns against obvious best choices.
Does a new rule change the next purchase? Can a different opening reverse that preference?

**Puzzle Quest** [Steve Fawkner][pq] describes recovering from bad luck by combining spells and board play. [A
mod player][paladin] enjoyed recoloring one gem to set up a four-match and another spell. This example uses a
modded Paladin.
Is a big cascade something the player can set up deliberately?

**Gems of War** [A player][gow] enjoys finding several viable teams and setting up a future move.
[Another][valk] prefers explosions to spending most turns arranging gems.
Is preparation optional, with a quick payoff?

**Demon's Mirror** [A reviewer][mirror] pursued a particular combo across runs, joining card play to cheaper
tile chains. [A newcomer][tiles] expected a board edit to trigger a cascade. The developer explains that chains
are manual.
Does the board respond as the player expects? This game uses chain selection, unlike our swaps.

[Xueying Zheng's 2026 master's thesis][study] compared fictional reward choices with 14 participants.
Six visible cards versus three made decisions feel harder and offered more perceived alternatives.
The stated pool size (40 or 80) mattered less consistently. Future options felt relevant when people could
imagine a specific use. The task covered short decisions. It cannot determine an ideal draft size or replay rate.

## Where our game already has this potential

- The owner's Guardian report (0.4.63) included Greed Pact, Golden Armor, Bribe and Lucky Coin.
  Coins could pay, protect, weaken enemies and prepare a critical hit. Merchant's Blade was absent.
  The Guardian finished the final 13-round fight at 110/110 HP after blocking 130 damage.
  Combat totals cannot tell us whether the player deliberately set up coin matches or enjoyed them.
- [Merchant's Blade, Greed Pact and Golden Armor](../src/data/relics.js) already let a first match of
  three Coins grant 9 Gold, 8 base damage and 6 Block with no other modifiers.
  [Midas Touch](../src/logic/MasteryManager.js) already converts random gems after a four-Coin match.
  More passive damage may duplicate this experience. Check whether a second Coin match is worth preparing.
- [Drafting](../src/logic/RewardService.js) prefers variety and encourages an opening hero trait.
  It does not evaluate how a new offer interacts with the player's relics.
  [Doctor skills](../src/combat/skills/SkillSystem.js) show an alternative kind of choice.
  Consuming Toxin for healing gives up progress toward Overdose.

## Three competing hypotheses

1. **Discovery.** Existing combinations are hard to assemble or see. Try a deliberate offer of existing items
   with one short example of how they work together. Risk: players just follow the example.
2. **Control.** Players want to create the opportunity. Prototype an alternate use of Guardian's Shield Slam.
   Spend the usual resources to stamp a chosen normal Sword into a Coin instead of hitting immediately.
   Show the resulting match before confirmation. Risk: a weak or mandatory extra click. Keep the normal strike.
3. **Identity.** Players want a named commitment. Present an early path with a visible change to the board.
   Keep later rewards open. Risk: every subsequent decision becomes a search for the same recipe.

These are alternatives to compare. No new reward category, slot, artwork series or balance pass is needed
to test the first question. The second and third hypotheses need owner approval before implementation.

## Small comparison before committing to a system

1. Prepare two short Guardian encounters with the same enemy, health, Mana and opening board.
   Use a board where the player can take three Coins now or set up four next turn at a defensive cost.
   Repeat on a different board against a different intent. Alternate order between testers.
2. Compare the ordinary loadout with the three existing Coin relics above. Use the same board positions
   to ask for a first swap before playing. This is a check for changed decisions, not a balance comparison.
   The debug relic panel can toggle ownership. Identical boards require a fixture or a captured position.
3. Ask what they would buy next and why. Offer another short attempt without prompting a particular build.
   Record the intended move, the reason, an actual replay or decline, and the next idea in the player's words.
   An extra attempt in a short session is only a signal, not long-term retention.
4. If the player already invents different plans, try improving access to combinations first.
   If every turn becomes "take any Coins", compare the targeted conversion with the same relics on both sides.
   If the decision changes but players cannot tell what their character became, test the named path separately.
   If players have ideas but decline another run, ask which part they dread repeating before adding content.

[sts]: https://www.gamedeveloper.com/game-platforms/road-to-the-igf-mega-crit-games-i-slay-the-spire-i-
[silent]: https://steamcommunity.com/app/646570/discussions/0/678482693017624943/
[town]: https://steamcommunity.com/app/1385380/discussions/0/3052862273810699018/
[duo]: https://steamcommunity.com/app/1385380/discussions/0/4040356791030516326/
[poker]: https://www.pockettactics.com/balatro/review
[thunk]: https://newsletter.gamediscover.co/p/how-balatro-hit-1-million-sales-in
[pq]: https://www.gamedeveloper.com/business/the-road-to-i-puzzle-quest-2-i-
[paladin]: https://steamcommunity.com/app/12500/discussions/0/1620599015888903961/
[gow]: https://community.gemsofwar.com/t/kafkas-curiosity-whats-to-love/84966
[valk]: https://community.gemsofwar.com/t/looking-for-valkyrie-teams-able-to-complete-warlord-3-challenges/12031
[mirror]: https://www.thesixthaxis.com/2024/09/18/demons-mirror-review-puzzle-quest-meets-slay-the-spire/
[tiles]: https://steamcommunity.com/app/1600910/discussions/0/598524451529758856/
[study]: https://uu.diva-portal.org/smash/get/diva2:2078257/FULLTEXT01.pdf
