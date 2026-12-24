import { CombatManager } from '../src/combat/CombatManager.js';
import { previewSwap } from '../src/combat/MatchPreview.js';
import { runManager as run } from '../src/core/RunManager.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';

describe('Alchemist', () => {
    let combat;
    let grid;
    const a = { r: 0, c: 1 };
    const b = { r: 1, c: 1 };
    const swap = { r1: a.r, c1: a.c, r2: b.r, c2: b.c };
    function wave(type, directSwap = true) {
        const matches = [0, 1, 2].map(c => ({ r: 0, c, type }));
        combat.handleMatches({ matches, swap, directSwap });
    }

    beforeEach(() => {
        run.startNewRun('plague_doctor', 'alchemist');
        grid = new GridData(3, 3);
        grid.grid = [
            ['SHIELD', 'SWORD', 'SHIELD'],
            ['SWORD', 'SHIELD', 'SWORD'],
            ['COIN', 'BOW', 'POTION']
        ].map((row, r) => row.map((type, c) => new GridItem(type, r + '-' + c)));
        combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'dragon' });
        combat.init();
        combat.player.currentHP = 20;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        grid.destroy();
        combat.destroy();
        run.resetRun();
    });

    it('keeps the brew across turns and ignores cascades and blast hits', () => {
        wave('POTION', false);
        expect(combat.brew).toBe(0);
        wave('POTION');
        expect(combat.brew).toBe(1);
        wave('POTION', false);
        combat.resolveSpecials({ triggers: [{ type: 'SWORD' }], blasts: [{ type: 'POTION' }], toxin: 0 });
        combat.startPlayerTurn();
        expect(combat.player.currentHP).toBe(20);
        expect(combat.brew).toBe(1);
        wave('POTION');
        expect(combat.player.currentHP).toBe(30);
        expect(combat.brew).toBe(0);
    });

    it('charges only legal casts, doubles once and caps Mana', () => {
        const { player, skillSystem } = combat;
        player.mana = 15;
        expect(skillSystem.execute('OVERCHARGE')).toBe(false);
        expect(skillSystem.execute('DISTILL')).toBe(true);
        expect(skillSystem.execute('DISTILL')).toBe(false);
        expect(skillSystem.execute('OVERCHARGE')).toBe(true);
        expect(combat.brew).toBe(2);
        expect(player.mana).toBe(5);
        player.mana = 10;
        expect(skillSystem.execute('OVERCHARGE')).toBe(false);
        wave('MANA');
        expect(player.mana).toBe(15);
        expect(combat.brewResult.note).toContain('+2 Mana (capped)');
        expect(combat.brew).toBe(0);
    });

    it('shows only effective healing in a preview when the flask is overcharged', () => {
        combat.brew = 2;
        combat.player.currentHP = combat.player.maxHP - 3;
        for (const tile of grid.grid.flat()) {
            if (tile.type === 'SWORD') tile.type = 'POTION';
        }
        const preview = previewSwap(combat, grid, a, b);
        expect(preview.notes).toContain('Elixir of Life · +3 HP (capped)');
        expect(preview.player.currentHP).toBe(3);
        expect(combat.brew).toBe(2);
    });

    it('previews both orders of a double match and spends the brew once on the selected gem', async () => {
        const { enemy, player } = combat;
        wave('POTION');
        const sword = previewSwap(combat, grid, a, b);
        const shield = previewSwap(combat, grid, b, a);
        expect(sword.recipe).toBe('SWORD');
        expect(shield.recipe).toBe('SHIELD');
        expect(sword.enemy.currentHP).toBe(shield.enemy.currentHP - 8);
        expect(shield.player.block).toBe(sword.player.block + 8);
        expect(combat.brew).toBe(1);
        expect(player.block).toBe(0);
        grid.isFastForward = true;
        vi.spyOn(grid, 'refill').mockImplementation(() => {
            grid.grid[0] = ['MANA', 'SWORD', 'BOW'].map(type => new GridItem(type, 'a' + type));
            grid.grid[1] = ['BOW', 'MANA', 'SWORD'].map(type => new GridItem(type, 'b' + type));
        });
        vi.spyOn(grid, 'hasPossibleMoves').mockReturnValue(true);
        await grid.swapItems(a.r, a.c, b.r, b.c);
        expect(combat.brew).toBe(0);
        expect(enemy.currentHP - enemy.maxHP).toBe(sword.enemy.currentHP);
        expect(player.block).toBe(sword.player.block);
    });

    it('resolves doubled poison through the existing Toxin threshold and pays flat Gold once', () => {
        combat.enemy.statusManager.applyStack('TOXIN', 5);
        combat.brew = 2;
        wave('BOW');
        expect(combat.enemy.statusManager.getStack('TOXIN')).toBe(1);
        expect(combat.enemy.maxHP - combat.enemy.currentHP).toBe(28);
        const gold = combat.player.gold;
        wave('POTION');
        wave('COIN');
        expect(combat.player.gold - gold).toBe(13);
    });
});
