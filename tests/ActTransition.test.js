import { runManager } from '../src/core/RunManager.js';
import { ACTS } from '../src/data/acts.js';

describe('ActTransition', () => {
    it('should transition from Act 1 boss to Act 2 with a 12-tier map', () => {
        runManager.startNewRun();
        const bossTierIndex = runManager.map.length - 1;
        runManager.currentTier = bossTierIndex;
        runManager.currentNode = runManager.map[bossTierIndex][0];

        runManager.completeLevel();

        expect(runManager.currentActIndex).toBe(1);
        expect(runManager.currentTier).toBe(0);
        expect(ACTS[runManager.currentActIndex].name).toBe('The Cursed Forest');
        expect(runManager.map.length).toBe(12);
    });

    it('should not transition to Act 2 when completing a non-boss node at map end', () => {
        runManager.startNewRun();
        const lastTierIndex = runManager.map.length - 1;
        runManager.currentTier = lastTierIndex;
        runManager.currentNode = {
            ...runManager.map[lastTierIndex][0],
            type: 'BATTLE'
        };

        runManager.completeLevel();

        expect(runManager.currentActIndex).toBe(0);
    });
});
