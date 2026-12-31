import { runManager as run } from '../src/core/RunManager.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { previewSwap } from '../src/combat/MatchPreview.js';
import { paintDebugGem } from '../src/logic/DebugBoard.js';
import { planSpecials } from '../src/logic/SpecialGems.js';
import { shotGrid } from './shotGrid.js';

const swap = { r1: 3, c1: 3, r2: 3, c2: 4 };
const vertical = { ...swap, r2: 4, c2: 3 };
const ids = plan => new Set(plan.blasts.map(t => t.id));

describe('Experiment A2', () => {
    let grid;
    let combat;

    beforeEach(() => {
        run.startNewRun('warrior', 'knight', { shapeRun: true });
        const types = ['MANA', 'SWORD', 'SHIELD', 'COIN', 'BOW', 'POTION'];
        grid = shotGrid(Array.from({ length: 8 }, (_, r) =>
            Array.from({ length: 8 }, (_, c) => types[(r * 2 + c) % types.length])));
    });

    afterEach(() => {
        combat?.destroy();
        combat = null;
        grid.destroy();
        run.resetRun();
        vi.restoreAllMocks();
    });

    function pair(a, b, move = swap) {
        grid.grid[move.r1][move.c1].special = a;
        grid.grid[move.r2][move.c2].special = b;
        return planSpecials(grid.grid, [], null, { swap: move, create: true });
    }

    it.each([
        ['row', 'row', swap, 15, 'Cross Blast'],
        ['column', 'column', vertical, 15, 'Cross Blast'],
        ['column', 'row', swap, 15, 'Cross Blast'],
        ['row', 'row', vertical, 16, 'Twin Blast'],
        ['column', 'column', swap, 16, 'Twin Blast'],
        ['row', 'bomb', swap, 18, 'Explosive Beam'],
        ['bomb', 'column', vertical, 18, 'Explosive Beam'],
        ['bomb', 'bomb', swap, 18, 'Chain Blast'],
        ['bomb', 'bomb', vertical, 18, 'Chain Blast']
    ])('combines %s and %s on %j once', (a, b, move, count, name) => {
        const plan = pair(a, b, move);
        expect(plan.combo.name).toBe(name);
        expect(plan.blasts).toHaveLength(count);
        expect(ids(plan).size).toBe(count);
        expect(plan.triggers).toHaveLength(2);
        expect(plan.creations).toEqual([]);
    });

    it('centers a coincident beam cross on the destination of the first gem', () => {
        const forward = ids(pair('row', 'row'));
        const reverse = ids(pair('row', 'row', { ...swap, c1: 4, c2: 3 }));
        expect(forward.has('0-4')).toBe(true);
        expect(forward.has('0-3')).toBe(false);
        expect(reverse.has('0-3')).toBe(true);
        expect(reverse.has('0-4')).toBe(false);
    });

    it('keeps the beam on its landing line and the 5 × 3 area on the bomb', () => {
        const fields = ids(pair('bomb', 'row', vertical));
        expect(fields.has('4-0')).toBe(true);
        expect(fields.has('2-1')).toBe(true);
        expect(fields.has('2-5')).toBe(true);
        expect(fields.has('2-6')).toBe(false);
        expect(fields.has('5-3')).toBe(false);
    });

    it('clips a double bomb, unlocks once and never duplicates a matched tile', () => {
        const move = { r1: 0, c1: 0, r2: 0, c2: 1 };
        grid.grid[1][1].isLocked = true;
        pair('bomb', 'bomb', move);
        const plan = planSpecials(grid.grid, [{ r: 0, c: 0 }], null, { swap: move });
        expect(plan.unlocks.map(t => t.id)).toEqual(['1-1']);
        expect(ids(plan)).toEqual(new Set(['0-1', '0-2', '0-3', '1-0', '1-2', '2-0', '2-1']));
    });

    it('combines only the swapped pair even when the new blast hits two more bombs', () => {
        grid.grid[1][3].special = 'bomb';
        grid.grid[1][4].special = 'bomb';
        const plan = pair('bomb', 'bomb');
        expect(plan.triggers).toHaveLength(4);
        expect(ids(plan).has('1-1')).toBe(false);
        const matches = [{ r: 1, c: 3 }, { r: 1, c: 4 }];
        for (const move of [null, { exchange: { r: 1, c: 4 } }]) {
            const wave = planSpecials(grid.grid, matches, null, { swap: move, create: true });
            expect(wave.combo).toBeUndefined();
            expect(wave.blasts).toHaveLength(10);
        }
    });

    it.each(['nova', 'row', 'column', 'bomb'])('keeps both original effects for Nova + %s', other => {
        const plan = pair('nova', other);
        const normal = plan.triggers.flatMap(t => t.targets.map(({ r, c }) => r + '-' + c));
        expect(ids(plan)).toEqual(new Set(normal));
    });

    it('adds a double bomb only to Novas of the same gem type', () => {
        grid.grid[3][4].type = grid.grid[3][3].type;
        const area = ids(pair('bomb', 'bomb'));
        const nova = pair('nova', 'nova');
        const matching = grid.grid.flat().filter(t => t.type === grid.grid[3][3].type);
        expect(ids(nova)).toEqual(new Set([...area, ...matching.map(t => t.id)]));
        expect(nova.triggers).toHaveLength(2);
    });

    it('previews the same tiles, move cost and damage as live play', async () => {
        vi.spyOn(grid, 'settleGrid').mockResolvedValue();
        combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'dragon' });
        combat.init();
        pair('bomb', 'bomb');
        const before = grid.getGridSnapshot();
        const hp = combat.enemy.currentHP;
        const moves = combat.currentMoves;
        const result = previewSwap(combat, grid, { r: 3, c: 3 }, { r: 3, c: 4 });
        expect(result.special.combo.name).toBe('Chain Blast');
        expect(grid.getGridSnapshot()).toEqual(before);
        expect(await grid.swapItems(3, 3, 3, 4)).toBe(true);
        expect(combat.currentMoves).toBe(moves - 1);
        expect(combat.enemy.currentHP - hp).toBe(result.enemy.currentHP);
        const cleared = grid.grid.flat().filter(t => t.type === 'EMPTY');
        expect(new Set(cleared.map(t => t.id))).toEqual(ids(result.special));
    });

    it('edits the effect in place, rejecting automatic matches, locked cells and normal runs', () => {
        const gem = grid.grid[0][0];
        expect(paintDebugGem(grid, 0, 0, '', 'bomb')).toBeNull();
        expect(gem).toMatchObject({ type: 'MANA', id: '0-0', special: 'bomb' });
        expect(paintDebugGem(grid, 0, 0, 'SWORD', 'nova')).toBeNull();
        expect(paintDebugGem(grid, 0, 2, 'SWORD', 'nova')).toBeTruthy();
        expect(grid.grid[0][2].type).toBe('SHIELD');
        gem.isLocked = true;
        expect(paintDebugGem(grid, 0, 0, '', 'row')).toBeTruthy();
        grid.shapeRun = false;
        expect(paintDebugGem(grid, null, 2, 'BOW', 'nova')).toBeTruthy();
        expect(grid.debugDrops).toBeUndefined();
    });

    it('restores both the type and effect when an edit would remove the last move', () => {
        expect(grid.hasPossibleMoves()).toBe(false);
        const tile = grid.grid[0][0];
        tile.special = 'bomb';
        expect(grid.hasPossibleMoves()).toBe(true);
        expect(paintDebugGem(grid, 0, 0, 'BOW', false)).toBe('Keep at least one legal move.');
        expect(tile).toMatchObject({ type: 'MANA', special: 'bomb' });
        expect(grid.hasPossibleMoves()).toBe(true);
    });

    it('uses the override once per selected column, including blast refills', () => {
        paintDebugGem(grid, null, 3, 'SWORD', 'column');
        paintDebugGem(grid, null, 4, 'MANA', 'row');
        grid.grid[0][3].type = 'EMPTY';
        grid.grid[1][3].type = 'EMPTY';
        grid.refill([{ c: 3 }]);
        expect(grid.grid[0][3]).toMatchObject({ type: 'SWORD', special: 'column' });
        expect(grid.grid[1][3].special).toBeFalsy();
        expect([...grid.debugDrops.keys()]).toEqual([4]);
        paintDebugGem(grid, null, 4, '', false);
        expect(grid.debugDrops.size).toBe(0);
    });
});
