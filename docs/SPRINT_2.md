# Sprint 2 • Mastery choices

## Playable experiment

All heroes can draft Barbed Tips (pierce bonus against Block), Recover Arrows (Mana),
Rupture (Vulnerable), Pinning Shot (Weakness) and Broadhead (damage and Bleed).
Bow statuses apply after damage. Passives combine with the highest owned applicable match tier.

| Hero | First option | Second option |
| --- | --- | --- |
| Warrior | Brace rewards defending against an attack | Countercut rewards keeping Block |
| Huntress | Clear Sight uses the Aimed Shot sword limit | Quick Draw converts Sword matches into Mana |
| Plague Doctor | Antidote rewards repeat Potion matches | Septic Blade rewards building up Toxin |

These are optional Uncommons. Only the current hero's cards can appear or activate.
Each draw rolls rarity first, excludes owned cards and duplicates, then prefers fresh cards,
an opening hero card if none was offered yet (Act 1, tier 0), and different gems.
A depleted pool can repeat a previous offer. Starting a new run clears draft history.

## Narrow check

Compared the uncommitted Sprint 1 snapshot and Sprint 2 in Node. For each of the three heroes,
sampled 100 pairs of tier 0 and tier 1 drafts in Act 1, taking utility between drafts.
The pool started empty of owned traits each time. Both versions used the same random stream
(LCG seed 13, multiplier 1664525, increment 1013904223, modulus 2^32).

| Observation | Sprint 1 | Sprint 2 |
| --- | ---: | ---: |
| Pairs with a repeated trait | 99/300 | 0/300 |
| Drafts with two traits of one gem type | 88/600 | 0/600 |
| Openers with a hero trait | 0/300 | 286/300 |
| Rare slots | 260/1200 | 260/1200 |

This samples early offers only. Hero balance, pacing and art direction await player feedback.
The Sprint 1 full-run figures describe the earlier build.

## Combat art placement

Each act pairs a background with a floor height measured from the top of the canvas.
Keep clear standing areas centered at 18% and 82% of the width, with both feet on the same plane.
The floor is at 68% in the dungeon and 69.5% in the forest. The HUD has its own vertical offset.
For each texture, measure the lowest solid foot row and the span of the feet, ignoring transparent
padding. Store normalized values in `FOOTPRINTS` in `src/view/CombatView.js`. The contact shadow
uses the measured width and center and follows horizontal movement. Leave painted shadows out of sprites.

## Thorn Guardian sample

The current in-game sample is `assets/entities/thorn_guardian_cursed_v2.png`. A transparent edit
of `thorn_guardian_cursed.png` using built-in image generation removes the bright rim.
Keep dark ink at the outer edge of future forest sprites. Combat rules are unchanged.

### Edge cleanup prompt

