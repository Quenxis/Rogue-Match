import { SkillSystem } from '../src/combat/skills/SkillSystem.js';

class MockStatusManager {
    constructor() {
        this.stacks = {};
    }

    getStack(type) {
        return this.stacks[type] || 0;
    }

    applyStack(type, val) {
        this.stacks[type] = (this.stacks[type] || 0) + val;
    }

    consumeStacks(type) {
        this.stacks[type] = 0;
    }
}

class MockEntity {
    constructor(isPlayer = false) {
        this.statusManager = new MockStatusManager();
        this.mana = 10;
        this.currentHP = 50;
        this.maxHP = 100;
        this.block = 0;
        this.isPlayer = isPlayer;
        this.lastDamageTaken = null;
    }

    takeDamage(raw, source, options) {
        this.lastDamageTaken = { raw, source, options };
    }

    heal(amount) {
        this.currentHP += amount;
    }

    addBlock(amount) {
        this.block += amount;
    }
}

class MockCombatManager {
    constructor() {
        this.player = new MockEntity(true);
        this.enemy = new MockEntity(false);
        this.canInteractFlag = true;
    }

    canInteract() {
        return this.canInteractFlag;
    }

    emitState() { }

    checkWinCondition() { }
}

describe('SkillSystem', () => {
    let cm;
    let system;

    beforeEach(() => {
        cm = new MockCombatManager();
        system = new SkillSystem(cm);
    });

    it('should execute Fireball (cost 6, damage 8)', () => {
        cm.player.mana = 10;
        const success = system.execute('FIREBALL');

        expect(success).toBe(true);
        expect(cm.player.mana).toBe(4);
        expect(cm.enemy.lastDamageTaken).toBeTruthy();
        expect(cm.enemy.lastDamageTaken.raw).toBe(8);
    });

    it('should enforce Shield Slam block requirement and consume block', () => {
        cm.player.mana = 10;
        cm.player.block = 0;

        expect(system.execute('SHIELD_SLAM')).toBe(false);

        cm.player.block = 6;
        expect(system.execute('SHIELD_SLAM')).toBe(true);
        expect(cm.player.block).toBe(0);
    });

    it('should safely reject unknown skills', () => {
        expect(system.execute('OMEGA_BLAST')).toBe(false);
    });

    it('preserves Focus for rejected casts and spends it on a successful discounted cast', () => {
        cm.player.statusManager.applyStack('FOCUS', 1);
        expect(system.execute('SHIELD_SLAM')).toBe(false);
        expect(cm.player.statusManager.getStack('FOCUS')).toBe(1);
        cm.player.block = 6;
        expect(system.execute('SHIELD_SLAM')).toBe(true);
        expect(cm.player.mana).toBe(6);
        expect(cm.player.statusManager.getStack('FOCUS')).toBe(0);
    });

    it('should mark isDestroyed and ignore OUTBREAK continuation after destroy() (B9)', async () => {
        let capturedCb = null;
        window.grid = {
            transmuteRandomGems: (count, target, options) => {
                capturedCb = options.preModificationCallback;
                return Promise.resolve([{ r: 0, c: 0 }]);
            }
        };

        try {
            cm.player.mana = 10;
            const executed = system.execute('OUTBREAK');
            expect(executed).toBe(true);
            expect(capturedCb).toBeTruthy();

            system.destroy();
            expect(system.isDestroyed).toBe(true);

            // Should not throw when settling after destroy
            await Promise.resolve();
        } finally {
            delete window.grid;
        }
    });
});
