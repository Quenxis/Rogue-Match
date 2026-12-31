import {
    absorptionPlan, breakPlan, breakPose, GEM_BREAK_SHEET, NOVA_SHEET, playGemBreaks
} from '../src/view/GemBreakArt.js';
import { drawNovaHit } from '../src/view/NovaArt.js';
import { GridView } from '../src/view/GridView.js';
import { planBlastWave } from '../src/view/BlastArt.js';
import { GEM_DROP } from '../src/core/Constants.js';

const types = ['SWORD', 'POTION', 'MANA', 'BOW', 'SHIELD', 'COIN'];

describe('Nova absorption', () => {
    const view = { cols: 8, rows: 8, tileSize: 90, getX: c => 90 * c, getY: r => 90 * r };
    const targets = [{ r: 0, c: 1 }, { r: 7, c: 7 }];
    const nova = { r: 0, c: 0, index: 0, shape: 'nova', type: 'SWORD', targets };

    it.each([false, true])('starts at strand contact and clears before drops (late %s)', late => {
        const { hits } = planBlastWave(view, [nova], targets, late);
        const start = late ? 155 + 62 * 0.6 : 90 + 112 * 0.6;
        for (const hit of hits.values()) {
            const plan = absorptionPlan('SWORD', hit);
            expect(plan.start).toBeCloseTo(start);
            expect(breakPose(plan, start - 1)).toBeNull();
            expect(breakPose(plan, start)).toBe(0);
            expect(breakPose(plan, plan.end - 1)).toBe(15);
            expect(breakPose(plan, plan.end)).toBeNull();
            expect(plan.end).toBeLessThan(300 + GEM_DROP.delay);
        }
    });

    it('gives each ordinary target its own color, never absorbing unrelated hits', () => {
        const hit = planBlastWave(view, [nova], targets).hits.get(1);
        for (const [i, type] of types.entries()) {
            expect(absorptionPlan(type, hit)).toMatchObject({ sheet: NOVA_SHEET, first: 16 * i, count: 16 });
        }
        expect(absorptionPlan('COIN', { time: 160 })).toBeNull();
        expect(absorptionPlan('TRASH', hit)).toBeNull();
        expect(absorptionPlan('BLOODSTONE', hit)).toBeNull();
    });

    it('keeps the incoming strand without drawing the old outward burst on top of it', () => {
        const hit = planBlastWave(view, [nova], targets).hits.get(1);
        const fx = {};
        for (const method of ['beginPath', 'moveTo', 'lineTo', 'strokePath', 'lineStyle']) {
            fx[method] = vi.fn().mockReturnThis();
        }
        drawNovaHit(fx, { ...hit, absorbed: true }, 0);
        expect(fx.strokePath).toHaveBeenCalledTimes(2);
    });
});

