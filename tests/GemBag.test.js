import { runManager as run } from '../src/core/RunManager.js';
import { GridData } from '../src/logic/GridData.js';
import { newGemBag, gemPool, tradeGem, offerGems, validGemBag } from '../src/logic/GemBag.js';
import { rewardService } from '../src/logic/RewardService.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';

describe('Gem Bag', () => {
    afterEach(() => {
        run.resetRun();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('trades only an offered gem, respecting both limits and excluding capped offers', () => {
        const bag = newGemBag();
        expect(Object.values(bag)).toEqual([6, 6, 6, 6, 6, 6]);
        const choices = ['COIN', 'BOW', 'POTION'];
        expect(tradeGem(bag, choices, 'SHIELD', 'BOW')).toBe(false);
        expect(tradeGem(bag, choices, 'COIN', 'COIN')).toBe(false);
        expect(tradeGem(bag, choices, 'COIN', 'SWORD')).toBe(true);
        expect(tradeGem(bag, choices, 'COIN', 'SWORD')).toBe(false);
        expect(tradeGem(bag, choices, 'COIN', 'BOW')).toBe(true);
        expect(tradeGem(bag, choices, 'COIN', 'MANA')).toBe(false);
        expect(bag).toMatchObject({ COIN: 8, SWORD: 5, BOW: 5, MANA: 6 });
        expect(validGemBag(bag)).toBe(true);
        const offers = offerGems(bag, () => 0.75);
        expect(new Set(offers).size).toBe(3);
        expect(offers).not.toContain('COIN');
        expect(gemPool(bag)).toHaveLength(36);
    });

    it('draws from the same weighted pool on a new board and on refill', () => {
        tradeGem(run.gemBag, ['SHIELD'], 'SHIELD', 'SWORD');
        const grid = new GridData(1, 1);
        const rand = vi.spyOn(Math, 'random').mockReturnValue(5.5 / 36);
        grid.initialize();
        expect(grid.grid[0][0].type).toBe('SHIELD');
        grid.grid[0][0].type = 'EMPTY';
        grid.refill();
        expect(grid.grid[0][0].type).toBe('SHIELD');
        rand.mockReturnValue(4.5 / 36);
        grid.grid[0][0].type = 'EMPTY';
        grid.refill();
        expect(grid.grid[0][0].type).toBe('SWORD');
        grid.destroy();
    });

    it('offers the bag only on the second regular win per act and keeps the bag across acts', () => {
        run.startNewRun('warrior', 'knight', { shapeRun: false });
        tradeGem(run.gemBag, ['COIN'], 'COIN', 'MANA');
        for (const act of [0, 1]) {
            if (act) run.startNextAct();
            expect(run.gemBag.COIN).toBe(7);
            expect(run.regularWinsInAct).toBe(0);
            for (const [index, type] of ['BATTLE', 'ELITE', 'BATTLE', 'BATTLE'].entries()) {
                const node = run.map[index][0];
                node.type = type;
                run.enterNode(node);
                const plan = rewardService.victoryPlan(type, run.regularWins, act, run.regularWinsInAct);
                expect(!!plan.gemBag).toBe(index === 2);
                if (index === 2) expect(plan.mastery).toBe(false);
                run.completeLevel();
            }
        }
        run.startNewRun();
        expect(run.gemBag).toEqual(newGemBag());
    });

    it('numbers manual waves separately from skill chains', async () => {
        const grid = new GridData(3, 3);
        grid.initialize();
        const tiles = grid.grid[0].map((tile, c) => ({ r: 0, c, type: tile.type }));
        const waves = [];
        EventBus.on(EVENTS.MATCHES_FOUND, data => waves.push([data.directSwap, data.swapWave]));
        vi.spyOn(grid, 'hasPossibleMoves').mockReturnValue(true);
        vi.spyOn(grid, 'findMatches').mockReturnValueOnce(tiles).mockReturnValueOnce([])
            .mockReturnValueOnce(tiles).mockReturnValueOnce([]);
        vi.useFakeTimers();
        for (const manual of [true, false]) {
            const done = grid.handleMatchResolution(tiles, manual);
            await vi.runAllTimersAsync();
            await done;
        }
        expect(waves).toEqual([[true, 1], [false, 2], [false, 0], [false, 0]]);
        grid.destroy();
    });
});
