# Rogue-Match 0.4.0 · Playtest candidate

Changes since 0.3.94. The owner will decide on acceptance after playtesting.

## Added

- **The Ember Forge, Act 1.** See the prize first. Use the arrows to choose a spare relic to melt
  down, pay 85 Gold to keep the whole collection, or earn 12 Gold at the bellows.
  Hero relics and Traveler's Backpack cannot be traded. With no spare, the first option
  offers a Strength Potion instead, subject to belt capacity.
- **The Whispering Willow, Act 2.** Compare an owned Mastery with its next rank. Spend a Mana Potion
  or 12 HP to train it. The blood option can kill the hero. Rest for up to 8 HP or leave instead.
  Fully trained or ineligible Masteries do not appear in the selector.
- **Sun & Moon.** In a regular fight, two marked gems offer 14 Gold or 7 Block.
  The first wave that scores either gem resolves the choice. Score both in that wave for both prizes.
  Marks follow their gems. They last one player turn. A board without two independent choices
  gets a Golden Gem instead. Gold from the Sun does not satisfy Greed Pact.
- The two map events have animated emblems, map hints and before-purchase previews.
  Sun & Moon has animated marks, first-wave previews and entries in Run stats.

## Changed

- The top bar shows up to 15 relics per page with fixed spacing. Click the left or right side
  of the page indicator to browse. Spent effects dim. Hover for the current condition.
- Only Gambler's Die needs a target below the board. It disappears when claimed or capped.
- The first-wave breakdown names up to five contributing sources and counts any others.
  Quiver of Plenty, Cracked Shield, Greed Pact, Corrupted Flask and Healing Herb now signal
  their direct match effects to the preview and top bar.
- Each act now rotates five map events. The four combat challenges share the previous schedule
  of one slot per four regular battles. The enemy roster, combat tuning and victory rewards are unchanged.
- Existing saves retain their schedule. Start a new run to draw from the full challenge pool.

## Fixed and verified

- Removed lingering top bar shutdown listeners. Greed Pact explicitly requires a Coin match.
- Added checks for swap previews, combat flags, event costs and eligibility, alternate offers,
  Sun & Moon single and double payouts, and minor version stamping.
- The preview command supports an explicit milestone via `node tools/serve.mjs --stamp --series=0.4`.
  Normal loads and `node tools/serve.mjs --stamp` still use automatic patch numbering.

## Short playtest

Use a fresh run in a separate browser profile or private window to keep an existing checkpoint intact.
Debug shortcuts change the current run. The Forge and Willow shortcut consumes an available non-boss node.

1. Choose Huntress. On the map open Shift+D → Relics and add Merchant's Blade, Spellstring and
   Gambler's Die. Under Cheats select Next battle · Sun & Moon. Enter a regular battle.
2. Select a gem and hover over the adjacent swap. Compare the marked rewards and actual totals.
   Try to combine the marked targets. Check the die indicator, spent relics and next-turn reset.
3. On the next map use Shift+D → Cheats → Play Forge / Willow. Check the offered relic and cycle
   the item to trade. Finish the exchange and check the book.
4. With an owned Mastery, use Jump to Next Act on the map, then Play Forge / Willow.
   Compare the two ranks. Check the health or potion cost, then return to the map and reload.
   Continue should preserve the rank and payment.
5. For pacing and balance, play a separate run without cheats. Note any room where you feel
   there was only one sensible choice and copy the report from Run stats.
