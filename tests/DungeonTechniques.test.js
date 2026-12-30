import { afterEach, describe, expect, it, vi } from 'vitest';
import { CombatManager } from '../src/combat/CombatManager.js';
import { previewSwap } from '../src/combat/MatchPreview.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';
import { runManager } from '../src/core/RunManager.js';
import { EventBus } from '../src/core/EventBus.js';

let combat;
let grid;

function start(id, type = 'MANA', roll = 0) {
    runManager.startNewRun('huntress');
    grid = new GridData(3, 3);
    grid.grid = [
        [type, type === 'POTION' ? 'MANA' : 'POTION', type],
        ['SHIELD', type, 'COIN'],
        ['BOW', 'POTION', 'SWORD']
    ].map((row, r) => row.map((gem, c) => new GridItem(gem, r + '-' + c)));
    vi.spyOn(Math, 'random').mockReturnValue(roll);
    combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: id });
    combat.init();
    return combat.enemy;
}

function preview() {
    return previewSwap(combat, grid, { r: 0, c: 1 }, { r: 1, c: 1 });
}

function match() {
    combat.handleMatches({ matches: grid.matchesAfterSwap(0, 1, 1, 1) });
}

afterEach(() => {
    combat.destroy();
    grid.destroy();
    runManager.resetRun();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('The Dark Dungeon', () => {
    it('marks a reachable gem and cancels the entire acid hit without spending Invulnerable', () => {
        const enemy = start('slime');
        expect(grid.getMatchableIds()).toContain(enemy.currentIntent.seedId);
        expect(preview().technique).toContain('no attack');
        expect(combat.getTechnique().value).toBe(6);
        combat.player.statusManager.applyStack('INVULNERABLE', 1);
        enemy.statusManager.applyStack('STRENGTH', 2);
        match();
        expect(combat.getTechnique()).toMatchObject({ value: 0, seedId: null });
        combat.executeEnemyIntent();
        expect(combat.player.statusManager.getStack('INVULNERABLE')).toBe(1);
    });

    it('lets Block absorb uncleared acid', () => {
        start('slime');
        const hp = combat.player.currentHP;
        combat.player.addBlock(4);
        combat.executeEnemyIntent();
        expect(combat.player.currentHP).toBe(hp - 2);
    });

    it('caps the theft at available Gold and persists the loss', () => {
        start('rat', 'COIN');
        combat.player.gold = 2;
        expect(preview().technique).toContain('Gold safe');
        expect(combat.getTechnique().steal).toBe(2);
        combat.executeEnemyIntent();
        combat.emitState();
        expect(runManager.player.gold).toBe(0);
    });

    it('stops theft on a Coin match but leaves the attack', () => {
        start('rat', 'COIN');
        const hp = combat.player.currentHP;
        match();
        const gold = combat.player.gold;
        combat.executeEnemyIntent();
        expect(combat.player.gold).toBe(gold);
        expect(combat.player.currentHP).toBe(hp - 9);
    });

    it.each([['rat', 0], ['skeleton', 0.6]])('waives unreachable counters for %s', (id, roll) => {
        start(id, 'MANA', roll);
        expect(combat.getTechnique()).toBeNull();
    });

    it.each(['SWORD', 'BOW'])('interrupts Reassemble with %s but keeps Block', type => {
        const enemy = start('skeleton', type, 0.6);
        enemy.currentHP = 35;
        expect(preview().technique).toContain('no healing');
        expect(combat.getTechnique().heal).toBe(8);
        match();
        const hp = enemy.currentHP;
        combat.executeEnemyIntent();
        expect(enemy.currentHP).toBe(hp);
        expect(enemy.block).toBe(10);
    });

    it('activates Berserk on crossing half HP, including the swap preview', () => {
        const enemy = start('orc', 'SWORD');
        enemy.currentHP = 41;
        expect(preview().technique).toContain('+4 DMG');
        expect(combat.getTechnique().value).toBe(15);
        enemy.currentHP = 40;
        expect(combat.getTechnique().value).toBe(19);
    });

    it('provokes the Orc once with Swords and replaces the bonus at half health', () => {
        const enemy = start('orc', 'SWORD');
        expect(preview().technique).toContain('Provoked');
        expect(combat.getTechnique().value).toBe(15);
        match();
        match();
        expect(combat.getTechnique().value).toBe(18);
        enemy.currentHP = 40;
        expect(combat.getTechnique().value).toBe(19);
        const hp = combat.player.currentHP;
        combat.executeEnemyIntent();
        expect(combat.player.currentHP).toBe(hp - 19);
    });

    it('lets Bows avoid provocation above half health', () => {
        start('orc', 'BOW');
        match();
        expect(combat.getTechnique()).toMatchObject({ value: 15, countered: true });
    });

    it.each(['SWORD', 'SHIELD', 'BOW'])('keeps Inferno at full power on %s', type => {
        start('dragon', type);
        combat.generateEnemyIntent();
        expect(preview().technique).toBeNull();
        match();
        expect(combat.getTechnique()).toMatchObject({ progress: '0/6', value: 24 });
    });

    it.each(['MANA', 'COIN', 'POTION'])('cools Inferno with %s matches across waves and resets', type => {
        const enemy = start('dragon', type);
        combat.generateEnemyIntent();
        expect(preview().technique).toContain('3/6');
        expect(combat.getTechnique().value).toBe(24);
        combat.handleMatches({ matches: [{ type: 'TRASH', r: 0, c: 0 }] });
        match();
        expect(combat.getTechnique()).toMatchObject({ progress: '3/6', value: 18 });
        for (let i = 0; i < 4; i++) match();
        expect(combat.getTechnique()).toMatchObject({ progress: '6/6', value: 12, countered: true });
        const hp = combat.player.currentHP;
        combat.executeEnemyIntent();
        expect(combat.player.currentHP).toBe(hp - 12);
        enemy.forcedIntents.push(enemy.moveset[1]);
        combat.generateEnemyIntent();
        expect(combat.getTechnique().progress).toBe('0/6');
    });

    it('reduces common Potion healing and keeps the larger-match payoff', () => {
        start('slime', 'POTION');
        combat.player.currentHP = 40;
        expect(preview().player.currentHP).toBe(2);
        match();
        expect(combat.player.currentHP).toBe(42);
        combat.resolveMatchGroup('POTION', 4);
        combat.resolveMatchGroup('POTION', 5);
        expect(combat.player.currentHP).toBe(51);
    });

    it.each([
        [6, 0, 70], [6, 1, 70], [6, 2, 62], [7, 0, 114]
    ])('resolves Mana Devour at %i Mana and %i Vulnerable after decay', async (count, stacks, finalHP) => {
        vi.useFakeTimers();
        const enemy = start('crystal_burrower');
        enemy.currentHP = 100;
        if (stacks) enemy.statusManager.applyStack('VULNERABLE', stacks);
        combat.generateEnemyIntent();
        combat.generateEnemyIntent();
        expect(combat.getTechnique().name).toBe('Prismatic Resonance');
        combat.generateEnemyIntent();
        grid.grid.flat().forEach((item, index) => {
            item.type = 'MANA';
            item.isTrash = index >= count;
        });
        expect(combat.getTechnique()).toMatchObject({ count, countered: count <= 6 });
        const outcome = count <= 6 ? `takes ${100 - finalHP} DMG` : 'heals up to 14 HP';
        expect(combat.getTechnique().hint).toContain(outcome);
        vi.spyOn(grid, 'refill').mockImplementation(() => {});
        vi.spyOn(grid, 'findMatches').mockReturnValue([]);
        const finish = data => data.onComplete();
        EventBus.on('enemy:mana_devour', finish);
        try {
            combat.scene.combatView = { isAnimating: true };
            combat.endTurn();
            combat.scene.time.delayedCall.mock.calls.at(-1)[1]();
            await vi.advanceTimersByTimeAsync(1);
            expect(enemy.currentHP).toBe(finalHP);
            expect(enemy.getStrength()).toBe(count <= 6 ? 0 : 12);
            expect(enemy.statusManager.getStack(count === 6 ? 'VULNERABLE' : 'STRENGTH')).toBeGreaterThan(0);
            if (count > 6) {
                expect(enemy.statusManager.getStack('STRENGTH')).toBe(2);
                enemy.statusManager.onTurnEnd();
                expect(enemy.getStrength()).toBe(12);
                enemy.statusManager.onTurnEnd();
                expect(enemy.getStrength()).toBe(0);
            }
        } finally {
            EventBus.off('enemy:mana_devour', finish);
        }
    });
});
