# Location frames, board preferences and Steel and Leather gems

**v0.4.181** checkpoint on `codex/board-art`, based on local `dev` at
`d49c7d32f5788fb9d4202b48ed08f32d7be539cb` (v0.4.163).
Playtests used `node tools/serve.mjs 8769` in `C:/Users/bidac/.codex/worktrees/7ae2/Rogue-Match`.
This supersedes the board-only v0.4.166 sword experiment.

## Stone rubble in v0.4.196

- Same isolated worktree on `codex/board-followup` at local dev base `151b84e`, port 8769.
  Approved Trash A now appears on the board, in enemy intents and in the guide. The original
  keys and game rules are intact. The board uses one masked sheet for burial, cracks and eight
  impact directions. Source study and bake script are in `37-rubble-motion` and `38-rubble-playtest/bake.mjs`.
- Keep each gem and its badge until contact at 540–600 ms. The stagger is tighter than in the study
  to fit the 900 ms enemy action. Adjacent matches crack rubble after 72 ms for 336 ms. Direct beam
  and bomb hits scatter it for 240 ms. A locked pile loses only the chain on the first hit.
  The original drop and cascade pacing are unchanged.
- Isolated Edge, Shift+D BOARD, controlled enemy intents and target draws in the harness only.
  Checked both acts at 1280×720 and 960×540, horizontal and vertical beams, bomb, adjacent match,
  lock release, skip and scene exit. No stale effects or game console errors on completed runs.
  Browser version and served files matched. No full run or cross-browser pass.
  `38-rubble-playtest/sut-v-souboji-196.mp4` shows Giant Rat, Young Dragon and Rotten Ent.
  `npm.cmd test` passed 656 tests in 53 files. Independent review caught the lock overlay issue,
  then verified the fix and regression test.

## Restored drop in v0.4.193

- Restored the original 400 ms bounce for gravity and refill. Kept the 380 ms triple artwork,
  200 ms pre-drop delay and 350 ms rest. Standard waves now take 1250 ms including the clear.
  No Trash assets or behavior changed in the game.
- Replayed the same controlled three-wave Act I drag in an isolated Edge profile. Waves began at
  0/1260/2516 ms, all with 380 ms artwork. Input returned with 64 visible gems, no leftover fragments
  or console errors. Browser version and served modules matched. No long-run pacing test.
  `npm.cmd test` passed 650 tests across 52 files. Independent review approved the timing change.

## Cascade pacing trial in v0.4.192

- Same isolated `codex/board-followup` worktree, local dev base `151b84e`, port 8769.
  Ordinary triple effects now finish at 380 ms on all waves. Cascades retain their quieter frames.
  The shared drop starts 200 ms after the 300 ms clear, bounces for 450 ms and rests for 350 ms.
  This adds 100 ms per normal wave, including the first refill and those after specials. The extra
  80 ms of debris overlaps the existing delay. Special activation and fast-forward remain unchanged.
- `35-cascade-playtest/tempo-kaskad-192.mp4` compares the same Act I drag at real speed in both builds.
  Used Shift+D BOARD and controlled refill overrides in disposable Edge profiles. Replayed four
  otherwise random drops in the comparison harness only. Mana plus Sword, Bow, then Mana started
  at 0/1214/2422 ms before and 0/1319/2623 ms after. No overrides in the playable build.
- Checked Act I drag and Nova at 1280 × 720, Act II click at 960 × 540, served code and version,
  input recovery, 64 visible gems, no leftover fragments or console errors. No full run or long-chain
  fatigue test. `npm.cmd test` passed 650 tests in 52 files. Independent review approved the diff.
  `git diff --check` passed with EOL notices. Stamped via `node tools/serve.mjs --stamp`.

## Nova absorption in v0.4.191

- Same isolated `codex/board-followup` worktree, local dev base `151b84e`, port 8769.
  Study C replaces the outward burst on ordinary gems reached by a Nova strand. Each target lights up
  at strand contact, spirals inward in its own color and fades to a point over 256 ms. Latest end is
  448.2 ms, before the 500 ms drop. No changes to resolution, input, gravity or gameplay timing.
  Double Nova uses both colors or keeps its separate same-type bonus area. Beam and Bomb hits retain B.
- `assets/items/nova-absorb.webp` contains six rows in material order, each with 16 frames at 128 px.
  Rebuild from `34-nova-playtest/bake.mjs`, the original `rozbiti-gemu.html` and the six item PNGs.
  Evidence in `34-nova-playtest/nova-191.mp4` shows a Sword Nova and a Sword/Mana Double Nova,
  then the latter at quarter speed. Controlled Shift+D BOARD setups in disposable Edge profiles.
  To reproduce, set adjacent cells to Sword and Mana Novas and swap them, then try two Potion Novas.
- Verified Act I at 1280 × 720 and Act II at 960 × 540, both Double Nova cases, row and Bomb combos,
  a manually locked target, skip and cascades. Settled boards returned to 64 visible sprites with no
  residual effects or console errors. Verified served modules, texture bytes and browser version.
  `npm.cmd test` passed 650 tests across 52 files. Independent review approved the diff and new asset.
  No full run, other browser engines or low-FPS stress test.

## Material breaks in v0.4.189

