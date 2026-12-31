import { afterEach, describe, expect, it, vi } from 'vitest';
import { GridData } from '../src/logic/GridData.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { runManager as run } from '../src/core/RunManager.js';
import { masteryManager as masteries } from '../src/logic/MasteryManager.js';

const edge = 'sword_rare_serrated_edge';
let combat;

afterEach(() => {
    combat?.destroy();
    combat = undefined;
    run.resetRun();
});

describe('Campfire training', () => {
    it.each([false, true])('converts three Midas III gems before gravity, direct swap %s', async direct => {
        vi.useFakeTimers();
        const grid = new GridData(4, 4);
        grid.initialize();
        const id = 'coin_rare_midas_touch';
        run.startNewRun('warrior', undefined, { shapeRun: false });
        run.unlockMastery(id);
        masteries.upgrade(id);
        masteries.upgrade(id);
        combat = new CombatManager({ gridLogic: grid }, { enemyId: 'slime' });
        combat.init();
        const onCast = vi.fn();
        EventBus.on(EVENTS.MIDAS_TOUCH_CAST, onCast);
        try {
            const matches = grid.grid[3].map((item, c) => ({ r: 3, c, type: 'COIN', id: item.id }));
            for (const tile of grid.grid.flat()) tile.type = 'MANA';
            const gravity = vi.spyOn(grid, 'applyGravity').mockReturnValue([]);
            vi.spyOn(grid, 'refill').mockImplementation(() => {});
            vi.spyOn(grid, 'hasPossibleMoves').mockReturnValue(true);
            const check = vi.spyOn(grid, 'findMatches').mockReturnValue([]);
            const pending = grid.handleMatchResolution(matches, direct);
            await vi.advanceTimersByTimeAsync(500);
            expect(gravity).not.toHaveBeenCalled();
            const { targets, onComplete } = onCast.mock.calls[0][0];
            expect(targets).toHaveLength(3);
            onComplete();
            await vi.runAllTimersAsync();
            await pending;
            expect(gravity).toHaveBeenCalledOnce();
            expect(check).toHaveBeenCalledOnce();
            expect(grid.grid.flat().filter(gem => gem.special).map(gem => gem.id))
                .toEqual(direct ? [targets[0].id] : []);
            for (const target of targets) {
                expect(grid.grid[target.r][target.c]).toMatchObject({ id: target.id, type: 'COIN' });
            }
        } finally {
            grid.destroy();
            EventBus.off(EVENTS.MIDAS_TOUCH_CAST, onCast);
            vi.useRealTimers();
        }
    });

    it('has three distinct previews per card and never modifies a draft card', () => {
        for (const card of masteries.traits.values()) {
            run.startNewRun(card.heroId ?? 'warrior', undefined, { shapeRun: card.id !== 'coin_rare_midas_touch' });
            run.unlockMastery(card.id);
            const descriptions = new Set([card.description]);
            for (const rank of [2, 3]) {
                const preview = masteries.nextRank(card.id);
                expect(preview.rank).toBe(rank);
                descriptions.add(preview.description);
                expect(masteries.upgrade(card.id)).toBe(true);
                expect(masteries.getTrait(card.id)).toBe(preview);
            }
            expect(descriptions.size).toBe(3);
            expect(masteries.upgrade(card.id)).toBe(false);
            expect(masteries.traits.get(card.id).rank).toBe(1);
        }
    });

    it('carries rank into Act 2, applies the shown Bleed once and resets on the next run', () => {
        run.startNewRun('warrior');
        run.unlockMastery(edge);
        masteries.upgrade(edge);
        run.startNextAct();
        combat = new CombatManager({}, { enemyId: 'ent' });
        combat.init();
        expect(masteries.getTrait(edge).description).toContain('4 Bleed');
        combat.resolveMatchGroup('SWORD', 4);
        expect(combat.enemy.statusManager.getStack('BLEED')).toBe(4);
        run.startNewRun('warrior');
        expect(masteries.getTrait(edge).rank).toBe(1);
        expect(run.matchMasteries.size).toBe(0);
    });

    it('rejects unknown, unowned and off-hero upgrades and clears the rank on removal', () => {
        run.startNewRun('huntress');
        expect(masteries.upgrade('unknown')).toBe(false);
        expect(masteries.upgrade(edge)).toBe(false);
        run.unlockMastery('warrior_brace');
        expect(masteries.upgrade('warrior_brace')).toBe(false);
        run.unlockMastery(edge);
        masteries.upgrade(edge);
        run.removeMastery(edge);
        run.unlockMastery(edge);
        expect(masteries.getTrait(edge).rank).toBe(1);
    });

    it('combines an upgraded passive with the best match tier and respects the mana cap', () => {
        run.startNewRun('huntress');
        for (const id of ['huntress_draw', 'sword_rare_heavy_pommel', edge]) {
            run.unlockMastery(id);
            masteries.upgrade(id);
            masteries.upgrade(id);
        }
        combat = new CombatManager({}, { enemyId: 'crystal_burrower' });
        combat.init();
        combat.player.mana = 13;
        combat.resolveMatchGroup('SWORD', 4);
        expect(combat.enemy.currentHP).toBe(combat.enemy.maxHP - 16);
        expect(combat.enemy.statusManager.getStack('BLEED')).toBe(6);
        expect(combat.player.mana).toBe(15);
    });
});
