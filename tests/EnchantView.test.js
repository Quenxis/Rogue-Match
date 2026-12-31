import { vi } from 'vitest';
import { runManager } from '../src/core/RunManager.js';
import { bagTypes } from '../src/logic/GemBag.js';
import { SPECIALS } from '../src/logic/SpecialGems.js';
import { gemBagView } from '../src/view/GemBagView.js';

vi.mock('../src/view/TopBar.js', () => ({ TopBar: class {} }));
vi.mock('../src/view/RouteUI.js', async importOriginal => ({
    ...await importOriginal(), backdrop: vi.fn()
}));
globalThis.Phaser ??= { Scene: class {}, GameObjects: { Container: class {} } };
const { RewardScene } = await import('../src/scenes/RewardScene.js');

function openReward(data) {
    const scene = new RewardScene();
    const labels = [];
    const clicks = [];
    const types = [];
    function element() {
        return {
            width: 100, height: 100,
            setInteractive() { return this; },
            setStrokeStyle() { return this; },
            setFillStyle() { return this; },
            setScale() { return this; },
            setResolution() { return this; },
            setOrigin() { return this; },
            on(event, handler) {
                if (event === 'pointerdown') clicks.push(handler);
                return this;
            }
        };
    }
    scene.add = {
        text(x, y, value) {
            labels.push(value);
            return element();
        },
        image(x, y, key) {
            if (key.startsWith('enchanted_')) types.push(key.slice('enchanted_'.length));
            return element();
        },
        rectangle: element,
        circle: element,
        container: () => ({ removeAll: vi.fn(), add: vi.fn() })
    };
    scene.time = { delayedCall: vi.fn() };
    scene.scene = { start: vi.fn() };
    scene.scale = { width: 1920, height: 1080 };
    scene.init(data);
    if (data) scene.create();
    return { scene, labels, clicks, types };
}

describe('Enchanting gems', () => {
    beforeEach(() => {
        runManager.startNewRun('warrior', 'knight', { shapeRun: false });
        vi.spyOn(runManager, 'completeLevel').mockImplementation(() => {});
    });
    afterEach(() => vi.restoreAllMocks());

    it('awards victory gold and commits only one of three different offers before returning', () => {
        const gold = runManager.player.gold;
        const { scene, clicks, types, labels } = openReward({ rewards: { enchant: 2, gold: 17 } });
        expect(runManager.player.gold).toBe(gold + 17);
        expect(new Set(types).size).toBe(3);
        for (const type of types) expect(labels).toContain(SPECIALS[type].description);
        expect(labels.filter(value => value.includes('2 of 6 enchanted'))).toHaveLength(3);
        clicks[0]();
        clicks[1]();
        expect(runManager.enchanted[types[0]]).toBe(2);
        expect(runManager.enchanted[types[1]]).toBe(0);
        expect(scene.time.delayedCall).toHaveBeenCalledOnce();
        expect(runManager.completeLevel).not.toHaveBeenCalled();
        scene.time.delayedCall.mock.calls[0][1]();
        scene.finishRewards();
        expect(runManager.completeLevel).toHaveBeenCalledOnce();
        expect(scene.scene.start).toHaveBeenCalledOnce();
        expect(scene.scene.start).toHaveBeenCalledWith('MapScene');
    });

    it('shows the remaining capacity and does not award gold at the workshop', () => {
        const gold = runManager.player.gold;
        runManager.enchanted = { ...runManager.gemBag, SWORD: 5 };
        const { scene, clicks, labels } = openReward({ forgeCount: 3 });
        expect(labels).toContain('Enchant 1 copy');
        expect(labels.some(value => value.includes('6 of 6 enchanted'))).toBe(true);
        clicks[0]();
        scene.time.delayedCall.mock.calls[0][1]();
        expect(runManager.enchanted.SWORD).toBe(6);
        expect(runManager.player.gold).toBe(gold);
        expect(runManager.completeLevel).toHaveBeenCalledOnce();
    });

    it('provides a way back when the whole bag is already enchanted', () => {
        runManager.enchanted = { ...runManager.gemBag };
        const { scene, clicks, labels } = openReward({ forgeCount: 1 });
        expect(labels).toContain('Return to map');
        clicks[0]();
        expect(runManager.completeLevel).toHaveBeenCalledOnce();
        expect(scene.scene.start).toHaveBeenCalledWith('MapScene');
    });

    it('offers every type across two debug pages and skips gold and map progress', () => {
        const gold = runManager.player.gold;
        const { scene, clicks, types } = openReward({ debugEnchant: true });
        const pageStart = clicks.length;
        clicks[3]();
        expect(new Set(types)).toEqual(new Set(bagTypes));
        clicks[pageStart]();
        scene.time.delayedCall.mock.calls[0][1]();
        expect(runManager.enchanted[types[3]]).toBe(2);
        expect(runManager.player.gold).toBe(gold);
        expect(runManager.completeLevel).not.toHaveBeenCalled();
        expect(scene.scene.start).toHaveBeenCalledWith('MapScene');
    });

    it('allows only ordinary copies to be traded away', () => {
        const { scene, clicks, labels } = openReward();
        runManager.enchanted.SWORD = 6;
        runManager.enchanted.SHIELD = 5;
        const finish = vi.fn();
        gemBagView(scene, runManager.gemBag, ['MANA', 'SHIELD', 'COIN'], finish);
        const [selectMana] = clicks.splice(0);
        selectMana({ button: 2 });
        expect(clicks).toHaveLength(0);
        selectMana();
        expect(labels).toContain('All enchanted');
        // The first eligible gem after the three offer buttons is Shield, skipping Sword.
        clicks[3]({ button: 1 });
        expect(finish).not.toHaveBeenCalled();
        clicks[3]();
        expect(runManager.gemBag.SWORD).toBe(6);
        expect(runManager.gemBag.SHIELD).toBe(5);
        expect(runManager.enchanted.SHIELD).toBe(5);
        expect(finish).toHaveBeenCalledOnce();
    });
});
