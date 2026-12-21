# Rogue-Match — Development Process & Team Setup

## 1. Workflow & Governance (`AGENTS.md`)

All development follows `AGENTS.md`:

1. **Inspect relevant files** and understand existing behavior before proposing changes.
2. **Explain current behavior** and **propose a plan**, identifying risks and affected systems.
3. **Wait for owner approval** before implementing non-trivial changes, changing architecture, or making design decisions.
4. **Implement only the approved scope**, keeping commits focused — during stabilization across `fix/phase2-stability` and `fix/phase2b-stability`, the team used **one commit per bug with a regression test**.
5. **Run tests and verify** (`npm.cmd test`, plus browser verification for UI/gameplay changes).
6. **Independent review** via `code-reviewer` (`git diff` review; the implementer never reviews their own diff).
7. **Update documentation** and summarize changed files and remaining risks.

### Key Rules from `AGENTS.md`
- **Language:** Communicate with the project owner in **Czech**; write source code, identifiers, and technical documentation in **English**.
- **Code quality:** No minification, max ~120 chars per line, one statement per line, no new dependencies without explanation, no silent public interface changes, no placeholders presented as finished features.
- **Testing:** Run relevant tests after every implementation task; add regression tests for new gameplay behavior; never delete or weaken tests just to make them pass.
- **Git safety:** Never work directly on `main`; use isolated branches or worktrees; never force-push; never delete project files without explicit approval; never commit or push without owner approval.

---

## 2. Branch & Commit History

Verified via `git show-ref` and `git log` on `2026-12-21`:

| Branch / Tag | Head Commit | Purpose & Status |
| :--- | :--- | :--- |
| `stable` | `cffebdd` | Older baseline (`0.3.34-hotfix`). |
| `main` (`origin/main`) | `41216b4` | Latest pre-audit gameplay release (`0.3.57`). |
| `fix/phase2b-stability` | `624fe3e` | Branched from `ddcd847` (`fix/phase2-stability` head); Vitest setup + 6 fixes from `fix/phase2-stability` (`1c832d7`–`ddcd847`) plus 7 fixes (`7646a11`–`624fe3e`), not yet merged into `main`. |
| `docs/handoff` | `6527ecf` | Handoff documentation branch created from `624fe3e`; merged fast-forward into `setup/agents` at `6527ecf` (prior to final doc sync). |
| `setup/agents` | `6527ecf`+ | Currently checked out branch: contains `AGENTS.md` + `.agents/agents/*`, Vitest + 13 stability fixes, `docs/AUDIT_PHASE1.md`, `docs/DESIGN_ANALYSIS_ROUND1.md`, and handoff documentation. |

### Key Commits Beyond `main` (`41216b4..624fe3e`)
- `b1e77cf` — `Add Antigravity agent team and project instructions`
- `255b6e7` — `chore: add vitest test runner`
- `e2ffb73` — `test: update outdated tests and convert standalone scripts to vitest`
- `1c832d7` — `fix(events): define GAME_OVER and VICTORY_GAME and reject invalid event keys` (B2)
- `715ee35` — `fix(combat): abort endTurn when combat ends during overdose or turn-end hooks` (B3)
- `bf7058e` — `fix(combat): apply damage and player death before damage event and thorns` (B5)
- `6f267a0` — `fix(grid): prevent infinite recursion between reshuffle and deadlockPurge` (B6)
- `854dfb9` — `fix(relics): rewire spiked_shield to ENTITY_DAMAGED with pre-mitigation block flag` (B11)
- `ddcd847` — `fix(combat): prioritize BARRICADE over enduring_guard on turn start` (B19)
- `7646a11` — `fix(reward): show Elite/Boss relic choices in addition to Mastery draft` (B4)
- `4e134af` — `fix(combat): merge duplicate CombatManager.destroy and cancel all timers` (B7)
- `88697ab` — `fix(async): guard setTimeout and async continuations with isDestroyed` (B9)
- `5788abe` — `fix(view): fix EventBus/input leaks, double GRID_GRAVITY and double Guide` (B8)
- `da763eb` — `fix(anim): prevent Midas Touch deadlock and duplicate onComplete calls` (B10)
- `5fc50a0` — `fix(run): wire Act 2 enemy pool, resolve thief event id and EventScene 0 HP` (B12, B13)
- `624fe3e` — `fix(rest): guard RestScene buttons against double-click multi-heal` (B14)
- `48c50d0`..`b4db2cb` — Handoff documentation commits (`HANDOFF.md`, `README.md`, `docs/*.md`)
- `6527ecf` — `docs: add original audit and design analysis` (`docs/AUDIT_PHASE1.md`, `docs/DESIGN_ANALYSIS_ROUND1.md`)

---

## 3. Agent Team Roles & How to Recreate Them

The repository defines four specialized read-only subagents in `.agents/agents/`, coordinated by a **Project Lead** (main agent):

| Role | File | Responsibility |
| :--- | :--- | :--- |
| **Project Lead** | `AGENTS.md` | Coordination, planning, implementation of approved tasks, running tests, updating docs. |
| **game-architect** | `.agents/agents/game-architect.md` | Maps real architecture, scene flow, coupling, testability, technical debt, migration risks, and Steam packaging needs. Read-only (`CONFIRMED` vs `SUSPECTED`). |
| **game-designer** | `.agents/agents/game-designer.md` | Documents implemented gameplay, evaluates pacing/synergies/dead mechanics, proposes 2–3 options with trade-offs. Read-only; never decides. |
| **qa-engineer** | `.agents/agents/qa-engineer.md` | Audits test coverage, reproduces bugs, verifies runtime/browser behavior, spots regressions. Read-only; never modifies production code or weakens tests. |
| **code-reviewer** | `.agents/agents/code-reviewer.md` | Reviews actual `git diff` against scope, checks correctness, side effects, public interfaces, and `AGENTS.md` compliance; issues `APPROVE` / `APPROVE WITH CHANGES` / `REJECT`. |

### Separation-of-Duties Rules (`AGENTS.md`)
- Two agents must never edit the same files at the same time.
- The agent that implements a change never reviews it.
- Read-only agents report findings; only the Project Lead implements, after owner approval.

### Recreating the Team in Another Tool
The `.agents/agents/*.md` files use **Antigravity-specific** YAML frontmatter (`name`, `description`, `model`, `mainAgent`, `subagent`, `commandExecutionPolicy`) and will not be auto-discovered by other coding tools. To recreate the setup elsewhere:
1. Keep `AGENTS.md` as the root project instructions file (or reference it from `CLAUDE.md` / `.cursorrules`).
2. Copy the Markdown body (everything below the `---` YAML frontmatter) of each file in `.agents/agents/` into your tool's subagent or custom-mode configuration (for example, `.claude/agents/` in Claude Code, custom modes/rules in Cursor, or separate prompt templates).
3. Enforce read-only tool permissions on all four specialist roles so only the Project Lead / main developer agent can edit files.