describe('material break frames', () => {
    it.each(types)('allocates distinct frames for a %s swap, cascade and short impact', type => {
        const offset = types.indexOf(type) * 40;
        const first = breakPlan(type, true);
        const cascade = breakPlan(type, false);
        const blast = breakPlan(type, false, { type: 'SWORD', time: 160 });
        expect(first.end).toBe(380);
        expect(first.end).toBeLessThan(300 + GEM_DROP.delay);
        expect(cascade.end).toBe(380);
        expect(breakPose(cascade, 300)).toBeGreaterThanOrEqual(offset + 23);
        expect(breakPose(cascade, 379)).toBe(offset + 34);
        expect(blast.end - blast.start).toBe(85);
        const frames = new Set();
        for (const plan of [first, cascade, blast]) {
            expect(breakPose(plan, plan.start - 1)).toBeNull();
            for (let ms = plan.start; ms < plan.end; ms++) frames.add(breakPose(plan, ms));
            expect(breakPose(plan, plan.end)).toBeNull();
        }
        expect([...frames]).toEqual(Array.from({ length: 40 }, (_, i) => offset + i));
    });

    it('does not replace Nova links or non-material cells', () => {
        expect(breakPlan('COIN', true, { link: {}, time: 202 })).toBeNull();
        expect(breakPlan('TRASH', false)).toBeNull();
        expect(breakPlan('BLOODSTONE', true)).toBeNull();
    });

    it('waits for the incoming shot or leap while keeping the end fixed', () => {
        for (const direct of [true, false]) {
            const late = breakPlan('BOW', direct, null, true);
            expect(breakPose(late, 154)).toBeNull();
            expect(breakPose(late, 155)).toBe(late.first);
            expect(late.end).toBe(breakPlan('BOW', direct).end);
        }
    });

    it('pushes debris along the first beam or away from the bomb center', () => {
        const view = { cols: 8, rows: 8, tileSize: 90, getX: c => 90 * c, getY: r => 90 * r };
        const targets = [{ r: 1, c: 0 }, { r: 1, c: 2 }];
        const beam = { r: 1, c: 1, index: 0, shape: 'row', type: 'SWORD', targets };
        const bomb = { ...beam, r: 0, shape: 'bomb', index: 1 };
        const { hits } = planBlastWave(view, [beam, bomb], targets);
        expect(hits.get(8)).toMatchObject({ dx: -1, dy: 0 });
        expect(hits.get(10)).toMatchObject({ dx: 1, dy: 0 });
        const diagonal = planBlastWave(view, [bomb], targets).hits.get(8);
        expect(diagonal.dx).toBeCloseTo(-Math.SQRT1_2);
        expect(diagonal.dy).toBeCloseTo(Math.SQRT1_2);
    });

    it('uses one short impact on a triple cell crossed by a beam, leaving the other two at 380 ms', () => {
        const coins = [0, 1, 2].map(c => ({ r: 1, c, id: c, type: 'COIN' }));
        const source = { r: 0, c: 1, id: 3, type: 'SWORD', shape: 'column', targets: [coins[1]] };
        const sprites = [...coins, source].map(({ r, c, type }) => ({
            x: c * 90, y: r * 90, displayWidth: 82, clearTint: vi.fn(), texture: { key: type }
        }));
        const images = [];
        const image = (x, y) => {
            const part = {};
            for (const method of ['setPosition', 'setFrame', 'setDisplaySize', 'setVisible']) {
                part[method] = vi.fn().mockReturnThis();
            }
            images[x / 90] = part;
            return part;
        };
        const view = Object.assign(Object.create(GridView.prototype), {
            scene: {
                sys: {}, textures: { exists: () => true }, add: { image, graphics: vi.fn() },
                tweens: { add: vi.fn(), addCounter: config => config }
            },
            tokenContainer: { add: vi.fn(), addAt: vi.fn(), getIndex: () => 0 },
            rows: 8, cols: 8, tileSize: 90, offsetX: 0, offsetY: 0, sprites,
            setInteractionLock: vi.fn(), animatingIds: new Set()
        });
        vi.stubGlobal('window', { grid: { grid: [[null, source], coins] } });
        try {
            view.animateMatches({
                matches: coins, directSwap: true, special: { triggers: [source], blasts: [] }
            });
            expect(view.tokenContainer.addAt).toHaveBeenCalledTimes(3);
            expect(view.fractures.duration).toBe(380);
            view.fractures.onUpdate({ getValue: () => 140 });
            expect(images[1].setFrame).toHaveBeenCalledWith(237);
            view.fractures.onUpdate({ getValue: () => 260 });
            expect(images[1].setVisible).toHaveBeenLastCalledWith(false);
            for (const i of [0, 2]) expect(images[i].setVisible).toHaveBeenLastCalledWith(true);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it.each(['skip', 'destroy', 'complete'])('keeps fragments in the grid mask and clears them on %s', outcome => {
        const image = { destroy: vi.fn() };
        for (const method of ['setDisplaySize', 'setVisible', 'setFrame', 'setPosition']) {
            image[method] = vi.fn().mockReturnThis();
        }
        const addCounter = vi.fn(config => ({ stop: config.onStop }));
        const view = Object.assign(Object.create(GridView.prototype), {
            scene: { sys: {}, add: { image: vi.fn(() => image) }, tweens: { addCounter } },
            tokenContainer: { addAt: vi.fn(), getIndex: () => 4, destroy: vi.fn() },
            tileSize: 90, sprites: {}, animatingIds: new Set(), syncVisuals: vi.fn(), setInteractionLock: vi.fn()
        });
        const sprite = { active: true, x: 90, y: 180, displayWidth: 82, setVisible: vi.fn() };
        const plan = breakPlan('MANA', true);
        view.fractures = playGemBreaks(view, [{ plan, sprite, x: 90, y: 90 }]);
        const [wave] = addCounter.mock.calls[0];
        expect(view.scene.add.image).toHaveBeenCalledWith(90, 180, GEM_BREAK_SHEET, 80);
        expect(view.tokenContainer.addAt).toHaveBeenCalledWith(image, 5);
        wave.onUpdate({ getValue: () => 40 });
        expect(sprite.setVisible).not.toHaveBeenCalled();
        wave.onUpdate({ getValue: () => 45 });
        expect(sprite.setVisible).toHaveBeenCalledWith(false);
        expect(image.setPosition).toHaveBeenLastCalledWith(90, 180);
        sprite.active = false;
        wave.onUpdate({ getValue: () => 330 });
        expect(image.setPosition).toHaveBeenLastCalledWith(90, 90);
        if (outcome === 'skip') view.setSkipMode(true);
        else if (outcome === 'destroy') view.destroy();
        else wave.onComplete();
        expect(view.fractures).toBeNull();
        expect(image.destroy).toHaveBeenCalledOnce();
    });
});
