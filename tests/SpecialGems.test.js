import { runManager as run } from '../src/core/RunManager.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';
import { tradeGem } from '../src/logic/GemBag.js';
import { enchant, enchantOffers, planSpecials, transformSurvivors } from '../src/logic/SpecialGems.js';

const board = n => Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => new GridItem('POTION', r + '-' + c)));

describe('Enchanted gems', () => {
    beforeEach(() => run.startNewRun('huntress', undefined, { shapeRun: false }));
    afterEach(() => {
        vi.restoreAllMocks();
        run.resetRun();
    });

    it('schedules a single workshop in each act, carrying the same enchanted copies between acts', () => {
        expect(enchant(run, 'BOW', 2)).toBe(2);
        for (const act of [0, 1]) {
            if (act) run.startNextAct();
            const rooms = run.map.flat().filter(node => node.type === 'GEMSMITH');
            expect(rooms).toHaveLength(1);
            expect(rooms[0].tier).toBeGreaterThanOrEqual(4);
            expect(rooms[0].tier).toBeLessThan(10);
            expect(Math.floor(rooms[0].forgeId / 4)).toBe(act);
            expect(run.enchanted.BOW).toBe(2);
        }
    });

    it('limits upgrades to owned copies, protects them in trades and prioritizes full offers', () => {
        expect(enchant(run, 'SWORD', 10)).toBe(6);
        expect(enchant(run, 'SWORD', 2)).toBe(0);
        expect(tradeGem(run.gemBag, ['MANA'], 'MANA', 'SWORD', run.enchanted)).toBe(false);
        enchant(run, 'SHIELD', 5);
        const offers = enchantOffers(run, 2);
        expect(new Set(offers).size).toBe(3);
        expect(offers).not.toContain('SWORD');
        expect(offers).not.toContain('SHIELD');
        expect(enchantOffers(run, 2, true)).toContain('SHIELD');
    });

    it('turns only a moved, directly matched beam and stops on locked collateral', () => {
        const tiles = board(5);
        for (const [r, c] of [[2, 1], [2, 2], [1, 1]]) Object.assign(tiles[r][c], { type: 'MANA', special: true });
        tiles[2][4].isLocked = true;
        const match = [{ r: 2, c: 1 }, { r: 1, c: 1 }];
        const swap = { r1: 2, c1: 1, r2: 2, c2: 2 };
        const wave = planSpecials(tiles, match, swap);
        expect(wave.triggers.map(t => [t.id, t.axis])).toEqual([
            ['2-1', 'row'], ['1-1', undefined], ['2-2', undefined]
        ]);
        expect(wave.unlocks.map(t => t.id)).toEqual(['2-4']);
        expect(wave.blasts.map(t => t.id)).toContain('4-2');
        expect(planSpecials(tiles, match).unlocks).toEqual([]);
    });

    it('chains a row, area and column once each, absorbing locked hits even at intersections', () => {
        const tiles = board(5);
        const set = (r, c, type) => Object.assign(tiles[r][c], { type, special: true });
        set(2, 0, 'SWORD');
        set(2, 2, 'BOW');
        set(1, 3, 'MANA');
        set(2, 3, 'SWORD').isLocked = true;
        tiles[3][3].infected = true;
        Object.assign(tiles[0][3], { type: 'TRASH', isTrash: true });
        const before = structuredClone(tiles);
        const wave = planSpecials(tiles, [{ r: 2, c: 0 }, { r: 2, c: 1 }]);
        expect(wave.triggers.map(t => t.type)).toEqual(['SWORD', 'BOW', 'MANA']);
        expect(wave.unlocks.map(t => t.id)).toEqual(['2-3']);
        expect(wave.toxin).toBe(2);
        expect(wave.blasts).toHaveLength(10);
        expect(new Set(wave.blasts.map(t => t.id)).size).toBe(10);
        expect(wave.blasts.some(t => t.type === 'TRASH')).toBe(true);
        expect(tiles).toEqual(before);
    });

    it('replaces blasted tiles with ordinary gems in their own column only', () => {
        const grid = new GridData(3, 3, run.gemBag, run.gemBag);
        try {
            grid.grid = board(3);
            grid.grid.flat().forEach(item => { item.type = 'EMPTY'; });
            grid.refill([{ c: 0 }, { c: 0 }, { c: 2 }]);
            expect([0, 1, 2].map(c => grid.grid.filter(row => row[c].special).length)).toEqual([1, 3, 2]);
        } finally {
            grid.destroy();
        }
    });

    it('never overwrites a special, lock, trash, empty or infection and only attracts nearby shields', () => {
        const tiles = board(5);
        tiles[0][0].special = true;
        tiles[1][0].type = 'EMPTY';
        tiles[0][1].infected = true;
        tiles[0][2].isTrash = true;
        tiles[1][2].isLocked = true;
        tiles[2][2].type = 'SHIELD';
        const notify = vi.fn();
        transformSurvivors(tiles, [{ type: 'SHIELD', r: 1, c: 1 }, { type: 'POTION' }], notify);
        expect(tiles.flat().filter(t => t.type === 'SHIELD')).toHaveLength(3);
        expect(tiles.flat().filter(t => t.infected)).toHaveLength(3);
        const changed = notify.mock.calls.map(([item]) => item);
        expect(new Set(changed).size).toBe(4);
        expect(changed.slice(0, 2).every(t => ['1-1', '2-0', '2-1'].includes(t.id))).toBe(true);
        expect(changed.every(t => !t.special && !t.isTrash && !t.isLocked && t.type !== 'EMPTY')).toBe(true);
    });

    it.each([[true, 3], [false, 1]])('limits Midas conversions on automatic waves, direct %s', (direct, n) => {
        const tiles = board(4);
        transformSurvivors(tiles, [{ type: 'COIN' }], vi.fn(), direct);
        expect(tiles.flat().filter(t => t.type === 'COIN')).toHaveLength(n);
    });
});
