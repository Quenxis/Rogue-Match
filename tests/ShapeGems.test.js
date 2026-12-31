import { runManager as run } from '../src/core/RunManager.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { previewExchange, previewSwap } from '../src/combat/MatchPreview.js';
import { exchangeReserve } from '../src/combat/Knight.js';
import { shapeCreations } from '../src/logic/ShapeGems.js';
import { planSpecials } from '../src/logic/SpecialGems.js';
import { shotGrid } from './shotGrid.js';

const types = { s: 'SWORD', b: 'BOW', m: 'MANA', c: 'COIN', p: 'POTION', d: 'SHIELD' };
const cells = rows => rows.map(row => [...row].map(key => types[key]));

describe('A1 special gems', () => {
    let grid;
    let combat;

    function start(rows, shapeRun = true) {
        run.startNewRun('warrior', 'knight', { shapeRun });
        grid = shotGrid(cells(rows));
        vi.spyOn(grid, 'settleGrid').mockResolvedValue();
        combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'dragon' });
        combat.init();
    }

    afterEach(() => {
        combat?.destroy();
        grid?.destroy();
        run.resetRun();
        vi.restoreAllMocks();
    });

    it.each([
        [['ssss'], 'row', 0, 1],
        [['s', 's', 's', 's'], 'column', 1, 0],
        [['sssss'], 'nova', 0, 2],
        [['sss', 'msc', 'psb'], 'bomb', 0, 1],
        [['sss', 'smc', 'spb'], 'bomb', 0, 0],
        [['msc', 'sss', 'psb'], 'bomb', 1, 1],
        [['sssss', 'mscbd', 'psbmc'], 'nova', 0, 2]
    ])('reads actual intersecting lines on %j', (rows, special, r, c) => {
        start(rows);
        expect(shapeCreations(grid.findMatches())).toEqual([{ special, r, c, type: 'SWORD' }]);
    });

    it('does not pool touching triples or discard separate runs', () => {
        start(['sssmd', 'sssbc', 'mmmmc', 'bbbbb']);
        expect(shapeCreations(grid.findMatches()).map(t => t.special)).toEqual(['row', 'nova']);
    });

    it('pays the entire four, projects the landing and gives the survivor a new identity', async () => {
        start(['bmsd', 'sscs']);
        const before = grid.getGridSnapshot();
        const hp = combat.enemy.currentHP;
        const result = previewSwap(combat, grid, { r: 0, c: 2 }, { r: 1, c: 2 });
        expect(result.special.creations).toEqual([{ type: 'SWORD', special: 'row', r: 1, c: 2 }]);
        expect(result.special.triggers).toEqual([]);
        expect(grid.getGridSnapshot()).toEqual(before);
        expect(await grid.swapItems(0, 2, 1, 2)).toBe(true);
        expect(combat.enemy.currentHP).toBe(hp - 8);
        expect(result.enemy.currentHP).toBe(-8);
        expect(grid.grid[1][2]).toMatchObject({ type: 'SWORD', special: 'row' });
        expect(grid.grid[1][2].id).not.toBe(before[0][2].id);
    });

    it('supports a Knight reserve placement and gravity at the predicted creation cell', async () => {
        start(['sscs', 'bmdp']);
        const target = { r: 0, c: 2, id: '0-2' };
        const result = previewExchange(combat, target);
        expect(result.special.creations[0]).toMatchObject({ special: 'row', r: 0, c: 2 });
        expect(exchangeReserve(combat, target)).toBe(true);
        await grid.pendingResolution;
        expect(combat.reserve).toBe('COIN');
        expect(grid.grid[0][2].special).toBe('row');
        grid.grid[1][2].type = 'EMPTY';
        grid.applyGravity();
        expect(grid.grid[1][2].special).toBe('row');
    });

    it('fires at the destination without a match and skips legacy Coin conversion', async () => {
        start(['csbp', 'dmcs']);
        grid.grid[0][0].special = 'row';
        const gold = combat.player.gold;
        const result = previewSwap(combat, grid, { r: 0, c: 0 }, { r: 1, c: 0 });
        expect(result.groups).toEqual([]);
        expect(result.randomConversion).toBe(false);
        expect(result.special.blasts.map(t => t.r)).toEqual([1, 1, 1, 1]);
        expect(result.player.gold).toBe(2);
        expect(await grid.swapItems(0, 0, 1, 0)).toBe(true);
        expect(combat.player.gold).toBe(gold + 2);
        expect(combat.currentMoves).toBe(2);
        expect(grid.grid[0].map(t => t.type)).toEqual(cells(['dsbp'])[0]);
    });

    it('allows same-type neighbors and counts the blast as a legal move, not a matchable target', async () => {
        start(['ss']);
        grid.grid[0][0].special = 'column';
        expect(grid.hasPossibleMoves()).toBe(true);
        expect(grid.getMatchableIds()).toEqual([]);
        grid.grid[0][1].isLocked = true;
        expect(grid.hasPossibleMoves()).toBe(false);
        expect(await grid.swapItems(0, 0, 0, 1)).toBe(false);
        grid.grid[0][1].isLocked = false;
        expect(await grid.swapItems(0, 0, 0, 1)).toBe(true);
        expect(grid.grid[0][1].type).toBe('EMPTY');
    });

    it('fires both moved specials even when their beams never touch', async () => {
        start(['smc', 'pdc', 'bsd']);
        grid.grid[1][0].special = 'column';
        grid.grid[1][1].special = 'column';
        const result = previewSwap(combat, grid, { r: 1, c: 0 }, { r: 1, c: 1 });
        expect(result.special.triggers).toHaveLength(2);
        expect(result.special.blasts).toHaveLength(6);
        expect(await grid.swapItems(1, 0, 1, 1)).toBe(true);
        expect(grid.grid.map(row => row.map(item => item.type))).toEqual([
            ['EMPTY', 'EMPTY', 'COIN'], ['EMPTY', 'EMPTY', 'COIN'], ['EMPTY', 'EMPTY', 'SHIELD']
        ]);
        expect(combat.currentMoves).toBe(2);
    });

    it('chains two moved specials, one Nova and an edge Bomb once, respecting locks', () => {
        start(['bsmc', 'cdbp', 'pmbd', 'bsdp']);
        const board = grid.grid;
        board[0][0].special = 'bomb';
        board[0][1].special = 'column';
        board[1][1].special = 'row';
        board[1][2].special = 'nova';
        board[2][2].special = 'bomb';
        board[2][2].isLocked = true;
        const swap = { r1: 0, c1: 0, r2: 0, c2: 1 };
        const wave = planSpecials(board, [], null, { swap, create: true });
        expect(wave.triggers.map(t => t.shape)).toEqual(['bomb', 'column', 'row', 'nova']);
        expect(wave.triggers[0].targets).toHaveLength(4);
        expect(wave.unlocks.map(t => t.id)).toEqual(['2-2']);
        expect(wave.blasts.map(t => t.id)).toContain('3-0');
        expect(new Set(wave.blasts.map(t => t.id)).size).toBe(wave.blasts.length);
        expect(wave.creations).toEqual([]);
    });

    it.each([true, false])('cascade creation %s still triggers an existing special', async enabled => {
        start(['pppp', 'csmd']);
        run.shapeCascades = enabled;
        grid.grid[0][0].special = 'column';
        await grid.resolveCascade(grid.findMatches(), false, 2);
        expect(grid.grid[1][0].type).toBe('EMPTY');
        expect(grid.grid[0].filter(t => t.special)).toHaveLength(enabled ? 1 : 0);
        expect(grid.grid.flat().some(t => t.infected)).toBe(false);
    });

    const conversions = [[true, true], [true, false], [false, true]];
    it.each(conversions)('checks conversion, player %s and auto creation %s', async (playerAction, enabled) => {
        start(['ppsp']);
        run.shapeCascades = enabled;
        await grid.transmuteRandomGems(1, 'POTION', { playerAction });
        expect(grid.grid[0].filter(item => item.special === 'row')).toHaveLength(playerAction && enabled ? 1 : 0);
        expect(combat.currentMoves).toBe(3);
    });

    it.each([true, false])('allows a real match after targeted removal with cascades %s', async enabled => {
        start(['sscs']);
        run.shapeCascades = enabled;
        // Resolve the first fall, then inspect the beam before the next random refill.
        grid.settleGrid.mockImplementationOnce(Object.getPrototypeOf(grid).settleGrid);
        grid.debugDrops = new Map([[2, { type: 'SWORD' }]]);
        await grid.removeGem({ r: 0, c: 2, id: '0-2' });
        expect(grid.grid[0].filter(item => item.special === 'row')).toHaveLength(enabled ? 1 : 0);
        expect(combat.currentMoves).toBe(3);
    });

    it('anchors a separate four on the second Double Draw pair', () => {
        start(['ssss', 'bmcb']);
        const second = { r1: 0, c1: 3, r2: 1, c2: 3 };
        const swap = { r1: 1, c1: 0, r2: 1, c2: 1, second };
        expect(shapeCreations(grid.findMatches(), swap)).toEqual([{ special: 'row', r: 0, c: 3, type: 'SWORD' }]);
    });

    it.each([[true, 0], [false, 1]])('skips non-player waves and legacy runs (%s, wave %i)', async (mode, wave) => {
        start(['ssss'], mode);
        await grid.resolveCascade(grid.findMatches(), !!wave, wave);
        expect(grid.grid[0].every(t => t.type === 'EMPTY')).toBe(true);
    });
});
