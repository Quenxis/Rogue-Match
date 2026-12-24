import { CombatManager } from '../src/combat/CombatManager.js';
import { ENTITIES } from '../src/core/Constants.js';
import { runManager } from '../src/core/RunManager.js';
import { settingsManager } from '../src/core/SettingsManager.js';
import { FalconView } from '../src/view/FalconView.js';

describe('Auto end turn', () => {
    let combat, scene;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(settingsManager, 'get').mockImplementation((key, fallback) => key === 'autoEndTurn' || fallback);
        runManager.startNewRun('warrior');
        scene = {
            time: {
                delayedCall(ms, callback) {
                    const timer = setTimeout(callback, ms);
                    return { remove: () => clearTimeout(timer) };
                }
            },
            gridLogic: { setFastForward: vi.fn() },
            gridView: { skipAnimations: vi.fn() },
            combatView: {},
            falconView: Object.create(FalconView.prototype)
        };
        combat = new CombatManager(scene, { enemyId: 'slime' });
        combat.currentMoves = 0;
    });

    afterEach(() => {
        combat.destroy();
        runManager.resetRun();
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('rechecks late cascades and waits for the refill and combat queue without skipping', () => {
        combat.emitState();
        vi.advanceTimersByTime(250);
        scene.gridLogic.pendingResolution = Promise.resolve();
        vi.advanceTimersByTime(500);
        expect(combat.endingAfterCascade).toBeFalsy();
        scene.gridLogic.pendingResolution = null;
        scene.gridView.isAnimating = true;
        vi.advanceTimersByTime(500);
        scene.gridView.isAnimating = false;
        scene.combatView.isAnimating = true;
        vi.advanceTimersByTime(500);
        expect(combat.turn).toBe(ENTITIES.PLAYER);
        scene.combatView.isAnimating = false;
        combat.emitState();
        vi.advanceTimersByTime(299);
        expect(combat.turn).toBe(ENTITIES.PLAYER);
        vi.advanceTimersByTime(1);
        expect(combat.turn).toBe(ENTITIES.ENEMY);
        expect(scene.gridView.skipAnimations).not.toHaveBeenCalled();
        expect(scene.gridLogic.setFastForward).not.toHaveBeenCalled();
    });

    it.each(['hunt', 'bonus'])('waits for %s but ignores ambient flight', kind => {
        combat.prey = { ids: new Set(['marked']) };
        scene.falconView.flight = { kind };
        combat.emitState();
        vi.advanceTimersByTime(1100);
        expect(combat.prey.ids.has('marked')).toBe(true);
        scene.falconView.flight = { kind: 'shadow' };
        vi.advanceTimersByTime(400);
        expect(combat.turn).toBe(ENTITIES.ENEMY);
    });

    it('keeps the turn when a cascade returns a move or makes a skill playable', () => {
        combat.emitState();
        combat.currentMoves = 1;
        vi.advanceTimersByTime(400);
        expect(combat.turn).toBe(ENTITIES.PLAYER);
        combat.currentMoves = 0;
        combat.emitState();
        combat.player.mana = 15;
        combat.player.block = 6;
        expect(combat.canUseAnySkill()).toBe(true);
        vi.advanceTimersByTime(400);
        expect(combat.turn).toBe(ENTITIES.PLAYER);
    });

    it('keeps a playable Talon Strike but ends when only an unusable Hunt remains', () => {
        combat.player.skills = ['HUNT', 'TALON_STRIKE'];
        combat.prey = { ids: new Set(['marked']) };
        scene.gridLogic.grid = [[{ id: 'marked', type: 'BOW' }, { id: 'other', type: 'SWORD' }]];
        combat.player.mana = 6;
        combat.emitState();
        vi.advanceTimersByTime(400);
        expect(combat.turn).toBe(ENTITIES.PLAYER);

        combat.prey.ids.clear();
        combat.emitState();
        vi.advanceTimersByTime(400);
        expect(combat.turn).toBe(ENTITIES.ENEMY);
    });

    it('respects disabling auto end while the delay is running', () => {
        combat.emitState();
        settingsManager.get.mockReturnValue(false);
        vi.advanceTimersByTime(400);
        expect(combat.turn).toBe(ENTITIES.PLAYER);
    });

    it('still lets a manual End Turn fast-forward the board and cancels the retry', () => {
        scene.gridView.isAnimating = true;
        combat.emitState();
        combat.endTurn();
        expect(combat.turn).toBe(ENTITIES.ENEMY);
        expect(scene.gridView.skipAnimations).toHaveBeenCalledOnce();
        expect(scene.gridLogic.setFastForward).toHaveBeenCalledWith(true);
        expect(combat.autoTurnRetryTimer).toBeNull();
    });
});
