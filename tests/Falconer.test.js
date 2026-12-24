import { CombatManager } from '../src/combat/CombatManager.js';
import { markPrey } from '../src/combat/Falconer.js';
import { previewStrike, previewSwap } from '../src/combat/MatchPreview.js';
import { runManager as run } from '../src/core/RunManager.js';
import { GridData } from '../src/logic/GridData.js';
import { GridItem } from '../src/logic/GridDetails.js';

describe('Falconer', () => {
    let combat, grid, skills;
    const target = (r, c) => ({ r, c, id: grid.getItemAt(r, c).id });
    const unmarked = () => target(2, grid.grid[2].findIndex(tile => !combat.prey.ids.has(tile.id)));

    beforeEach(() => {
        run.startNewRun('huntress', 'falconer');
        grid = new GridData(3, 3);
        grid.grid = [
            ['SHIELD', 'SWORD', 'SHIELD'],
            ['SWORD', 'SHIELD', 'SWORD'],
            ['COIN', 'BOW', 'POTION']
        ].map((row, r) => row.map((type, c) => new GridItem(type, r + '-' + c)));
        combat = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'dragon' });
        combat.init();
        combat.player.mana = 10;
        skills = combat.skillSystem;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        grid.destroy();
        combat.destroy();
        run.resetRun();
    });

    it('starts each hunt with one immediately matchable gem and two setup targets', () => {
        const ids = grid.getMatchableIds();
        const checkMix = () => {
            expect(combat.prey.ids.size).toBe(3);
            expect([...combat.prey.ids].filter(id => ids.includes(id))).toHaveLength(1);
        };
        checkMix();
        combat.prey.caught = 3;
        combat.prey.ids.clear();
        combat.startPlayerTurn();
        expect(combat.prey.caught).toBe(0);
        checkMix();
    });

    it('uses the available gems when either pool runs short, skipping locks and trash', () => {
        grid.grid[2][0].isLocked = true;
        grid.grid[2][1].isTrash = true;
        const prey = markPrey(grid);
        expect(prey.ids.size).toBe(3);
        expect(prey.ids.has('2-2')).toBe(true);
        expect(prey.ids.has('2-0')).toBe(false);
        expect(prey.ids.has('2-1')).toBe(false);
        vi.spyOn(grid, 'getMatchableIds').mockReturnValue([]);
        expect(markPrey(grid).ids.size).toBe(3);
    });

    it('keeps moved marks and Hunt extras through End Turn, then awards the third catch once', () => {
        const extra = unmarked();
        skills.execute('HUNT');
        expect(skills.execute('HUNT', extra)).toBe(true);
        combat.handleMatches({ matches: grid.matchesAfterSwap(0, 1, 1, 1), directSwap: true });
        expect(combat.prey.caught).toBe(1);
        const remaining = new Set(combat.prey.ids);
        expect(remaining).toContain(extra.id);
        combat.endTurn();
        grid.grid[2].reverse();
        combat.startPlayerTurn();
        expect(combat.prey.ids).toEqual(remaining);
        expect(combat.prey.caught).toBe(1);
        const blast = id => combat.handleMatches({
            matches: [], special: { triggers: [], blasts: [{ id }], toxin: 0 }
        });
        const [first, second] = [...remaining].filter(id => id !== extra.id);
        blast(first);
        combat.endTurn({ automatic: true });
        combat.startPlayerTurn();
        expect(combat.prey.caught).toBe(2);
        const col = grid.grid[2].findIndex(tile => tile.id === second);
        expect(previewStrike(combat, grid, 2, col).notes.join()).toContain('Bonus hit');
        expect(combat.prey.caught).toBe(2);
        combat.enemy.block = 20;
        blast(second);
        expect(combat.enemy.block).toBe(14);
        combat.startPlayerTurn();
        expect(combat.prey.caught).toBe(0);
        expect(combat.prey.ids).toContain(extra.id);
        expect(combat.prey.ids.size).toBe(3);
    });

    it('replaces lost or trashed targets without credit or rerolling surviving marks', () => {
        combat.prey = { ids: new Set(['lost', '2-1', '2-2']), caught: 1 };
        grid.grid[2][1].isTrash = true;
        combat.startPlayerTurn();
        expect(combat.prey.caught).toBe(1);
        expect(combat.prey.ids.size).toBe(2);
        expect(combat.prey.ids).toContain('2-2');
        expect(combat.prey.ids.has('lost')).toBe(false);
        expect(combat.prey.ids.has('2-1')).toBe(false);
    });

    it('allows Hunt on the last move without reserving Mana for a strike', () => {
        combat.currentMoves = 1;
        combat.player.mana = 4;
        expect(skills.execute('HUNT')).toBe(true);
        expect(skills.execute('HUNT', unmarked())).toBe(true);
        expect(combat.player.mana).toBe(0);
    });

    it.each([[0, 10], [1, 8], [2, 6]])(
        'requires enough Mana for both skills at zero moves with %i Focus', (focus, total) => {
            combat.currentMoves = 0;
            combat.prey.ids.clear();
            if (focus) combat.player.statusManager.applyStack('FOCUS', focus);
            combat.player.mana = total - 1;
            expect(skills.canUseAnySkill()).toBe(false);
            expect(skills.execute('HUNT')).toBe(false);
            expect(skills.targetSkill).toBeNull();
            expect(combat.player.mana).toBe(total - 1);
            expect(combat.player.statusManager.getStack('FOCUS')).toBe(focus);

            combat.player.mana = total;
            expect(skills.canUseAnySkill()).toBe(true);
            expect(skills.execute('HUNT')).toBe(true);
            expect(skills.execute('HUNT', target(2, 0))).toBe(true);
            expect(combat.player.mana).toBe(6);
            expect(skills.canUseSkill('TALON_STRIKE')).toBe(true);
            expect(skills.canUseSkill('HUNT')).toBe(false);
        }
    );

    it('charges only a valid new target and respects Focus even at zero moves', () => {
        combat.currentMoves = 0;
        combat.player.statusManager.applyStack('FOCUS', 1);
        const t = unmarked();
        expect(skills.execute('HUNT')).toBe(true);
        grid.grid[t.r][t.c].isLocked = true;
        expect(skills.execute('HUNT', t)).toBe(false);
        grid.grid[t.r][t.c].isLocked = false;
        expect(skills.execute('HUNT', { ...t, id: 'stale' })).toBe(false);
        skills.execute('HUNT');
        expect(skills.targetSkill).toBeNull();
        expect(combat.player.mana).toBe(10);
        expect(combat.turnState.castSkill).toBeFalsy();
        skills.execute('HUNT');
        expect(skills.execute('HUNT', t)).toBe(true);
        expect(combat.player.mana).toBe(8);
        expect(combat.turnState.castSkill).toBe(true);
        expect(combat.prey.ids.size).toBe(4);
        expect(skills.execute('HUNT')).toBe(false);
        combat.player.statusManager.applyStack('FOCUS', 1);
        expect(skills.execute('HUNT')).toBe(true);
        expect(skills.execute('HUNT', t)).toBe(false);
        expect(combat.player.mana).toBe(8);
        expect(combat.currentMoves).toBe(0);
    });

    it('previews swap and cascade catches by ID, with only one blockable bonus hit per hunt', () => {
        const a = target(0, 1);
        const b = target(1, 1);
        const c = target(2, 2);
        combat.prey.ids = new Set([a.id, b.id, c.id, '2-0']);
        const hp = combat.enemy.currentHP;
        combat.enemy.block = 20;
        const preview = previewSwap(combat, grid, a, b);
        expect(preview.notes.join()).toContain('10 piercing');
        expect(combat.prey.ids.size).toBe(4);
        const matches = grid.matchesAfterSwap(a.r, a.c, b.r, b.c);
        combat.handleMatches({ matches, directSwap: true });
        expect(combat.enemy.currentHP - hp).toBe(preview.enemy.currentHP);
        expect(preview.enemy.block).toBe(-6);
        expect(combat.enemy.block).toBe(14);
        expect(combat.prey.caught).toBe(2);
        const wave = ids => combat.handleMatches({
            matches: [], special: { triggers: [], blasts: ids.map(id => ({ id })), toxin: 0 }
        });
        wave([c.id, c.id]);
        expect(combat.enemy.block).toBe(8);
        wave(['2-0']);
        expect(combat.enemy.block).toBe(8);
        expect(combat.prey.caught).toBe(4);
        expect(combat.enemy.currentHP - hp).toBe(preview.enemy.currentHP - 4);
    });

    it('dives on an enchanted gem, triggers its beam and two catches without a phantom match or move', async () => {
        const t = target(0, 1);
        grid.grid[0][1].special = true;
        combat.prey.ids = new Set(grid.grid[0].map(item => item.id));
        combat.currentMoves = 0;
        combat.player.statusManager.applyStack('FOCUS', 1);
        const hp = combat.enemy.currentHP;
        const preview = previewStrike(combat, grid, 0, 1);
        expect(preview.enemy.currentHP).toBe(-15);
        expect(preview.player).toMatchObject({ block: 2, mana: -3 });
        expect(preview.matches).toEqual([]);
        expect(combat.prey.caught).toBe(0);
        expect(combat.player.mana).toBe(10);
        expect(combat.player.statusManager.getStack('FOCUS')).toBe(1);

        // Fix just the refill to isolate the first wave.
        vi.spyOn(grid, 'refill').mockImplementation(() => {
            grid.grid[0] = ['SHIELD', 'SWORD', 'SHIELD'].map((type, i) => new GridItem(type, 'new' + i));
        });
        grid.setFastForward(true);
        const groups = vi.spyOn(combat, 'resolveMatchGroup');
        let contact;
        skills.onDive = () => new Promise(resolve => { contact = resolve; });
        skills.execute('TALON_STRIKE');
        expect(skills.execute('TALON_STRIKE', target(2, 1))).toBe(false);
        expect(skills.execute('TALON_STRIKE', t)).toBe(true);
        expect(combat.canInteract()).toBe(false);
        expect(skills.execute('HUNT')).toBe(false);
        combat.endTurn();
        expect(grid.grid[0][1].id).toBe(t.id);
        contact();
        await skills.pendingStrike;
        expect(groups).not.toHaveBeenCalled();
        expect(combat.enemy.currentHP - hp).toBe(preview.enemy.currentHP);
        expect(combat.player.block).toBe(2);
        expect(combat.prey.caught).toBe(3);
        expect(combat.currentMoves).toBe(0);
        expect(combat.player.mana).toBe(7);
        expect(combat.canInteract()).toBe(true);
    });

    it('warns about striking a Golden Gem without awarding it or changing the live event', () => {
        const t = target(0, 0);
        combat.prey.ids.add(t.id);
        combat.opportunity = { kind: 'gem', status: 'active', turns: 1, progress: 0, id: t.id };
        const preview = previewStrike(combat, grid, t.r, t.c);
        expect(preview.opportunity).toBe('Golden Gem · lost to Talon Strike');
        expect(preview.player.gold).toBeUndefined();
        expect(combat.opportunity.status).toBe('active');
        expect(combat.opportunity.id).toBe(t.id);
    });

    it('never applies a delayed strike to another fight', async () => {
        combat.prey.ids.add('2-2');
        const remove = vi.spyOn(grid, 'removeGem');
        skills.execute('TALON_STRIKE');
        skills.execute('TALON_STRIKE', target(2, 2));
        combat.destroy();
        await skills.pendingStrike;
        expect(remove).not.toHaveBeenCalled();
    });
});
