# Plague Doctor design archive

**Deferred by the owner in v0.4.133.** Keep the original Plaguebringer and the recipe Alchemist
alongside the revised Knight, Berserker, Huntress and Falconer. This is a record of experiments,
not a backlog of approved changes. See [live rules](CURRENT_STATE.md) and [decisions](DECISIONS.md).

## What the playtests taught us

- The original Alchemist felt strong but simple. Gravity was interesting, but predicting each fall
  slowed frequent battles. Both abilities asked the same question and the hero felt like a gravity mage.
- Favor a quick gesture with an immediate result and a reason to keep making ordinary swaps.
  Knight inserts a reserve gem, Berserker traces a path, Huntress aims and Falconer hunts.
  With the Doctor, look for a similarly recognizable action even on the first unenchanted board.
- Avoid incentives to spend a free action before every turn ends. The Falconer improved when the
  player could ignore marks. The first Berserker produced too much damage without preparation.
  Keep the discovery of combinations with the player, as in the Huntress playtest.
- For any future test, compare an early fight and a developed build at similar strength.
  Watch when a player deliberately passes up a legal special action and whether it slows ordinary moves.

## Contagion and Plaguebringer

**The owner's favorite unimplemented direction.** Select an entire connected group of at least three
like gems sharing edges. L shapes, squares and stairs work. Keep ordinary swaps. One input idea
is to select two touching gems of the same type to trigger the colony, showing the group only
when the second gem is hovered. Different types still swap. Another option is a single click.

| Variant | Proposed rule | Decision or risk |
|---|---|---|
| A · Natural Contagion | One move, no Mana, no turn limit. Full match effects, Masteries and cascades. Also considered a 2 Mana surcharge or once per turn. | May displace swaps. Test Blade Waltz and Gem Bag weighting. |
| B · Consume Infection | Spend 3 enemy Toxin without a move. Pay base blast effects only. Exclude Potion groups to prevent self-funding. | Competes with Extraction and Overdose. May be unavailable early. |
| C · Patient Zero | One Potion bridges two groups of the same type. Count only those gems for Masteries. Consume the Potion for 1 Toxin. | A + C proposed charging 4 Mana for the bridge. Compare spending Potions as connectors with saving them for Toxin. |
| D · Mutation | For 5 Mana extend one activation diagonally. A safer alternative allows one diagonal jump between colonies. | Very large groups can trigger frequent top-tier effects. |
| E · Outbreak | Infect a few neighbors after a colony clears, using persistent Plague Flask infection. | Avoid another mandatory hunt for marked tiles. |

Other branches included consuming adjacent Potions as extra hits, expanding an ordinary swap into
touching same-type gems for 4 Mana, and letting infected clusters grow before triggering them.
Keep the option of replacing Outbreak while retaining Corrupted Flask, Extraction and Overdose.
At 9 Toxin the player can extract for up to 13 HP or match three Potions for a 25 damage overdose.
A four-Sword colony could instead cost 3 Toxin for 8 damage, leaving six stacks for Extraction.

**Opening board check.** On 10,000 playable neutral 8×8 openings, edge-connected groups of 3+, 4+
and 5+ appeared on 97.66%, 45.22% and 5.76% of boards. A 3+ colony unlocked a gem type unavailable
to any ordinary swap on 27.73%. With diagonals, 4+ appeared on 99.31%, 6+ on 65.08%, maximum 21.
These are opportunity counts, not usage rates or balance simulations. No Contagion code was shipped.
Test a 4 HP Rat and a Dragon preparing Inferno. A real match counts for cooling, blast hits do not.

## Other immediate combat actions

