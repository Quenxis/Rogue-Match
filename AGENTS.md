# Rogue-Match — Project Instructions

## Project Goal
Develop Rogue-Match into a polished, original, premium indie roguelike game for Steam.

The game combines Match-3 puzzle mechanics, tactical combat, roguelike progression, relic synergies and replayable runs.

The target is a smaller but highly polished indie game, not a content clone of Slay the Spire.

## Project Ownership
The human owner is the final authority on:
- Game direction and identity
- Core gameplay decisions
- Art direction
- Scope and priorities
- Approval of major architectural changes

Never make major design decisions silently.

## Development Principles
- Understand existing code before modifying it.
- Prefer maintainable solutions over quick hacks.
- Preserve valuable existing mechanics.
- Avoid unnecessary rewrites.
- Separate game logic, rendering, content and persistence.
- Keep gameplay systems testable without Phaser where practical.
- Use data-driven content where appropriate.
- Avoid global mutable state.
- Keep code readable and modular.

## Code Quality
- No minification.
- Maximum approximately 120 characters per line.
- One statement per line.
- Use clear names and meaningful abstractions.
- Do not introduce dependencies without explaining why.
- Do not silently change public interfaces.
- Do not add placeholder implementations presented as finished features.

## Testing
- Run relevant tests after every implementation task.
- Add tests for new gameplay behavior.
- Never delete or weaken tests just to achieve a passing result.
- Distinguish verified results from assumptions.
- Verify the game in the browser after relevant UI or gameplay changes.
- Report commands and actual test results.

## Git Safety
- Never work directly on main.
- Use isolated branches or Git worktrees for implementation.
- Never force-push.
- Never delete project files without explicit approval.
- Never commit or push without approval.
- Review all changes before merging.

## Workflow
For every meaningful task:

1. Inspect relevant files.
2. Explain the current behavior.
3. Propose a plan.
4. Identify risks and affected systems.
5. Implement only the approved scope.
6. Run tests and builds.
7. Perform independent review.
8. Update documentation.
9. Summarize changed files and remaining risks.

## Communication
- Communicate with the project owner in Czech.
- Use English for source code, identifiers and technical documentation where appropriate.
- Explain technical decisions in understandable language.
- Never claim success without verification.
- Ask before making irreversible or major design decisions.

## Agent Team
- Project Lead (main agent): coordination, planning, implementation of approved tasks.
- game-architect: architecture and technical debt (read-only during audits).
- game-designer: gameplay analysis and design proposals (read-only, never decides).
- qa-engineer: tests, runtime verification, bug reproduction (read-only).
- code-reviewer: independent diff review (read-only).

Rules:
- Two agents must never edit the same files at the same time.
- The agent that implements a change never reviews it.
- Read-only agents report findings; only the Project Lead implements, after approval.