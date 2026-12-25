import { shotGrid } from './shotGrid.js';
import { shotOptions } from '../src/combat/Sharpshooter.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { RelicSystem } from '../src/combat/RelicSystem.js';
import { runManager } from '../src/core/RunManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';
import { relicStatus } from '../src/data/relics.js';
import { BattleStats } from '../src/core/RunStats.js';

describe('Build relics', () => {
    let combat;
    let relics;

    function start(...ids) {
        runManager.startNewRun('huntress');
        ids.forEach(id => runManager.addRelic(id));
        combat = new CombatManager({ time: { delayedCall: vi.fn() } }, { enemyId: 'crystal_burrower' });
        relics = new RelicSystem(combat);
        combat.init();
        return combat;
    }

    async function fireAtCoins() {
        const grid = combat.scene.gridLogic = shotGrid();
        vi.spyOn(grid, 'settleGrid').mockResolvedValue();
        expect(combat.skillSystem.execute('LONGSHOT')).toBe(true);
        const plan = shotOptions(combat, 'LONGSHOT').next().value;
        expect(combat.skillSystem.execute('LONGSHOT', plan)).toBe(true);
        await grid.pendingResolution;
        grid.destroy();
    }

    function match(type, count = 3) {
        const matches = Array.from({ length: count }, (_, c) => ({ r: 0, c, type }));
        EventBus.emit(EVENTS.MATCHES_FOUND, { matches });
    }

    afterEach(() => {
        relics.destroy();
        combat.destroy();
        runManager.resetRun();
    });

    it.each([
        ['COIN', 'golden_armor', EVENTS.MATCH_GROUP_RESOLVED],
        ['BOW', 'spellstring', EVENTS.RELIC_TRIGGERED]
    ])('resolves %s and allows another swap if a notification listener fails', async (gem, relic, event) => {
        const { player, enemy } = start(relic);
        if (relic === 'spellstring') combat.turnState.castSkill = true;
        const grid = new GridData(3, 3);
        grid.isFastForward = true;
        const row = (types, id) => types.map((type, c) => new GridItem(type, id + '-' + c));
        grid.grid = [
            row([gem, 'MANA', gem], 0),
            row(['POTION', gem, 'SHIELD'], 1),
            row(['BOW', 'SWORD', 'MANA'], 2)
        ];
        const refill = vi.spyOn(grid, 'refill').mockImplementationOnce(() => {
            grid.grid[0] = row(['MANA', gem, 'MANA'], 3);
        }).mockImplementationOnce(() => {
            grid.grid[0] = row([gem, 'MANA', gem], 4);
        });
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const fail = () => EventBus.emit(undefined);
        EventBus.on(event, fail);
        try {
            await expect(grid.swapItems(0, 1, 1, 1)).resolves.toBe(true);
            expect(log).toHaveBeenCalledWith(expect.stringContaining(gem), expect.any(Error));
            expect(grid.pendingResolution).toBeNull();
            if (gem === 'COIN') expect(player.block).toBe(6);
            else expect(enemy.currentHP).toBe(enemy.maxHP - 8);
            EventBus.off(event, fail);
            await expect(grid.swapItems(0, 1, 1, 1)).resolves.toBe(true);
            expect(player.mana).toBe(3);
            expect(refill).toHaveBeenCalledTimes(2);
            expect(combat.currentMoves).toBe(1);
        } finally {
            EventBus.off(event, fail);
            log.mockRestore();
            grid.destroy();
        }
    });

    it('keeps combat and turn usage distinct and does not show stale states outside battle', () => {
        start('cracked_shield', 'golden_armor', 'spellstring');
        expect(relicStatus('spellstring', combat).label).toBe('Cast a skill first');
        match('COIN');
        match('SHIELD');
        expect(relicStatus('golden_armor', combat).spent).toBe(true);
        combat.startPlayerTurn();
        expect(relicStatus('golden_armor', combat).label).toBe('Ready this turn');
        expect(relicStatus('cracked_shield', combat).spent).toBe(true);
        expect(relicStatus('cracked_shield', null)).toBeNull();
        combat.bonusMoves = 2;
        expect(relicStatus('gamblers_die', combat).spent).toBe(true);
    });

    it('only grants Heavy Plating and Mana Battery on the opening turn', () => {
        const { player } = start('heavy_plating', 'mana_battery');
        expect([player.block, player.mana]).toEqual([12, 5]);
        player.spendMana(3);
        combat.startPlayerTurn();
        expect([player.block, player.mana]).toEqual([0, 2]);
    });

    it.each([true, false])('pays Pact from Shell before Mirror regardless of order (%s)', reverse => {
        const ids = ['greed_pact', 'mirror_armor', 'tortoise_shell'];
        const { player, enemy } = start(...(reverse ? ids.reverse() : ids));
        player.currentHP = 5;
        match('BOW');
        EventBus.emit(EVENTS.TURN_END, { combat });
        expect([player.currentHP, player.block, enemy.maxHP - enemy.currentHP]).toEqual([5, 0, 3]);
    });

    it('records a single Phoenix revive on a lethal Greed Pact penalty', () => {
        const { player } = start('greed_pact', 'phoenix_feather');
        combat.battleStats = new BattleStats(combat, runManager);
        player.currentHP = 5;
        EventBus.emit(EVENTS.TURN_END, { combat });
        expect(player.isDead).toBe(false);
        expect(player.currentHP).toBe(Math.floor(player.maxHP / 2));
        expect(runManager.hasRelic('phoenix_feather')).toBe(false);
        expect(combat.battleStats.relicUses.phoenix_feather.other).toBe(1);
    });

    it.each([true, false])('mirrors Block after Tortoise Shell in either order (mirror first %s)', first => {
        const ids = ['mirror_armor', 'tortoise_shell'];
        const { player, enemy } = start(...(first ? ids : ids.reverse()), 'golden_armor');
        match('COIN');
        match('COIN');
        expect(player.block).toBe(6);
        combat.endTurn();
        expect(player.block).toBe(11);
        expect(enemy.currentHP).toBe(enemy.maxHP - 2);
        combat.startPlayerTurn();
        match('COIN');
        expect(player.block).toBe(6);
    });

    it.each([true, false])('blocks Blade reflection in either order and keeps all Gold (blade first %s)', first => {
        const ids = ['merchants_blade', 'golden_armor'];
        const { player, enemy } = start(...(first ? ids : ids.reverse()), 'greed_pact');
        runManager.unlockMastery('coin_uncommon_pockets');
        enemy.statusManager.applyStack('THORNS', 2);
        const gold = player.gold;
        match('COIN');
        match('COIN');
        expect(player.gold - gold).toBe(24);
        expect(enemy.currentHP).toBe(enemy.maxHP - 8);
        expect(player.block).toBe(4);
        expect(player.currentHP).toBe(player.maxHP);
        combat.startPlayerTurn();
        match('COIN');
        expect(enemy.currentHP).toBe(enemy.maxHP - 16);
    });

    it('clears an unused Spellstring charge on turn end and leaves other relics unmarked', async () => {
        const { player } = start('spellstring', 'golden_armor');
        player.addMana(10);
        await fireAtCoins();
        expect(relicStatus('spellstring', combat).charged).toBe(true);
        expect(relicStatus('golden_armor', combat).charged).toBeFalsy();
        combat.endTurn();
        expect(relicStatus('spellstring', combat)).toBeNull();
        combat.startPlayerTurn();
        expect(relicStatus('spellstring', combat).charged).toBe(false);
    });

    it('arms Spellstring only on a successful cast and boosts a single piercing hit this turn', async () => {
        const { player, enemy, skillSystem } = start('spellstring');
        expect(skillSystem.execute('LONGSHOT')).toBe(false);
        expect(relicStatus('spellstring', combat).charged).toBe(false);
        match('BOW');
        expect(enemy.currentHP).toBe(enemy.maxHP - 3);
        player.addMana(10);
        await fireAtCoins();
        expect(relicStatus('spellstring', combat)).toMatchObject({
            charged: true, label: 'Next Bow match · +5 piercing DMG'
        });
        enemy.statusManager.consumeStacks('VULNERABLE');
        enemy.statusManager.applyStack('THORNS', 2);
        enemy.block = 10;
        const hp = enemy.currentHP;
        match('BOW');
        expect(enemy.currentHP).toBe(hp - 8);
        expect(relicStatus('spellstring', combat)).toEqual({ spent: true, label: 'Used this turn' });
        expect(player.currentHP).toBe(player.maxHP - 2);
        expect(enemy.block).toBe(10);
        match('BOW');
        expect(enemy.currentHP).toBe(hp - 11);
        combat.startPlayerTurn();
        expect(relicStatus('spellstring', combat).charged).toBe(false);
        match('BOW');
        expect(enemy.currentHP).toBe(hp - 14);
    });

    it('stops the enemy turn if Mirror Armor finishes the battle', () => {
        const { enemy, scene } = start('mirror_armor', 'heavy_plating');
        enemy.currentHP = 3;
        combat.endTurn();
        expect(enemy.isDead).toBe(true);
        expect(combat.turn).toBe('ENDED');
        expect(scene.time.delayedCall).not.toHaveBeenCalled();
    });

    it('uses only excess Mana from gem matches, including Essence Flow', () => {
        const { player, enemy } = start('arcane_overflow');
        runManager.unlockMastery('mana_uncommon_flow');
        player.mana = 13;
        match('MANA');
        expect(player.mana).toBe(15);
        expect(enemy.currentHP).toBe(enemy.maxHP - 4);
        player.addMana(10);
        expect(enemy.currentHP).toBe(enemy.maxHP - 4);
        relics.destroy();
        match('MANA');
        expect(enemy.currentHP).toBe(enemy.maxHP - 4);
    });

    it('does not boost Serrated Fang retroactively from a later Sword group in the same wave', () => {
        const { enemy } = start('serrated_fang');
        runManager.unlockMastery('sword_rare_serrated_edge');
        const matches = [0, 1, 2, 4, 5, 6, 7].map(c => ({ r: 0, c, type: 'SWORD' }));
        EventBus.emit(EVENTS.MATCHES_FOUND, { matches });
        expect(enemy.statusManager.getStack('BLEED')).toBe(3);
    });

    it('adds Bleed once per turn and sees Serrated Edge from the same match', () => {
        const { enemy } = start('serrated_fang');
        const status = enemy.statusManager;
        match('SWORD');
        match('SWORD');
        expect(status.getStack('BLEED')).toBe(1);
        status.consumeStacks('BLEED');
        combat.startPlayerTurn();
        runManager.unlockMastery('sword_rare_serrated_edge');
        match('SWORD', 4);
        expect(status.getStack('BLEED')).toBe(5);
    });
});

describe('Regeneration Stone', () => {
    it.each(['active', 'destroyed', 'dead', 'victory'])('checks %s combat before healing', (state) => {
        runManager.startNewRun('warrior');
        runManager.addRelic('regeneration_stone');
        let regenerate;
        const scene = { time: { delayedCall: (delay, callback) => { regenerate = callback; } } };
        const combat = new CombatManager(scene, { enemyId: 'slime' });
        const relics = new RelicSystem(combat);
        try {
            const player = combat.player;
            player.currentHP = 40;
            combat.init();
            if (state === 'destroyed') combat.destroy();
            if (state === 'dead') player.isDead = true;
            if (state === 'victory') combat.enemy.takeDamage(40);

            const heal = vi.spyOn(player, 'heal');
            const update = vi.spyOn(combat, 'emitState');
            regenerate();
            expect(player.currentHP).toBe(state === 'active' ? 42 : 40);
            expect(heal).toHaveBeenCalledTimes(state === 'active' ? 1 : 0);
            expect(update).toHaveBeenCalledTimes(state === 'active' ? 1 : 0);
        } finally {
            relics.destroy();
            if (!combat.isDestroyed) combat.destroy();
        }
    });
});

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