- Same isolated `codex/board-followup` worktree, local `dev` base `151b84e`, port 8769.
  Study B on all six ordinary gem types. Direct swap triples take 380 ms including anticipation.
  The last 80 ms use detached images inside the existing pre-drop delay. Cascades and non-swap triples
  use 300 ms with less debris. Beam and Bomb hits on ordinary gems use 85 ms of directional debris
  from first contact. The activated special, Nova links, formation, locks and trash retain their own art.
  Study C followed in v0.4.191. No resolver, gravity, queue or input changes.
- `assets/items/gem-fracture.webp` is a 15 × 16 frame sheet (128 px per frame) rendered from the current
  gem PNGs and approved material study. Each 40-frame block contains 20 direct, 15 cascade and 5 impact
  poses. Regeneration source outside the worktree: `33-material-playtest/bake.mjs` plus the original
  `rozpad-podle-materialu.html` at the evidence root. Regenerate if the silhouettes change.
- `npm.cmd test` passed 646 tests in 52 files. Independent review approved the implementation.
  `git diff --check` passed with EOL notices. Verified `node tools/serve.mjs --stamp`, served modules,
  sheet bytes, build URL and watermark. Disposable Edge profiles, no game console errors.
- Evidence in `33-material-playtest/`. `gem-break-189.mp4` starts with a drag in Act I, then shows six
  forced simultaneous triples in Act II at normal speed and quarter speed. The six-triple demonstration
  directly set the cells and invoked match resolution. No such setup is active in the preview.
  `six-2-960-motion.png` shows the six materials. For the drag use the Shift+D BOARD layout below
  without specials, set (5,1) and (5,2) to Bow, then drag (4,5) down. Swords clear and Bows cascade.
- Verified both acts at 1280 × 720 or 960 × 540, drag and click, both beam axes, Bomb, Nova exclusion,
  a four-match creation, injected locks, mid-break skip and scene exit. Settled boards returned to 64
  visible gems without orphan fragments. No full playthrough, other engines or low-FPS stress test.

## In-place lock impact in v0.4.188

- Same isolated `codex/board-followup` worktree, base `151b84e`, port 8769. The owner selected A+C.
  At the enemy lunge apex, both halves close directly on the gem in 250 ms, rebound and shed three sparks.
  Targets start 35 ms apart, capped at 600 ms total spread. No flying icon. The guide and intent keep
  their two-link icon. Closed chains, release frames, board rules and the enemy queue stay as in v0.4.187.
- Future ability art reference only: **Shadow Bind**. A localized dark eddy briefly dims the target,
  then the effect takes shape inside the swirl and catches a cool edge light as the shadow dissipates.
  Reuse the materialization principle without requiring chains. No ability, mechanic or schedule approved.
  Reference: third variant of `sevreni-gemu.html` under the evidence root below.
- `npm.cmd test` passed 633 tests in 51 files. `git diff --check` passed with EOL notices.
  Independent review approved the change. Verified the stamp, served modules and watermark in isolated Edge.
  See `30-chain-impact/` under the evidence root. `gaol-1-1280-cast.png` and `grove-2-960-cast.png`
  use the eight forced locks from v0.4.187. The same row clear left five aligned chains and 64 sprites.
  `chain-188.mp4` shows two forced locks on a row Sword and Coin, then replays the cast at one-third speed.
  Verified normal Giant Spider turn after selecting the encounter, mid-clamp skip, shuffle and scene exit.
  No game console errors. No full run or cross-engine checks.

## Blackened steel locks in v0.4.187

- `codex/board-followup` at local `dev` base `151b84e` (v0.4.184), same isolated worktree and port 8769.
  LockArt caches eleven poses per gem silhouette for double wrap B at 144%. The chain closes on impact.
  Direct matches release it as the gem shrinks. Collateral damage releases it at the first blast contact
  and keeps the original gem. The enemy queue, cascade timing, rules, input and Vault seals are unchanged.
  The guide, projectile and enemy intent use a compact two-link icon. Legacy blasts use a fixed release delay.
- `node tools/serve.mjs --stamp` and the browser build URL, watermark and served modules agree.
  `npm.cmd test` passed 632 tests in 51 files. `git diff --check` passed with EOL notices.
  Independent review covered the diff and new files, then approved the 64 px icon and silk test fixes.
- Evidence in `28-live-chain/` under the root below. Disposable Edge profiles, no console errors.
  The first battle and enemy were selected for testing. `spider-2-1280-web.png` shows the normal first
  Giant Spider turn with two locks. Separately forced a cast, skip, reshuffle and scene exit mid-cast.
  `gaol-1-1280-locked.png` and `grove-2-960-preview.png` use Shift+D BOARD plus eight injected lock targets.
  `chain-187.mp4` is a silent 7-second capture of that setup in Act II at native canvas resolution.
  Move (4,5) down. The Sword at (5,4) clears, the Bow and row Coin at (5,6) and (5,8) survive unlocked.
  Five chains remain aligned. Repeated with Bomb in Act II at 1280 and Nova in Act I at 960, adding a
  locked Sword at (6,3). All four cases returned to 64 sprites with input enabled and no orphan chains.
  No full run, other browser engines, missing HUD atlas simulation or exhaustive skill combinations.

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
