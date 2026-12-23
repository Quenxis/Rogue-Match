# Rogue-Match — Project Instructions

## Project Goal
Develop **Rogue-Match** into a polished, original, premium indie roguelike game for Steam combining Match-3 puzzle combat, tactical hero skills, relics, and replayable runs. Target a focused, highly polished indie game — not a content clone of *Slay the Spire*.

## Toolchain & Commands
- **Run local playtests** with `node tools/serve.mjs` at `http://127.0.0.1:8766/`. Reuse the running server.
- **Every playable change** needs a new version. Run `node tools/serve.mjs --stamp` before handoff
  and report the resulting number. The preview also stamps on page load. Keep the generated
  `src/core/Version.js` with the change. Never manually edit it or bump package.json for a playtest.
- **Run tests (Windows PowerShell):** `npm.cmd test` (watch: `npm.cmd run test:watch`)
- **Run tests (macOS/Linux):** `npm test` (watch: `npm run test:watch`)
- **Entry points:** `index.html`, `src/core/Game.js`, `vitest.config.js`
- **Onboarding:** Start with `HANDOFF.md` and the relevant decisions. Use the state and debt docs as references.
  For follow-ups, reuse context and read only relevant changes.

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
- Understand existing code before modifying it. Avoid unnecessary rewrites and unintended regressions.
- Separate game logic (`src/logic/`, `src/combat/`), rendering (`src/scenes/`, `src/view/`), content (`src/data/`), and persistence. Keep gameplay logic testable without Phaser where practical.
- Use data-driven content (`src/data/`, `src/core/Constants.js`) and avoid global mutable state or duplicated logic.
- No minification; keep lines under ~120 characters, one statement per line, clear names, and meaningful abstractions.
- Do not silently change public interfaces, and do not add placeholder implementations presented as finished features.

## Division of work
- The owner welcomes proposals to rethink any part of the game, from a single item to an entire class or system.
  Flag features that add little, duplicate other mechanics or limit better ideas. Consider reworking or removing them.
  Explain what players gain and lose. Keep implementation within the approved scope.
  When reviewing a change, preserve behavior outside that scope and verify the intended new behavior within it.
  See [design freedom during development](docs/DECISIONS.md#design-freedom-during-development).
- The team builds playable features, proposes design options with trade-offs, creates and integrates assets,
  diagnoses bugs and verifies technical correctness. Prioritize a small playable change over a long proposal.
- The owner playtests for fun, difficulty, pacing and readability, selects art direction and makes final decisions.
  Give the owner a specific comparison or observable outcome. Keep reproduction, logs and debugging with the team.
- For a new asset series, show one representative sample in context before producing the batch.
  Reuse approved styles and assets. Ask only for decisions that actually affect the next step.

## Token budget and verification
- Minimize token use by default. Keep plans and reports short, inspect focused diffs and summarize logs.
- Default to one implementer. Use specialists for specific questions and share existing results.
  Limit their context to the relevant files and request concise findings. Avoid duplicate QA and repeated full audits.
- During implementation, test affected behavior. Add regressions for fixes and new gameplay rules.
  Run fast Vitest once per completed batch of related code changes. Skip game tests for documentation-only changes.
- For UI or gameplay, smoke-test the changed flow in a real browser and check the console.
  Reserve broad regression passes, full playthroughs and large simulations for relevant risks,
  release checks or explicit requests. A sprint ending alone does not require them.
- Offer the owner a 2–3 minute player scenario with expected behavior and one focused feedback question.
  Leave subjective gameplay feedback to the player. Mark anything unverified explicitly.
- Never delete or weaken tests to make them pass. Report exact commands and concise results.

## Git Safety
- Branch layout: `main` is the protected baseline; `dev` is the active integration branch.
- Never work directly on `main`. Start new tasks on isolated branches or Git worktrees from `dev`.
- Never force-push, never delete files without approval, and never commit/push/merge without approval.

## Workflow & Definition of Done
For every meaningful task:
1. **Plan:** Inspect relevant files, explain current behavior, identify risks/affected systems, and propose a concise plan (wait for approval on non-trivial scope).
2. **Implement:** Edit only the approved scope on an isolated branch; write/update regression tests.
3. **Verify:** Follow the scope above. Select relevant checks from `docs/TESTING_STRATEGY.md`.
4. **Review:** Group related implementation changes into one independent review of the actual `git diff`.
   Recheck only subsequent fixes and affected interactions. Routine documentation edits need no separate agent.
5. **Document & Report:** Update relevant docs when behavior, debt or decisions change.
   Briefly report changes, checks and remaining risks in **Czech**. Include a player scenario for playable changes.

## Communication
- Communicate with the project owner in **Czech**.
- Use **English** for source code, identifiers, commit messages, and technical documentation.

## Agent Team Setup
- **Project Lead (main agent):** coordination, planning, implementation of approved tasks, running tests, reporting.
- **Specialists (read-only during audits/reviews):**
  - `game-architect` — architecture, coupling, technical debt, Steam packaging
  - `game-designer` — Match-3/combat/progression design, UX, scope guard (proposes, never decides)
  - `animation-vfx` — fighter motion, layer separation, effect timing, alignment and visual checks
  - `qa-engineer` — test coverage, bug reproduction, lifecycle/async checks, verification scenarios
  - `code-reviewer` — independent `git diff` review against scope, single-source-of-truth, and `AGENTS.md`
  - `executive-advisor` — optional second opinion in Czech on player value, priorities, cost and Steam scope
- **Codex configuration:** `.codex/config.toml` and `.codex/agents/*.toml`.
  Name reusable tasks by specialty (e.g. `animation_review`), keeping character names in the task description.
  If subagents are unavailable, the main agent must explicitly review its own `git diff` before reporting completion.
- **Rules:** Two agents must never edit the same files simultaneously; the agent that implements a change never reviews it.
