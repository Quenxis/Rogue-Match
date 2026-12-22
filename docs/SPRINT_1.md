# Sprint 1 — stability and experimental tuning

Branch `codex/sprint-1` starts at `a11a5aa` on dev. No installation or package changes.

## Rules under evaluation

* One successful skill consumes all Focus, even at zero cost. A rejected cast keeps Focus.
  Extraction and Vampiric Blade heal from HP actually removed, excluding Block and overkill.
* Mana caps at 15. Quiver, Blade Waltz and Outbreak share two bonus moves per player turn.
  Reverting an invalid swap uses no bonus and undoes only Bleed from that swap.
  Crimson Hourglass changes the base to four. It triggers once when spending the last move.
* Each connected gem group triggers passives and all owned effects in its highest available tier.
  A five can use the four tier when the player owns no matching five. Parry is tier four.
  Conditional effects such as Executioner still occupy their tier if the condition fails.
* Strength Potion gives +2 damage per Sword in the next Sword group. Enemy Strength decays normally.
  Corrupted Flask grants 3/5/8 Toxin on groups of 3/4/5+. Every 12 triggers 25 piercing damage
  and retains excess. Invulnerability is limited to one hit.
* Both acts use 12 tiers, with a reachable optional Treasure from every start.
  Regular and elite encounters gain one step per four tiers, starting at step zero in Act 1
  and step one in Act 2. A step adds 4% or 5% of base HP respectively, plus one attack damage.
  Thorn Guardian replaces the elite Ent and reuses an existing texture. Bosses are independent.
  Corrupted Treant moves from 300 to 240 HP and its attack values from 20/15 to 16/12.
* Slot one remains utility. Before pool exhaustion, slot two rolls Rare at 10%, 30%, 50%
  across Act 1 tiers 0–4, Act 1 tiers 5–11, and Act 2. Slot three rolls Rare at 30%, 65%, 68%
  and Epic at 0%, 10%, 22%. The remainder is Uncommon. The act transition keeps Epics available.
  Elite and boss relics still precede the Mastery choice.

## Reproduce locally

Node 24.11.1 on Windows. The historical comparison needs Git and the baseline commit in local history.
The CLI reads historical modules in memory with Node module hooks. No checkout or network is required.

```powershell
npm.cmd test
node tools/balance.mjs 120 baseline
node tools/balance.mjs 120 current
node tools/balance.mjs 120 strict
node tools/balance.mjs 120 generous
node tools/balance.mjs 120 stacked
node tools/balance.mjs 10000 baseline --maps
node tools/balance.mjs 10000 current --maps
```

Each profile has 2,160 independent fights. Each hero plays seeds 1–120 in six scenarios with full
starting HP. Real GridData swaps and cascades, CombatManager, skills, RelicSystem and reward drafts
run with compressed timers. The bot chooses a legal swap by immediate tile values and uses affordable
skills with simple conditions. It takes the last offered trait from each prior draft and the first relic
from simulated drafts after 4, 7 and 10 victories. Append `--starter` to omit those relics.
Draft, relic and board randomness are seeded separately. Changing a move changes later random draws.
The CLI runs in its own process and substitutes browser globals and timers there only.

The table reports wins out of 360, mean player turns and mean net HP missing at the end of each fight.
An unfinished fight at the safety limit (40 turns or 100 casts) counts as a non-win.
The original Warrior timed out once against Crystal Burrower. The selected profile had no timeouts.

| Encounter | Tier | Prior drafts | Wins before → after | Turns | HP missing |
| --- | ---: | ---: | ---: | ---: | ---: |
| Slime | 0 | 0 | 360 → 360 | 3.70 → 3.69 | 1.68 → 1.69 |
| Orc | 7 | 4 | 355 → 351 | 7.30 → 7.19 | 20.88 → 24.41 |
| Crystal Burrower | 11 | 6 | 340 → 341 | 16.92 → 15.58 | 19.07 → 17.13 |
| Wolf | 4 | 9 | 354 → 348 | 5.47 → 5.67 | 22.64 → 28.00 |
| Forest elite | 6 | 10 | 330 → 296 | 8.79 → 8.66 | 14.87 → 35.62 |
| Corrupted Treant | 11 | 13 | 87 → 230 | 12.88 → 12.75 | 72.09 → 50.70 |

| Hero | Forest elite wins / 120 | Final boss wins / 120 | Final boss bonus moves per fight |
| --- | ---: | ---: | ---: |
| Warrior | 108 → 92 | 12 → 64 | 0.58 → 0.36 |
| Huntress | 115 → 106 | 39 → 83 | 2.33 → 1.80 |
| Plague Doctor | 107 → 98 | 36 → 83 | 1.38 → 1.15 |

## Why the middle profile

The original elite cost less HP than a Wolf. The final boss then caused a sharp difficulty jump.
The goal was to preserve the opening and get distinct Wolf, elite and boss difficulty without
making the elite almost as punishing as the boss. The three profiles vary several inputs together.

| Profile | Mana / bonus cap | Wolf wins | Elite wins | Boss wins | Elite / boss HP missing |
| --- | --- | ---: | ---: | ---: | ---: |
| Strict | 10 / 1 | 338 | 272 | 242 | 43.95 / 47.40 |
| Selected | 15 / 2 | 348 | 296 | 230 | 35.62 / 50.70 |
| Generous | 20 / 3 | 355 | 325 | 216 | 30.05 / 54.10 |
| Selected with stacking | 15 / 2 | 346 | 296 | 236 | 35.54 / 49.10 |

Strict made the elite nearly as expensive as the boss. Generous left a steeper jump.
The selected curve reduced Rare traits after four drafts from 3.66 to 1.55 on average.
Re-enabling tier stacking alone had a small effect on this policy. The simpler ceiling on
simultaneous effects is the main reason to keep the highest-tier rule for playtesting.

These are controlled encounter results. They cannot establish human run completion rates or isolate
every change. They omit route selection, HP carryover, shops, potions, events, rest and animation timing.
Warrior lags in the forest. Prioritize a human test of defensive play and connected runs before further tuning.

## Map and browser checks

The map audit alternates acts from seed 42. The previous generator had 12,642 unreachable starts
out of 29,930. The new one had 0 out of 29,931, with zero narrow challenge tiers lacking Battle/Event.
The repair can consume extra random numbers. Map populations therefore differ slightly.
With `1000 baseline --maps --act-one` and `1000 current --maps --act-one` the original sample
went from 1,311 unreachable starts out of 2,998 to zero.

Edge headless loaded Phaser 3.80.1 from the CDN. A scripted walkthrough used real scenes, canvas clicks,
in-page calls and debug kills to check both acts, rewards, victory, defeat, restart and all three heroes.
The console reported CDN storage prevention and a missing favicon. Manual pacing and audio remain unverified.
