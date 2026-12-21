# Rogue-Match — Project Instructions

## Project Goal
Develop **Rogue-Match** into a polished, original, premium indie roguelike game for Steam combining Match-3 puzzle combat, tactical hero skills, relics, and replayable runs. Target a focused, highly polished indie game — not a content clone of *Slay the Spire*.

## Toolchain & Commands
- **Run locally (HTTP server required for ES modules/CORS):** `python -m http.server 8765` -> open `http://localhost:8765`
- **Run tests (Windows PowerShell):** `npm.cmd test` (watch: `npm.cmd run test:watch`)
- **Run tests (macOS/Linux):** `npm test` (watch: `npm run test:watch`)
- **Entry points:** `index.html`, `src/core/Game.js` (`v0.3.57`), `vitest.config.js`
- **Onboarding docs:** Read `HANDOFF.md`, `docs/CURRENT_STATE.md`, `docs/DECISIONS.md`, and `docs/TECHNICAL_DEBT.md` before starting work.

## Project Ownership & Autonomy Boundaries
The human owner acts as studio owner / CEO and is the final authority on:
- Game direction, core gameplay rules, art direction, scope, and priorities
- Major architectural changes, new dependencies, and Steam packaging choices
- Approval of merges into `dev` / `main` and remote pushes

**Allowed autonomously (within an approved task or milestone):**
- Inspect files, run `npm.cmd test` / `npm test`, and analyze bugs or architecture
- Propose plans and trade-offs before coding non-trivial changes
- Implement approved tasks on an isolated branch from `dev`, add regression tests, and perform self-review / subagent review

**Requires explicit owner approval:**
- Major design or architectural decisions (`docs/DECISIONS.md`)
- Adding npm dependencies or changing build/bundler setup
- Deleting project files, committing (unless pre-authorized for the task), merging into `dev`/`main`, or pushing to `origin`

## Development & Code Quality Principles
- Understand existing code before modifying it; avoid unnecessary rewrites and preserve valuable existing mechanics.
- Separate game logic (`src/logic/`, `src/combat/`), rendering (`src/scenes/`, `src/view/`), content (`src/data/`), and persistence. Keep gameplay logic testable without Phaser where practical.
- Use data-driven content (`src/data/`, `src/core/Constants.js`) and avoid global mutable state or duplicated logic.
- No minification; keep lines under ~120 characters, one statement per line, clear names, and meaningful abstractions.
- Do not silently change public interfaces, and do not add placeholder implementations presented as finished features.

## Testing & Verification
- Run the full Vitest suite after every implementation task and add regression tests for bug fixes and new gameplay behavior.
- Never delete or weaken tests just to make them pass; mark unverified claims explicitly.
- Verify UI/gameplay changes in a real browser (check DevTools console for errors/warnings) before declaring done.
- Report exact commands run and actual test results.

## Git Safety
- Branch layout: `main` is the protected baseline; `dev` is the active integration branch.
- Never work directly on `main`. Start new tasks on isolated branches or Git worktrees from `dev`.
- Never force-push, never delete files without approval, and never commit/push/merge without approval.

## Workflow & Definition of Done
For every meaningful task:
1. **Plan:** Inspect relevant files, explain current behavior, identify risks/affected systems, and propose a concise plan (wait for approval on non-trivial scope).
2. **Implement:** Edit only the approved scope on an isolated branch; write/update regression tests.
3. **Verify:** Run `npm.cmd test` / `npm test` and browser smoke checks (`docs/TESTING_STRATEGY.md`) when UI/gameplay is affected.
4. **Review:** Have an independent reviewer inspect the actual `git diff` (implementer never reviews own change).
5. **Document & Report:** Update `docs/` if behavior, debt, or decisions changed. Report to the owner in **Czech**: what changed, actual test output, a 2–3 minute browser test scenario, and remaining risks/open questions.

## Communication
- Communicate with the project owner in **Czech**.
- Use **English** for source code, identifiers, commit messages, and technical documentation.

## Agent Team Setup
- **Project Lead (main agent):** coordination, planning, implementation of approved tasks, running tests, reporting.
- **Specialists (read-only during audits/reviews):**
  - `game-architect` — architecture, coupling, technical debt, Steam packaging
  - `game-designer` — Match-3/combat/progression design, UX, scope guard (proposes, never decides)
  - `qa-engineer` — test coverage, bug reproduction, lifecycle/async checks, verification scenarios
  - `code-reviewer` — independent `git diff` review against scope, single-source-of-truth, and `AGENTS.md`
  - `executive-advisor` — Czech-language CEO/producer advisor evaluating Codex/team deliverables against Steam scope and value
- **Tool configs:** Antigravity reads `.agents/agents/*.md`; OpenAI Codex reads `.codex/config.toml` and `.codex/agents/*.toml`. In environments without subagents, the main agent must run an explicit self-review pass on its own `git diff` before reporting completion.
- **Rules:** Two agents must never edit the same files simultaneously; the agent that implements a change never reviews it.
