import { Entity } from '../src/combat/entities/Entity.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { runManager } from '../src/core/RunManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS, STATUS_TYPES } from '../src/core/Constants.js';

describe('Entity.takeDamage ordering (B5)', () => {
    const mockScene = {
        time: { delayedCall: (ms, cb) => cb() },
        events: { emit: () => {} }
    };

    let cm = null;

    afterEach(() => {
        if (cm) {
            cm.destroy();
            cm = null;
        }
        delete window.combat;
    });

    it('should emit ENTITY_DAMAGED with post-damage HP and isDead state', () => {
        const target = new Entity('Target', 10);
        let observedHP = null;
        let observedDead = null;

        EventBus.on(EVENTS.ENTITY_DAMAGED, (data) => {
            observedHP = data.entity.currentHP;
            observedDead = data.entity.isDead;
        });

        target.takeDamage(10);

        expect(observedHP).toBe(0);
        expect(observedDead).toBe(true);
    });

    it('should trigger defeat instead of victory at 0 HP when lethal hit lands on player with Thorns', () => {
        runManager.startNewRun('warrior');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.player.currentHP = 5;
        cm.player.statusManager.applyStack(STATUS_TYPES.THORNS, 10);
        cm.enemy.currentHP = 1;
        cm.enemy.currentIntent = { type: 'ATTACK', value: 10, text: 'Attack (10)' };

        let gameOverEmitted = false;
        let victoryEmitted = false;
        EventBus.on(EVENTS.GAME_OVER, () => {
            gameOverEmitted = true;
        });
        EventBus.on(EVENTS.VICTORY, () => {
            victoryEmitted = true;
        });

        cm.executeEnemyIntent();

        expect(cm.player.isDead).toBe(true);
        expect(cm.player.currentHP).toBe(0);
        expect(gameOverEmitted).toBe(true);
        expect(victoryEmitted).toBe(false);
    });

    it('should still trigger Thorns victory when player survives the hit', () => {
        runManager.startNewRun('warrior');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.player.currentHP = 20;
        cm.player.statusManager.applyStack(STATUS_TYPES.THORNS, 10);
        cm.enemy.currentHP = 5;
        cm.enemy.currentIntent = { type: 'ATTACK', value: 10, text: 'Attack (10)' };

        let victoryEmitted = false;
        EventBus.on(EVENTS.VICTORY, () => {
            victoryEmitted = true;
        });

        cm.executeEnemyIntent();

        expect(cm.player.currentHP).toBe(10);
        expect(cm.enemy.isDead).toBe(true);
        expect(victoryEmitted).toBe(true);
    });

    it('should keep firing Thorns when attack is fully blocked (actualDamage === 0)', () => {
        const defender = new Entity('Defender', 20);
        const attacker = new Entity('Attacker', 20);
        defender.addBlock(10);
        defender.statusManager.applyStack(STATUS_TYPES.THORNS, 4);

        const dealt = defender.takeDamage(5, attacker);

        expect(dealt).toBe(0);
        expect(defender.block).toBe(5);
        expect(attacker.currentHP).toBe(16);
    });

    it('should not infinitely recurse when both entities have Thorns', () => {
        const a = new Entity('A', 20);
        const b = new Entity('B', 20);
        a.statusManager.applyStack(STATUS_TYPES.THORNS, 3);
        b.statusManager.applyStack(STATUS_TYPES.THORNS, 3);

        a.takeDamage(5, b);

        expect(a.currentHP).toBe(15);
        expect(b.currentHP).toBe(17);
    });

    it('caps Invulnerable at a single hit even after repeated applications (B16)', () => {
        const target = new Entity('Target', 20);
        target.statusManager.applyStack(STATUS_TYPES.INVULNERABLE, 1);
        target.statusManager.applyStack(STATUS_TYPES.INVULNERABLE, 2);
        expect(target.statusManager.getStack(STATUS_TYPES.INVULNERABLE)).toBe(1);
        expect(target.takeDamage(5)).toBe(0);
        expect(target.takeDamage(5)).toBe(5);
        expect(target.currentHP).toBe(15);
    });
});
