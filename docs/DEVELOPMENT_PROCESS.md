# Rogue-Match — Development Process & Team Setup

## 1. Workflow & Governance (`AGENTS.md`)

All development follows `AGENTS.md`:

1. **Inspect relevant files** and understand existing behavior before proposing changes.
2. **Explain current behavior** and **propose a plan**, identifying risks and affected systems.
3. **Wait for owner approval** before implementing non-trivial changes, changing architecture, or making design decisions.
4. **Implement only the approved scope**, keeping commits focused — during stabilization across `fix/phase2-stability` and `fix/phase2b-stability`, the team used **one commit per bug with a regression test**.
5. **Verify** the affected behavior following the token budget and verification rules in `AGENTS.md`.
6. **Independent review** via `code-reviewer` once per related implementation batch, scoped to the actual diff.
7. **Update documentation** and summarize changed files and remaining risks.

### Character art

Plan motion and layer boundaries before painting a new fighter.
See [Preparing fighters for animation](art/CHARACTER_MOTION.md).

### Key Rules from `AGENTS.md`
- **Language:** Communicate with the project owner in **Czech**; write source code, identifiers, and technical documentation in **English**.
- **Code quality:** No minification, max ~120 chars per line, one statement per line, no new dependencies without explanation, no silent public interface changes, no placeholders presented as finished features.
- **Testing:** Share test results across the team. Give the owner one focused playtest for playable changes.
- **Git safety:** Never work directly on `main`; use isolated branches or worktrees; never force-push; never delete project files without explicit approval; never commit or push without owner approval.

---

## 2. Branch & Commit History

Verified via `git show-ref` and `git log` on `2026-12-21`:

| Branch / Tag | Head Commit | Purpose & Status |
| :--- | :--- | :--- |
| `main` (`origin/main`) | `41216b4` | Latest pre-audit gameplay release (`0.3.57`, also contains historical `stable` `cffebdd`). |
| `dev` | `HEAD` | Active consolidated development branch: contains `AGENTS.md` + `.agents/agents/*`, Vitest + 13 stability fixes (`1c832d7`–`624fe3e`), `docs/AUDIT_PHASE1.md`, `docs/DESIGN_ANALYSIS_ROUND1.md`, and handoff documentation (consolidated from `fix/phase2b-stability`, `docs/handoff`, and `setup/agents`). |

### Key Commits Beyond `main` (`41216b4..HEAD`)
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

## 3. Agent Team Roles & Multi-Tool Setup

The repository defines specialized read-only subagents in `.agents/agents/` (for Antigravity) and `.codex/agents/` + `.codex/config.toml` (for OpenAI Codex), coordinated by a **Project Lead** (main agent):

| Role | Antigravity / Codex Files | Responsibility |
| :--- | :--- | :--- |
| **Project Lead** | `AGENTS.md` | Coordination, planning, implementation of approved tasks, running tests, reporting to owner in Czech. |
| **game-architect** | `.agents/agents/game-architect.md`, `.codex/agents/game-architect.toml` | Maps real architecture, scene flow, coupling, technical debt, asset/audio pipeline, and Steam packaging needs. Read-only (`CONFIRMED` vs `SUSPECTED`). |
| **game-designer** | `.agents/agents/game-designer.md`, `.codex/agents/game-designer.toml` | Documents implemented gameplay, evaluates pacing/UX/game feel, enforces Scope Guard, proposes 2–3 options with trade-offs. Read-only; never decides. |
| **qa-engineer** | `.agents/agents/qa-engineer.md`, `.codex/agents/qa-engineer.toml` | Audits test coverage, checks Phaser lifecycle/async hazards, designs regression cases and 2–3 min browser smoke checklists. Read-only. |
| **code-reviewer** | `.agents/agents/code-reviewer.md`, `.codex/agents/code-reviewer.toml` | Reviews actual changes/`git diff` against scope, single-source-of-truth, and `AGENTS.md`; issues `APPROVE` / `APPROVE WITH CHANGES` / `REJECT`. Read-only. |
| **executive-advisor** | `.agents/agents/executive-advisor.md` | Czech-language CTO/producer advisor giving the owner an independent second opinion (`SCHVALIT` / `VRATIT K UPRAVE` / `ZJEDNODUSIT`) on external team (e.g. Codex) deliverables. Read-only. |

### Separation-of-Duties Rules (`AGENTS.md`)
- Two agents must never edit the same files at the same time.
- The agent that implements a change never reviews it.
- Read-only agents report findings; only the Project Lead implements, after owner approval.

### Tool Compatibility
- **Antigravity:** Automatically discovers `.agents/agents/*.md` and `AGENTS.md`.
- **OpenAI Codex / Astra:** Automatically discovers `AGENTS.md`, `.codex/config.toml` (`max_threads = 4`, `max_depth = 1`), and `.codex/agents/*.toml` (`sandbox_mode = "read-only"`).
- **Other tools (Claude Code, Cursor, etc.):** Keep `AGENTS.md` as root instructions and copy the role prompts from `.agents/agents/*.md` (below the YAML frontmatter) into your tool's read-only subagent/mode configuration.
