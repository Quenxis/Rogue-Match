import { planBlastWave } from '../src/view/BlastArt.js';
import { animateSpecials } from '../src/view/SpecialGemArt.js';
import { GridView } from '../src/view/GridView.js';
import { shapeTargets } from '../src/logic/SpecialGems.js';
import { shapeCombo } from '../src/logic/ShapeGems.js';
import { tripleEase } from '../src/view/TripleMatchArt.js';

const view = { rows: 8, cols: 8, tileSize: 90, getX: c => 90 * c, getY: r => 90 * r };

function trigger(shape, type, r, c, index = 0) {
    const board = Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => ({ type: 'SHIELD' })));
    board[r][c] = { type, special: shape };
    return { shape, type, r, c, index, targets: shapeTargets(board, r, c) };
}

describe('beam and bomb activation', () => {
    it('uses the earliest impact and its color at the intersection of a real Cross Blast', () => {
        const grid = {
            ...view, tokenContainer: { add: vi.fn() },
            scene: { add: { graphics: vi.fn() }, tweens: { addCounter: vi.fn() } }
        };
        const pair = [trigger('row', 'SWORD', 3, 3), trigger('column', 'MANA', 3, 4)];
        const combo = shapeCombo([], { r1: 3, c1: 3, r2: 3, c2: 4 }, pair);
        const hits = animateSpecials(grid, pair, combo, pair.flatMap(t => t.targets));
        expect(combo.name).toBe('Cross Blast');
        expect(hits.get(28)).toMatchObject({ time: 90, type: 'MANA' });
        expect(hits.get(28).color).toBe(hits.get(20).color);
        expect(hits.get(28).color).not.toBe(hits.get(27).color);
    });

    it('preserves the original area highlight when a Double Nova supplies a synthetic bomb', () => {
        const fx = {};
        for (const method of ['setPosition', 'setDepth', 'setAlpha', 'lineStyle', 'strokeCircle',
            'fillStyle', 'fillTriangle', 'fillRoundedRect', 'strokeRoundedRect']) {
            fx[method] = vi.fn().mockReturnThis();
        }
        const grid = {
            ...view, tokenContainer: { add: vi.fn() },
            scene: { add: { graphics: () => fx }, tweens: { addCounter: vi.fn() } }
        };
        const board = Array.from({ length: 8 }, () => Array(8).fill({ type: 'MANA' }));
        const targets = [3, 4].map(c => ({ r: 3, c }));
        const pair = targets.map(tile => ({ ...tile, shape: 'nova', type: 'SWORD', targets }));
        const combo = shapeCombo(board, { r1: 3, c1: 3, r2: 3, c2: 4 }, pair);
        expect(combo.name).toBe('Double Nova');
        const hits = animateSpecials(grid, pair, combo);
        // Only the two actual Sword cells belong to the masked wave. The rest keep their legacy rectangles.
        expect([...hits.keys()]).toEqual([27, 28]);
        expect([...hits.values()].every(hit => hit.link && !hit.bomb)).toBe(true);
        expect(fx.strokeRoundedRect).toHaveBeenCalledTimes(combo.parts[1].targets.length - 2);
        expect(grid.tokenContainer.add).toHaveBeenCalledOnce();
    });

    it.each(['row', 'column'])('travels in both directions from the landing cell of a %s', shape => {
        const beam = trigger(shape, 'MANA', 2, 2);
        const { bursts: [burst], hits } = planBlastWave(view, [beam], beam.targets);
        expect(burst).toMatchObject({ back: 2.5, ahead: 5.5, x: 180, y: 180, row: shape === 'row' });
        const at = i => hits.get(shape === 'row' ? 16 + i : i * 8 + 2);
        expect(at(2).time).toBe(burst.start);
        expect(at(1).time).toBe(at(3).time);
        expect(at(0).time).toBeLessThan(at(7).time);
        expect(hits.size).toBe(8);
    });

    it('clips a corner bomb and skips any cells the resolver kept alive', () => {
        const bomb = trigger('bomb', 'POTION', 0, 0);
        const cleared = bomb.targets.filter(t => t.c === t.r);
        const { hits } = planBlastWave(view, [bomb], cleared);
        expect([...hits.keys()]).toEqual([0, 9]);
        expect(hits.get(0).time).toBeLessThan(hits.get(9).time);
        expect(hits.get(0).path).toBeNull();
        expect(hits.get(9).path.point(0)).toEqual([0, 0]);
        expect(hits.get(9).path.point(1)).toEqual([90, 90]);
    });

    it('sends fragments to the expanded Explosive Beam footprint only where the Bomb wins', () => {
        const board = Array.from({ length: 8 }, () => Array(8).fill({ type: 'SHIELD' }));
        const pair = [trigger('row', 'SWORD', 3, 3), trigger('bomb', 'COIN', 3, 4)];
        const combo = shapeCombo(board, { r1: 3, c1: 3, r2: 3, c2: 4 }, pair);
        const grid = {
            ...view, tokenContainer: { add: vi.fn() },
            scene: { add: { graphics: vi.fn() }, tweens: { addCounter: vi.fn() } }
        };
        const hits = animateSpecials(grid, pair, combo, combo.parts.flatMap(p => p.targets));
        expect(combo.name).toBe('Explosive Beam');
        expect(hits.size).toBe(18);
        expect([...hits.values()].filter(h => h.path)).toHaveLength(10);
        expect(hits.get(28).path).toBeNull();
        expect(hits.get(29).path).toBeUndefined();
        for (const key of [18, 22, 34, 38]) {
            const hit = hits.get(key);
            expect(hit.path.point(0)).toEqual([360, 270]);
            expect(hit.path.point(1)).toEqual([hit.x, hit.y]);
        }
    });

    it('starts a chained bomb at contact, breaks each tile once and finishes clears before gravity', () => {
        const beam = trigger('row', 'SWORD', 3, 3);
        const bomb = trigger('bomb', 'SHIELD', 3, 6, 1);
        const column = trigger('column', 'COIN', 2, 6, 2);
        const parts = [beam, bomb, column];
        const cleared = parts.flatMap(part => part.targets);
        const { hits, bursts } = planBlastWave(view, parts, cleared);
        expect(hits.size).toBe(new Set(cleared.map(t => 8 * t.r + t.c)).size);
        expect(bursts[1].start).toBe(hits.get(30).time);
        expect(bursts[1].color).not.toBe(bursts[0].color);
        expect(bursts[2].start).toBeGreaterThan(bursts[1].start);
        for (const hit of hits.values()) expect(hit.delay + 85).toBeLessThan(300);
    });

    it.each(['skip', 'destroy', 'complete'])('releases the only masked layer on %s', end => {
        const fx = { destroy: vi.fn() };
        const addCounter = vi.fn(config => ({ stop: config.onStop }));
        const grid = Object.assign(Object.create(GridView.prototype), view, {
            scene: { sys: {}, add: { graphics: () => fx }, tweens: { addCounter } },
            tokenContainer: { add: vi.fn(), destroy: vi.fn() }, sprites: {}, animatingIds: new Set(),
            syncVisuals: vi.fn(), setInteractionLock: vi.fn()
        });
        const row = trigger('row', 'SWORD', 3, 3);
        const col = trigger('column', 'MANA', 3, 4);
        const pair = [row, col];
        const cleared = pair.flatMap(t => t.targets);
        const hits = animateSpecials(grid, pair, { pair, parts: pair }, cleared, true);
        expect(hits.size).toBe(15);
        expect([...hits.values()].every(hit => hit.delay >= 155)).toBe(true);
        expect(addCounter).toHaveBeenCalledOnce();
        expect(grid.tokenContainer.add).toHaveBeenCalledWith(fx);
        if (end === 'complete') addCounter.mock.calls[0][0].onComplete();
        if (end === 'destroy') grid.destroy();
        if (end === 'skip') grid.skipAnimations();
        expect(fx.destroy).toHaveBeenCalledOnce();
        expect(grid.blastWave).toBeNull();
    });
});

