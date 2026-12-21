# Rogue-Match — Handoff Documentation

## What the Game Is

**Rogue-Match** is a single-player turn-based Match-3 roguelike built with **Phaser 3** (`3.80.1` via CDN) and **vanilla ES6 JavaScript modules** (`src/`). Players select a hero, navigate a 12-tier branching map across two acts, fight enemies by matching gems on an 8x8 board, cast mana-based hero skills, and collect passive Relics and Match Mastery traits.

## Current State

- **Playable prototype (`v0.3.57` on `main`, stabilized across `fix/phase2-stability` -> `fix/phase2b-stability`, handoff docs on `setup/agents` / `docs/handoff`)**: Full core loop runs in a browser — Hero Select (3 playable heroes + 1 locked placeholder) -> 12-tier Map -> Combat / Elite / Boss / Event / Shop / Treasure / Rest -> Act 1 -> Act 2 -> Victory screen.
- **Logic & rendering**: Partially decoupled (`src/logic/` and `src/combat/` run headless in Node under Vitest), though `CombatManager`, `GridData`, and `SkillSystem` still rely on `window.grid` / `window.combat`, `RunManager` singleton, and `scene.time.delayedCall`.
- **Stability**: 13 bug-fix commits across `fix/phase2-stability` (`1c832d7`–`ddcd847`) and `fix/phase2b-stability` (`7646a11`–`624fe3e`) resolved major crashes, listener/timer leaks, turn-end softlocks, and Act 2 enemy wiring. Several QA follow-ups and medium/low debt items remain `OPEN`.
- **Content & polish gaps**: No sound effects (only `assets/audio/bgm_main.mp3`), placeholder sprites on Act 2 enemies, 2 events in `src/data/events.json`, incomplete Bow/Huntress Mastery support, no run save/resume persistence, and no bundler/Steam packaging (Desktop wrapper / Electron / Steamworks not set up).
- **Automated tests**: `npm.cmd test` runs Vitest (`13` test files, `64 passed | 1 skipped (65)` as of `2026-12-21`).

## How to Run the Game

Because the game uses native ES6 modules (`<script type="module">` in `index.html`) and loads `src/data/events.json` and `assets/` via HTTP, opening `index.html` via `file://` fails CORS checks. Serve the repository root over HTTP:

```powershell
python -m http.server 8765
```

Then open `http://localhost:8765` in a browser (with internet access, because `index.html` loads Phaser `3.80.1` from `cdnjs.cloudflare.com`).

Alternative local servers:
- Node: `npx http-server .`
- VS Code Live Server extension

Press `` ` `` or `Shift+D` in-game to open the DOM debug console (`src/view/DebugView.js`), or use `window.cheats` in DevTools (`src/core/DebugTools.js`).

## How to Run Tests

Requirements: Node.js and `npm` (dependencies already listed in `package.json`: `vitest ^5.1.2`).

On Windows PowerShell:

```powershell
npm.cmd test
```

For watch mode:

```powershell
npm.cmd run test:watch
```

*(On macOS/Linux, run `npm test` / `npm run test:watch`.)*

See `docs/TESTING_STRATEGY.md` for test coverage, the 1 skipped test, and manual browser smoke-test steps.

## Where to Read Next

Read these documents in order:

1. `README.md` — concise public-facing project overview and run instructions
2. `docs/PROJECT_OVERVIEW.md` — concept, target identity, and design pillars
3. `docs/CURRENT_STATE.md` — verified inventory of what works, what is incomplete, and what is missing for Steam
4. `docs/DECISIONS.md` — owner decisions made so far and open design/scope questions
5. `docs/TECHNICAL_DEBT.md` — audit findings, fixed bugs (with commit hashes), and open issues
6. `docs/DEVELOPMENT_PROCESS.md` — workflow rules (`AGENTS.md`), branch history, and agent roles
7. `docs/TESTING_STRATEGY.md` — automated test setup, gaps, and browser verification checklist
8. `docs/GLOSSARY.md` — game and codebase terminology

Historical reference snapshots (captured prior to the stability fixes):
- `docs/AUDIT_PHASE1.md` — original Phase 1 read-only audit + independent review (historical baseline)
- `docs/DESIGN_ANALYSIS_ROUND1.md` — Round 1 data & balance analysis (historical baseline)

## First 5 Steps for the New Team

1. **Read `AGENTS.md` and `docs/DECISIONS.md`** — align on project ownership rules (never commit/push or make major design changes without owner approval) and open design questions.
2. **Run `npm.cmd test` and boot the game locally** via `python -m http.server 8765`, then play through Act 1 in a browser using `docs/TESTING_STRATEGY.md` as a smoke checklist.
3. **Consolidate branches with owner approval** — `main` (`41216b4`) does not yet include the agent setup, Vitest, 13 stability fixes (`fix/phase2b-stability` at `624fe3e`), or handoff docs (`setup/agents` / `docs/handoff` at HEAD). Review `git log main..HEAD` and confirm branch consolidation/merge strategy with the owner.
4. **Resolve the 4 open QA follow-ups** listed in `docs/TECHNICAL_DEBT.md` (`regeneration_stone` destroy/dead guard, `RewardScene` RELIC->MASTERY click guard, `animatePrismaticResonance` missing `data.onComplete` fallback, `animateOutbreak` empty-targets guard).
5. **Get owner sign-off on core direction** (`docs/DECISIONS.md` §2 and §3: Gem Mastery vs runes vs skill-deck, Bow/Huntress support, `potion_strength` / `corrupted_flask` spec, target platforms, save scope, scaling/trigger balance) before starting new feature or balance work.

## Documentation TODO List

The following larger reference documents are intentionally **not** written yet and remain TODO for the next team once open design decisions are settled:

- [ ] `docs/ARCHITECTURE.md` — detailed module dependency graph, EventBus event catalog, scene lifecycle, and headless vs Phaser boundary
- [ ] `docs/GAME_RULES.md` — complete combat formulas, grid cascade/deadlock rules, status effect stacking/decay, and map generation specification
- [ ] `docs/CONTENT_INVENTORY.md` — full tables of Heroes, Skills, Relics, Mastery Traits, Enemies, Acts, Events, and Potions
- [ ] `docs/ROADMAP.md` — milestone plan toward Steam release (content, balance, audio, UI/UX, save system, build/packaging)
- [ ] `docs/ASSETS.md` — sprite/icon/audio inventory, placeholder list, naming conventions, and target resolutions
