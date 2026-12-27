import { runManager as run } from '../src/core/RunManager.js';
import { saveRun, readRun } from '../src/core/RunSave.js';
import { ALTERNATES } from '../src/data/heroes.js';

globalThis.Phaser ??= { Scene: class {}, GameObjects: { Container: class {} } };
vi.mock('../src/view/RouteUI.js', () => ({
    action: (scene, x, y, w, label, click) => ({ label, click, destroy: vi.fn() }),
    confirmPanel: (scene, title, detail, warning, label, cancel, confirm) => ({
        list: [{ label: 'Cancel', click: cancel }, { label, click: confirm }],
        destroy: vi.fn()
    }),
    panel: vi.fn(), caption: vi.fn(), backdrop: vi.fn(), crest: vi.fn()
}));
const { HeroSelectScene } = await import('../src/scenes/HeroSelectScene.js');
const { RewardScene } = await import('../src/scenes/RewardScene.js');
const { TopBar } = await import('../src/view/TopBar.js');

describe('Desktop navigation', () => {
    let scene;
    beforeEach(() => {
        const storage = new Map();
        vi.stubGlobal('localStorage', {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value)
        });
        run.startNewRun('huntress', 'falconer');
        expect(saveRun(run)).toBe(true);
        scene = new HeroSelectScene();
        scene.inputEnabled = true;
        scene.scene = { start: vi.fn() };
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        run.resetRun();
    });

    it('can cancel a replacement and resume the original specialization', () => {
        run.resetRun();
        scene.begin('warrior', ALTERNATES.warrior);
        scene.confirmation.list.find(item => item?.label === 'Cancel').click();
        expect(scene.confirmation).toBeNull();
        expect(scene.scene.start).not.toHaveBeenCalled();
        expect(readRun().specialization).toBe('falconer');
        scene.resume();
        expect(scene.scene.start).toHaveBeenCalledWith('MapScene');
        expect(run.specialization).toBe('falconer');
    });

    it('only starts a replacement once, on explicit confirmation', () => {
        run.resetRun();
        scene.begin('warrior', ALTERNATES.warrior);
        const confirm = scene.confirmation.list.find(item => item?.label === 'Start new run');
        expect(scene.scene.start).not.toHaveBeenCalled();
        confirm.click();
        confirm.click();
        expect(run.specialization).toBe('berserker');
        expect(scene.scene.start).toHaveBeenCalledTimes(1);
    });

    it('requires fresh confirmation if another tab advances the run', () => {
        scene.begin('warrior', ALTERNATES.warrior);
        const first = scene.confirmation;
        run.addGold(10);
        expect(saveRun(run)).toBe(true);
        first.list[1].click();
        expect(first.destroy).toHaveBeenCalled();
        expect(scene.confirmation).not.toBe(first);
        expect(scene.scene.start).not.toHaveBeenCalled();
        scene.confirmation.list[1].click();
        expect(scene.scene.start).toHaveBeenCalledTimes(1);
    });

    it('prevents immediate exit in a room or after a failed or stale map save', () => {
        const exit = () => TopBar.prototype.returnToMenu.call({ scene });
        scene.scene.key = 'ShopScene';
        exit();
        scene.scene.key = 'MapScene';
        scene.checkpointSaved = false;
        exit();
        scene.checkpointSaved = true;
        const checkpoint = run.lastCheckpoint;
        run.lastCheckpoint = 'older';
        exit();
        expect(scene.scene.start).not.toHaveBeenCalled();
        run.lastCheckpoint = checkpoint;
        exit();
        expect(scene.scene.start).toHaveBeenCalledWith('HeroSelectScene', {});
    });

    it('lets the player change the reward selection and grants only the confirmed choice', () => {
        const rewards = new RewardScene();
        rewards.init({ rewards: { mastery: false } });
        rewards.scale = { width: 1920, height: 1080 };
        rewards.time = { now: 1 };
        rewards.finishRewards = vi.fn();
        const cards = [];
        rewards.createRewardCard = (x, y, trait) => {
            const card = { trait, selection: { setVisible: vi.fn() } };
            card.bg = { on: (name, click) => { card.select = click; } };
            cards.push(card);
            return card;
        };
        rewards.renderCurrentStage();
        const initialGold = run.player.gold;
        cards[1].select();
        cards[0].select();
        expect(run.player.potions).toHaveLength(0);
        expect(run.player.gold).toBe(initialGold);
        expect(rewards.finishRewards).not.toHaveBeenCalled();
        rewards.takeButton.click();
        rewards.takeButton.click();
        expect(run.player.gold).toBe(initialGold + cards[0].trait.value);
        expect(rewards.finishRewards).toHaveBeenCalledTimes(1);
    });
});
