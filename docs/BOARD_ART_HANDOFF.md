# Location frames, board preferences and Steel and Leather gems

**v0.4.181** checkpoint on `codex/board-art`, based on local `dev` at
`d49c7d32f5788fb9d4202b48ed08f32d7be539cb` (v0.4.163).
Playtests used `node tools/serve.mjs 8769` in `C:/Users/bidac/.codex/worktrees/7ae2/Rogue-Match`.
This supersedes the board-only v0.4.166 sword experiment.

## Selection and swap previews in v0.4.184

- Isolated branch `codex/board-followup` from local `dev` at `3647c81` (v0.4.181), same worktree and port.
  Selection lifts a display copy with gold corners. Scoring swaps show both landing cells, including
  any new special. Outlines use the source gem's blast color. Nova hits inside an area use an inset.
  Hovering a special shows its footprint. Locks retain blue highlights. No extra preview icons.
- Hit areas and resolver rules are unchanged. ID-based marks use `GridView.displayedGem` during swaps.
  Chest seals stay on their cells. Conversions clear invalid projections before replacing the sprite.
  Reserve and skill panels keep their own targeting visuals.
- `npm.cmd test` passed 626 tests across 50 files. `git diff --check` passed with EOL notices.
  Independent review approved the marker and replacement fixes. Verified `node tools/serve.mjs --stamp`,
  served modules, build URL and watermark. No console errors in disposable Edge profiles.
- Evidence in `20-move-preview/` under the root below, including `triple-1-1280-preview.png`,
  `nova-2-960-preview.png`, `bomb-2-960-preview.png` and `falcon-2-960-preview.png`.
  Use the Shift+D layout below without specials. From (4,5), move down for a Sword triple, or first
  place a Sword at (5,6) for a beam creation. For the combo place a Sword Nova at (4,5) and a Mana
  Bomb at (4,4), then move left. Cancel and repeat by click and drag.
- Act I at 1280 × 720 and act II at 960 × 540 covered those cases, beams, Bombs, a chain, two Bombs,
  a lock, Reserve, Sun & Moon and Marked Prey. The conversion check injected the item update directly.
  No full run, physical touch device or exhaustive skills pass.

## Shattering Bomb in v0.4.181

- Implemented the selected B study from `15-bomb-study/bomba-porovnani.mp4`. BombArt draws the
  gathering shards, short burst, outgoing fragments and sparks on BlastArt's masked layer. Each path
  follows the first resolved hit, including expanded combos. Rules, timing, RNG and falls are unchanged.
- `npm.cmd test` passed 619 tests in 49 files. Independent review passed. `git diff --check` passed
  with a Version.js EOL notice. Verified the generated stamp, build URL, browser watermark and served modules.
- Evidence in `16-bomb/bomba-kombinace-181.mp4` under the root below. Disposable Edge profiles used
  the controlled Shift+D layout in both acts at 1280 × 720 and 960 × 540 respectively. Drag (4,5) left
  with a Sword or Potion Bomb, or place a Mana Bomb at (1,2) and drag left for the corner.
  Also checked Explosive Beam, Nova Combo, Chain Blast, a beam → Bomb → column chain and animation skip.
  All eight boards settled with 64 sprites, no remaining wave or console errors. No full run or stress
  benchmark of mass detonations. The pre-swap summary still uses one highlight color across combo effects.

## Nova activation in v0.4.180

- NovaArt draws a four-point flare, curved strands, a synchronized flash and fading stardust. It uses
  the masked BlastArt layer and the resolved clear list. Surviving locked gems receive no strands.
  Link brightness decreases on crowded boards. Same-type Double Nova keeps its extra area highlight.
- Chain impacts preserve the incoming Nova strand at the special's origin. Simultaneous triples on linked
  cells wait for the flash. Other colors retain triple sparks. No changes to rules, RNG or cascade timing.
- `npm.cmd test` passed 618 tests in 49 files. `git diff --check` passed with a Version.js EOL notice.
  Independent review covered the diff and untracked art code. Added the suggested simultaneous triple test.
  The stamp, browser watermark, URL and served source matched v0.4.180.
- Evidence in `14-nova/nova-180.mp4` under the root below. The silent video compares v0.4.178 with
  v0.4.180, then shows two colors of Nova and a chain. Use the Shift+D layout below without the four
  existing specials. Paint a Sword or Mana Nova at (4,5) and drag left. For the Sword chain, place a
  vertical Sword at (3,7) and a Sword Bomb at (7,6). Random refills can differ after the initial wave.
- Disposable Edge profiles covered act I at 1280 × 720 and act II at 960 × 540, a corner Nova, 29 Mana
  targets, skip, two same- and different-type Novas, a beam triggering Nova, Nova with a Bomb, and a
  controlled lock. No browser console errors. No full run, other browser engines or exhaustive skills pass.

## Beam and Bomb activation in v0.4.178

- The new masked BlastArt layer draws two moving beam fronts or an expanding shockwave in the gem's
  color. Only cleared cells emit fragments. The earliest hit determines the color and clear time at an
  intersection. Pre-existing Nova art, including the area in a same-type Double Nova, stays separate.
