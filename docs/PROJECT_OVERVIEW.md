# Rogue-Match — Project Overview

## Concept

**Rogue-Match** is a single-player, turn-based **Match-3 tactical roguelike** aimed at a Steam release. Instead of drawing cards from a deck, the player interacts with an **8x8 gem grid** during turn-based combat: matching Swords, Shields, Potions, Mana, Coins, and Bows generates immediate combat actions, fuels active Hero Skills, and interacts with enemy board hazards (Locks and Trash).

Between battles, the player navigates a 12-tier branching act map, drafts Match Mastery traits or collects Relics, visits Shops, Events, Treasures, and Rest sites, and builds synergies to defeat each act's Boss.

## Project Goals

From `AGENTS.md`:

- **Target product:** A polished, original, premium indie roguelike game for Steam.
- **Target scope:** A smaller, focused, highly polished indie game — explicitly **not** a content clone of *Slay the Spire*.
- **Ownership:** The human project owner is the final authority on game direction, core gameplay decisions, art direction, scope, priorities, and major architectural changes.

## Core Design Direction (Current vs. Open)

The codebase currently implements:

- **Heroes** (`src/data/heroes.js`) with starting HP, starting Gold, starting Skills, and a hero-specific starting Relic.
- **Match-3 Combat** (`src/logic/GridData.js`, `src/combat/CombatManager.js`) with 3 base moves per turn, cascading matches, 6 gem types, and board disruption mechanics (`LOCKED` and `TRASH` tiles).
- **Active Hero Skills** (`src/combat/skills/SkillSystem.js`, `src/core/Constants.js`) powered by Mana (and optional conditions such as Block or Sword count on the grid).
- **Match Mastery Traits** (`src/logic/MasteryManager.js`) drafted after battles (`src/scenes/RewardScene.js`) that add passive modifiers or Match-3/4/5 triggers per gem type.
- **Relics & Potions** (`src/data/relics.js`, `src/scenes/ShopScene.js`) providing run-wide passive hooks and single-use consumables.

The long-term progression identity — specifically **Gem Mastery vs. runes vs. a skill-deck** — remains an **OPEN** owner decision (`docs/DECISIONS.md`). The owner's stated direction is build variety in the spirit of *Hades*, where **Match-3 replaces cards** and **hero skills act as the player's "hand"**. Note that `src/logic/runes/` exists as an empty directory in the repository, and no skill-drafting or rune system is implemented yet.

## Design Pillars

Based on `AGENTS.md` and the existing implementation:

1. **Tactical Match-3 Over Pure Luck:** Swaps cost limited moves per turn, cascades and hazard clearing create board-state decisions, and enemy intents telegraph incoming pressure (`src/combat/CombatManager.js`, `src/view/CombatView.js`).
2. **Archetype Identity Through Heroes & Skills:** Distinct heroes (`warrior`, `huntress`, `plague_doctor`) pair starting Skills with unique Relics (`enduring_guard`, `quiver_of_plenty`, `corrupted_flask`) to incentivize different board priorities.
3. **Synergistic Run Builds:** Combining Relics, Match Masteries, and Skills creates escalating combat interactions (e.g. Toxin stacking + Overdose + Extraction on Plague Doctor, or Block retention + Shield Slam on Warrior).
4. **Readable, Testable Separation:** Gameplay logic (`src/logic/`, `src/combat/`) is kept separate from Phaser rendering (`src/scenes/`, `src/view/`) and data definitions (`src/data/`) where practical, enabling headless unit testing (`AGENTS.md`).
5. **Focused Indie Scope:** Two-act structure (`src/data/acts.js`), compact 12-tier maps, and short runs intended for high replayability rather than sprawling content volume.
