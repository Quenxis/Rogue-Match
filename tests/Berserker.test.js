import { CombatManager } from '../src/combat/CombatManager.js';
import { RelicSystem } from '../src/combat/RelicSystem.js';
import { previewPath, stepMatches } from '../src/combat/MatchPreview.js';
import { BattleStats } from '../src/core/RunStats.js';
import { canChain, destinations, pathCost, planPath, rage } from '../src/combat/Berserker.js';
import { runManager as run } from '../src/core/RunManager.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';
import { planSpecials, transformSurvivors } from '../src/logic/SpecialGems.js';

describe('Berserker', () => {
    let combat, grid, skills, player, relics;
    const target = (r, c) => ({ r, c, id: grid.getItemAt(r, c).id });
    const leap = tile => skills.execute('BLOOD_LEAP', tile);
    const enrage = path => skills.execute('ENRAGE', path);
    const route = (...points) => ({ start: grid.bloodstone(), tiles: points.map(pair => target(...pair)) });
    const first = () => route([2, 2], [2, 3], [3, 3]);
    const second = () => route([4, 3], [4, 4]);

    beforeEach(() => {
        run.startNewRun('warrior', 'berserker');
        grid = new GridData(5, 5);
        grid.grid = [
            ['SWORD', 'MANA', 'SWORD', 'POTION', 'COIN'],
            ['COIN', 'SWORD', 'POTION', 'SHIELD', 'MANA'],
            ['POTION', 'BLOODSTONE', 'SWORD', 'BOW', 'SHIELD'],
            ['MANA', 'COIN', 'SHIELD', 'SWORD', 'POTION'],
            ['SHIELD', 'POTION', 'COIN', 'BOW', 'SWORD']
        ].map((row, r) => row.map((type, c) => new GridItem(type, r + '-' + c)));
        grid.setFastForward(true);
        vi.spyOn(grid, 'finishSetup').mockResolvedValue();
        vi.spyOn(grid, 'hasPossibleMoves').mockReturnValue(true);
        vi.spyOn(grid, 'refill').mockImplementation(() => {
            const types = ['MANA', 'COIN', 'POTION', 'SHIELD'];
            grid.grid.forEach((row, r) => row.forEach((item, c) => {
                if (!item.isEmpty()) return;
                const gem = types.find(type => !grid.wouldCauseMatch(r, c, type, row));
                row[c] = grid.drawnGem(gem, 'new-' + r + '-' + c);
            }));
        });
        combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'dragon' });
        relics = new RelicSystem(combat);
        combat.init();
        skills = combat.skillSystem;
        player = combat.player;
        player.mana = 6;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        relics.destroy();
        grid.destroy();
        combat.destroy();
        run.resetRun();
    });

    it('arms and cancels without cost or automatic board changes', () => {
        const before = grid.getGridSnapshot();
        const moves = combat.currentMoves;
        expect(enrage()).toBe(true);
        expect(player.enraged).toBe(false);
        expect(enrage()).toBe(true);
        expect(skills.targetSkill).toBeNull();
        expect(grid.getGridSnapshot()).toEqual(before);
        expect(player.currentHP).toBe(80);
        expect(combat.currentMoves).toBe(moves);
        expect(combat.turnState.usedEnrage).toBeFalsy();
        expect(enrage(first())).toBe(false);
    });

    it('scores mixed attacks once per type and chains at zero moves without spending Focus', async () => {
        combat.currentMoves = 1;
        player.mana = 0;
        player.statusManager.applyStack('FOCUS', 1);
        combat.enemy.block = 4;
        const hp = combat.enemy.currentHP;
        enrage();
        expect(previewPath(combat, grid, first())).toMatchObject({
            enemy: { currentHP: -3, block: -4 }, player: { currentHP: -2 }
        });
        expect(enrage(first())).toBe(true);
        expect(combat.enemy.currentHP).toBe(hp - 3);
        expect(combat.currentMoves).toBe(0);
        expect(combat.canInteract()).toBe(false);
        expect(enrage()).toBe(false);
        await grid.pendingResolution;
        expect(grid.bloodstone()).toMatchObject({ r: 3, c: 3 });
        expect(player.enrageDepth).toBe(1);
        expect(combat.canUseAnySkill()).toBe(true);
        expect(enrage(second())).toBe(true);
        expect(combat.enemy.currentHP).toBe(hp - 9);
        await grid.pendingResolution;
        expect(combat.currentMoves).toBe(0);
        expect(player).toMatchObject({ enraged: false, mana: 0, currentHP: 74 });
        expect(player.statusManager.getStack('FOCUS')).toBe(1);
        expect(grid.bloodstone()).toMatchObject({ r: 4, c: 4 });
        expect(skills.targetSkill).toBeNull();
        expect(rage(player)).toBe(6);
    });

    it('chains four attacks on the last move as swords and bows fall past the stone', async () => {
        combat.currentMoves = 1;
        player.currentHP = 62;
        for (let r = 0; r < 4; r++) grid.grid[r][4].type = r % 2 ? 'BOW' : 'SWORD';
        enrage();
        for (const [path, hp] of [
            [first, 60], [second, 56], [() => route([3, 4], [2, 4]), 48], [() => route([3, 4], [4, 4]), 32]
        ]) {
            expect(enrage(path())).toBe(true);
            await grid.pendingResolution;
            expect(player.currentHP).toBe(hp);
            expect(combat.currentMoves).toBe(0);
        }
        expect(player.enraged).toBe(false);
        expect(skills.targetSkill).toBeNull();
    });

    it('lets the player exit, preserves existing Block and prevents a second start this turn', async () => {
        player.addBlock(5);
        enrage();
        enrage(first());
        combat.grantBonusMove('Cascade');
        await grid.pendingResolution;
        expect(player.enraged).toBe(true);
        expect(skills.step()).toBe(false);
        expect(leap()).toBe(false);
        expect(await grid.swapItems(0, 1, 1, 1)).toBe(false);
        player.heal(2);
        player.addBlock(7);
        expect(player).toMatchObject({ currentHP: 78, block: 5 });
        expect(enrage()).toBe(true);
        expect(enrage()).toBe(false);
        expect(combat.currentMoves).toBe(3);
        player.heal(2);
        player.addBlock(2);
        expect(player).toMatchObject({ currentHP: 80, block: 7 });
        expect(combat.turnState.usedEnrage).toBe(true);
        combat.startPlayerTurn();
        expect(combat.turnState.usedEnrage).toBeFalsy();
    });

    it('prevents lethal fees and needs a move only for entry', async () => {
        combat.currentMoves = 0;
        expect(enrage()).toBe(false);
        combat.currentMoves = 1;
        player.currentHP = 2;
        expect(enrage()).toBe(false);
        expect(skills.step()).toBe(false);
        player.currentHP = 6;
        enrage();
        enrage(first());
        await grid.pendingResolution;
        expect(player.currentHP).toBe(4);
        expect(player.enraged).toBe(false);
        expect(enrage(second())).toBe(false);
    });

    it('requires a connected non-repeating path of 3–5 attacks, with live IDs', () => {
        enrage();
        const bad = first();
        bad.tiles[1].id = 'stale';
        expect(enrage(bad)).toBe(false);
        expect(enrage(route([2, 2], [2, 3]))).toBe(false);
        expect(enrage(route([2, 2], [2, 3], [2, 2]))).toBe(false);
        expect(enrage(route([2, 2], [3, 3], [4, 3]))).toBe(false);
        expect(enrage(route([2, 2], [1, 2], [0, 2]))).toBe(false);
        expect(enrage(route([2, 2], [2, 3], [3, 3], [4, 3], [4, 4], [3, 4]))).toBe(false);
        expect(planPath(combat, route([2, 2], [2, 3], [3, 3], [4, 3], [4, 4])).tiles).toHaveLength(5);
        grid.grid[2][3].isLocked = true;
        expect(enrage(first())).toBe(false);
        expect(canChain(combat)).toBe(false);
        expect(player.currentHP).toBe(80);
        expect(combat.currentMoves).toBe(3);
    });

    it('doubles the cost and adds 50 points per path without a fixed depth cap', () => {
        for (const [hp, percent] of [[2, 150], [4, 200], [8, 250], [16, 300], [32, 350], [64, 400]]) {
            expect(pathCost(player)).toMatchObject({ hp, percent, moves: player.enraged ? 0 : 1 });
            player.enrageDepth++;
        }
    });

    it('moves twice for HP with no swap, reaction, Focus or Mana cost and cancels for free', async () => {
        player.addBlock(8);
        player.statusManager.applyStack('FOCUS', 1);
        expect(await grid.swapItems(2, 1, 2, 2)).toBe(false);
        skills.step();
        expect(skills.step(target(3, 2))).toBe(false);
        skills.step();
        expect(skills.targetSkill).toBeNull();
        expect(player.currentHP).toBe(80);
        for (const point of [[2, 0], [2, 1]]) {
            expect(skills.step()).toBe(true);
            expect(skills.step(target(...point))).toBe(true);
            expect(skills.step()).toBe(false);
            await grid.pendingResolution;
        }
        expect(skills.step()).toBe(false);
        expect(player).toMatchObject({ currentHP: 76, block: 8, mana: 6 });
        expect(player.statusManager.getStack('FOCUS')).toBe(1);
        expect(combat.currentMoves).toBe(3);
        expect(rage(player)).toBe(4);
        expect(leap()).toBe(true);
        leap();
        expect(player.mana).toBe(6);
    });

    it.each(['step', 'leap'])('creates a beam at the gem displaced by a %s without spending a swap', async move => {
        grid.grid[2][0].type = 'SWORD';
        grid.grid[2][3].type = 'SWORD';
        const end = target(1, 1);
        vi.spyOn(grid, 'settleGrid').mockResolvedValue();
        const activate = move === 'step' ? tile => skills.step(tile) : leap;
        activate();
        expect(activate(end)).toBe(true);
        await grid.pendingResolution;
        expect(grid.getItemAt(2, 1)).toMatchObject({ type: 'SWORD', special: 'row' });
        expect(grid.bloodstone()).toMatchObject({ r: 1, c: 1 });
        expect(combat.currentMoves).toBe(3);
    });

    it('resolves a real match made by a step and leaves the stone above a falling gap', async () => {
        grid.grid[2][0].type = 'SWORD';
        const hp = combat.enemy.currentHP;
        const end = target(1, 1);
        expect(stepMatches(grid, grid.bloodstone(), end)).toHaveLength(3);
        skills.step();
        skills.step(end);
        await grid.pendingResolution;
        expect(player.currentHP).toBe(78);
        expect(combat.enemy.currentHP).toBe(hp - 6);
        expect(combat.currentMoves).toBe(3);
        expect(grid.bloodstone()).toMatchObject({ r: 1, c: 1 });
        expect(grid.getItemAt(2, 1).id).toBe('0-1');
        expect(grid.findMatches()).toHaveLength(0);
    });

    it('limits Leap to three orthogonal steps, discounts with Rage before Focus and spends both only on landing',
        async () => {
            player.takeDamage(10);
            player.statusManager.applyStack('FOCUS', 1);
            expect(skills.calculateCost('BLOOD_LEAP')).toBe(2);
            player.mana = 1;
            expect(leap()).toBe(false);
            player.mana = 2;
            expect(leap()).toBe(true);
            expect(leap(target(0, 3))).toBe(false);
            expect(leap({ ...target(0, 2), id: 'stale' })).toBe(false);
            expect(rage(player)).toBe(10);
            expect(leap(target(0, 2))).toBe(true);
            await grid.pendingResolution;
            expect(grid.bloodstone()).toMatchObject({ r: 0, c: 2 });
            expect(player).toMatchObject({ currentHP: 70, mana: 0 });
            expect(rage(player)).toBe(0);
            expect(player.statusManager.getStack('FOCUS')).toBe(0);
            expect(combat.currentMoves).toBe(3);
            player.mana = 15;
            expect(leap()).toBe(false);
        });

    it('keeps the anchor out of enemy effects, normal swaps, transmutation, reshuffles and blasts', async () => {
        const start = grid.bloodstone();
        const stone = grid.getItemAt(start.r, start.c);
        grid.grid[2][2].special = true;
        const effects = planSpecials(grid.grid, [target(2, 2)]);
        expect(effects.blasts.map(t => t.id)).not.toContain(stone.id);
        expect(effects.unlocks).toEqual([]);
        expect(grid.canExchange(2, 1, 2, 2)).toBe(false);
        expect(await grid.removeGem(start)).toBe(false);
        grid.grid[2][2].isLocked = true;
        expect(destinations(grid, true)).not.toContainEqual(target(2, 2));
        grid.grid[2][2].isLocked = false;
        await grid.reshuffle(true);
        expect(grid.bloodstone()).toEqual(start);
        transformSurvivors(grid.grid, [{ type: 'COIN', r: 0, c: 0 }], vi.fn(), true);
        await grid.transmuteRandomGems(30, 'MANA', { duringMatch: true });
        grid.lockRandomGems(10);
        grid.trashRandomGems(30);
        expect(grid.bloodstone()).toEqual(start);
        expect(stone).toMatchObject({ isLocked: false, isTrash: false, type: 'BLOODSTONE' });
    });

    it('keeps a single fixed stone after board regeneration and none on a regular board', () => {
        grid.initialize();
        expect(grid.bloodstone()).toMatchObject({ r: 2, c: 1 });
        expect(grid.grid.flat().filter(t => t.type === 'BLOODSTONE')).toHaveLength(1);
        expect(grid.gemPool).not.toContain('BLOODSTONE');
        grid.initialize(null);
        expect(grid.bloodstone()).toBeNull();
    });

    it('triggers an enchanted attack at the landing tile without blasting the stone', async () => {
        grid.grid[3][3].special = true;
        const hp = combat.enemy.currentHP;
        const predicted = previewPath(combat, grid, first());
        expect(predicted.special.triggers).toHaveLength(1);
        enrage();
        enrage(first());
        expect(combat.enemy.currentHP - hp).toBe(predicted.enemy.currentHP);
        await grid.pendingResolution;
        expect(grid.bloodstone()).toMatchObject({ r: 3, c: 3 });
        expect(grid.grid.flat().filter(t => t.type === 'BLOODSTONE')).toHaveLength(1);
    });

    it('charges Hourglass once on a final move, even if a bonus move is gained during the chain', async () => {
        run.addRelic('crimson_hourglass');
        combat.battleStats = new BattleStats(combat, run);
        combat.currentMoves = 1;
        enrage();
        expect(previewPath(combat, grid, first()).player.BLEED).toBe(6);
        expect(player.statusManager.getStack('BLEED')).toBe(0);
        enrage(first());
        combat.grantBonusMove('Cascade');
        await grid.pendingResolution;
        expect(player.statusManager.getStack('BLEED')).toBe(6);
        expect(combat.turnState.crimsonTriggered).toBe(true);
        expect(combat.battleStats.relicUses.crimson_hourglass.other).toBe(1);
        enrage(second());
        await grid.pendingResolution;
        expect(combat.currentMoves).toBe(1);
        expect(player.statusManager.getStack('BLEED')).toBe(6);
    });

    it('consumes the Hourglass trigger at the Bleed cap without reporting an extra use', async () => {
        run.addRelic('crimson_hourglass');
        combat.battleStats = new BattleStats(combat, run);
        player.statusManager.applyStack('BLEED', 99);
        combat.currentMoves = 1;
        enrage();
        enrage(first());
        await grid.pendingResolution;
        expect(combat.turnState.crimsonTriggered).toBe(true);
        expect(combat.battleStats.relicUses.crimson_hourglass).toBeUndefined();
    });

    it('rejects blocked relic rewards and Moon Block while the path is resolving', async () => {
        run.addRelic('healing_herb');
        run.addRelic('cracked_shield');
        run.addRelic('golden_armor');
        run.addRelic('vampire_ring');
        combat.battleStats = new BattleStats(combat, run);
        combat.opportunity = { status: 'active', kind: 'eclipse', sun: 'a', moon: '2-2' };
        enrage();
        enrage(first());
        await grid.pendingResolution;
        combat.resolveMatchGroup('SHIELD', 3);
        combat.resolveMatchGroup('POTION', 3);
        expect(combat.hasDefended).toBe(true);
        expect(combat.battleStats.relicUses.cracked_shield).toBeUndefined();
        expect(combat.battleStats.relicUses.healing_herb).toBeUndefined();
        combat.resolveMatchGroup('COIN', 4);
        relics.onMatchesFound({ matches: Array(4).fill({ type: 'COIN' }) });
        expect(combat.battleStats.relicUses.golden_armor).toBeUndefined();
        expect(combat.battleStats.relicUses.vampire_ring).toBeUndefined();
        expect(combat.opportunity.reward).toContain('No Block');
        expect(player.block).toBe(0);
        expect(player.currentHP).toBe(78);
    });

    it('does not boost ordinary matches while chaining or continue after scene destruction', async () => {
        enrage();
        enrage(first());
        const hp = combat.enemy.currentHP;
        combat.resolveMatchGroup('SWORD', 3);
        expect(combat.enemy.currentHP).toBe(hp - 6);
        const ended = vi.spyOn(skills, 'finishPath');
        grid.destroy();
        await grid.pendingResolution;
        expect(ended).not.toHaveBeenCalled();
    });
});
