import { runManager as run } from '../src/core/RunManager.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { exchangeReserve, planExchange, reserveReady } from '../src/combat/Knight.js';
import { previewExchange } from '../src/combat/MatchPreview.js';
import { ReservePanel } from '../src/view/ReservePanel.js';
import { shotGrid } from './shotGrid.js';

describe('Knight reserve', () => {
    let cm, grid;
    const target = { r: 0, c: 2, id: '0-2' };

    function start(rows = [['SWORD', 'SWORD', 'MANA', 'SWORD']], style = 'knight') {
        run.startNewRun('warrior', style);
        grid = shotGrid(rows);
        vi.spyOn(grid, 'settleGrid').mockResolvedValue();
        vi.spyOn(grid, 'checkDeadlock').mockImplementation(() => {});
        cm = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'dragon' });
        cm.init();
    }

    afterEach(() => {
        cm.destroy();
        grid.destroy();
        run.resetRun();
        vi.restoreAllMocks();
    });

    it('starts fresh, keeps the replaced gem across turns and spends one move only once', async () => {
        start([['SWORD', 'SWORD', 'MANA', 'MANA', 'BOW', 'MANA']]);
        expect(cm.reserve).toBe('SWORD');
        expect(cm.player.mana).toBe(0);
        const hp = cm.enemy.currentHP;
        expect(exchangeReserve(cm, target)).toBe(true);
        expect(cm.enemy.currentHP).toBe(hp - 6);
        expect(cm.currentMoves).toBe(2);
        expect(cm.reserve).toBe('MANA');
        await grid.pendingResolution;
        const second = { r: 0, c: 4, id: '0-4' };
        expect(exchangeReserve(cm, second)).toBe(false);
        cm.player.block = 12;
        cm.startPlayerTurn();
        expect(cm.player.block).toBe(0);
        expect(exchangeReserve(cm, second)).toBe(true);
        expect(cm.reserve).toBe('BOW');
        expect(cm.player.mana).toBe(3);
        await grid.pendingResolution;
    });

    it('previews a direct match including Blade Waltz and gives just one refund at zero moves', async () => {
        start();
        run.unlockMastery('sword_rare_blade_waltz');
        cm.currentMoves = 1;
        cm.enemy.currentIntent = { type: 'ATTACK', value: 10, technique: 'THORNFALL', matchSize: 4 };
        const before = cm.enemy.currentHP;
        const result = previewExchange(cm, target);
        expect(result).toMatchObject({
            moves: 1, groups: [{ type: 'SWORD', count: 4 }], enemy: { currentHP: -8 },
            exchange: { next: 'MANA' }
        });
        expect(cm.enemy.currentHP).toBe(before);
        expect(cm.enemy.currentIntent.broken).toBeFalsy();
        expect(grid.grid[0][2].type).toBe('MANA');
        expect(cm.bonusMoves).toBe(0);
        expect(exchangeReserve(cm, target)).toBe(true);
        expect(cm.enemy.currentIntent.broken).toBe(true);
        expect(cm.enemy.currentHP).toBe(before - 8);
        expect(cm.currentMoves).toBe(1);
        expect(cm.bonusMoves).toBe(1);
        expect(reserveReady(cm)).toBe(false);
        await grid.pendingResolution;
    });

    it('can reforge after exchanging even with no moves left, without resetting the exchange', async () => {
        start();
        cm.player.mana = 12;
        cm.currentMoves = 1;
        expect(exchangeReserve(cm, target)).toBe(true);
        expect(cm.skillSystem.execute('REFORGE', 'BOW')).toBe(false);
        await grid.pendingResolution;
        expect(cm.skillSystem.execute('REFORGE', 'SHIELD')).toBe(true);
        expect(cm.currentMoves).toBe(0);
        expect(cm.player.mana).toBe(6);
        expect(cm.turnState.exchanged).toBe(true);
        cm.startPlayerTurn();
        expect(cm.reserve).toBe('SHIELD');
        expect(reserveReady(cm)).toBe(true);
    });

    it('rejects invalid targets and prices before paying even when dragging a weapon', () => {
        start([['BOW', 'BOW', 'MANA', 'POTION']]);
        cm.player.mana = 5;
        expect(exchangeReserve(cm, target, 'BOW')).toBe(false);
        cm.player.mana = 6;
        for (const bad of [null, 'SWORD', 'POTION', 'MANA', 'COIN']) {
            expect(cm.skillSystem.execute('REFORGE', bad)).toBe(false);
        }
        expect(exchangeReserve(cm, target, 'SHIELD')).toBe(false);
        expect(exchangeReserve(cm, { ...target, id: 'old' }, 'BOW')).toBe(false);
        for (const field of ['special', 'isTrash', 'isLocked', 'infected']) {
            grid.grid[0][2][field] = true;
            expect(previewExchange(cm, target, 'BOW')).toBeNull();
            expect(exchangeReserve(cm, target, 'BOW')).toBe(false);
            grid.grid[0][2][field] = false;
        }
        cm.currentMoves = 0;
        expect(exchangeReserve(cm, target, 'BOW')).toBe(false);
        expect(cm.player.mana).toBe(6);
        expect(cm.reserve).toBe('SWORD');
        expect(cm.turnState.castSkill).toBeFalsy();
        expect(cm.turnState.exchanged).toBeFalsy();
    });

    it.each([0, 1, 2])('predicts a forged Bow with Spellstring and %i Focus stacks', async focus => {
        start([['BOW', 'BOW', 'COIN']]);
        run.addRelic('spellstring');
        cm.player.mana = 6;
        if (focus) cm.player.statusManager.applyStack('FOCUS', focus);
        const before = cm.enemy.currentHP;
        const preview = previewExchange(cm, target, 'BOW');
        expect(preview.enemy.currentHP).toBe(-8);
        expect(preview.player.mana ?? 0).toBe(3 * focus - 6);
        expect(cm.player.mana).toBe(6);
        expect(cm.player.statusManager.getStack('FOCUS')).toBe(focus);
        expect(cm.turnState.castSkill).toBeFalsy();
        expect(exchangeReserve(cm, target, 'BOW')).toBe(true);
        expect(cm.enemy.currentHP).toBe(before - 8);
        expect(cm.player.mana).toBe(3 * focus);
        expect(cm.player.statusManager.getStack('FOCUS')).toBe(0);
        expect(cm.currentMoves).toBe(2);
        expect(cm.reserve).toBe('COIN');
        await grid.pendingResolution;
    });

    it('charges only on release on the weapon when the exchange is already spent', () => {
        start();
        cm.player.mana = 6;
        cm.turnState.exchanged = true;
        const pointer = { button: 0 };
        const panel = Object.assign(Object.create(ReservePanel.prototype), {
            combat: cm, scene: {}, board: { clearSelection: vi.fn() },
            buttons: [{ type: 'BOW', button: { getBounds: () => ({ contains: () => true }) } }],
            clearAim: vi.fn(), flash: vi.fn(), update: vi.fn(), cell: () => target
        });
        panel.beginForge(pointer, 'BOW');
        expect(cm.player.mana).toBe(6);
        panel.release(pointer);
        expect(cm.reserve).toBe('SWORD');
        panel.cell = () => null;
        panel.beginForge(pointer, 'BOW');
        panel.cancel();
        panel.release(pointer);
        expect(cm.player.mana).toBe(6);
        panel.beginForge(pointer, 'BOW');
        panel.release(pointer);
        expect(cm.reserve).toBe('BOW');
        expect(cm.player.mana).toBe(0);
    });

    it('cannot access legacy Slam as Knight or exchange as Berserker', () => {
        start();
        cm.player.mana = 15;
        cm.player.block = 12;
        expect(cm.skillSystem.execute('SHIELD_SLAM')).toBe(false);
        cm.destroy();
        grid.destroy();
        start(undefined, 'berserker');
        cm.player.mana = 15;
        expect(cm.skillSystem.execute('REFORGE', 'BOW')).toBe(false);
        expect(planExchange(cm, target)).toBeNull();
    });
});
