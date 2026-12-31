import { CombatAnimations } from '../src/view/CombatAnimations.js';
import { GridView } from '../src/view/GridView.js';
import { breakPose } from '../src/view/GemBreakArt.js';
import { RUBBLE_SHEET, rubblePlan, stopRubble } from '../src/view/RubbleArt.js';
import { GEM_DROP } from '../src/core/Constants.js';

function mockSprite(key) {
    const sprite = { x: 90, y: 180, displayWidth: 82.5, active: true, texture: { key } };
    for (const method of ['setDisplaySize', 'setFrame', 'setPosition', 'setVisible', 'clearTint', 'setTexture']) {
        sprite[method] = vi.fn().mockReturnThis();
    }
    sprite.destroy = vi.fn();
    return sprite;
}

function setup() {
    const scene = {
        sys: {}, gridLogic: { isFastForward: true }, textures: { exists: () => true },
        time: { delayedCall: vi.fn() },
        add: { image: vi.fn(() => mockSprite(RUBBLE_SHEET)), graphics: vi.fn() },
        tweens: { add: vi.fn(), addCounter: vi.fn(cfg => ({ ...cfg, stop: cfg.onStop })) }
    };
    const view = Object.assign(Object.create(GridView.prototype), {
        scene, sprites: {}, tokenContainer: { add: vi.fn(), addAt: vi.fn(), getIndex: () => 0 },
        animatingIds: new Set(), setInteractionLock: vi.fn(), rows: 8, cols: 8, offsetX: 0, offsetY: 0, tileSize: 90
    });
    scene.gridView = view;
    return view;
}

describe('rubble on the board', () => {
    it('passes an existing pile through the normal chain overlay path on a silent lock', () => {
        const view = setup();
        const item = { id: 2, type: 'TRASH', isTrash: true, isLocked: true };
        const pile = mockSprite('trash');
        pile.getData = key => key === 'row' ? 3 : 4;
        view.sprites[2] = pile;
        view.createToken = vi.fn();
        view.handleItemUpdate({ item, silent: true });
        expect(view.createToken).toHaveBeenCalledWith(3, 4, item, true);
        expect(view.pendingRubble).toBeUndefined();
    });

    it('keeps the original symbol until contact even after manual End Turn and releases the queue at 900 ms', () => {
        const view = setup();
        const targets = [0, 1, 2, 3].map(id => ({ id, type: 'TRASH', isTrash: true }));
        for (const item of targets) {
            view.sprites[item.id] = mockSprite('shape_row_SWORD');
            view.handleItemUpdate({ item, silent: true });
        }
        const done = vi.fn();
        const scene = view.scene;
        new CombatAnimations(scene).animateGridTrash({ x: 1200 }, targets, done);
        const [delay, release] = scene.time.delayedCall.mock.calls[0];
        expect(delay).toBe(900);
        expect(scene.add.image).not.toHaveBeenCalled();
        scene.tweens.add.mock.calls[0][0].onYoyo();
        expect(view.tokenContainer.add).toHaveBeenCalledTimes(4);
        expect(view.rubbleCast.duration).toBeLessThanOrEqual(delay - 200);
        const update = ms => view.rubbleCast.onUpdate({ getValue: () => ms });
        update(330);
        expect(view.sprites[0].setVisible).not.toHaveBeenCalled();
        update(345);
        expect(view.sprites[0].setVisible).toHaveBeenCalledWith(false);
        expect(view.sprites[3].setVisible).not.toHaveBeenCalled();
        update(405);
        expect(view.sprites[3].setVisible).toHaveBeenCalledWith(false);
        release();
        for (const sprite of Object.values(view.sprites)) {
            expect(sprite.setTexture).toHaveBeenCalledWith('trash');
            expect(sprite.setDisplaySize).toHaveBeenCalledWith(82.5, 82.5);
            expect(sprite.setVisible).toHaveBeenLastCalledWith(true);
        }
        expect(view.rubbleCast).toBeNull();
        expect(view.pendingRubble.size).toBe(0);
        expect(done).toHaveBeenCalledOnce();
    });

    it('finishes interrupted casts without changing a replacement with the same ID', () => {
        const view = setup();
        const item = { id: 1, type: 'TRASH', isTrash: true };
        view.sprites[1] = mockSprite('MANA');
        view.handleItemUpdate({ item, silent: true });
        new CombatAnimations(view.scene).animateGridTrash(null, [item]);
        const image = view.scene.add.image.mock.results[0].value;
        view.sprites[1] = mockSprite('COIN');
        view.rubbleCast.onUpdate({ getValue: () => 400 });
        expect(image.setVisible).toHaveBeenLastCalledWith(false);
        stopRubble(view);
        expect(image.destroy).toHaveBeenCalledOnce();
        expect(view.sprites[1].setTexture).not.toHaveBeenCalled();
        expect(view.pendingRubble.size).toBe(0);
    });

    it('finishes both normal and late cracks before the column starts moving', () => {
        for (const late of [false, true]) {
            const plan = rubblePlan(null, late);
            expect(plan.start).toBe(late ? 155 : 72);
            expect(breakPose(plan, plan.start - 1)).toBeNull();
            expect(breakPose(plan, plan.start)).toBe(40);
            expect(breakPose(plan, plan.end - 1)).toBe(63);
            expect(plan.end).toBeLessThan(300 + GEM_DROP.delay);
        }
    });

    it('aligns the eight impact directions including the last chained hit', () => {
        for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4;
            const plan = rubblePlan({ dx: Math.cos(angle), dy: Math.sin(angle), time: 252 });
            expect(breakPose(plan, 252)).toBe(64 + i * 15);
            expect(breakPose(plan, plan.end - 1)).toBe(78 + i * 15);
            expect(plan.end).toBeLessThan(300 + GEM_DROP.delay);
        }
    });

    it('plays only the beam impact when an adjacent stone is also on the row', () => {
        const view = setup();
        view.scene.gridLogic.isFastForward = false;
        const stone = { r: 0, c: 1, type: 'TRASH', id: 1 };
        const source = { r: 0, c: 0, type: 'SWORD', shape: 'row', targets: [stone] };
        view.sprites[1] = mockSprite('trash');
        vi.stubGlobal('window', { grid: { grid: [[source, stone]] } });
        try {
            view.animateMatches({ matches: [stone], special: { triggers: [source], blasts: [] } });
            expect(view.scene.add.image).toHaveBeenCalledOnce();
            expect(view.scene.add.image).toHaveBeenCalledWith(90, 180, RUBBLE_SHEET, 64);
            const image = view.scene.add.image.mock.results[0].value;
            view.fractures.onUpdate({ getValue: () => 150 });
            expect(image.setPosition).toHaveBeenCalledWith(90, 0);
            view.fractures.stop();
            expect(image.destroy).toHaveBeenCalledOnce();
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
