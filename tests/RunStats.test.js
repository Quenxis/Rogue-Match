import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { battleReport } from '../src/view/RunStatsView.js';
import { BattleStats, recentRuns, totals, validBattles } from '../src/core/RunStats.js';
import { runManager as run } from '../src/core/RunManager.js';
import { readRun, saveRun, restoreRun, clearRun, finishBattle } from '../src/core/RunSave.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { showRunResult } from '../src/view/RunSummary.js';
import { APP_VERSION } from '../src/core/Version.js';

let combat;
let store;

function start(enemyId = 'dragon') {
    combat = new CombatManager({ time: { delayedCall: vi.fn() } }, { enemyId });
    combat.battleStats = new BattleStats(combat, run);
    combat.init();
    return combat.battleStats;
}

beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', {
        getItem: key => store.get(key) ?? null,
        setItem: (key, value) => store.set(key, value),
        removeItem: key => store.delete(key)
    });
    run.startNewRun('huntress');
});

afterEach(() => {
    combat?.destroy();
    combat = null;
    run.resetRun();
    vi.unstubAllGlobals();
});

describe('Local combat records', () => {
    it('keeps draft data through a checkpoint and separates direct activations from cascades', () => {
        run.recordRelic('spellstring', 'offers');
        run.addRelic('spellstring', true);
        expect(saveRun(run)).toBe(true);
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.relicStats.spellstring).toEqual({ offers: 1, picks: 1 });
        run.addRelic('greed_pact');
        run.unlockMastery('sword_rare_blade_waltz');
        const stats = start();
        const matches = Array.from({ length: 4 }, (_, c) => ({ r: 0, c, type: 'SWORD' }));
        matches.push(...Array.from({ length: 3 }, (_, c) => ({ r: 1, c, type: 'COIN' })));
        combat.handleMatches({ matches, directSwap: true, swapWave: 1 });
        combat.handleMatches({ matches, swapWave: 2 });
        combat.handleMatches({ matches: matches.slice(0, 4), swapWave: 3 });
        stats.finish(run, combat);
        const report = battleReport(validBattles(run.battles));
        expect(report).toContain('Greed Pact 1/1/0');
        expect(report).toContain('Move refunds capped: 1');
        run.resetRun();
        expect(run.relicStats).toEqual({});
    });

    it('reports the entry bag and distinct manual chains without counting trash or skill conversions', () => {
        const stats = start();
        const matches = Array.from({ length: 3 }, () => ({ type: 'COIN' }));
        for (const swapWave of [1, 2, 3, 1, 0]) combat.handleMatches({ swapWave, matches });
        stats.recordSwapWave(2, [{ type: 'SHIELD' }, { type: 'TRASH' }]);
        stats.finish(run, combat);
        run.gemBag.COIN++;
        run.gemBag.BOW--;
        const rows = validBattles(run.battles);
        expect(rows[0].board).toMatchObject({
            swaps: 2, chains: 2, extraWaves: 3, longest: 3, matched: { COIN: 12, SHIELD: 1 }
        });
        expect(rows[0].board.matched).not.toHaveProperty('TRASH');
        expect(battleReport(rows)).toContain('Cascades: 2/2 scoring swaps');
        expect(battleReport(rows)).toContain('Coin 6');
        expect(validBattles([{ ...rows[0], board: {} }])[0].board).toBeUndefined();
    });

    it.each(['Victory', 'Defeat'])('captures the final fight before resetting on %s', async outcome => {
        run.startNewRun('warrior', 'berserker');
        run.startNextAct();
        run.currentTier = run.map.length - 1;
        const room = run.currentTier + 1;
        start('corrupted_treant');
        combat.enemy.takeDamage(11);
        finishBattle(run, combat, outcome);
        await Promise.resolve();
        if (outcome === 'Victory') run.currentTier++;
        const scene = { start: vi.fn() };
        showRunResult({ scene }, run);
        expect(scene.start).toHaveBeenCalledWith('HeroSelectScene', {
            summary: expect.objectContaining({
                report: expect.objectContaining({ outcome, battles: [expect.objectContaining({ dealt: 11 })] }),
                victory: outcome === 'Victory', hero: 'warrior', specialization: 'berserker',
                act: 1, room, enemy: 'corrupted_treant', fights: 1, rounds: 1, dealt: 11
            })
        });
        expect(run.selectedHeroId).toBeNull();
        expect(run.battles).toHaveLength(0);
        expect(recentRuns()[0]).toMatchObject({ outcome, battles: [expect.objectContaining({ dealt: 11 })] });
    });

    it('captures the result independently of a failed history write and a surviving save', () => {
        expect(saveRun(run)).toBe(true);
        vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota'); });
        run.startNewRun('warrior');
        clearRun(run, 'Event defeat');
        const scene = { start: vi.fn() };
        showRunResult({ scene }, run);
        expect(readRun().selectedHeroId).toBe('huntress');
        expect(scene.start.mock.calls[0][1].summary.report).toMatchObject({
            hero: 'warrior', outcome: 'Event defeat', battles: []
        });
    });

    it('keeps the Warrior style for finished run comparisons', () => {
        run.startNewRun('warrior', 'berserker');
        clearRun(run, 'Defeat');
        run.startNewRun('warrior');
        expect(recentRuns()[0]).toMatchObject({ hero: 'warrior', specialization: 'berserker' });
    });

    it('captures the final Sword hit when Parry kills the player during the match', async () => {
        run.player.currentHP = 1;
        run.unlockMastery('sword_rare_parry');
        start();
        const lose = () => finishBattle(run, combat, 'Defeat');
        EventBus.on(EVENTS.GAME_OVER, lose);
        try {
            combat.resolveMatchGroup('SWORD', 4);
            await Promise.resolve();
            expect(recentRuns()[0].battles[0]).toMatchObject({ entry: 1, exit: 0, dealt: 10, taken: 1 });
        } finally {
            EventBus.off(EVENTS.GAME_OVER, lose);
        }
    });

    it('excludes theft with an empty purse and a lost target from counter rates', () => {
        const stats = start();
        stats.recordIntent({ technique: 'PICKPOCKET' }, { countered: true, steal: 0 });
        stats.recordIntent({ technique: 'CURSED_SEED', seedId: 'old' }, { countered: true, seedId: null });
        expect(stats.skills).toEqual([]);
    });

    it('keeps in-memory history isolated when the report prepends the active run', async () => {
        vi.resetModules();
        const stats = await import('../src/core/RunStats.js');
        vi.stubGlobal('localStorage', undefined);
        stats.archiveRun(run, 'Defeat');
        stats.recentRuns().unshift({ outcome: 'In progress' });
        expect(stats.recentRuns()).toHaveLength(1);
        expect(stats.recentRuns()[0].outcome).toBe('Defeat');
    });

    it('counts HP actually lost, excluding Block, overkill and overhealing, once per fight', () => {
        const stats = start();
        combat.player.addBlock(5);
        combat.player.takeDamage(9);
        combat.player.heal(99);
        combat.enemy.addBlock(12);
        combat.enemy.takeDamage(200);
        stats.finish(run, combat);
        stats.finish(run, combat);
        expect(run.battles).toHaveLength(1);
        expect(run.battles[0]).toMatchObject({
            act: 1, node: 1, version: APP_VERSION, rounds: 1, entry: 70, exit: 70,
            dealt: 100, taken: 4, healed: 4, low: 66, blocked: 5, healing: { Other: 4 }, skills: []
        });
    });

    it('records a revive, a second lethal hit and the last round of a lost fight', () => {
        run.addRelic('phoenix_feather');
        const stats = start();
        combat.player.takeDamage(500);
        combat.startPlayerTurn();
        combat.player.takeDamage(500);
        stats.finish(run, combat);
        expect(run.battles[0]).toMatchObject({ rounds: 2, entry: 70, taken: 105, healed: 35, exit: 0, low: 0 });
        expect(run.battles[0].healing).toEqual({ 'Phoenix Feather': 35 });
        expect(run.battles[0].build.relics).toContain('phoenix_feather');
    });

    it('preserves actual healing, Block and entry gear through save and export with legacy rows', () => {
        run.startNewRun('plague_doctor');
        run.player.currentHP = 40;
        run.unlockMastery('sword_uncommon_sharpening_stone');
        run.masteryRanks.set('sword_uncommon_sharpening_stone', 2);
        const stats = start();
        combat.player.addBlock(9);
        combat.player.takeDamage(4);
        combat.player.takeDamage(7, null, { isPiercing: true });
        combat.player.mana = 3;
        combat.enemy.statusManager.applyStack('TOXIN', 5);
        combat.skillSystem.execute('EXTRACTION');
        stats.finish(run, combat);
        run.addRelic('vampire_ring');
        expect(saveRun(run)).toBe(true);
        expect(restoreRun(run, readRun())).toBe(true);
        const [row] = run.battles;
        expect(row).toMatchObject({ entry: 40, low: 33, exit: 40, blocked: 4, healing: { Extraction: 7 } });
        const report = battleReport([row, row]);
        expect(report).toContain('Extraction +7');
        expect(report).toContain('Sharpening Stone R2');
        expect(report.match(/Build at entry/g)).toHaveLength(1);
        expect(report).not.toContain('Vampire Ring');
        const legacy = { ...row, low: undefined, blocked: -1, healing: false, build: { masteries: [null] } };
        expect(battleReport(validBattles([legacy]))).toContain('40 → — → 40');
    });

    it('counts resolved techniques only, distinguishing partial reductions and full counters', () => {
        const stats = start();
        combat.executeEnemyIntent();
        combat.generateEnemyIntent();
        combat.enemy.currentIntent.matched = 3;
        combat.getTechnique();
        combat.executeEnemyIntent();
        combat.enemy.forcedIntents.push(combat.enemy.moveset[1]);
        combat.generateEnemyIntent();
        combat.enemy.currentIntent.matched = 6;
        combat.executeEnemyIntent();
        combat.generateEnemyIntent();
        stats.finish(run, combat);
        expect(run.battles[0].skills).toEqual([{ name: 'Inferno', counters: 1, attempts: 2 }]);
        expect(totals(run.battles)).toMatchObject({ counters: 1, attempts: 2, taken: 45 });
    });

    it('restores only checkpointed battles and archives a finished run independently of Continue', () => {
        const stats = start();
        stats.finish(run, combat);
        run.startNextAct();
        expect(saveRun(run)).toBe(true);
        run.startNewRun('warrior');
        expect(run.battles).toEqual([]);
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.battles).toHaveLength(1);
        clearRun(run, 'Victory');
        run.resetRun();
        expect(readRun()).toBeNull();
        expect(recentRuns()[0]).toMatchObject({ outcome: 'Victory', hero: 'huntress' });
        expect(recentRuns()[0].battles).toHaveLength(1);
    });

    it('accepts saves without metrics and ignores corrupt optional history', () => {
        saveRun(run);
        const old = readRun();
        delete old.battles;
        expect(restoreRun(run, old)).toBe(true);
        expect(run.battles).toEqual([]);
        store.set('rogue-match.combat-history', '{broken');
        expect(recentRuns()).toEqual([]);
        expect(restoreRun(run, { ...old, battles: [null, { enemyId: 'rat' }] })).toBe(true);
        expect(run.battles).toEqual([]);
    });

    it('keeps only the five latest completed runs, including event deaths', () => {
        for (let i = 0; i < 6; i++) {
            run.resetRun();
            run.selectedHeroId = i ? 'warrior' : 'huntress';
            clearRun(run, 'Event defeat');
        }
        expect(recentRuns()).toHaveLength(5);
        expect(recentRuns().every(row => row.hero === 'warrior' && row.outcome === 'Event defeat')).toBe(true);
    });
});