- Only visual timing inside the wave changed. Sprite clears finish within the 300 ms resolution window.
  No camera shake, random draws, sound changes or changes to targeting, activation rules or fall timing.
- `npm.cmd test` passed 612 tests in 49 files. `git diff --check` passed with a Version.js EOL notice.
  Independent review covered the actual diff, untracked source and tests, then the intersection and Nova fixes.
  Verified the stamp, browser version, URL and served files in disposable Edge profiles on port 8769.
- Evidence under the root below in `13-gem-activation/`. The silent `activation-178.mp4` compares the
  horizontal Sword beam and Potion Bomb against v0.4.175, then shows the Mana column and a three-step chain.
  The before and after runs use the same controlled start. Random refills can differ after the hit.
- Shift+D layout below without the four starting specials. Set (4,5) to the desired special and drag left.
  For the chain, add a Shield Bomb at (4,7) and a vertical Sword at (3,7). Also checked a corner Bomb,
  skip during activation and Nova triggering a beam on v0.4.177. Final checks included Cross Blast,
  Explosive Beam, Double Nova and the three-step chain. All settled at 64 sprites without console errors.
  Tested act I at 1280 × 720 and act II at 960 × 540. No full run or exhaustive hero and relic coverage.

## Special gem formation in v0.4.175

- Restored the original Phaser `Bounce.easeOut` for gravity and refill, unchanged from local dev.
  The approved triple sparks remain. Creation and activation have separate effects. Activation is unchanged.
- ShapeGems exposes the existing intersecting groups to GemFormation. Only the contributing gems send
  light to the resolved reward cell. A masked layer holds that light until the actual creation event,
  then shows a directional ring for 185 ms before the fall. No additional wait, random draw or input lock.
- `npm.cmd test` passed 603 tests in 48 files. `git diff --check` passed with a Version.js EOL notice.
  Independent review covered the diff, new sources, tests and long-leap adjustment. The playtest stamp,
  browser watermark, URL and served source matched v0.4.175. No console errors in isolated Edge profiles.
- Evidence in `12-gem-formation/` under the root below. `gem-formation.mp4` shows controlled Shift+D
  matches from v0.4.174 at 1× and 0.4×. Act I at 1280 × 720 shows a Sword row and Coin Nova. Act II at
  960 × 540 shows a Mana column and Potion Bomb. The column dropped one cell and the Bomb two. Also
  checked skip during formation, ordinary triples, cascades and cleanup to 64 aligned sprites.
- v0.4.175 delays the start for a long Bloodstone leap to 155 ms within the same 295 ms gathering window.
  Retested with a three-cell moveBloodstone call forming four Bows and a regular Potion Bomb in act II.
  Simultaneous formations are covered by grouping tests. Midas Touch and full runs remain unverified.

## Earlier gem motion in v0.4.173

- The experimental single recoil was retired in v0.4.174. Delay, duration and settle window remain
  200, 400 and 900 ms respectively. Overlays move with the same tween.
- Ordinary triples briefly grow by 8.5% before shrinking. Five tinted sparks per cell share one masked
  graphics layer per wave. The effect uses no random draws and stops on skip or teardown. The view reuses
  the existing line finder, excluding intersecting lines, longer lines, triggered specials, blasts and paths.
- `npm.cmd test` passed 597 tests in 48 files. `git diff --check` passed with a Version.js EOL notice.
  Independent review approved the motion diff and new files. Verified the served source and v0.4.173 in Edge.
- Under the evidence root below, `11-gem-motion/gem-motion-173.mp4` compares the actual board render before
  and after, twice at real speed and once at 0.4×. The Shift+D layout below used ordinary Potion drops in
  columns 3 to 5. Drag (4,5) down to clear three Swords and then three Potions. The first and second acts
  were checked at 1280 × 720 and 960 × 540 respectively in isolated profiles. Both finished with 64 aligned
  sprites, two moves and no extra graphics. The browser console was clean.
- A three-cell Bloodstone leap tested via moveBloodstone revealed an early flash. Long arrivals now use
  the later shot window within the same 300 ms resolution. Checked the corrected landing with three Bows.
- Additional controlled checks on v0.4.172 covered skipping during the burst, a four-match and a Nova chain. No triple
  sparks were added to the four-match or the Nova wave. Full runs and all hero skill combinations remain untested.

## Board update in v0.4.170

- Forged Steel and Location frame On are the defaults. Settings in the menu and in combat offer the same
  four live texture samples. Matte Slate, Smoked Glass and Midnight Velvet use a cached, softened slice
  of the act scenery. The glass effect is static so animated stage lights do not move under the gems.
- Location frame picks gaol chains or forest branches from the battle backdrop key. Off and unmapped
  backdrops use plain metal. Bosses inherit the act frame. No boss-specific work was done.
- The 918 px frame PNGs in `assets/ui/` surround a 726 px grid. Keep the centre transparent and check
  the lower trim against the class controls when adding art. PNG tests check dimensions and format only.
  The location artwork comes from `09-ramy/` and the transparent exports from `10-board-playtest/frames.mjs`.
