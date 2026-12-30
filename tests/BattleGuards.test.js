import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CombatManager } from '../src/combat/CombatManager.js';
import { runManager } from '../src/core/RunManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS, ENTITIES, STATUS_TYPES } from '../src/core/Constants.js';

vi.mock('../src/view/RunSummary.js', () => ({ showRunResult: vi.fn() }));
vi.mock('../src/core/RunSave.js', async importOriginal => ({
    ...await importOriginal(), finishBattle: vi.fn()
}));

vi.stubGlobal('Phaser', { Scene: class {}, GameObjects: { Container: class {} } });
const { BattleScene } = await import('../src/scenes/BattleScene.js');
const { finishBattle } = await import('../src/core/RunSave.js');
const { showRunResult } = await import('../src/view/RunSummary.js');
vi.unstubAllGlobals();

describe('Battle lifetime', () => {
    let battle;
    let combat;

    beforeEach(() => {
        runManager.startNewRun('warrior', 'knight');
        battle = new BattleScene();
        battle.time = { delayedCall: vi.fn() };
        battle.scene = { start: vi.fn() };
        combat = new CombatManager(battle, { enemyId: 'rat' });
        battle.combatManager = combat;
    });

    afterEach(() => {
        if (!combat.isDestroyed) combat.destroy();
        runManager.resetRun();
        vi.restoreAllMocks();
        vi.clearAllMocks();
    });

    it('never publishes stale HP or Gold after teardown', () => {
        combat.destroy();
        const update = vi.fn();
        EventBus.on(EVENTS.UI_UPDATE, update);
        Object.assign(runManager.player, { currentHP: 31, gold: 123 });
        combat.emitState();
        expect(runManager.player).toMatchObject({ currentHP: 31, gold: 123 });
        expect(update).not.toHaveBeenCalled();
    });

    it('ends a lethal Thorns counter without ticking enemy statuses again', () => {
        combat.enemy.currentHP = 1;
        combat.enemy.currentIntent = { type: 'ATTACK', value: 1 };
        combat.player.statusManager.applyStack(STATUS_TYPES.THORNS, 2);
        const decay = vi.spyOn(combat.enemy.statusManager, 'onTurnEnd');
        combat.endTurn({ automatic: true });
        battle.time.delayedCall.mock.calls.at(-1)[1]();
        expect(combat.turn).toBe(ENTITIES.ENDED);
        expect(combat.enemy.isDead).toBe(true);
        expect(decay).not.toHaveBeenCalled();
    });

    for (const handler of ['handleVictory', 'handleDefeat']) {
        it(handler + ' ignores a destroyed owner before scheduling any result', () => {
            combat.destroy();
            battle[handler]({ combat });
            expect(finishBattle).not.toHaveBeenCalled();
            expect(battle.time.delayedCall).not.toHaveBeenCalled();
        });

        it(handler + ' ignores an event owned by another battle', () => {
            battle.combatManager = { skillSystem: {} };
            battle[handler]({ combat });
            expect(finishBattle).not.toHaveBeenCalled();
            expect(battle.time.delayedCall).not.toHaveBeenCalled();
        });

        it.each(['destroyed', 'replaced', 'live'])(handler + ' delayed result when %s', state => {
            battle[handler]({ combat });
            expect(finishBattle).toHaveBeenCalledOnce();
            if (state === 'destroyed') combat.destroy();
            if (state === 'replaced') battle.combatManager = {};
            battle.time.delayedCall.mock.calls.at(-1)[1]();
            const result = handler === 'handleVictory' ? battle.scene.start : showRunResult;
            expect(result).toHaveBeenCalledTimes(state === 'live' ? 1 : 0);
        });
    }
});