Make a precise edge cleanup edit to this transparent 2D game sprite. The attached sprite has a faulty thin white and icy-blue bright rim tracing every external edge like a sticker. REMOVE this pale rim entirely, including the edges of all negative spaces between the legs, arms and horns. Replace only this rim with a continuous clean solid BLACK ink contour (#0e0814), approx 6 pixels at 1254px. Transparent pixels must meet near-black ink everywhere, with dark antialiasing. No rim light, cyan highlights, bright border, white fringe, glow along silhouette, halo, matte, specks, background or cast shadow. Keep every other detail as unchanged as possible: exact stance, identical proportions, shape, bark, dark plum moss, silver-lavender interiors of the horns, magenta eyes and inner glowing purple fissures, same illustration, same square canvas and margins, both feet at 96% image height, full figure. Transparent PNG for compositing over a very dark forest. Do not redesign.

### Cursed variant prompt

Edit this transparent game sprite for Act II, The Cursed Forest. Preserve the same entire Thorn Guardian, exact broad silhouette, chunky ink contours, rigid cel-shaded graphic shapes, left-facing stance, horn pattern, two flat root feet on a shared baseline, and square tight crop. Change the palette and surface detailing: weathered, near-charcoal umber bark in cool indigo shadows with desaturated mauve-brown lit planes, bruised dark plum moss, pale silver-lilac thorn tips, very bright toxic magenta-violet eyes, and a few striking, bold angular glowing violet cracks carved INTO the trunk and forearms suggesting a curse spreading from within. Thin cold moonlit edges to stand out against a dark teal background. Strong value contrast, clear at 220px. Entire isolated creature only. Transparent empty background, no stray pixels, no shadow, no aura, no ground or scenery, no text, no border.

### Original sample

Built-in image generation, transparent PNG at `assets/entities/thorn_guardian.png`.
Style reference from the project at `assets/entities/orc.png`. Previewed in the Act 2 encounter in Edge.
The approved dark outline and palette informed the [remaining forest sprites](FOREST_ART.md).

## Forest follow-up • v0.3.59

Giant Spider, Dire Wolf, Rotten Ent and Corrupted Treant now have their own sprites.
The prior Thorn Guardian sprite remains in use. Attack patterns, rewards and combat stats are unchanged.
## Forest techniques

Thorn Guardian's display scale increased from 1.05 to 1.18. Technique icons use a dark contour
and Soul Roots shows its target gems without frames. Hover the technique icon beside
the attack or Block value for the rule and live progress. The sword and shield have separate
action tooltips. A gray icon means the special effect is currently countered. Blood Hunt
regains color when the last move is spent. A player turn includes swaps, skill matches and cascades.

| Enemy | Technique | Resolution |
| --- | --- | --- |
| Thorn Guardian | Cursed Seed | Match the marked gem to prevent 12 Block and 2 Thorns and deal 8 piercing damage to the Guardian (10 with Vulnerable). |
| Giant Spider | Web Bite | Each remaining lock adds 2 damage, capped at 4 extra. Match locked gems to reduce it. |
| Dire Wolf | Blood Hunt | Spending the last move adds 5 damage. Ending with a move left avoids the bonus. |
| Rotten Ent | Sap Rise | Gains 12 Block and heals up to 8 HP. A Potion match cancels only the heal. |
| Corrupted Treant | Soul Roots | Deals 8 damage. Match up to two indicated gem types. Each remaining root adds 3 damage to the next pulse. |
| Corrupted Treant | Heart Pulse | Deals 20 damage plus root bonuses. Match three different gem types to reduce the hit by 6. |
| Corrupted Treant | Thornfall | Deals 10 damage and locks three gems. A connected match of four or more prevents the locks. |

The Guardian opens with a seed, then attacks, locks four gems, attacks and gains Strength.
The Spider alternates Web Shot and Web Bite. The Treant repeats the three moves above in order.
Soul Roots selects distinct types individually reachable by legal swaps when the turn begins.
If all roots are cut or none are available, Heart Pulse leaves the crystal glowing for Thornfall.
During that turn the Treant is Vulnerable (+25% damage taken). Existing Vulnerable duration is preserved.
Wolf and Ent use weighted choices. Base attack values and patterns are experimental.

Seed selection simulates legal swaps on the current board. The ring follows the chosen gem by ID.
If the board is rebuilt and the target disappears, neither penalty nor recoil applies.
An intact seed grows spikes on the Guardian's forearms. Each hit the Guardian survives
triggers Thorns even when fully blocked. Thorns decay by one at the start of the Guardian's turn.
Values live in `src/data/enemies.js`. See `src/combat/EnemyTechniques.js` for progress
and `src/combat/ForestTechniques.js` for forest outcomes.

### Forest combat effects

`src/view/ForestEffects.js` follows the same technique state as the icons. The Guardian's thorn
blooms while the seed is present and scatters only when broken. Blood Hunt lights the wolf's eye
while the extra damage is active. Web Bite links visible lock overlays below the gems.
Sap Rise draws light into the Ent during its existing 600 ms heal slot. Blocking the heal
with Potions prevents the effect. The Treant's exposed heart still pulses in `CombatView`.

### Original Guardian generation prompt

Create one original game sprite of the Thorn Guardian, a hulking forest elite. Use the orc only as a style reference for black ink contours, clean hand-drawn cel shading, scale and left-facing stance. A walking gnarled oak stump with heavy root legs, massive asymmetric thorn-club forearms, a small vicious face carved into the trunk with bright amber eyes, a crown of hooked ivory thorns and clumps of muted green moss. Readable bold silhouette, warm bark highlights and dark brown shadows, no human gear. Full body facing left in three-quarter side view, feet aligned at the bottom, centered with little padding, square canvas, transparent background. No floor, shadow, scenery, lettering or border.