| Concept | Core choice |
|---|---|
| Surgeon · Scalpel | Cut out a pair of touching identical gems for base effects. Keep it for a larger match or finish an enemy now. |
| Aftershock · Second Reaction | Reuse the footprint of the last manual match after refill. Trigger its new contents as blasts. Suggested cost 4 Mana, once per turn. |
| Detonator | Pay Mana to ignite a 3×3 blast at the moved gem. Look for an enchanted chain or preserve a future four. |
| Walking Epidemic | Toxin ticks and decays with each manual move. Accelerate the ticks or extract for health. |
| Pestilence | Infect the next enemy action to reflect damage, disrupt healing, copy a buff or soften a debuff. Purge for relief. |
| Potion Belt | Start with three combat vials. Spend them freely, refill with Quick Brew or Potion fours. Explore fire, acid, frost, smoke, venom, healing and mutations. |
| Throw Anything | Drag a gem to the enemy or hero for different effects. Empty bottles limit uses. A belt could hold the resulting mixtures. |
| Mix & Throw | Combine two ordinary match effects into a single bottle. Each ingredient contributes a fixed value. The oldest can be displaced. |
| Illegal Medicine | Stimulants trade immediate actions or power for delayed costs such as fewer moves, lost Block, Bleed or drained Mana. |
| Chemical Reaction | Cascades fill a persistent three-dose flask. Throw for damage, drink for healing, let the first cascade pick an element, or take a one-turn mutation. |
| Volatile Flask | Detonate a Potion in a cross. Other versions chain neighboring Potions or create movable bombs from Potion matches. |
| Transmutation | Copy a neighbor onto a Potion, or position a moving Philosopher's Stone to transmute four neighbors. |
| Liquid Gold | Bet on the type of a future cascade for a stronger payoff. Watch for analysis time. |

Anatomist, alternate human and mutant forms, collectible specimens and Momentum are recorded
in [earlier Doctor exploration](DECISIONS.md#plague-doctor-exploration-and-reusable-ideas).
Possible pairings included Plaguebringer with Surgeon, Pestilence with Demolitionist, or a separate
Alchemist hero. None changes the current roster.

## Gravity and optional encounters

The [v0.4.132 prototype patch](archive/alchemist-gravity-0.4.132.patch) preserves the actual
gameplay, controls, art, previews and tests relative to the restored v0.4.133 source tree.
It excludes unrelated work, generated version stamps and documentation. On a clean v0.4.133 checkout,
verify with `git apply --check docs/archive/alchemist-gravity-0.4.132.patch`.
If Windows has mixed LF and CRLF files, use
`git apply --check --ignore-space-change docs/archive/alchemist-gravity-0.4.132.patch` on that same baseline.
The [playtest notes](DECISIONS.md#alchemist-gravity-direction) explain the owner's feedback.

- **Gravity Mage / Air Elemental, boss, elite, event, puzzle or Vault.** Equilibrium pulls rows
  1–4 down and 5–8 up. Matches cross the seam. Gravity Shift (3 Mana) switches persistent modes.
  Centrifuge (5 Mana) pulls sideways once, then restores the persistent mode for cascades.
- **Stasis.** Leave gaps after manual matches until Release settles them together in a chosen
  direction. Gaps block matches. Explored 6 Mana, a cheaper first cast and a free opener.
  A free opener risked becoming routine. A paid Stasis was seldom useful in short fights.
- **Other tools.** Dissolve one gem, sink a gem to the edge with Density Shift, place a wildcard
  Catalyst, reverse one column with Polarity or swap distant gems in a column. Density Shift tended
  to consume most of the Mana budget. Momentum uses swap direction to choose the next fall.
- **Two laboratories.** Upper matches prepare ingredients, a stored effect or one of two energies.
  Lower matches spend them. Other versions charge corresponding columns in both directions,
  mirror a swap or clear across the center, or remove a membrane to trigger prepared seam matches.
  Reflection + Synthesis was a candidate for an optional puzzle.
- **Other board experiments.** Extract three gems into a tube and inject a known refill sequence.
  Synthesize distinct types, copy and rotate a 2×2 imprint, use a second board as a refill source,
  or restore a Snapshot while retaining combat outcomes. Watch repeatable Mastery payouts.
  Liquid Matter merged gems into concentrated copies and was declined for this hero.
- **Mad Scientist encounters.** Temporary diagonal matches, distance swaps, pairs, alternating
  gravity, wraparound edges, Sword/Bow fusion or in-place refill. Another direction feeds a
  Homunculus with match effects instead of collecting them, potentially for a future summoner.