describe('Nova activation', () => {
    const origin = { r: 0, c: 0 };
    const far = { r: 7, c: 7 };
    const near = { r: 0, c: 1 };
    const targets = [origin, near, far];
    const nova = { ...origin, type: 'SWORD', shape: 'nova', targets, index: 0 };

    it.each([false, true])('synchronizes all distances within the clear window (late %s)', late => {
        const { hits } = planBlastWave(view, [nova], targets, late);
        expect(hits.size).toBe(3);
        expect(hits.get(0).link.length).toBe(0);
        expect(hits.get(1).link.length).toBe(90);
        expect(hits.get(63).link.length).toBeCloseTo(Math.hypot(630, 630));
        expect(new Set([...hits.values()].map(hit => hit.time)).size).toBe(1);
        expect(new Set([...hits.values()].map(hit => hit.delay)).size).toBe(1);
        expect(hits.get(0).delay + 85).toBeLessThan(300);
    });

    it('never draws a link to a surviving locked gem or to unrelated collateral', () => {
        const { hits } = planBlastWave(view, [nova], [origin, near, { r: 1, c: 1 }]);
        expect([...hits.keys()]).toEqual([0, 1]);
    });

    it('synchronizes a separate matching triple but keeps other colors on their own spark timing', () => {
        const row = (r, type) => [0, 1, 2].map(c => ({ r, c, type, id: r * 8 + c }));
        const swords = row(1, 'SWORD');
        const coins = row(2, 'COIN');
        const source = { ...nova, id: 0, targets: [origin, ...swords] };
        const sprites = {};
        for (const tile of [source, ...swords, ...coins]) {
            sprites[tile.id] = { x: view.getX(tile.c), y: view.getY(tile.r), clearTint: vi.fn() };
        }
        const add = vi.fn();
        const grid = Object.assign(Object.create(GridView.prototype), view, {
            sprites, animatingIds: new Set(), tokenContainer: { add: vi.fn() },
            scene: { sys: {}, add: { graphics: vi.fn() }, tweens: { add, addCounter: vi.fn() } },
            setInteractionLock: vi.fn(), removeOverlay: vi.fn()
        });
        vi.stubGlobal('window', { grid: { grid: [[source], swords, coins] } });
        try {
            grid.animateMatches({
                matches: [...swords, ...coins], special: { triggers: [source], blasts: [source] }
            });
            const clear = tile => add.mock.calls.find(([cfg]) => cfg.targets === sprites[tile.id])[0];
            expect(clear(source).delay).toBeGreaterThan(0);
            for (const sword of swords) expect(clear(sword).delay).toBe(clear(source).delay);
            for (const coin of coins) expect(clear(coin)).toMatchObject({ delay: 0, ease: tripleEase });
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('connects chained beams and Bombs all the way to their source cells', () => {
        const beam = trigger('column', 'SWORD', 0, 1, 1);
        const bomb = trigger('bomb', 'SWORD', 7, 7, 2);
        const parts = [nova, beam, bomb];
        const { hits, bursts } = planBlastWave(view, parts, parts.flatMap(part => part.targets));
        for (const [index, cell] of [[1, 1], [2, 63]]) {
            expect(hits.get(cell).link.source).toBe(bursts[0]);
            expect(hits.get(cell).path).toBeUndefined();
            expect(bursts[index].start).toBe(hits.get(0).time);
        }
        expect(hits.get(9).link).toBeUndefined();
        expect(hits.get(62).bomb).toBe(true);
        expect(hits.get(62).path.start).toBe(bursts[2].start);
        expect(hits.get(62).path.point(0)).toEqual([630, 630]);
    });

    it('keeps dense waves deterministic, bounded and completely masked', () => {
        const all = Array.from({ length: 64 }, (_, i) => ({ r: i >> 3, c: i % 8 }));
        const dense = { ...nova, targets: all };
        const fx = { destroy: vi.fn() };
        for (const method of ['clear', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'strokePath',
            'fillStyle', 'fillTriangle', 'fillCircle', 'lineStyle', 'strokeCircle']) {
            fx[method] = vi.fn().mockReturnThis();
        }
        const addCounter = vi.fn(config => ({ stop: config.onStop }));
        const grid = {
            ...view, tokenContainer: { add: vi.fn() }, scene: { add: { graphics: () => fx }, tweens: { addCounter } }
        };
        const hits = animateSpecials(grid, [dense], null, all);
        expect(hits.size).toBe(64);
        expect(hits.get(1).link.source.brightness).toBeLessThan(1);
        expect(grid.tokenContainer.add).toHaveBeenCalledWith(fx);
        expect(addCounter).toHaveBeenCalledOnce();
        const tween = addCounter.mock.calls[0][0];
        expect(tween.duration).toBeLessThan(500);
        const random = vi.spyOn(Math, 'random');
        try {
            for (const ms of [50, 124, 180, 214, 370]) tween.onUpdate({ getValue: () => ms });
            expect(random).not.toHaveBeenCalled();
        } finally {
            random.mockRestore();
        }
        expect(fx.lineTo).toHaveBeenCalled();
        expect(fx.fillTriangle).toHaveBeenCalled();
        grid.blastWave.stop();
        expect(fx.destroy).toHaveBeenCalledOnce();
        expect(grid.blastWave).toBeNull();
    });
});
