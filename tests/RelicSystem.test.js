import { CombatManager } from '../src/combat/CombatManager.js';
import { RelicSystem } from '../src/combat/RelicSystem.js';
import { runManager } from '../src/core/RunManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';

describe('RelicSystem - spiked_shield (B11)', () => {
    const mockScene = {
        time: { delayedCall: (ms, cb) => cb() },
        events: { emit: () => {} }
    };

    let cm = null;
    let relicSystem = null;

    beforeEach(() => {
        runManager.startNewRun('warrior');
        runManager.addRelic('spiked_shield');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        relicSystem = new RelicSystem(cm);
    });

    afterEach(() => {
        if (relicSystem) {
            relicSystem.destroy();
            relicSystem = null;
        }
        if (cm) {
            cm.destroy();
            cm = null;
        }
        delete window.combat;
    });

    it('should reflect 3 damage when player has block remaining after enemy attack', () => {
        const startEnemyHP = cm.enemy.currentHP;
        cm.player.addBlock(5);

        cm.player.takeDamage(3, cm.enemy);

        expect(cm.player.block).toBe(2);
        expect(cm.enemy.currentHP).toBe(startEnemyHP - 3);
    });

    it('should reflect 3 damage even when enemy attack breaks all player block', () => {
        const startEnemyHP = cm.enemy.currentHP;
        cm.player.addBlock(3);

        cm.player.takeDamage(10, cm.enemy);

        expect(cm.player.block).toBe(0);
        expect(cm.enemy.currentHP).toBe(startEnemyHP - 3);
    });

    it('should not reflect damage when player had 0 block', () => {
        const startEnemyHP = cm.enemy.currentHP;

        cm.player.takeDamage(5, cm.enemy);

        expect(cm.enemy.currentHP).toBe(startEnemyHP);
    });

    it('should not trigger on self-damage (source === null) even when player has block', () => {
        const startEnemyHP = cm.enemy.currentHP;
        cm.player.addBlock(5);

        cm.player.takeDamage(2, null);

        expect(cm.enemy.currentHP).toBe(startEnemyHP);
    });

    it('should not reflect fatal-hit victory at 0 HP when player dies on enemy attack (B5+B11)', () => {
        cm.player.currentHP = 5;
        cm.player.addBlock(3);
        cm.enemy.currentHP = 2;

        let gameOverEmitted = false;
        let victoryEmitted = false;
        EventBus.on(EVENTS.GAME_OVER, () => {
            gameOverEmitted = true;
        });
        EventBus.on(EVENTS.VICTORY, () => {
            victoryEmitted = true;
        });

        cm.player.takeDamage(10, cm.enemy);

        expect(cm.player.isDead).toBe(true);
        expect(cm.enemy.currentHP).toBe(2);
        expect(gameOverEmitted).toBe(true);
        expect(victoryEmitted).toBe(false);
    });

    it('should unsubscribe from ENTITY_DAMAGED on destroy', () => {
        const beforeCount = (EventBus.events[EVENTS.ENTITY_DAMAGED] || []).length;
        relicSystem.destroy();
        const afterCount = (EventBus.events[EVENTS.ENTITY_DAMAGED] || []).length;
        relicSystem = null;

        expect(afterCount).toBe(beforeCount - 1);
    });
});
