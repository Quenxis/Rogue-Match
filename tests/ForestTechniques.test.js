import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CombatManager } from '../src/combat/CombatManager.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';
import { runManager } from '../src/core/RunManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';

let combat;
let grid;

function start(id, roll = 0) {
    vi.spyOn(Math, 'random').mockReturnValue(roll);
    combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: id });
    combat.init();
    return combat.enemy;
}

beforeEach(() => {
    runManager.startNewRun('huntress');
    runManager.currentActIndex = 1;
    grid = new GridData(3, 3);
    grid.grid = [
        ['MANA', 'COIN', 'MANA'],
        ['POTION', 'MANA', 'SHIELD'],
        ['BOW', 'SWORD', 'COIN']
    ].map((row, r) => row.map((type, c) => new GridItem(type, String(r * 3 + c))));
});

afterEach(() => {
    if (combat && !combat.isDestroyed) combat.destroy();
    grid.destroy();
    runManager.resetRun();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

function finishTurn() {
    combat.endTurn();
    combat.scene.time.delayedCall.mock.calls.at(-1)[1]();
}

function startTreantWithTwoRoots() {
    grid.grid[1][0].type = 'COIN';
    grid.grid[1][2].type = 'COIN';
    const enemy = start('corrupted_treant');
    expect(combat.getTechnique().targets.sort()).toEqual(['COIN', 'MANA']);
    return enemy;
}

describe('Cursed Forest', () => {
    it('waives the root challenge when the board offers no legal targets', () => {
        vi.spyOn(grid, 'getMatchableIds').mockReturnValueOnce([]);
        const enemy = start('corrupted_treant');
        expect(combat.getTechnique()).toMatchObject({ targets: [], charge: { bonus: 0, expose: true } });
        finishTurn();
        expect(combat.getTechnique().value).toBe(20);
        finishTurn();
        expect(enemy.statusManager.getStack('VULNERABLE')).toBe(1);
    });

    it('only asks for gem types reachable on the current board', () => {
        start('corrupted_treant');
        expect(combat.getTechnique()).toMatchObject({ targets: ['MANA'], charge: { bonus: 3 } });
    });

    it.each([0, 1])('charges Heart Pulse once per remaining root after cutting %i', cuts => {
        const enemy = startTreantWithTwoRoots();
        if (cuts) {
            const matches = [0, 1, 2].map(c => ({ r: 0, c, type: 'MANA' }));
            combat.handleMatches({ matches });
            combat.handleMatches({ matches });
        }
        finishTurn();
        const damage = 26 - cuts * 3;
        expect(combat.getTechnique().value).toBe(damage);
        const hp = combat.player.currentHP;
        finishTurn();
        expect(combat.player.currentHP).toBe(hp - damage);
        expect(enemy.statusManager.getStack('VULNERABLE')).toBe(0);
        expect(combat.getTechnique().heartOpen).toBe(false);
    });

    it('opens the heart after the pulse for one turn and lets a connected four prevent locks', () => {
        const enemy = startTreantWithTwoRoots();
        const match = type => combat.handleMatches({ matches: [0, 1, 2].map(c => ({ r: 0, c, type })) });
        match('COIN');
        match('MANA');
        finishTurn();
        expect(combat.getTechnique().value).toBe(20);
        expect(enemy.statusManager.getStack('VULNERABLE')).toBe(0);
        for (const type of ['COIN', 'MANA', 'POTION']) match(type);
        expect(combat.getTechnique().value).toBe(14);
        finishTurn();
        expect(combat.getTechnique()).toMatchObject({ heartOpen: true, locks: 3 });
        expect(enemy.damageAfterVulnerability(8)).toBe(10);
        combat.handleMatches({ matches: [0, 1, 2, 3].map(c => ({ r: 0, c, type: 'COIN' })) });
        expect(combat.getTechnique().locks).toBe(0);
        const hp = combat.player.currentHP;
        finishTurn();
        expect(combat.player.currentHP).toBe(hp - 10);
        expect(grid.grid.flat().some(tile => tile.isLocked)).toBe(false);
        expect(enemy.statusManager.getStack('VULNERABLE')).toBe(0);
        expect(combat.getTechnique().targets).toHaveLength(2);
        finishTurn();
        expect(combat.getTechnique().value).toBe(26);
    });

    it('keeps Thornfall locks for two disconnected triples in the same wave', () => {
        start('corrupted_treant');
        finishTurn();
        finishTurn();
        const matches = [0, 2].flatMap(r => [0, 1, 2].map(c => ({ r, c, type: 'MANA' })));
        combat.handleMatches({ matches });
        expect(combat.getTechnique().locks).toBe(3);
        combat.executeEnemyIntent();
        expect(grid.grid.flat().filter(tile => tile.isLocked)).toHaveLength(3);
    });

    it('marks a reachable gem without mutating the board, excluding locks and trash', () => {
        const before = grid.getGridSnapshot();
        expect(grid.getMatchableIds().sort()).toEqual(['0', '2', '4']);
        expect(grid.getGridSnapshot()).toEqual(before);
        grid.grid[0][0].isLocked = true;
        expect(grid.getMatchableIds().sort()).toEqual(['2', '4']);
        grid.grid[1][1].isTrash = true;
        expect(grid.getMatchableIds()).toEqual([]);
        const enemy = start('thorn_guardian');
        combat.executeEnemyIntent();
        expect(enemy.block).toBe(0);
    });

    it('tracks a moved seed by id and resolves a queued end turn only once', async () => {
        vi.useFakeTimers();
        const enemy = start('thorn_guardian', 0.5);
        expect(combat.getTechnique().seedId).toBe('4');
        vi.spyOn(grid, 'refill').mockImplementationOnce(() => {
            grid.grid[0] = ['COIN', 'BOW', 'COIN'].map((type, c) => new GridItem(type, 'new' + c));
        });
        const swap = grid.swapItems(0, 1, 1, 1);
        expect(combat.getTechnique()).toMatchObject({ recoil: 8, value: 0, seedId: null });
        combat.endTurn();
        combat.endTurn();
        expect(combat.turn).toBe('PLAYER');
        await vi.runAllTimersAsync();
        await swap;
        expect(combat.turn).toBe('ENEMY');
        expect(combat.scene.time.delayedCall).toHaveBeenCalledOnce();
        const hp = enemy.currentHP;
        combat.scene.time.delayedCall.mock.calls[0][1]();
        expect(enemy.currentHP).toBe(hp - 8);
        expect(enemy.block).toBe(0);
        expect(enemy.statusManager.getStack('THORNS')).toBe(0);
        expect(enemy.currentIntent.type).toBe('ATTACK');
    });

    it('previews Vulnerable from Aimed Shot and applies the multiplier exactly once', () => {
        const enemy = start('thorn_guardian');
        combat.player.addMana(5);
        expect(combat.skillSystem.execute('AIMED_SHOT')).toBe(true);
        expect(combat.getTechnique().hint).toContain('10 DMG');
        combat.handleMatches({ matches: [{ type: 'MANA', id: enemy.currentIntent.seedId, r: 0, c: 0 }] });
        const before = enemy.currentHP;
        expect(combat.getTechnique().recoil).toBe(10);
        combat.executeEnemyIntent();
        expect(enemy.currentHP).toBe(before - 10);
    });

    it('counts a third gem type that arrives in a second wave after End Turn', async () => {
        vi.useFakeTimers();
        start('corrupted_treant');
        combat.generateEnemyIntent(); // Isolate Heart Pulse without a prior root charge.
        combat.handleMatches({ matches: [{ type: 'POTION', r: 1, c: 0 }] });
        const refill = types => {
            grid.grid[0] = types.map((type, c) => new GridItem(type, type + c));
        };
        vi.spyOn(grid, 'refill')
            .mockImplementationOnce(() => refill(['COIN', 'COIN', 'COIN']))
            .mockImplementationOnce(() => refill(['COIN', 'BOW', 'COIN']));
        const swap = grid.swapItems(0, 1, 1, 1);
        expect(combat.getTechnique().value).toBe(20);
        combat.endTurn();
        await vi.runAllTimersAsync();
        await swap;
        expect(combat.turn).toBe('ENEMY');
        expect(combat.getTechnique().value).toBe(14);
        combat.scene.time.delayedCall.mock.calls[0][1]();
        expect(combat.player.currentHP).toBe(combat.player.maxHP - 14);
    });

    it('grants Block when ignored and never leaks seed progress into another cycle', () => {
        const enemy = start('thorn_guardian');
        combat.executeEnemyIntent();
        expect(enemy.block).toBe(12);
        enemy.currentIntent.broken = true;
        for (let i = 0; i < enemy.moveset.length; i++) combat.generateEnemyIntent();
        expect(combat.getTechnique()).toMatchObject({ countered: false, value: 12 });
    });

    it('reflects 2 then 1 per hit through Guardian Block, and loses the last thorn before locking', () => {
        const enemy = start('thorn_guardian');
        expect(combat.getTechnique()).toMatchObject({ value: 12, thorns: 2 });
        finishTurn();
        const hp = combat.player.currentHP;
        combat.resolveMatchGroup('SWORD', 3);
        combat.resolveMatchGroup('SWORD', 3);
        expect(enemy.currentHP).toBe(enemy.maxHP);
        expect(combat.player.currentHP).toBe(hp - 4);
        finishTurn();
        expect(enemy.statusManager.getStack('THORNS')).toBe(1);
        const afterAttack = combat.player.currentHP;
        combat.resolveMatchGroup('BOW', 3);
        expect(combat.player.currentHP).toBe(afterAttack - 1);
        combat.endTurn();
        expect(enemy.statusManager.getStack('THORNS')).toBe(0);
    });

    it('does not punish the player if a replacement board loses the marked gem', () => {
        const enemy = start('thorn_guardian');
        const marked = grid.grid.flat().find(tile => tile.id === enemy.currentIntent.seedId);
        marked.id = 'replacement';
        expect(combat.getTechnique()).toMatchObject({ value: 0, thorns: 0, recoil: 0 });
        combat.executeEnemyIntent();
        expect(enemy.block).toBe(0);
        expect(enemy.statusManager.getStack('THORNS')).toBe(0);
        expect(enemy.currentHP).toBe(enemy.maxHP);
    });

    it('allows lethal seed recoil to win exactly once', () => {
        const enemy = start('thorn_guardian');
        const victory = vi.fn();
        EventBus.on(EVENTS.VICTORY, victory);
        enemy.currentHP = 8;
        enemy.currentIntent.broken = true;
        combat.endTurn();
        combat.scene.time.delayedCall.mock.calls[0][1]();
        expect(victory).toHaveBeenCalledOnce();
        expect(combat.turn).toBe('ENDED');
    });

    it('ignores a pending end turn after shutdown', async () => {
        start('thorn_guardian');
        const { promise, resolve } = Promise.withResolvers();
        grid.pendingResolution = promise;
        const timer = combat.scene.time.delayedCall;
        combat.endTurn();
        combat.destroy();
        resolve();
        await promise;
        expect(timer).not.toHaveBeenCalled();
    });

    it('caps Web Bite and weakens it when locks disappear', () => {
        const enemy = start('spider');
        expect(enemy.currentIntent.effect).toBe('LOCK');
        combat.generateEnemyIntent();
        grid.grid[0].forEach(tile => { tile.isLocked = true; });
        expect(combat.getTechnique().value).toBe(12);
        grid.grid[0][0].isLocked = false;
        grid.grid[0][1].isLocked = false;
        expect(combat.getTechnique().value).toBe(10);
        combat.executeEnemyIntent();
        expect(combat.player.currentHP).toBe(combat.player.maxHP - 10);
    });

    it('checks remaining moves at execution, including a bonus move, Strength and Weakness', () => {
        const enemy = start('wolf');
        combat.currentMoves = 0;
        expect(combat.getTechnique().value).toBe(18);
        combat.grantBonusMove('test');
        expect(combat.getTechnique().value).toBe(13);
        enemy.statusManager.applyStack('STRENGTH', 2);
        enemy.statusManager.applyStack('WEAKNESS', 1);
        combat.executeEnemyIntent();
        expect(combat.player.currentHP).toBe(combat.player.maxHP - Math.floor(18 * 0.75));
    });

    it.each([true, false])('keeps Ent Block and checks Potion counterplay (%s)', counter => {
        const enemy = start('ent', 0.5);
        enemy.currentHP -= 20;
        if (counter) combat.handleMatches({ matches: [{ r: 0, c: 0, type: 'POTION' }] });
        combat.executeEnemyIntent();
        expect(enemy.block).toBe(12);
        expect(enemy.currentHP).toBe(enemy.maxHP - (counter ? 20 : 12));
    });

    it('counts unique gem types across cascades and resets the boss challenge on forced attacks', () => {
        const enemy = start('corrupted_treant');
        combat.generateEnemyIntent();
        const pulse = enemy.moveset.find(move => move.technique === 'HEART_PULSE');
        const match = type => combat.handleMatches({ matches: [{ type, r: 0, c: 0 }] });
        for (const type of ['SHIELD', 'TRASH', 'MANA', 'MANA']) match(type);
        expect(combat.getTechnique().value).toBe(20);
        match('COIN');
        expect(combat.getTechnique().value).toBe(14);
        enemy.forcedIntents.push(pulse);
        combat.generateEnemyIntent();
        expect(combat.getTechnique().value).toBe(20);
        expect(pulse.matchedTypes).toBeUndefined();
    });
});
