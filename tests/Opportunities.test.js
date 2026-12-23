import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CombatManager } from '../src/combat/CombatManager.js';
import { previewSwap } from '../src/combat/MatchPreview.js';
import {
    describeOpportunity, planOpportunities, restoreOpportunities, startOpportunity, tickOpportunity
} from '../src/combat/Opportunities.js';
import { runManager as run } from '../src/core/RunManager.js';
import { BattleStats, validBattles } from '../src/core/RunStats.js';
import { saveRun, restoreRun, readRun } from '../src/core/RunSave.js';
import { GAME_SETTINGS, POTION_DATA } from '../src/core/Constants.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';
import { OpportunityView } from '../src/view/OpportunityView.js';

let combat;
let grid;
const first = { r: 0, c: 1 };
const second = { r: 1, c: 1 };
const preview = () => previewSwap(combat, grid, first, second);
const match = () => combat.handleMatches({ matches: grid.matchesAfterSwap(0, 1, 1, 1) });

function start(kind, round = 1, nodeType = 'BATTLE') {
    run.opportunities = [{ fight: 0, kind, round }];
    combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'rat', nodeType });
    combat.init();
    return combat.opportunity;
}

beforeEach(() => {
    run.startNewRun('warrior');
    grid = new GridData(3, 3);
    grid.grid = [
        ['MANA', 'BOW', 'MANA'],
        ['POTION', 'MANA', 'SHIELD'],
        ['BOW', 'SWORD', 'COIN']
    ].map((row, r) => row.map((type, c) => new GridItem(type, r + '-' + c)));
});

