# UI rework — desktop playtest

Local `main` preserves v0.4.133. The initial UI rework from `codex/ui-rework` is part of local `dev` at v0.4.148.
Base further UI work on `dev`.
Read [AGENTS](../AGENTS.md), [handoff](../HANDOFF.md) and the [decision](DECISIONS.md#ui-review-after-hero-identity).
Check the current branch and working tree. Reuse the local preview at `http://127.0.0.1:8766/`.

## Playable pilot

### Desktop flow — v0.4.146

- New run opens three heroes with two styles each. Continue restores the map save. Confirm replacement
  only after selecting the new style. Recheck the checkpoint if another tab changes it during confirmation.
- The gear opens Settings → Main menu. Confirm before discarding progress inside a room, after a failed
  save or when the checkpoint no longer matches. The save format and map-only save points are unchanged.
- The map highlights reachable rooms with colored art. Future nodes use simpler marks and the boss
  has a distinct silhouette. Hover an available room for details. Keep the bag for the merchant.
- In the shop select an item to inspect it before buying. Selling from the belt takes two clicks.
  Restock replaces unsold relics. Select a reward card, then confirm with Take. Skip relic remains separate.
- Run history and View report use the existing HTML report. The build book includes Masteries,
  relics, bag composition and match-size filters. Shared controls also cover camp, treasure, events,
  Vault, Gemsmith, gem exchange and enchantments.

### Shared presentation

Use the stage paintings, smaller enemies, forest cast and first boss as references. Keep the UI independent
of a specific biome. Avoid basing the identity on Warrior, the dragon or current gem shapes. Use the actual
board coin for currency. Preserve the pilot book, gear and help controls. Only combat has the log scroll.
`HudArt.js` and `assets/ui/huntress.svg` provide that header. `RelicArt.js` supplies item illustrations,
`assets/ui/rooms.svg` the route marks. `RouteUI.js` provides dark cut-corner panels, brass accents,
Constantia titles, Calibri body text and rectangular click targets.

### Shared combat HUD — v0.4.148

All six styles and legacy Guardian use `CombatHud.js`. Choose the loadout's `styleName` for the
selection tab and the player HP label. Keep intent values above enemies and counterplay below HP.
The compact skill strip uses original skill art and live costs. Knight's reserve panel replaces the
skill tray when Reforge is equipped. Keep the name, HP, Mana, status row and move controls aligned.

- On Falconer verify both Hunt and Talon Strike, targeting, Esc, the Marked Prey counter and Focus costs.
- On Knight check reserve click, drag and Reforge. On Berserker check Rage pricing and Enrage exit.
- On Plaguebringer check the Outbreak bonus glow and Extraction. Check both brew levels on Alchemist.
- On Huntress verify the quiver, arrow discount and shot previews. These controls are specific to Longshot.

### Huntress reference

- Keep the live 8 × 8 grid, its current symbols and the existing 70% black backing. The mockup's
  alternate tiles are outside the pilot. Use the environments and enemy silhouettes for visual reference.
- Compare Huntress and Dire Wolf at 1920 × 1080 with a dungeon encounter at 1280 × 800.
  Mana, arrows and the discount sit under player HP. The enemy action and value sit above the fighter.
  Player statuses such as Thorns align to the right of Mana. If the quiver occupies that space,
  start the icons on the next row. Hovering a status shows its tooltip above HP.
  The scroll opens the combat log when enabled. The move count and End Turn remain at bottom right.
- As of v0.4.142, show only the board sword or shield and the action value above the enemy.
  Keep the full hover area invisible, without a backdrop or underline. Technique icons sit below enemy HP.
  Enemy statuses share this row, following the active technique or shuffle icon. Wrap excess icons
  below the row. Show status tooltips above enemy HP to keep the counters and End Turn visible.
  Hover either the action or the technique row to see the same explanation and current value.
  During Blood Hunt, spending the final move activates the fang and updates the attack total.
  During Soul Roots, framed gems are outstanding matches. Each one cleared reduces the next Heart Pulse
  bonus by 4 without changing the current attack.
- Aim Longshot and hover a destination. Resource arrows show spending before the match resolves.
  A simple hit shows first-wave HP loss beside the board. Multi-effect results retain the full breakdown.
  Check Double Draw undo and confirmation, an open settings panel and the wolf's final-move bonus.

`CombatHud.js` and `assets/ui/huntress.svg` supply the pilot art and layout. CombatView and ShotPanel
still handle the existing actions. No changes to damage, costs, progression or saves are required.

## Coverage

| Area | States to compare |
| --- | --- |
| Entry and exit | Hero selection, six styles, Continue, overwrite confirmation, defeat, victory, run report |
| Map and rooms | Route choices, shop, event, rest, treasure, Vault, Gemsmith, rewards, Masteries and skips |
| Combat | Both acts, six kits, enemy intent, moves, resources, aiming, previews, cascades, effects, End Turn |
| Shared controls | Top bar, relics, potions, build book, guide, settings, tooltips, combat log and run stats |

Compare at 1920 × 1080 and 1280 × 800. Check that overlays block underlying actions. Verify the log
setting with the book and help controls, switching between available rooms, three-digit gold and a
full belt. Keep hero balance stable while comparing desktop readability with the owner.
