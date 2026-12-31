import { vi } from 'vitest';
import { runManager } from '../src/core/RunManager.js';
import { bagTypes, validGemBag } from '../src/logic/GemBag.js';

if (typeof globalThis.Phaser === 'undefined') {
    globalThis.Phaser = {
        Scene: class {},
        GameObjects: {
            Container: class {}
        }
    };
}

const { RestScene } = await import('../src/scenes/RestScene.js');

describe('RestScene double-click guard (B14)', () => {
    function campStub() {
        const scene = Object.create(RestScene.prototype);
        const buttons = new Map();
        function box(x, y) {
            const item = {
                setInteractive: () => item,
                setStrokeStyle: () => item,
                setFillStyle: () => item,
                on(event, handler) {
                    if (event === 'pointerdown') buttons.set([x, y].join(), handler);
                    return item;
                }
            };
            return item;
        }
        scene.add = {
            rectangle: box,
            text: () => ({ setOrigin: () => ({ setResolution: () => ({ width: 200 }) }) }),
            image: () => ({ setScale: vi.fn() }),
            container: () => ({ add: vi.fn(), destroy: vi.fn(), removeAll: vi.fn() })
        };
        scene.options = { setVisible: vi.fn() };
        scene.restBtn = { setVisible: vi.fn() };
        scene.label = () => ({ destroy: vi.fn() });
        scene.finishAction = vi.fn();
        return { scene, buttons };
    }

    it('keeps camp offers after backing out and spends the action as soon as the trade commits', () => {
        runManager.startNewRun();
        const { scene, buttons } = campStub();
        scene.openBag();
        const offers = scene.bagOffers;
        expect(offers).toHaveLength(3);
        const before = { ...runManager.gemBag };
        buttons.get('564,450')();
        buttons.get('0,0')();
        expect(scene.options.setVisible).toHaveBeenLastCalledWith(true);
        expect(runManager.gemBag).toEqual(before);
        expect(runManager.campBagUsed).toBe(false);
        scene.openBag();
        expect(scene.bagOffers).toBe(offers);
        buttons.get('564,450')();
        const remove = buttons.get(offers[0] === 'SWORD' ? '645,707' : '435,707');
        remove();
        remove();
        expect(runManager.campBagUsed).toBe(true);
        expect(runManager.gemBag[offers[0]]).toBe(7);
        expect(scene.finishAction).toHaveBeenCalledOnce();
    });

    it('allows all six pilot choices, preserves cancellation and spends one trade across both acts', () => {
        runManager.startNewRun('warrior', 'knight', { shapeRun: true });
        const { scene, buttons } = campStub();
        const before = { ...runManager.gemBag };
        scene.openBag();
        expect(scene.bagOffers).toEqual(bagTypes);
        for (let i = 0; i < bagTypes.length; i++) expect(buttons.has(`${435 + i * 210},450`)).toBe(true);
        buttons.get('435,450')();
        buttons.get('0,0')();
        expect(runManager.campBagUsed).toBe(false);
        expect(runManager.gemBag).toEqual(before);
        expect(scene.finishAction).not.toHaveBeenCalled();
        scene.openBag();
        buttons.get('1485,450')();
        const trade = buttons.get('1065,707');
        trade();
        trade();
        expect(scene.finishAction).toHaveBeenCalledExactlyOnceWith('+1 Bow   ·   −1 Mana');
        expect(runManager.gemBag).toEqual({ ...before, BOW: 7, MANA: 5 });
        expect(runManager.campBagUsed).toBe(true);
        runManager.startNextAct();
        const next = campStub();
        next.scene.openBag();
        expect(next.buttons.size).toBe(0);
        expect(runManager.gemBag).toEqual({ ...before, BOW: 7, MANA: 5 });
    });

    it('keeps unused camp access for act II and disables illegal add and remove choices', () => {
        runManager.startNewRun('warrior', 'knight', { shapeRun: true });
        runManager.startNextAct();
        Object.assign(runManager.gemBag, { SWORD: 8, POTION: 5, COIN: 5 });
        const { scene, buttons } = campStub();
        scene.openBag();
        expect(buttons.has('435,450')).toBe(false);
        buttons.get('645,450')();
        expect(buttons.has('645,707')).toBe(false);
        expect(buttons.has('855,707')).toBe(false);
        expect(buttons.has('1275,707')).toBe(false);
        buttons.get('435,707')();
        expect(runManager.gemBag).toMatchObject({ SWORD: 7, SHIELD: 7 });
        expect(validGemBag(runManager.gemBag)).toBe(true);
        expect(scene.finishAction).toHaveBeenCalledOnce();
    });

    it('spends the camp on a single upgrade, ignoring a second upgrade and healing', () => {
        runManager.startNewRun('warrior');
        runManager.player.currentHP = 20;
        const id = 'warrior_brace';
        runManager.unlockMastery(id);
        const scene = Object.create(RestScene.prototype);
        scene.scale = { width: 1920, height: 1080 };
        scene.topBar = { render: vi.fn() };
        scene.restBtn = { destroy: vi.fn() };
        scene.add = { text: () => ({ setOrigin: () => ({}) }) };
        scene.time = { delayedCall: vi.fn() };
        scene.handleUpgrade('missing');
        scene.handleUpgrade(id);
        scene.handleUpgrade(id);
        scene.handleRest(24);
        expect(runManager.masteryRanks.get(id)).toBe(2);
        expect(runManager.player.currentHP).toBe(20);
        expect(scene.time.delayedCall).toHaveBeenCalledOnce();
    });

    it('should heal only once when handleRest is called repeatedly', () => {
        runManager.startNewRun('warrior');
        runManager.player.currentHP = 20;

        const scene = Object.create(RestScene.prototype);
        scene.hasActed = false;
        scene.scale = { width: 1920, height: 1080 };
        scene.topBar = { render: vi.fn() };
        scene.restBtn = { destroy: vi.fn() };
        scene.add = { text: () => ({ setOrigin: () => ({}) }) };
        scene.time = { delayedCall: vi.fn() };

        scene.handleRest(24);
        scene.handleRest(24);
        scene.handleRest(24);

        expect(runManager.player.currentHP).toBe(44);
        expect(scene.restBtn.destroy).toHaveBeenCalledTimes(1);
        expect(scene.time.delayedCall).toHaveBeenCalledTimes(1);
    });

    it('should complete level and navigate only once when handleContinue is called repeatedly', () => {
        const completeSpy = vi.spyOn(runManager, 'completeLevel');
        const startSpy = vi.fn();

        const scene = Object.create(RestScene.prototype);
        scene.hasContinued = false;
        scene.scene = { start: startSpy };

        scene.handleContinue();
        scene.handleContinue();

        expect(completeSpy).toHaveBeenCalledTimes(1);
        expect(startSpy).toHaveBeenCalledTimes(1);
        expect(startSpy).toHaveBeenCalledWith('MapScene');

        completeSpy.mockRestore();
    });

    it('should immediately disable button interactivity on pointerdown before tween completes', () => {
        const handlers = {};
        const bg = {
            setStrokeStyle: () => bg,
            setInteractive: () => bg,
            disableInteractive: vi.fn(),
            setFillStyle: () => bg,
            on: (event, cb) => {
                handlers[event] = cb;
                return bg;
            }
        };
        const scene = Object.create(RestScene.prototype);
        scene.add = {
            container: () => ({ add: vi.fn() }),
            rectangle: () => bg,
            text: () => ({ setOrigin: () => ({}) })
        };
        scene.tweens = { add: vi.fn() };

        scene.createButton(0, 0, 'REST', 0x228822, vi.fn());
        handlers.pointerdown({ button: 2 });
        expect(bg.disableInteractive).not.toHaveBeenCalled();
        handlers.pointerdown();

        expect(bg.disableInteractive).toHaveBeenCalledTimes(1);
        expect(scene.tweens.add).toHaveBeenCalledTimes(1);
    });
});
