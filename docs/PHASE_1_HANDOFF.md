# Phase 1 · Stability and controls

[Play v0.4.153](http://127.0.0.1:8766/) on local `dev`.
Phase 1 was prepared on `codex/studio-stability-controls` from `49b3f5c` (v0.4.148).
The owner approved local integration of the full phase including both pilot fixes. Sound Design remains separate.

## Selected Studio work

Compared individual tag deltas with ai-v120 (`6f2af42`) and dev. Adapted only the original game's paths.

- AI 11 / 54. Swaps settle only on their owning live board. Drag previews use the existing hover and second-click
  paths. A tap preserves selection. Release outside, blur, board rebuild and turn end clear it. Shutdown removes
  Phaser, document and bus listeners. No animation, event timing or pricing changes.
- AI 111 / 115. Validate preferences, including JSON null. Also protect the separate combat log settings.
  Remember the exact confirmed slot across failed first writes. View report receives the completed run before
  reset, even when history fails or another checkpoint survives. Standalone history keeps its original ordering.
- AI 114. Stop turn processing on fatal Bleed unless Phoenix Feather revives the hero. Mana Devour grants the
  configured two turns of Strength because its animation already finishes after decay. Leave Hourglass unchanged.
  Studio Riposte has no dev equivalent. Blade Waltz refunded a move during play and the next turn opened with four.
- AI 112 / 120. Left click and touch confirm choices across shared controls, HUD and rooms. Right click still
  cancels aiming. Map inputs alone changed. Route generation and hints remain unchanged.
- AI 108 / 109. First wave shows stored Mana, resulting balance, overflow and newly covered prices after discounts.
  These prices do not promise a legal cast. Lethal outcomes omit them. No random refill or cascade forecast.
- Excluded Scouting, move finders, Studio modes, bonuses, content, balance, progression, settings and audio.

## Pilot fixes added to Phase 1

Patches 01 and 02 came from the v0.4.206 pilot (`ea024b3`).
Both passed `git apply --check --whitespace=error` against v0.4.151. Skipped patch 03 because AI 11
already guards the grid and the lifetime of its view. No progression, loadout or reward rules were imported.

- 01. Enemy effects follow the technique or shuffle hit area below HP and wrap to the next row.
  Player effects sit beside Mana, or below the Huntress quiver. Status tooltips open above the relevant HP bar.
  Browser testing showed that hovering the last stack of Thorns during the enemy turn could leave its
  tooltip behind after expiry. Redrawing the icons now dismisses only the tooltip owned by the removed status.
- 02. Ignore state updates after combat teardown. Stop before enemy status decay on lethal Thorns.
  Check combat ownership and lifetime when receiving victory or defeat and again before opening rewards or results.

## Loading assessment · AI 55 / 72

Keep the current loader. Studio deferred optional fighters and an alternate route absent here. Falconer already
loads its own art on demand. Four forest enemies outside the title screen total about 5.48 MiB of PNGs.
Profile cold startup and GPU memory before considering Act II preloading. Test Continue directly into Act II,
event encounters, failed loads and first-fight stalls. Keep the title Treant available at boot.

## Combined verification · v0.4.153

- Before applying production changes, `npm.cmd test -- BattleGuards.test Guide.test --silent` exposed eight
  lifetime failures and two missing HUD helpers. Both live result paths passed.
- `npm.cmd test -- BattleGuards.test Guide.test ListenerCleanup.test CombatManager.test ForestTechniques.test DungeonTechniques.test RunSave.test --silent`
  passed 145 tests in eight files after the follow-up regressions. `npm.cmd test` passed 491 tests in 43 files.
- The independent code-reviewer approved 01 and 02 with no blockers. Added coverage for the live 332 px HP fill
  and both destroyed owners at event delivery. The expiry regression failed before the tooltip fix.
  The reviewer also approved the follow-up fix and regressions.
- Rechecked in isolated Edge sessions at 1280×720 and 960×540 with controlled combat and storage states.
  Verified Knight swaps, cancellation, reserve, Reforge, Mana cap, map input, Continue, discounted Huntress
  shot, simulated touch, status placement, wrapping and tooltip clearance. On Thorns expiry the tooltip
  disappears. On a drop from two stacks to one it hides until the pointer moves, then shows the updated value.
- Lethal Thorns gave one reward without further enemy decay. Stale state and results left the next battle
  playable. View report showed both fights despite blocked history writes. No page or console errors.
- `node tools/serve.mjs --stamp` generated v0.4.153. Verified the preview version and served modules.
  `git diff --check` and individual checks for untracked files passed with line-ending notices.

## Earlier Phase 1 verification · through v0.4.151

- `npm.cmd test -- RunSave.test RunStats.test ForestTechniques.test DungeonTechniques.test ListenerCleanup.test Settings.test Berserker.test`
  passed 118 tests after the fixes. The initial run had 17 failures with the new regression expectations.
- `npm.cmd test -- PointerInput ListenerCleanup EnchantView RestScene RewardScene Guide Knight Sharpshooter Berserker Falconer`
  passed 129 tests. `npm.cmd test -- MatchPreview Alchemy Knight Sharpshooter Berserker Falconer` passed 90.
- `npm.cmd test` passed 476 tests in 42 files. `git diff --check` and untracked file checks passed with LF/CRLF notices.
  `node tools/serve.mjs --stamp` generated v0.4.151. Checked the local preview and its versioned module.
- Headless Edge via installed Playwright, isolated contexts, controlled boards, HP and storage failures.
  Checked both swap gestures, invalid and Phantom Gloves swaps, cancellation, cascade lock, Knight reserve,
  Reforge, Huntress discount and Longshot, simulated touch, lethal swap, reward, next battle and listener count.
  Mana matched the first wave (3 → 6 and 14 → 15 with 2 excess). No new overlap in the inspected 1280×720
  and 960×540 previews. Checked map hint, secondary clicks, potions, shop, camp, event, Vault, Gemsmith and chest.
  Continue restored the identical checkpoint. A second tab changed then removed the slot after a failed write.
  Neither retry overwrote it. Forced defeat with failed history showed two battles, separate from a one-battle save.
- Independent code-reviewer inspected the diff and new source/tests. Reproduced a missed release over Run stats.
  Added capture-phase mouseup cleanup and regression coverage. Edge verified the next click only selects a tile.
  The reviewer approved the fix and handoff. No page or console errors in passing browser scenarios.
  On v0.4.151 repeated Knight, Huntress, Hourglass, results and DOM release checks. The room and storage
  fault checks passed on v0.4.150 before the final board release fix.

## Integration risks

- A three-way comparison with the uncommitted Sound Design v0.4.156 found one conflict in `GridView.destroy()`.
  Keep Phase 1 drag and listener cleanup and the audio branch's `this.pendingLanding = null` before clearing
  the preview. Recheck one slide per swap, silent clears, one landing per wave, skip and shutdown.
  BootScene and AudioManager are unchanged here. Regenerate Version.js after integrating audio.
- Save format 1 is unchanged. Tabs on the same origin share one checkpoint. A read and write are not atomic.
  Denied writes cannot persist progress. Test new runs in a separate profile to keep an existing checkpoint.
- No physical touch device, other browser engines, full campaign, simultaneous storage race or audio integration test.

## Changed files

All source names below end in `.js`. Tests end in `.test.js`.

- `src/combat/` CombatManager, MatchPreview
- `src/core/` RunManager, RunSave, RunStats, SettingsManager, Version (generated)
- `src/scenes/` BattleScene, EventScene, GemsmithScene, HeroSelectScene, MapScene, RestScene, RewardScene, ShopScene,
  TreasureScene, VaultScene
- `src/view/` CombatHud, CombatLogView, CombatView, EnchantView, GemBagView, GridView, HudArt, MasteryDeckOverlay,
  MatchPreviewView, PointerInput (new), RagePanel, ReservePanel, RouteUI, RunStatsView, RunSummary, ShotPanel, TopBar
- `tests/` BattleGuards (new), DungeonTechniques, EnchantView, ForestTechniques, Guide, ListenerCleanup,
  MatchPreview, PointerInput (new), RestScene, RunSave, RunStats, Settings (new)
- `HANDOFF.md`, `docs/UI_REWORK.md` and `docs/PHASE_1_HANDOFF.md` (new)
