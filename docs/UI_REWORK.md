# UI rework — opening brief

**Starting point** — v0.4.133 on local `dev`, with `codex/ui-rework` for the new chapter.
Read [AGENTS](../AGENTS.md), [handoff](../HANDOFF.md) and the [decision](DECISIONS.md#ui-review-after-hero-identity).
Check the current branch and working tree. Reuse the local preview at `http://127.0.0.1:8766/`.

## First assignment

Conduct a team review before changing the game. Capture the player-facing screens and important interaction
states in the running build. For each, record what players need to decide, what works, what gets in the way
and which shared controls could address several issues. Rank findings by player impact and effort.
Report concisely in Czech. Preserve disagreements and give the owner a recommendation.

- Design reviews information hierarchy, discovery and control clarity. VFX compares shapes, materials,
  contrast and motion with the actual art. The executive advisor weighs first impressions and scope.
- Architecture maps shared components and input ownership. QA checks scaling and interaction states.
  The reviewer flags regressions, especially actions triggered through overlays. The lead combines findings.

## Coverage

| Area | States to compare |
| --- | --- |
| Entry and exit | Hero selection, six styles, Continue, overwrite confirmation, defeat, victory, run report |
| Map and rooms | Route choices, shop, event, rest, treasure, Vault, Gemsmith, rewards, Masteries and skips |
| Combat | Both acts, six kits, enemy intent, moves, resources, aiming, previews, cascades, effects, End Turn |
| Shared controls | Top bar, relics, potions, build book, guide, settings, tooltips, combat log and run stats |

The game opens directly on hero selection. Compare a dedicated title menu with keeping quick access to heroes.
Continue and starting a new run must be easy to distinguish. Check both Phaser and HTML overlays.
Start with `src/core/Game.js`, `src/view/TopBar.js`, `RouteUI.js`, `UIHelper.js` and `CombatView.js`.
Nine scenes share the top bar. Settings visibility currently affects Knight and Huntress input.

## Findings to investigate

An initial 1280 × 800 pass covered hero selection, map, settings and Knight in Sunken Gaol and Cursed Grove.
The red End Turn competes with health and threats. Mana fades against busy scenery. The top bar and map
use emoji alongside illustrated items. Compare those with the newer reserve panel and settings dialog.
The full audit is still pending.

## Proposed design review

After the audit, compare distinct art directions using the same game content. One candidate borrows ink
outlines, steel and restrained brass highlights from Knight's shield. Keep the board and silhouettes clear.
Check whether a player can read enemy intent, remaining moves and available actions without being told
which match to play. Check hover, pressed, disabled and targeting states without relying on color alone.

Suggested first sample — Knight against the Young Dragon, with the top bar, intent, reserve, moves and End Turn.
Compare with the current screen during effects and against Cursed Grove at 1920 × 1080 and 1280 × 800.
Also check that opening settings blocks underlying actions. QA favors an early checkpoint review on hero
selection with a saved run. The owner still chooses the direction and first sample.

Once approved, document reusable type, spacing, colors, frames, icons, button states and motion.
Agree on rollout order before replacing screens. Keep gameplay and hero balance stable during this review.
