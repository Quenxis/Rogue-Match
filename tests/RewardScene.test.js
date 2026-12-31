import { vi } from 'vitest';
import { treasureChest } from '../src/view/TreasureChest.js';
import { runManager } from '../src/core/RunManager.js';
import { REWARD_TYPES, rewardService } from '../src/logic/RewardService.js';

if (typeof globalThis.Phaser === 'undefined') {
    globalThis.Phaser = {
        Scene: class {},
        GameObjects: {
            Container: class {}
        }
    };
}

const { RewardScene } = await import('../src/scenes/RewardScene.js');

describe('RewardScene (B4)', () => {
    function createSceneStub(scene) {
        scene.time = { now: 1000 };
        scene.topBar = { render: vi.fn() };
        scene.scene = { start: vi.fn() };
        scene.renderCurrentStage = vi.fn(() => {
            scene.hasChosen = false;
        });
        return scene;
    }

    beforeEach(() => {
        runManager.startNewRun('warrior');
    });

    it('offers the bag on each second victory and enchants on the third win of Act I', () => {
        runManager.startNewRun('warrior', 'knight', { shapeRun: false });
        const offers = [];
        const bags = [];
        const enchants = [];
        for (let win = 1; win <= 8; win++) {
            if (win === 5) runManager.startNextAct();
            const node = runManager.map[runManager.currentTier][0];
            node.type = 'BATTLE';
            runManager.enterNode(node);
            const plan = rewardService.victoryPlan(
                node.type, runManager.regularWins, runManager.currentActIndex, runManager.regularWinsInAct
            );
            if (plan.mastery) offers.push(win);
            if (plan.gemBag) bags.push(win);
            if (plan.enchant) enchants.push([win, plan.enchant]);
            runManager.completeLevel();
            runManager.completeLevel();
            expect(runManager.regularWins).toBe(win);
        }
        expect(offers).toEqual([1, 5, 7]);
        expect(enchants).toEqual([[3, 2]]);
        expect(bags).toEqual([2, 6]);
        runManager.startNewRun();
        expect(runManager.regularWins).toBe(0);
    });

    it.each([[0, 1], [1, 6]])('gives supplies on the second regular win in act index %i', (act, wins) => {
        runManager.startNewRun('warrior', 'knight');
        if (act) runManager.startNextAct();
        const plan = rewardService.victoryPlan('BATTLE', wins, act, 1);
        expect(plan).toEqual({ mastery: false });
        const scene = new RewardScene();
        scene.init({ rewards: { ...plan, gold: 12 } });
        expect(scene.bagReward).toBe(false);
        expect(scene.stage).toBe('SUPPLIES');
        expect(scene.baseGold).toBe(12);
        expect(rewardService.victoryPlan('ELITE', wins, act, 1)).toEqual({ relic: true, mastery: false });
        expect(rewardService.victoryPlan('BATTLE', wins + 1, act, 2)).toEqual(
            act ? { mastery: false } : { mastery: false, goldOnly: true }
        );
    });

    it('separates event supplies, elite relics, first boss double rewards and final victory', () => {
        expect(rewardService.victoryPlan('EVENT', 1, 0)).toEqual({ mastery: false });
        expect(rewardService.victoryPlan('BOSS', 3, 0)).toEqual({ relic: true, mastery: true });
        expect(rewardService.victoryPlan('BOSS', 3, 1)).toEqual({ victory: true });
        const scene = createSceneStub(new RewardScene());
        const plan = rewardService.victoryPlan('ELITE', 2, 0);
        expect(plan).toEqual({ relic: true, mastery: false });
        const choice = { type: 'RELIC', id: 'vampire_ring' };
        scene.init({ rewards: { ...plan, choices: [choice] } });
        scene.handleChoice(choice);
        scene.handleChoice(choice);
        expect(runManager.hasRelic(choice.id)).toBe(true);
        expect(scene.renderCurrentStage).not.toHaveBeenCalled();
        expect(scene.scene.start).toHaveBeenCalledOnce();
    });

    it('constructs the shared chest before opening its lid in either room', () => {
        const graphic = new Proxy({}, { get: () => () => graphic });
        const star = vi.fn(x => ({ x }));
        const add = { container: () => graphic, graphics: () => graphic, image: () => graphic, star };
        const tweens = { add: vi.fn() };
        for (const forest of [true, false]) {
            const open = treasureChest({ add, tweens }, 0, 0, forest);
            expect(add.star).not.toHaveBeenCalled();
            open();
            expect(add.star).toHaveBeenCalled();
            add.star.mockClear();
        }
    });

    it.each([false, true])('allows a relic skip without losing the next stage (boss %s)', mastery => {
        const scene = createSceneStub(new RewardScene());
        const node = runManager.map[0][0];
        node.type = mastery ? 'BOSS' : 'TREASURE';
        runManager.enterNode(node);
        const choices = [{ type: 'RELIC', id: 'greed_pact' }];
        scene.init({ treasure: !mastery, rewards: { gold: 0, mastery, choices } });
        scene.handleChoice({ type: 'SKIP_RELIC' });
        expect(runManager.hasRelic('greed_pact')).toBe(false);
        expect(runManager.relicStats.greed_pact).toEqual({ offers: 1, picks: 0 });
        if (mastery) {
            expect(scene.stage).toBe('MASTERY');
            expect(scene.scene.start).not.toHaveBeenCalled();
        } else {
            expect(scene.scene.start).toHaveBeenCalledOnce();
            expect(runManager.currentTier).toBe(1);
        }
    });

    it('offers one unowned treasure, then 50 Gold when all eligible relics are taken', () => {
        const ids = runManager.getAvailableRelicIds(false, runManager.getAllStartingRelics());
        const last = ids.pop();
        runManager.player.relics.push(...ids);
        const relic = rewardService.treasure();
        expect(relic).toEqual({ type: 'RELIC', id: last });
        const scene = createSceneStub(new RewardScene());
        const node = runManager.map[0][0];
        node.type = 'TREASURE';
        runManager.enterNode(node);
        scene.init({ treasure: true, rewards: { gold: 0, mastery: false, choices: [relic] } });
        scene.handleChoice(relic);
        scene.handleChoice(relic);
        expect(runManager.regularWins).toBe(0);
        expect(runManager.currentTier).toBe(1);
        expect(runManager.hasRelic(last)).toBe(true);
        expect(scene.scene.start).toHaveBeenCalledOnce();
        expect(rewardService.treasure()).toEqual({ type: 'GOLD', value: 50 });
    });

    it('offers distinct potions and falls back to usable rewards with a full belt', () => {
        const scene = createSceneStub(new RewardScene());
        scene.init({ rewards: { mastery: false } });
        expect(scene.stage).toBe('SUPPLIES');
        const [coins, a, b] = rewardService.generateSupplies();
        expect(coins.type).toBe('GOLD');
        expect(a.potion.id).not.toBe(b.potion.id);
        scene.handleChoice(a);
        scene.handleChoice(b);
        expect(runManager.player.potions).toEqual([a.potion]);
        runManager.addPotion(a.potion);
        runManager.addPotion(b.potion);
        expect(rewardService.generateSupplies()).toEqual([coins]);
        runManager.player.currentHP -= 3;
        expect(rewardService.generateSupplies()[1]).toMatchObject({ type: 'HEAL', value: 3 });
    });

    it('should preserve tier 0 instead of falling back to tier 1', () => {
        const scene = new RewardScene();
        scene.init({ tier: 0, rewards: { gold: 10, choices: [] } });

        expect(scene.tier).toBe(0);
        expect(scene.stage).toBe('MASTERY');
    });

    it('should offer RELIC stage first and then MASTERY stage before completeLevel()', () => {
        const scene = createSceneStub(new RewardScene());
        const completeSpy = vi.spyOn(runManager, 'completeLevel');
        const relicChoices = [
            { type: 'RELIC', id: 'vampire_ring' },
            { type: 'RELIC', id: 'golden_idol' },
            { type: 'GOLD', value: 75 }
        ];

        scene.init({ tier: 4, rewards: { gold: 70, choices: relicChoices } });
        expect(scene.stage).toBe('RELIC');
        expect(scene.specialChoices).toHaveLength(3);

        // Step 1: pick a relic
        scene.handleChoice(relicChoices[0]);
        expect(runManager.hasRelic('vampire_ring')).toBe(true);
        expect(scene.stage).toBe('MASTERY');
        expect(scene.renderCurrentStage).toHaveBeenCalledTimes(1);
        expect(completeSpy).not.toHaveBeenCalled();
        expect(scene.scene.start).not.toHaveBeenCalled();

        // A rapid second click on the same position must not select a new card.
        const startGold = runManager.player.gold;
        scene.time.now += 150;
        scene.handleChoice({ type: REWARD_TYPES.GOLD, value: 40 });
        expect(runManager.player.gold).toBe(startGold);
        expect(completeSpy).not.toHaveBeenCalled();
        expect(scene.scene.start).not.toHaveBeenCalled();

        // Step 2: pick a Mastery/utility reward once the click guard expires.
        scene.time.now += 400;
        scene.handleChoice({ type: REWARD_TYPES.GOLD, value: 40 });
        expect(runManager.player.gold).toBe(startGold + 40);
        expect(completeSpy).toHaveBeenCalledTimes(1);
        expect(scene.scene.start).toHaveBeenCalledWith('MapScene');

        completeSpy.mockRestore();
    });

    it('should handle GOLD fallback choices in the RELIC stage', () => {
        const scene = createSceneStub(new RewardScene());
        const startGold = runManager.player.gold;
        const goldChoice = { type: 'GOLD', value: 75 };

        scene.init({ tier: 11, rewards: { gold: 100, choices: [goldChoice] } });
        scene.handleChoice(goldChoice);

        expect(runManager.player.gold).toBe(startGold + 75);
        expect(scene.stage).toBe('MASTERY');
        expect(scene.scene.start).not.toHaveBeenCalled();
    });

    it('should go straight to MASTERY when no Elite/Boss choices are provided', () => {
        const scene = createSceneStub(new RewardScene());
        const completeSpy = vi.spyOn(runManager, 'completeLevel');

        scene.init({ tier: 1, rewards: { gold: 15, choices: [] } });
        expect(scene.stage).toBe('MASTERY');

        scene.handleChoice({ type: REWARD_TYPES.GOLD, value: 25 });
        expect(completeSpy).toHaveBeenCalledTimes(1);
        expect(scene.scene.start).toHaveBeenCalledWith('MapScene');

        completeSpy.mockRestore();
    });
});