- `boardStyle` and `locationFrame` belong to `rogue_match_settings`, independent of the run save.
  Only the depth-zero board container is replaced. The grid, mask, inputs and combat timers stay in place.
- `npm.cmd test` passed 591 tests in 47 files. `git diff --check` passed with a Version.js EOL notice.
  Independent review covered the diff and untracked artwork, source and tests. `node tools/serve.mjs --stamp`
  and the browser both reported v0.4.170. Served modules and all three frame files matched this worktree.
- Evidence is in `10-board-playtest/` under the root below. Compare `frame-{act}-{width}.png` against
  `07-playtest/game-{act}-{width}.png`. Both use the same Shift+D board below at 1280 × 720 and 960 × 540.
  The 1280 captures include suffixes `-options`, `-slate`, `-glass`, `-velvet`, `-plain` and `-menu`.
- Isolated Edge WebGL profiles exercised both acts, all styles, plain frames, reload and menu changes.
  All 64 sprites and three moves survived appearance changes. Selection, cancellation, drag and refill
  worked. No browser console errors or warnings. No full run, boss encounter or other browser engine tested.
- On the controlled board, selection survived switching from steel to slate and back. The four-sword drag
  created a row blast and a second wave. Nova triggered row, column and Bomb in the forest. Both cases
  settled at 64 tiles with two moves left. See `special-1-1280-preview.png` and `special-2-1280-blast.png`.

## Shared gems introduced in v0.4.168

- Original set I (Steel and Leather) with the original wrapped bow, angular green flask and D oak leaf coin.
  Exported the approved transparent sheets into the existing six 128 px item and six 64 px UI slots.
  Padding reproduces the concept sizes on the board. The smaller icons make fuller use of their frames.
- BootScene retains its existing keys. The same sources feed the board, preview, reserve, HUD, book, debug
  palette, Gemsmith tools, cards, tooltips, prices, vault, collection effects, Reforge and favicon.
  CombatHud and ShotPanel use the shared crystal for the resource counter, skill prices and arrow discount.
  Separate illustrations for abilities, consumable bottles, relics, the map shop pouch and forge targets stay distinct.
- The experimental sword-only texture override is gone.
  SpecialGemArt builds all 24 shape textures with matching inset brass badges and a base-colored halo.
  Infected and enchanted variants retain their own markers. No rule, timing, input, save or progression changes.

## Reproduction and evidence

Evidence root outside Git:
`C:/Users/bidac/.codex/visualizations/2026/12/31/01a2cba6-5b87-7751-8f5e-7de317921d9b/`.
Sources: `02-nove-symboly/ocel-a-kuze.png`, `06-razba/mince.png` (lower right).
Original screenshots: `board-art/before-{act}-{width}.png`. Earlier v0.4.168 files in `07-playtest/`:

- `game-{act}-{width}.png` for Knight in act I and Huntress in act II. Also see `-natural` for random boards.
- `game-2-1280-{guide,book,preview,settled,ShopScene,GemsmithScene,RestScene,RewardScene,VaultScene}.png`.
- `game-1-960-{reserve,exchange}.png`, `shapes-2-960-all.png`, `shapes-2-1280-{all,nova,blast,after}.png`,
  `rage-1-960-overlay.png` and `brew-2-960-overlay.png`.

Edge WebGL used disposable profiles with separate saves. The harness selected heroes and encounters,
jumped to act II through the debug console and opened the noncombat rooms directly. Shift+D → BOARD painted
the controlled layout below (P potion, M mana, C coin, D shield, B bow, S sword).

```
PMCDBSDM
BSBDPCBM
CCMPDMSP
DPBCSMPD
MPSSMBDC
MDSBCDPM
PBMCDSSC
SCBDMPDB
```

One-based sword effects: row (2,2), column (3,7), Bomb (6,3), Nova (7,6).
For creation, set (5,6) to Sword, queue Mana in columns 3 and 4 and drag (4,5) down.
For the chain, move the Nova marker to (4,5) on the original layout and click it then (5,5).
For a full sheet, assign row, column, Bomb and Nova to the first four occurrences of each type.

## Earlier v0.4.168 results and limitations

- `npm.cmd test` passed 579 tests across 47 files. `git diff --check` passed with a Version.js EOL notice.
  Independent diff review covered the changed PNGs and untracked code/tests. `node tools/serve.mjs --stamp`
  returned v0.4.168. Browser watermark, build URL, modules and bytes of all 12 served images matched.
- Both acts at 1280 × 720 and 960 × 540. Selection and cancellation preserved moves. Reserve exchanged
  Sword for Mana. Drag preview, four-match, row creation and second wave worked. Nova triggered both beams
  and Bomb. Each play returned to 64 sprites. All 24 shapes displayed together. No game console errors or warnings.
- Used grid methods to add locks and trash alongside Bloodstone and in Plaguebringer combat.
  Small badges overlap part of the bow and coin rim at 960 × 540. Check scanning speed in normal play.
  No full run, other browser engines, exhaustive ability combinations or purchase flow covered.
