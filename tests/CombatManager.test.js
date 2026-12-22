import { CombatManager } from '../src/combat/CombatManager.js';
import { RelicSystem } from '../src/combat/RelicSystem.js';
import { runManager } from '../src/core/RunManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS, ENTITIES, STATUS_TYPES } from '../src/core/Constants.js';

describe('CombatManager - Logic & AI', () => {

    // Mock Scene (minimal)
    const mockScene = {
        time: { delayedCall: (ms, cb) => cb() }, // Execute immediately
        events: { emit: () => { } }
    };

    let cm = null;
    let relicSystem = null;

    beforeEach(() => {
        window.grid = {
            lockRandomGems: () => { },
            trashRandomGems: () => { },
            setFastForward: () => { },
            checkDeadlock: () => { }
        };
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
        delete window.grid;
        delete window.combat;
    });

    it('should initialize player and enemy correctly', () => {
        runManager.startNewRun();
        cm = new CombatManager(mockScene, { enemyId: 'slime' });

        expect(cm.player.currentHP).toBe(80);
        expect(cm.enemy.name).toBe('Acid Slime');
        expect(cm.turn).toBe('PLAYER');
    });

    it('consumes both Focus stacks on a free Aimed Shot and charges full cost for the next shot', () => {
        runManager.startNewRun('huntress');
        runManager.unlockMastery('mana_rare_focus');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        window.grid.grid = [Array.from({ length: 9 }, () => ({ type: 'SWORD' }))];
        cm.resolveMatchGroup('MANA', 4);
        cm.resolveMatchGroup('MANA', 4);
        expect(cm.player.statusManager.getStack(STATUS_TYPES.FOCUS)).toBe(2);
        const mana = cm.player.mana;
        expect(cm.skillSystem.execute('AIMED_SHOT')).toBe(true);
        expect(cm.player.mana).toBe(mana);
        expect(cm.player.statusManager.getStack(STATUS_TYPES.FOCUS)).toBe(0);
        expect(cm.skillSystem.execute('AIMED_SHOT')).toBe(true);
        expect(cm.player.mana).toBe(mana - 5);
        expect(cm.skillSystem.execute('AIMED_SHOT')).toBe(false);
    });

    it.each([
        { block: 6, hp: 30, lost: 0, healed: 0 },
        { block: 4, hp: 30, lost: 2, healed: 3 },
        { block: 0, hp: 3, lost: 3, healed: 4 },
        { block: 0, hp: 30, lost: 6, healed: 9 }
    ])('Extraction heals 150% of actual HP lost, rounded down ($block, $hp)', ({ block, hp, lost, healed }) => {
        runManager.startNewRun('plague_doctor');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.player.currentHP = 20;
        cm.player.mana = 3;
        cm.enemy.currentHP = hp;
        cm.enemy.block = block;
        cm.enemy.statusManager.applyStack(STATUS_TYPES.TOXIN, 6);
        expect(cm.skillSystem.execute('EXTRACTION')).toBe(true);
        expect(cm.enemy.statusManager.getStack(STATUS_TYPES.TOXIN)).toBe(0);
        expect(cm.enemy.currentHP).toBe(hp - lost);
        expect(cm.player.currentHP).toBe(20 + healed);
        expect(runManager.player.currentHP).toBe(cm.player.currentHP);
    });

    it.each([
        { block: 10, hp: 30, lost: 0 },
        { block: 4, hp: 30, lost: 6 },
        { block: 0, hp: 3, lost: 3 }
    ])('Vampiric Blade heals half the actual HP lost (Block $block, HP $hp)', ({ block, hp, lost }) => {
        runManager.startNewRun('warrior');
        runManager.unlockMastery('sword_epic_vampiric_blade');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.player.currentHP = 20;
        cm.enemy.currentHP = hp;
        cm.enemy.block = block;
        cm.resolveMatchGroup('SWORD', 5);
        expect(cm.enemy.currentHP).toBe(hp - lost);
        expect(cm.player.currentHP).toBe(20 + Math.floor(lost / 2));
        expect(runManager.player.currentHP).toBe(cm.player.currentHP);
    });

    it('should generate intents based on weights (basic check)', () => {
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.generateEnemyIntent();
        expect(cm.enemy.currentIntent).toBeTruthy();
        console.log('Generated Intent:', cm.enemy.currentIntent);
    });

    it('should correctly execute FORCED INTENTS (Dragon Roar Logic)', () => {
        // 1. Setup Dragon
        cm = new CombatManager(mockScene, { enemyId: 'dragon' });

        // 2. Force a BUFF intent manually to simulate picking 'Roar'
        cm.enemy.currentIntent = { type: 'BUFF', value: 5, effect: 'STRENGTH' };

        // 3. Execute Intent
        cm.executeEnemyIntent();

        // 4. Verify Buff Applied
        expect(cm.enemy.getStrength()).toBeGreaterThan(0);

        // 5. Verify Forced Intents queued (Scripted 2 Attacks)
        expect(cm.enemy.forcedIntents.length).toBe(2);
        expect(cm.enemy.forcedIntents[0].type).toBe('ATTACK');
        expect(cm.enemy.forcedIntents[1].type).toBe('ATTACK');

        // 6. Verify Next Intent Generation pulls from Queue
        cm.generateEnemyIntent();
        expect(cm.enemy.currentIntent.type).toBe('ATTACK');
    });

    it('should calculate damage correctly with strength', () => {
        cm = new CombatManager(mockScene, { enemyId: 'slime' });

        // Mock Player HP
        cm.player.currentHP = 60;

        // Mock Intent
        cm.enemy.currentIntent = { type: 'ATTACK', value: 10 };
        // Apply Strength via StatusEffectManager (Enemy.getStrength uses strengthMagnitude || 5)
        cm.enemy.statusManager.applyStack('STRENGTH', 2);

        // Execute
        cm.executeEnemyIntent();

        // Exp: 60 - (10 + 5) = 45
        expect(cm.player.currentHP).toBe(45);
    });

    it('should abort endTurn if Toxin Overdose kills the enemy (B3)', () => {
        runManager.startNewRun('plague_doctor');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.init();

        cm.enemy.currentHP = 10;
        cm.enemy.statusManager.applyStack(STATUS_TYPES.TOXIN, 12);

        let turnEndEmitted = false;
        let enemyAttacked = false;
        EventBus.on(EVENTS.TURN_END, () => {
            turnEndEmitted = true;
        });
        const origExecute = cm.executeEnemyIntent.bind(cm);
        cm.executeEnemyIntent = () => {
            enemyAttacked = true;
            origExecute();
        };

        cm.endTurn();

        expect(cm.enemy.isDead).toBe(true);
        expect(cm.turn).toBe(ENTITIES.ENDED);
        expect(turnEndEmitted).toBe(false);
        expect(enemyAttacked).toBe(false);
    });

    it('should abort endTurn if TURN_END kills the player via Greed Pact (B3)', () => {
        runManager.startNewRun('warrior');
        runManager.addRelic('greed_pact');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        relicSystem = new RelicSystem(cm);
        cm.init();

        cm.player.currentHP = 5;
        cm.turnState.goldCollected = false;

        let gameOverCount = 0;
        let enemyAttacked = false;
        EventBus.on(EVENTS.GAME_OVER, () => {
            gameOverCount++;
        });
        const origExecute = cm.executeEnemyIntent.bind(cm);
        cm.executeEnemyIntent = () => {
            enemyAttacked = true;
            origExecute();
        };

        cm.endTurn();

        expect(cm.player.isDead).toBe(true);
        expect(cm.turn).toBe(ENTITIES.ENDED);
        expect(gameOverCount).toBe(1);
        expect(enemyAttacked).toBe(false);
    });

    it('should retain full block with BARRICADE even when Warrior has enduring_guard (B19)', () => {
        runManager.startNewRun('warrior');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.init();

        cm.player.block = 20;
        cm.player.statusManager.applyStack(STATUS_TYPES.BARRICADE, 1);

        cm.startPlayerTurn();

        expect(cm.player.block).toBe(20);
        expect(cm.player.statusManager.getStack(STATUS_TYPES.BARRICADE)).toBe(0);

        // Next turn without BARRICADE falls back to enduring_guard (halves block)
        cm.startPlayerTurn();

        expect(cm.player.block).toBe(10);
    });

    it('should retain full block with BARRICADE for heroes without enduring_guard (B19)', () => {
        runManager.startNewRun('huntress');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        cm.init();

        cm.player.block = 15;
        cm.player.statusManager.applyStack(STATUS_TYPES.BARRICADE, 1);

        cm.startPlayerTurn();

        expect(cm.player.block).toBe(15);
        expect(cm.player.statusManager.getStack(STATUS_TYPES.BARRICADE)).toBe(0);

        cm.startPlayerTurn();

        expect(cm.player.block).toBe(0);
    });

    it('should cancel all timers, unsubscribe all events, and clear window.combat on destroy (B7)', () => {
        runManager.startNewRun('warrior');
        cm = new CombatManager(mockScene, { enemyId: 'slime' });
        const makeTimer = () => ({ remove: vi.fn() });

        const turnTimer = makeTimer();
        const autoturnTimer = makeTimer();
        const autoTurnRetryTimer = makeTimer();
        const enemyTurnPollTimer = makeTimer();

        cm.turnTimer = turnTimer;
        cm.autoturnTimer = autoturnTimer;
        cm.autoTurnRetryTimer = autoTurnRetryTimer;
        cm.enemyTurnPollTimer = enemyTurnPollTimer;

        const target = cm;
        cm.destroy();
        cm = null;

        expect(target.isDestroyed).toBe(true);
        expect(turnTimer.remove).toHaveBeenCalledWith(false);
        expect(autoturnTimer.remove).toHaveBeenCalledWith(false);
        expect(autoTurnRetryTimer.remove).toHaveBeenCalledWith(false);
        expect(enemyTurnPollTimer.remove).toHaveBeenCalledWith(false);
        expect(window.combat).toBeUndefined();
        expect((EventBus.events[EVENTS.MATCHES_FOUND] || []).length).toBe(0);
        expect((EventBus.events[EVENTS.GRID_REFILLED] || []).length).toBe(0);
        expect((EventBus.events[EVENTS.ENTITY_DIED] || []).length).toBe(0);
    });

    it('should not clear window.combat if a newer CombatManager replaced it (B7)', () => {
        runManager.startNewRun('warrior');
        const first = new CombatManager(mockScene, { enemyId: 'slime' });
        const second = new CombatManager(mockScene, { enemyId: 'rat' });
        cm = second;

        first.destroy();

        expect(window.combat).toBe(second);
    });

    it('should safely abort MANA_DEVOUR async continuation after destroy() (B9)', async () => {
        vi.useFakeTimers();
        try {
            runManager.startNewRun('warrior');
            window.grid = {
                grid: [[{ type: 'MANA', isTrash: false }]],
                applyGravity: vi.fn(),
                refill: vi.fn(),
                findMatches: vi.fn(() => []),
                handleMatchResolution: vi.fn(),
                isDestroyed: false
            };

            cm = new CombatManager(mockScene, { enemyId: 'crystal_burrower' });
            cm.enemy.currentIntent = { type: 'DEBUFF', effect: 'MANA_DEVOUR', value: 0, text: 'Mana Devour' };

            const applyGravitySpy = window.grid.applyGravity;
            cm.executeEnemyIntent();
            cm.destroy();
            cm = null;

            await vi.advanceTimersByTimeAsync(3500);

            expect(applyGravitySpy).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });

});
