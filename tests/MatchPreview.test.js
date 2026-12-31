import { CombatManager } from '../src/combat/CombatManager.js';
import { RelicSystem } from '../src/combat/RelicSystem.js';
import { previewPath, previewSwap } from '../src/combat/MatchPreview.js';
import { rage } from '../src/combat/Berserker.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';
import { runManager as run } from '../src/core/RunManager.js';
import { logManager } from '../src/core/LogManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';
import { BattleStats } from '../src/core/RunStats.js';

describe('First wave preview', () => {
    let grid;
    let combat;
    let relics;
    const a = { r: 0, c: 1 };
    const b = { r: 1, c: 1 };
    const preview = () => previewSwap(combat, grid, a, b);
    function start(type, relic, size = 3, hero = 'huntress', specialization, shapeRun = true) {
        run.startNewRun(hero, specialization, { shapeRun });
        if (relic) run.addRelic(relic);
        grid = new GridData(3, size);
        const middle = type === 'MANA' ? 'POTION' : 'MANA';
        const rows = [
            [type, middle, type, type, type],
            ['SHIELD', type, 'COIN', 'BOW', 'POTION'],
            ['BOW', 'POTION', 'SWORD', 'COIN', 'MANA']
        ];
        grid.grid = rows.map((row, r) => row.slice(0, size).map((gem, c) => new GridItem(gem, r + '-' + c)));
        combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'crystal_burrower' });
        relics = new RelicSystem(combat);
        combat.init();
        return combat;
    }

    afterEach(() => {
        vi.restoreAllMocks();
        grid.destroy();
        combat.destroy();
        relics.destroy();
        run.resetRun();
    });

    it('projects both landing cells of a plain triple without moving the live gems', () => {
        start('SWORD');
        const before = grid.grid.flat().map(tile => tile.id);
        const result = preview();
        expect(result.projectedSwap).toEqual([{ ...a, id: '1-1' }, { ...b, id: '0-1' }]);
        expect(result.matches.map(tile => tile.id)).toEqual(['0-0', '1-1', '0-2']);
        expect(grid.grid.flat().map(tile => tile.id)).toEqual(before);
    });

    it('rotates a moved Sword, pays the Buckler once and leaves previews side-effect free', async () => {
        start('SWORD', 'twisted_compass', 3, 'huntress', undefined, false);
        run.addRelic('blast_buckler');
        grid.grid[1][1].special = true;
        grid.grid[0][1].type = 'SHIELD';
        grid.grid[2][1].type = 'SHIELD';
        combat.battleStats = new BattleStats(combat, run);
        const result = preview();
        expect(result.special.triggers[0].axis).toBe('column');
        expect(result.special.blasts.map(t => t.id)).toEqual(['0-1', '2-1']);
        expect(result.player.block).toBe(6);
        expect(combat.turnState.bucklerUsed).toBeUndefined();
        expect(combat.battleStats.relicUses).toEqual({});
        grid.isFastForward = true;
        vi.spyOn(grid, 'refill').mockImplementation(() => {
            const rows = [['MANA', 'BOW', 'SWORD'], ['SHIELD', 'MANA', 'COIN'], ['BOW', 'POTION', 'SWORD']];
            grid.grid = rows.map((row, r) => row.map((type, c) => new GridItem(type, r + '-' + c)));
        });
        vi.spyOn(grid, 'hasPossibleMoves').mockReturnValue(true);
        await grid.swapItems(0, 1, 1, 1);
        expect(combat.player.block).toBe(6);
        expect(combat.battleStats.relicUses.blast_buckler.swap).toBe(1);
        combat.resolveSpecials(result.special, true);
        expect(combat.player.block).toBe(8);
        combat.startPlayerTurn();
        combat.resolveSpecials(result.special, false);
        expect(combat.player.block).toBe(2);
        combat.resolveSpecials(result.special, true);
        expect(combat.player.block).toBe(8);
    });

    it('charges only paid setups on the final move, including after a free same-type swap', async () => {
        start('SWORD', 'phantom_gloves', 3, 'huntress', undefined, false);
        run.addRelic('crimson_hourglass');
        combat.currentMoves = 1;
        grid.grid[0][0].special = true;
        grid.grid[0][1].type = 'SWORD';
        grid.grid[0][2].type = 'POTION';
        const left = { r: 0, c: 0 };
        grid.grid[0][0].isLocked = true;
        expect(previewSwap(combat, grid, left, a)).toBeNull();
        expect(await grid.swapItems(0, 0, 0, 1)).toBe(false);
        grid.grid[0][0].isLocked = false;
        expect(previewSwap(combat, grid, left, a)).toMatchObject({ cost: 0, bleed: false });
        expect(grid.freeSetupUsed).toBeFalsy();
        vi.spyOn(grid, 'hasPossibleMoves').mockReturnValue(true);
        vi.useFakeTimers();
        try {
            const free = grid.swapItems(0, 0, 0, 1);
            expect(grid.pendingResolution).toBeTruthy();
            await vi.advanceTimersByTimeAsync(310);
            await free;
            expect(grid.grid[0][1].special).toBe(true);
            expect(combat.currentMoves).toBe(1);
            expect(combat.player.statusManager.getStack('BLEED')).toBe(0);
            expect(previewSwap(combat, grid, a, left)).toMatchObject({ cost: 1, bleed: true });
            const paid = grid.swapItems(0, 1, 0, 0);
            await vi.advanceTimersByTimeAsync(310);
            await paid;
            expect(combat.currentMoves).toBe(0);
            expect(combat.player.statusManager.getStack('BLEED')).toBe(6);
            expect(grid.pendingResolution).toBeNull();
        } finally {
            vi.useRealTimers();
        }
    });

    it('rejects a free setup at zero moves and counts only confirmed last-move Bleed', async () => {
        start('SWORD', 'crimson_hourglass', 3, 'huntress', undefined, false);
        combat.battleStats = new BattleStats(combat, run);
        const left = { r: 0, c: 0 };
        combat.currentMoves = 1;
        const status = combat.player.statusManager;
        status.applyStack('BLEED', 98);
        expect(await grid.swapItems(0, 0, 0, 1)).toBe(false);
        expect(combat.battleStats.relicUses).toEqual({});
        run.addRelic('phantom_gloves');
        grid.grid[0][0].special = true;
        combat.currentMoves = 0;
        expect(await grid.swapItems(0, 0, 0, 1)).toBe(false);
        expect(grid.freeSetupUsed).toBe(false);
        combat.currentMoves = 1;
        grid.freeSetupUsed = true;
        expect(previewSwap(combat, grid, left, a).bleedGain).toBe(1);
        status.applyStack('BLEED', 1);
        expect(previewSwap(combat, grid, left, a).bleedGain).toBe(0);
        status.removeStack('BLEED', 1);
        vi.spyOn(grid, 'finishSetup').mockResolvedValue();
        expect(await grid.swapItems(0, 0, 0, 1)).toBe(true);
        expect(status.getStack('BLEED')).toBe(99);
        expect(combat.battleStats.relicUses.crimson_hourglass.swap).toBe(1);
    });

    it('predicts a post-swap blast, excludes collateral from matches and leaves live state alone', () => {
        const { player, enemy } = start('BOW', 'golden_armor');
        enemy.currentIntent = { technique: 'PICKPOCKET', value: 7, steal: 5, counters: ['COIN'] };
        grid.grid[1][1].special = true;
        const before = grid.getGridSnapshot();
        const rng = vi.spyOn(Math, 'random');
        const result = preview();
        expect(rng).not.toHaveBeenCalled();
        expect(result).toMatchObject({
            groups: [{ type: 'BOW', count: 3 }],
            player: { block: 1, mana: 1, gold: 1 },
            sources: ['Explosive Arrow'], technique: null,
            special: { triggers: [{ r: 0, c: 1, type: 'BOW' }] }
        });
        expect(result.special.blasts.map(t => t.id)).toEqual(['1-0', '0-1', '1-2']);
        expect(grid.getGridSnapshot()).toEqual(before);
        const gold = player.gold;
        combat.handleMatches({ matches: result.matches, special: result.special, directSwap: true });
        expect(player.gold).toBe(gold + 1);
        expect(player.block).toBe(1);
        expect(player.mana).toBe(1);
        expect(enemy.currentIntent.broken).toBeFalsy();
    });

    it('previews infection overdose for any hero and does not roll random survivor targets', () => {
        const { enemy } = start('SHIELD', null, 3, 'warrior');
        grid.grid[1][1].special = true;
        grid.grid[0][0].infected = true;
        enemy.statusManager.applyStack('TOXIN', 10);
        const rng = vi.spyOn(Math, 'random');
        expect(preview()).toMatchObject({
            enemy: { currentHP: -25, TOXIN: -10 }, randomConversion: true, sources: ['Magnetic Shield']
        });
        expect(rng).not.toHaveBeenCalled();
        expect(enemy.statusManager.getStack('TOXIN')).toBe(10);
    });

    it('includes the full blast in the victory report when the matched bows already kill', () => {
        const { player, enemy } = start('BOW');
        combat.battleStats = new BattleStats(combat, run);
        enemy.currentHP = 1;
        player.currentHP -= 5;
        const hp = player.currentHP;
        grid.grid[1][1].special = true;
        grid.grid[1][0].type = 'POTION';
        const result = preview();
        const finish = vi.fn(() => ({
            hp: player.currentHP, gold: player.gold, board: structuredClone(combat.battleStats.board)
        }));
        EventBus.on(EVENTS.VICTORY, finish);
        try {
            combat.handleMatches({ matches: result.matches, special: result.special, directSwap: true });
            expect(finish).toHaveBeenCalledOnce();
            expect(finish.mock.results[0].value).toMatchObject({
                hp: hp + 1, gold: run.player.gold, board: { specials: 1, blasted: 3 }
            });
            expect(run.player.currentHP).toBe(hp + 1);
        } finally {
            EventBus.off(EVENTS.VICTORY, finish);
        }
    });

    it('waits for the last Coin cascade before applying Greed Pact on a plain attack turn', async () => {
        const { player, enemy } = start('COIN', 'greed_pact');
        const hp = player.currentHP;
        run.enchanted.COIN = 2;
        enemy.currentIntent = { type: 'ATTACK', value: 5 };
        const { promise, resolve } = Promise.withResolvers();
        grid.pendingResolution = promise;
        combat.endTurn();
        expect(combat.turn).toBe('PLAYER');
        combat.handleMatches({ matches: preview().matches, swapWave: 2 });
        grid.pendingResolution = null;
        resolve();
        await promise;
        expect(player.currentHP).toBe(hp);
        expect(combat.turn).toBe('ENEMY');
    });

    it.each(['CURSED_SEED', 'ACID_POOL'])('clears a blasted %s target without direct-match recoil', technique => {
        const { enemy } = start('BOW');
        grid.grid[1][1].special = true;
        enemy.currentIntent = { technique, seedId: '1-2', value: 8, recoil: 10, thorns: 2 };
        expect(combat.getTechnique().value).toBe(8);
        const result = preview();
        expect(result.technique).toContain(technique === 'ACID_POOL' ? 'Acid cleared' : 'Seed lost');
        grid.grid[1][2].type = 'EMPTY';
        combat.handleMatches({ matches: result.matches, special: result.special });
        expect(combat.getTechnique().value).toBe(0);
        expect(enemy.currentIntent.broken).toBeFalsy();
        if (technique === 'CURSED_SEED') expect(combat.getTechnique().recoil).toBe(0);
    });

    it('previews Rage from Thorns without changing live HP or buffing Swords', () => {
        const { player, enemy } = start('SWORD', null, 3, 'warrior', 'berserker');
        const fullHit = preview().enemy.currentHP;
        player.takeDamage(8, enemy);
        enemy.statusManager.applyStack('THORNS', 2);
        expect(preview()).toMatchObject({
            player: { currentHP: -2 }, enemy: { currentHP: fullHit }, rageChange: { from: 8, to: 10 }
        });
        expect(rage(player)).toBe(8);
        expect(player.currentHP).toBe(72);
    });

    it('counts only remaining HP on a fatal hit followed by a Phoenix revive, including preview', () => {
        const { player, enemy } = start('SWORD', 'phoenix_feather', 3, 'warrior', 'berserker');
        player.currentHP = 3;
        enemy.statusManager.applyStack('THORNS', 10);
        expect(preview()).toMatchObject({ player: { currentHP: 37 }, rageChange: { from: 0, to: 3 } });
        expect(rage(player)).toBe(0);
        expect(run.hasRelic('phoenix_feather')).toBe(true);
        player.takeDamage(10, enemy);
        expect(player.currentHP).toBe(40);
        expect(player.hpLost).toBe(3);
        expect(rage(player)).toBe(3);
        expect(run.hasRelic('phoenix_feather')).toBe(false);
    });

    it('discounts only full Rage steps, independent of max HP and healing', () => {
        const { player, skillSystem } = start('POTION', null, 3, 'warrior', 'berserker');
        player.maxHP = 120;
        for (const [loss, cost] of [[0, 6], [4, 6], [1, 5], [5, 4], [5, 3], [5, 2], [10, 2]]) {
            player.takeDamage(loss);
            expect(skillSystem.calculateCost('BLOOD_LEAP')).toBe(cost);
        }
        expect(preview().rageChange).toBeUndefined();
        player.heal(20);
        expect(rage(player)).toBe(20);
        expect(skillSystem.calculateCost('BLOOD_LEAP')).toBe(2);
    });

    it('previews paid attacks with Thorns, including the next price and lethal cost guard', () => {
        const { player, enemy, skillSystem } = start('SWORD', null, 3, 'warrior', 'berserker');
        expect(run.getAvailableRelicIds()).not.toContain('enduring_guard');
        player.addBlock(3);
        player.takeDamage(3, enemy);
        expect(rage(player)).toBe(0);
        expect(skillSystem.execute('ENRAGE')).toBe(false);
        grid.grid[1][0].type = 'BLOODSTONE';
        const tiles = [[0, 0], [0, 1], [1, 1]].map(([r, c]) => {
            grid.grid[r][c].type = 'SWORD';
            return { r, c, id: grid.grid[r][c].id };
        });
        expect(skillSystem.execute('ENRAGE')).toBe(true);
        const target = { start: grid.bloodstone(), tiles };
        const path = () => previewPath(combat, grid, target);
        enemy.statusManager.applyStack('THORNS', 2);
        expect(path()).toMatchObject({
            player: { currentHP: -4 }, rageChange: { from: 0, to: 4 }, enemy: { currentHP: -9 }
        });
        expect(player.mana).toBe(0);
        expect(player.currentHP).toBe(80);
        expect(player.enrageDepth).toBe(0);
        player.enrageDepth = 1;
        expect(path().player.currentHP).toBe(-6);
        player.currentHP = 4;
        expect(path()).toBeNull();
    });

    it('predicts a real swap with a ranked mastery, mitigation and thorns without firing live effects', async () => {
        const { player, enemy } = start('SWORD', 'serrated_fang');
        const mastery = 'sword_uncommon_sharpening_stone';
        run.unlockMastery(mastery);
        run.masteryRanks.set(mastery, 2);
        enemy.block = 3;
        enemy.statusManager.applyStack('THORNS', 2);
        enemy.statusManager.applyStack('VULNERABLE', 1);
        const emit = vi.spyOn(EventBus, 'emit');
        const log = vi.spyOn(logManager, 'log');
        const board = JSON.stringify(grid.grid);
        const hp = enemy.currentHP;
        const result = preview();
        expect(result).toMatchObject({
            enemy: { currentHP: -7, block: -3, BLEED: 1 }, player: { currentHP: -2 },
            sources: ['Sharpening Stone', 'Serrated Fang']
        });
        expect(preview()).toEqual(result);
        expect(window.combat).toBe(combat);
        expect(JSON.stringify(grid.grid)).toBe(board);
        expect(enemy.currentHP).toBe(hp);
        expect(enemy.block).toBe(3);
        expect(player.currentHP).toBe(70);
        expect(combat.currentMoves).toBe(3);
        expect(combat.turnState.serratedFang).toBeUndefined();
        expect(emit).not.toHaveBeenCalled();
        expect(log).not.toHaveBeenCalled();
        grid.isFastForward = true;
        vi.spyOn(grid, 'refill').mockImplementationOnce(() => {
            grid.grid[0] = ['MANA', 'BOW', 'MANA'].map((type, c) => new GridItem(type, 'new' + c));
        });
        await grid.swapItems(0, 1, 1, 1);
        expect(enemy.currentHP - hp).toBe(result.enemy.currentHP);
        expect(player.currentHP - 70).toBe(result.player.currentHP);
        expect(enemy.statusManager.getStack('BLEED')).toBe(1);
    });

    it('compares prices even on the last move without spending arrows, Mana or randomness', () => {
        start('MANA');
        combat.currentMoves = 1;
        combat.player.mana = 0;
        const random = vi.spyOn(Math, 'random');
        expect(preview().budget).toEqual([{ id: 'LONGSHOT', cost: 2 }]);
        combat.useDiscount = false;
        expect(preview().budget).toEqual([]);
        combat.player.mana = 3;
        expect(preview().budget).toEqual([{ id: 'LONGSHOT', cost: 5 }]);
        combat.useDiscount = true;
        expect(preview().budget).toEqual([{ id: 'DOUBLE_DRAW', cost: 4 }]);
        expect(combat.arrows).toBe(1);
        expect(combat.player.mana).toBe(3);
        expect(random).not.toHaveBeenCalled();
    });

    it('uses Focus for Reforge and omits newly funded prices after a lethal wave', () => {
        const { player, enemy } = start('MANA', null, 3, 'warrior');
        player.statusManager.applyStack('FOCUS', 1);
        expect(preview().budget).toEqual([{ id: 'REFORGE', cost: 3 }]);
        grid.grid[0][1].type = 'SWORD';
        grid.grid[1][0].type = 'SWORD';
        grid.grid[1][2].type = 'SWORD';
        enemy.currentHP = 1;
        const lethal = preview();
        expect(lethal.enemy.currentHP).toBe(-1);
        expect(lethal.budget).toEqual([]);
        expect(player.statusManager.getStack('FOCUS')).toBe(1);
    });

    it('reports the full cap and counts a pre-capped Arcane Elixir once', () => {
        const { player } = start('MANA', null, 3, 'plague_doctor', 'alchemist');
        player.mana = 15;
        expect(preview()).toMatchObject({ manaStored: 0, manaAfter: 15, excessMana: 3 });
        player.mana = 11;
        combat.brew = 1;
        expect(preview()).toMatchObject({ manaStored: 4, manaAfter: 15, excessMana: 2 });
        expect(player.mana).toBe(11);
        expect(combat.brew).toBe(1);
    });

    it('accounts for mana cap, excess damage and the actual opening mana', () => {
        const { player } = start('MANA', 'arcane_overflow');
        player.mana = 14;
        run.unlockMastery('mana_uncommon_flow');
        expect(preview()).toMatchObject({ player: { mana: 1 }, enemy: { currentHP: -6 } });
        expect(preview()).toMatchObject({ manaStored: 1, manaAfter: 15, excessMana: 3 });
        expect(player.mana).toBe(14);
    });

    it('previews the Blade without spending its first Coin trigger', () => {
        start('COIN', 'merchants_blade');
        run.unlockMastery('coin_uncommon_pockets');
        expect(preview()).toMatchObject({
            player: { gold: 4 }, enemy: { currentHP: -4 }, sources: ['Deep Pockets', "Merchant's Blade"]
        });
        expect(combat.turnState.bladeUsed).toBeUndefined();
    });

    it('uses the real lucky type without rerolling and respects the move cap without a Bow refund', () => {
        start('BOW', 'gamblers_die', 4);
        run.addRelic('spellstring');
        combat.turnState.castSkill = true;
        expect(combat.turnState.luckyGem).toBe('BOW');
        const random = vi.spyOn(Math, 'random');
        const result = preview();
        expect(result).toMatchObject({
            moves: 1, enemy: { currentHP: -9 }, sources: ['Spellstring', "Gambler's Die"]
        });
        expect(preview()).toEqual(result);
        expect(random).not.toHaveBeenCalled();
        expect(combat.turnState.dieUsed).toBeUndefined();
        expect(combat.turnState.spellstringUsed).toBeUndefined();
        combat.bonusMoves = 1;
        expect(preview().moves).toBe(1);
        combat.bonusMoves = 2;
        expect(preview().moves).toBe(0);
        expect(preview().sources).toEqual(['Spellstring']);
    });

    it('refunds the lucky type once and picks another reachable type next turn when possible', () => {
        start('COIN', 'gamblers_die');
        expect(combat.turnState.luckyGem).toBe('COIN');
        const coins = grid.matchesAfterSwap(0, 1, 1, 1);
        combat.handleMatches({ matches: coins });
        expect(combat.bonusMoves).toBe(1);
        expect(preview().moves).toBe(0);
        combat.handleMatches({ matches: coins });
        expect(combat.bonusMoves).toBe(1);
        vi.spyOn(grid, 'getMatchableIds').mockReturnValue(['0-0', '0-1']);
        combat.startPlayerTurn();
        expect(combat.turnState.luckyGem).toBe('MANA');
        expect(combat.bonusMoves).toBe(0);
        expect(combat.turnState.dieUsed).toBeUndefined();
    });

    it('never rolls a crit or consumes a status when hovering', () => {
        const { player } = start('SWORD');
        player.statusManager.applyStack('CRITICAL', 1);
        const random = vi.spyOn(Math, 'random');
        expect(preview()).toMatchObject({ possibleCrit: true, enemy: { currentHP: -6 } });
        expect(random).not.toHaveBeenCalled();
        expect(player.statusManager.getStack('CRITICAL')).toBe(1);
    });

    it('respects per-turn charges and does not apply random board conversions', () => {
        start('COIN', 'golden_armor', 4, 'huntress', undefined, false);
        run.unlockMastery('coin_rare_midas_touch');
        const convert = vi.spyOn(grid, 'transmuteRandomGems');
        expect(preview()).toMatchObject({ randomConversion: true, player: { block: 6, gold: 4 } });
        combat.turnState.goldenArmor = true;
        expect(preview().player).toEqual({ gold: 4 });
        expect(convert).not.toHaveBeenCalled();
    });

    it('includes the second group, the correct seed and the bonus move cap', () => {
        const { enemy } = start('BOW', 'gamblers_die', 4);
        combat.turnState.luckyGem = 'MANA';
        grid.grid[1][0].type = grid.grid[1][2].type = 'MANA';
        enemy.currentIntent = { technique: 'CURSED_SEED', seedId: '1-1', recoil: 8, value: 12, thorns: 2 };
        const result = preview();
        expect(result.groups).toEqual([{ type: 'BOW', count: 4 }, { type: 'MANA', count: 3 }]);
        expect(result.technique).toContain('Shattered');
        expect(enemy.currentIntent.broken).toBeUndefined();
        expect(result.moves).toBe(1);
        combat.bonusMoves = 99;
        expect(preview().moves).toBe(0);
    });

    it.each([11, 23])('stops blast damage after fatal Thorns on Overdose at %i Toxin', stacks => {
        const { player, enemy } = start('POTION', null, 3, 'plague_doctor');
        player.currentHP = 1;
        enemy.currentHP = 27;
        enemy.statusManager.applyStack('TOXIN', stacks);
        enemy.statusManager.applyStack('THORNS', 1);
        combat.resolveSpecials({
            triggers: [{ shape: 'row' }], blasts: [{ type: 'POTION' }, { type: 'SWORD' }], toxin: 0
        });
        expect(player.isDead).toBe(true);
        expect(enemy.currentHP).toBe(2);
        expect(enemy.statusManager.getStack('TOXIN')).toBe(stacks - 11);
    });

    it('handles a Plague Doctor overdose and excludes invalid swaps', () => {
        const { enemy } = start('POTION', null, 3, 'plague_doctor');
        enemy.statusManager.applyStack('TOXIN', 10);
        expect(preview().enemy).toEqual({ currentHP: -25, TOXIN: -9 });
        expect(enemy.statusManager.getStack('TOXIN')).toBe(10);
        grid.grid[0][1].isLocked = true;
        expect(preview()).toBeNull();
        expect(previewSwap(combat, grid, a, { r: 2, c: 1 })).toBeNull();
    });
});
