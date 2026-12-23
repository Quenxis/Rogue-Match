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

## 3. Codex team

The Project Lead coordinates approved implementation, verification and reporting in Czech.
Use the read-only specialists in `.codex/agents/` for specific questions.

| Role | Focus |
| --- | --- |
| `game-architect` | Architecture, coupling, migration risks and Steam packaging. |
| `game-designer` | Gameplay, encounter balance, progression and player choices. |
| `animation-vfx` | Fighter motion, mask overlap, effect anchors, timing and readability. |
| `qa-engineer` | Reproduction, test coverage, lifecycle risks and focused playtests. |
| `code-reviewer` | Independent review of the actual diff, tests and scope. |
| `executive-advisor` | Optional second opinion in Czech on player value, cost and priorities. |

### Assignment and independence

- Use descriptive task names based on the specialty, such as `animation_review` or `combat_qa`.
  Keep the individual fighter or feature in the assignment. A task label does not set permissions.
- Share existing evidence. Use the animation specialist for diagnosis or visual checks and the code reviewer
  for independent review of the implementation. Ask the advisor only when a second opinion is useful.
- The owner decides direction and scope. The implementer never reviews their own change when a reviewer
  is available. Two agents must never edit the same file at the same time.
- `.codex/config.toml` keeps `max_threads = 4` and `max_depth = 1`. The available roles are a roster,
  not a requirement to run every specialist. Older profiles in `.agents/agents/` are inactive in Codex.
