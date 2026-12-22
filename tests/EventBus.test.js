import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';

describe('EventBus and EVENTS integrity (B2)', () => {
    it('keeps the match group event name stable throughout a run', () => {
        expect(EVENTS.MATCH_GROUP_RESOLVED).toBe('combat:match_group_resolved');
        expect(Object.isFrozen(EVENTS)).toBe(true);
    });

    it('should define distinct string keys for GAME_OVER, VICTORY_GAME, and DEFEAT', () => {
        expect(typeof EVENTS.GAME_OVER).toBe('string');
        expect(EVENTS.GAME_OVER.length).toBeGreaterThan(0);
        expect(typeof EVENTS.VICTORY_GAME).toBe('string');
        expect(EVENTS.VICTORY_GAME.length).toBeGreaterThan(0);
        expect(EVENTS.GAME_OVER).not.toBe(EVENTS.VICTORY_GAME);
        expect(EVENTS.GAME_OVER).not.toBe(EVENTS.DEFEAT);
        expect(EVENTS.VICTORY_GAME).not.toBe(EVENTS.DEFEAT);
    });

    it('should reject undefined or empty event names', () => {
        const handler = () => {};

        expect(() => EventBus.on(undefined, handler)).toThrow();
        expect(() => EventBus.off(undefined, handler)).toThrow();
        expect(() => EventBus.emit(undefined)).toThrow();
        expect(() => EventBus.on('', handler)).toThrow();
        expect(() => EventBus.off('', handler)).toThrow();
        expect(() => EventBus.emit('')).toThrow();
    });

    it('should keep VICTORY_GAME and GAME_OVER isolated', () => {
        let gameOverCount = 0;
        let victoryGameCount = 0;

        EventBus.on(EVENTS.GAME_OVER, () => {
            gameOverCount++;
        });
        EventBus.on(EVENTS.VICTORY_GAME, () => {
            victoryGameCount++;
        });

        EventBus.emit(EVENTS.VICTORY_GAME);

        expect(victoryGameCount).toBe(1);
        expect(gameOverCount).toBe(0);
    });
});
