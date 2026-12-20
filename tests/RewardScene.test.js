import { vi } from 'vitest';
import { runManager } from '../src/core/RunManager.js';
import { REWARD_TYPES } from '../src/logic/RewardService.js';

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

        // Step 2: pick a Mastery/utility reward
        const startGold = runManager.player.gold;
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