afterEach(() => {
    combat?.destroy();
    combat = null;
    grid.destroy();
    run.resetRun();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('Living encounters', () => {
    it('warns before blasting a Golden Gem and expires the prompt without awarding the bonus', () => {
        const event = start('gem');
        event.id = '0-1';
        grid.grid[1][1].special = true;
        const result = preview();
        expect(result.opportunity).toBe('Golden Gem · lost in blast');
        expect(event.status).toBe('active');
        const gold = combat.player.gold;
        combat.handleMatches({ matches: result.matches, special: result.special });
        expect(event.status).toBe('expired');
        expect(combat.player.gold).toBe(gold);
    });

    it('keeps only the surviving eclipse target and expires after both are blasted', () => {
        const event = start('gem');
        Object.assign(event, { kind: 'eclipse', sun: '0-1', moon: '1-2' });
        grid.grid[1][1].special = true;
        const result = preview();
        expect(result.opportunity).toBe('Sun · lost in blast');
        combat.handleMatches({ matches: result.matches, special: result.special });
        expect(event).toMatchObject({ status: 'active', sun: null, moon: '1-2' });
        const timeout = { ...event };
        tickOpportunity(timeout);
        expect(describeOpportunity(timeout)).toBe('Opportunity passed');
        expect(combat.player.block).toBe(0);
        combat.handleMatches({ matches: [], special: { ...result.special, blasts: [grid.grid[1][2]] } });
        expect(event.status).toBe('expired');
        expect(combat.player.block).toBe(1); // The Shield itself pays 1, but the Moon pays no bonus.
        expect(describeOpportunity(event)).toBe('Target lost in the blast');
    });

    it('keeps long Spirit descriptions inside their row and restores normal size for short rewards', () => {
        const view = new OpportunityView({});
        view.line = { width: 420, height: 26, setText: vi.fn(), setScale: vi.fn() };
        view.setDescription('Follow the order · +1 move or 8 Gold at cap');
        const [scale] = view.line.setScale.mock.lastCall;
        expect(view.line.width * scale).toBeLessThanOrEqual(368);
        expect(view.line.height * scale).toBeLessThanOrEqual(24);
        Object.assign(view.line, { width: 90, height: 24 });
        view.setDescription('+1 Move');
        expect(view.line.setScale).toHaveBeenLastCalledWith(1);
    });

    it('cycles all four kinds, once per four regular fights, never back to back', () => {
        for (const roll of [0, 0.4, 0.95]) {
            vi.spyOn(Math, 'random').mockReturnValue(roll);
            const plan = planOpportunities();
            expect(new Set(plan.slice(0, 3).map(p => p.kind)).size).toBe(3);
            expect(new Set(plan.slice(0, 4).map(p => p.kind)).size).toBe(4);
            plan.forEach((slot, i) => {
                expect(Math.floor(slot.fight / 4)).toBe(i);
                if (i) {
                    expect(slot.kind).not.toBe(plan[i - 1].kind);
                    expect(slot.fight - plan[i - 1].fight).toBeGreaterThan(1);
                }
            });
        }
    });

    it('preserves the schedule on Continue and replaces a malformed or legacy plan', () => {
        const plan = structuredClone(run.opportunities);
        let raw;
        vi.stubGlobal('localStorage', { getItem: () => raw, setItem: (_, data) => { raw = data; } });
        expect(saveRun(run)).toBe(true);
        run.resetRun();
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.opportunities).toEqual(plan);
        expect(restoreOpportunities([null])).toHaveLength(plan.length);
        expect(restoreOpportunities(undefined)).toHaveLength(plan.length);
    });

    it.each(['ELITE', 'BOSS', 'EVENT'])('skips %s fights including debug overrides', nodeType => {
        run.debugOpportunity = { round: 1, kind: 'gem', debug: true };
        expect(start('gem', 1, nodeType)).toBeUndefined();
        expect(run.debugOpportunity).toBeDefined();
    });

    it('waits for the scheduled round, then expires even when the player passes', () => {
        expect(start('gem', 2)).toBeUndefined();
        vi.spyOn(grid, 'checkDeadlock').mockImplementation(() => {});
        combat.startPlayerTurn();
        expect(combat.opportunity.turns).toBe(1);
        combat.endTurn();
        expect(combat.opportunity.status).toBe('expired');
        const gold = combat.player.gold;
        combat.startPlayerTurn();
        match();
        expect(combat.player.gold).toBe(gold);
    });

    it('targets reachable gems, avoids Acid Pool and skips a dead board', () => {
        const event = startOpportunity('gem', grid, '0-0');
        expect(grid.getMatchableIds()).toContain(event.id);
        expect(event.id).not.toBe('0-0');
        vi.spyOn(grid, 'matchesAfterSwap').mockReturnValue([]);
        expect(startOpportunity('chest', grid)).toBeNull();
    });

    it('falls back to a Golden Gem when there is only one possible scoring swap', () => {
        expect(start('eclipse').kind).toBe('gem');
    });

    it.each(['sun', 'moon', 'both'])('offers independent Eclipse choices and commits %s only once', choice => {
        grid.grid.forEach((row, r) => row.forEach((tile, c) => {
            tile.type = (r + c) % 2 ? 'POTION' : 'MANA';
        }));
        const event = start('eclipse');
        expect(event.kind).toBe('eclipse');
        const options = {};
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                for (const [x, y] of [[r + 1, c], [r, c + 1]]) {
                    const matches = grid.matchesAfterSwap(r, c, x, y);
                    const ids = matches.map(m => m.id);
                    const day = ids.includes(event.sun);
                    const night = ids.includes(event.moon);
                    if (!day && !night) continue;
                    const key = day && night ? 'both' : day ? 'sun' : 'moon';
                    options[key] = { matches, from: { r, c }, to: { r: x, c: y } };
                }
            }
        }
        expect(Object.keys(options).sort()).toEqual(['both', 'moon', 'sun']);
        const { from, to, matches } = options[choice];
        const gold = combat.player.gold;
        const result = previewSwap(combat, grid, from, to);
        const reward = choice === 'both' ? '+14 Gold · +7 Block' : choice === 'sun' ? '+14 Gold' : '+7 Block';
        expect(result.opportunity).toBe('Sun & Moon · ' + reward);
        expect(combat.player.block).toBe(0);
        expect(combat.player.gold).toBe(gold);
        expect(event.status).toBe('active');
        combat.handleMatches({ matches });
        combat.handleMatches(options.both);
        expect(event.reward).toBe(reward);
        expect(combat.player.block).toBe(choice === 'sun' ? 0 : 7);
        expect(combat.player.gold - gold).toBe(choice === 'moon' ? 0 : 14);
    });

    it('previews the moving gem without rolling RNG or granting its Gold twice', () => {
        const event = start('gem');
        const gold = combat.player.gold;
        const random = vi.spyOn(Math, 'random');
        expect(preview()).toMatchObject({ player: { gold: 10 }, opportunity: 'Golden Gem · +10 Gold' });
        expect(random).not.toHaveBeenCalled();
        expect(combat.player.gold).toBe(gold);
        expect(event.status).toBe('active');
        match();
        match();
        expect(event.status).toBe('won');
        expect(combat.player.gold).toBe(gold + 10);
    });

    it('opens a chest by cell, ignores adjacent trash, and never equips a preview potion', () => {
        const event = start('chest');
        event.cells = [{ r: 2, c: 0 }, { r: 0, c: 1 }];
        combat.handleMatches({ matches: [{ r: 2, c: 0, type: 'TRASH' }] });
        expect(event.progress).toBe(0);
        const wave = { matches: [{ r: 2, c: 0, type: 'SHIELD', id: 'moved' }] };
        combat.handleMatches(wave);
        combat.handleMatches(wave);
        expect(event.progress).toBe(1);
        expect(preview().opportunity).toContain('Mana Potion');
        expect(run.player.potions).toEqual([]);
        expect(event.progress).toBe(1);
        match();
        match();
        expect(run.player.potions).toEqual([POTION_DATA.MANA]);
    });

    it('converts a full-belt chest to Gold, including the preview', () => {
        run.player.potions = Array(3).fill(POTION_DATA.HEAL);
        start('chest');
        const gold = combat.player.gold;
        expect(preview().player.gold).toBe(15);
        match();
        expect(combat.player.gold).toBe(gold + 15);
        expect(run.player.potions).toHaveLength(3);
    });

    it('requires ordered waves, ignores enemy matches and respects the shared move cap', () => {
        const event = start('spirit');
        event.order = ['SHIELD', 'MANA'];
        match();
        expect(event.progress).toBe(0);
        const wave = { matches: [{ type: 'SHIELD', r: 0, c: 0 }, { type: 'MANA', r: 1, c: 0 }] };
        combat.turn = 'ENEMY';
        combat.handleMatches(wave);
        expect(event.progress).toBe(0);
        combat.turn = 'PLAYER';
        combat.handleMatches(wave);
        expect(event.progress).toBe(1);
        expect(preview().moves).toBe(1);
        combat.bonusMoves = GAME_SETTINGS.MAX_BONUS_MOVES;
        expect(preview().player.gold).toBe(8);
        match();
        expect(event.reward).toBe('+8 Gold');
    });

    it('grants a usable move for a completed sequence during the player turn', () => {
        const event = start('spirit');
        const moves = combat.currentMoves;
        match();
        match();
        expect(event.reward).toBe('+1 Move');
        expect(combat.currentMoves).toBe(moves + 1);
    });

    it('pays Gold for an unusable move on the killing wave', () => {
        const event = start('spirit');
        event.order = ['MANA', 'SWORD'];
        combat.enemy.currentHP = 1;
        const gold = combat.player.gold;
        match();
        combat.handleMatches({ matches: [0, 1, 2].map(c => ({ r: 0, c, type: 'SWORD' })) });
        expect(combat.enemy.isDead).toBe(true);
        expect(event.reward).toBe('+8 Gold');
        expect(run.player.gold).toBe(gold + 8);
    });

    it('pays Gold if End Turn is already waiting for the last cascade', async () => {
        const event = start('spirit');
        const gold = combat.player.gold;
        const moves = combat.currentMoves;
        combat.enemy.currentIntent = { type: 'ATTACK', value: 5 };
        const { promise, resolve } = Promise.withResolvers();
        grid.pendingResolution = promise;
        combat.endTurn();
        expect(combat.turn).toBe('PLAYER');
        match();
        match();
        expect(event.reward).toBe('+8 Gold');
        expect(combat.currentMoves).toBe(moves);
        expect(combat.player.gold).toBe(gold + 8);
        grid.pendingResolution = null;
        resolve();
        await promise;
        expect(combat.turn).toBe('ENEMY');
    });

    it.each([true, false])('records the optional reward separately from counters, won = %s', won => {
        start('gem');
        const stats = new BattleStats(combat);
        if (won) match();
        stats.finish(run, combat);
        const [row] = validBattles(JSON.parse(JSON.stringify(run.battles)));
        expect(row.event).toMatchObject({ kind: 'gem', result: won ? '+10 Gold' : 'Missed' });
        expect(row.skills).toEqual([]);
    });
});
