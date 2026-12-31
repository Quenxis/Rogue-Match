import { CombatManager } from '../src/combat/CombatManager.js';
import { previewShot } from '../src/combat/MatchPreview.js';
import { projectedBoard, shotOptions, shotPrice } from '../src/combat/Sharpshooter.js';
import { runManager as run } from '../src/core/RunManager.js';
import { ShotPanel } from '../src/view/ShotPanel.js';
import { simpleShotDamage } from '../src/view/MatchPreviewView.js';
import { shotGrid } from './shotGrid.js';

describe('Huntress shots', () => {
    let cm, grid, player, skills;
    const long = 'LONGSHOT';
    const double = 'DOUBLE_DRAW';
    const line = [['BOW', 'BOW', 'SHIELD', 'COIN', 'MANA', 'SHIELD', 'SHIELD', 'BOW']];
    const draw = [
        ['MANA', 'BOW', 'COIN', 'BOW', 'SHIELD'],
        ['BOW', 'SHIELD', 'BOW', 'MANA', 'BOW']
    ];
    const plans = skill => [...shotOptions(cm, skill)];
    const five = () => plans(double).find(plan => plan.matches.length === 5);
    function start(rows, shapeRun = true) {
        run.startNewRun('huntress', undefined, { shapeRun });
        grid = shotGrid(rows);
        vi.spyOn(grid, 'settleGrid').mockResolvedValue();
        cm = new CombatManager({ gridLogic: grid, time: { delayedCall: vi.fn() } }, { enemyId: 'dragon' });
        cm.init();
        skills = cm.skillSystem;
        player = cm.player;
        player.mana = 10;
    }

    afterEach(() => {
        cm.destroy();
        grid.destroy();
        run.resetRun();
        vi.restoreAllMocks();
    });

    it('only collapses a shot preview when the full result is one HP loss and the quoted price', () => {
        start([['BOW', 'BOW', 'SHIELD', 'COIN', 'BOW']]);
        cm.enemy.currentIntent = { type: 'ATTACK', value: 5 };
        const plan = plans(long)[0];
        const preview = previewShot(cm, grid, plan);
        expect(simpleShotDamage(preview)).toBe(3);
        expect(simpleShotDamage({ ...preview, perfectShot: true })).toBeNull();
        expect(simpleShotDamage({ ...preview, technique: 'Countered' })).toBeNull();
        expect(simpleShotDamage({ ...preview, moves: 1 })).toBeNull();
        expect(simpleShotDamage({ ...preview, player: { mana: -plan.mana, block: 1 } })).toBeNull();
        expect(simpleShotDamage({ ...preview, player: { mana: 1 } })).toBeNull();
        expect(simpleShotDamage({ ...preview, enemy: { currentHP: -1, block: -2 } })).toBeNull();
        expect(simpleShotDamage({ setup: true })).toBeNull();
    });

    it('never spends a resource while aiming, cancelling or rejecting a stale target', () => {
        start();
        const plan = plans(long)[0];
        expect(skills.execute(long, plan)).toBe(false);
        expect(skills.execute(long)).toBe(true);
        expect(skills.execute(long)).toBe(true);
        expect(skills.targetSkill).toBeNull();
        skills.execute(long);
        expect(skills.execute(long, { ...plan, mana: 0 })).toBe(false);
        grid.grid[0][2].id = 'replaced';
        expect(skills.execute(long, plan)).toBe(false);
        expect(cm).toMatchObject({ arrows: 1, currentMoves: 3, player: { mana: 10 } });
        grid.grid[0][2].isLocked = true;
        expect(plans(long)).toEqual([]);
        grid.grid[0][2].isLocked = false;
        grid.grid[0][4].isTrash = true;
        expect(plans(long)).toEqual([]);
    });

    it.each([2, 3, 4, 5, 6])('checks range and arrow price at distance %i', distance => {
        const row = ['BOW', 'BOW', 'MANA', 'COIN', 'SHIELD', 'POTION', 'MANA', 'COIN', 'POTION'];
        row[2 + distance] = 'BOW';
        start([row]);
        const shot = () => plans(long).find(p => p.pairs[0][0].c === 2 && p.pairs[0][1].c === 2 + distance);
        if (distance > 5) return expect(shot()).toBeUndefined();
        const extended = distance > 3;
        expect(shot()).toMatchObject({ extended, arrow: true, mana: extended ? 5 : 2 });
        player.mana = 2;
        expect(!!shot()).toBe(!extended);
        player.mana = 5;
        cm.useDiscount = false;
        expect(shot()).toMatchObject({ mana: 5, arrow: extended });
        cm.arrows = 0;
        expect(!!shot()).toBe(!extended);
        cm.currentMoves = 0;
        expect(skills.canUseSkill(long)).toBe(false);
    });

    it('discounts before Focus and saves the arrow on a free short shot', async () => {
        start();
        player.statusManager.applyStack('FOCUS', 1);
        expect(shotPrice(cm, long)).toMatchObject({ mana: 1, arrow: true });
        expect(shotPrice(cm, double)).toMatchObject({ mana: 2, arrow: true });
        player.statusManager.applyStack('FOCUS', 1);
        player.mana = 0;
        expect(shotPrice(cm, long)).toMatchObject({ mana: 0, arrow: false });
        expect(shotPrice(cm, long, true)).toMatchObject({ mana: 0, arrow: true });
        skills.execute(long);
        expect(skills.execute(long, plans(long)[0])).toBe(true);
        await grid.pendingResolution;
        expect(player.statusManager.getStack('FOCUS')).toBe(0);
        expect(cm).toMatchObject({ arrows: 1, currentMoves: 2, player: { mana: 0 } });
    });

    it('matches preview, pierces Block once for two groups and never repeats on cascades', async () => {
        start(line);
        cm.enemy.block = 20;
        const plan = plans(long).find(p => p.extended && p.perfect);
        const hp = cm.enemy.currentHP;
        const result = previewShot(cm, grid, plan);
        expect(result).toMatchObject({
            perfectShot: true, enemy: { currentHP: -12 }, player: { mana: -5, block: 6 }
        });
        expect(cm.enemy.currentHP).toBe(hp);
        expect(player.block).toBe(0);
        skills.execute(long);
        expect(skills.execute(long, plan)).toBe(true);
        await grid.pendingResolution;
        expect(cm.enemy).toMatchObject({ currentHP: hp - 12, block: 20 });
        expect(cm).toMatchObject({ arrows: 0, currentMoves: 2, player: { mana: 5, block: 6 } });
        cm.handleMatches({ matches: plan.matches, swapWave: 2, swap: { shot: plan } });
        cm.handleMatches({ matches: plan.matches, directSwap: true });
        expect(cm.enemy.currentHP).toBe(hp - 18);
    });

    it('commits two disjoint swaps in either order as one cast, one move and one wave', async () => {
        start(draw);
        run.addRelic('spellstring');
        const plan = five();
        expect(new Set(plan.pairs.flat().map(t => t.id)).size).toBe(4);
        const before = JSON.stringify(grid.grid);
        const hp = cm.enemy.currentHP;
        const result = previewShot(cm, grid, plan);
        expect(result).toMatchObject({ perfectShot: true, enemy: { currentHP: -19 }, player: { mana: -4 } });
        expect(JSON.stringify(grid.grid)).toBe(before);
        expect(cm.turnState.castSkill).toBeFalsy();
        skills.execute(double);
        const pairs = plan.pairs.toReversed().map(pair => pair.toReversed());
        expect(skills.execute(double, { ...plan, pairs: [pairs[0], pairs[0]] })).toBe(false);
        expect(skills.execute(double, { ...plan, pairs })).toBe(true);
        await grid.pendingResolution;
        expect(grid.settleGrid).toHaveBeenCalledOnce();
        expect(cm).toMatchObject({ arrows: 0, currentMoves: 2, player: { mana: 6 }, enemy: { currentHP: hp - 19 } });
        expect(cm.turnState).toMatchObject({ fired: true, spellstringUsed: true });
        expect(skills.canUseSkill(long)).toBe(false);
        expect(skills.canUseSkill(double)).toBe(false);
        cm.startPlayerTurn();
        expect(cm.turnState.fired).toBeFalsy();
    });

    it('allows a single four without Perfect Shot or a Bow refund, even with a forged bonus', async () => {
        start([['MANA', 'BOW', 'BOW', 'COIN'], ['BOW', 'SHIELD', 'MANA', 'BOW']]);
        const plan = plans(double).find(p => p.matches.length === 4);
        expect(plan.perfect).toBe(false);
        for (const pair of plan.pairs) {
            expect(grid.getAllMatches(projectedBoard(grid, [pair]))).toEqual([]);
        }
        const hp = cm.enemy.currentHP;
        skills.execute(double);
        expect(skills.execute(double, { ...plan, perfect: true })).toBe(true);
        await grid.pendingResolution;
        expect(cm.enemy.currentHP).toBe(hp - 4);
        expect(cm.currentMoves).toBe(2);
    });

    it('fires the second Double Draw special outside the match in preview and combat', async () => {
        start([['MANA', 'BOW', 'BOW', 'COIN'], ['BOW', 'SHIELD', 'MANA', 'BOW']]);
        grid.grid[0][3].special = 'row';
        const plan = plans(double).find(p => p.matches.length === 4 && p.pairs[1][0].c === 3);
        const preview = previewShot(cm, grid, plan);
        expect(preview.special.triggers).toMatchObject([{ r: 1, c: 3, shape: 'row' }]);
        expect(preview.special.blasts).toHaveLength(4);
        expect(preview.special.combo).toBeUndefined();
        expect(grid.grid[0][3].special).toBe('row');
        skills.execute(double);
        expect(skills.execute(double, plan)).toBe(true);
        await grid.pendingResolution;
        expect(grid.grid[1].every(item => item.type === 'EMPTY')).toBe(true);
        expect(grid.grid[0].filter(item => item.special === 'row')).toHaveLength(1);
        expect(cm.currentMoves).toBe(2);
    });

    it('rejects independent triples, but allows a non-weapon five', () => {
        start(draw.map(row => row.map(type => type === 'BOW' ? 'POTION' : type)));
        expect(five().perfect).toBe(true);
        grid.grid[1][2].type = 'COIN';
        expect(plans(double)).toEqual([]);
    });

    it('recognizes a T across both draws and aims an enchanted Sword from the second swap', () => {
        start([
            ['SWORD', 'SWORD', 'MANA', 'SWORD'],
            ['COIN', 'SWORD', 'POTION', 'COIN'],
            ['MANA', 'SHIELD', 'POTION', 'SWORD'],
            ['SHIELD', 'SWORD', 'COIN', 'MANA']
        ], false);
        run.addRelic('twisted_compass');
        grid.grid[3][1].special = true;
        const shot = plans(double).find(plan => plan.pairs[0][0].id === '0-2' && plan.pairs[0][1].id === '0-3'
            && plan.pairs[1][0].id === '2-1' && plan.pairs[1][1].id === '3-1');
        expect(shot.perfect).toBe(true);
        const preview = previewShot(cm, grid, shot);
        expect(preview.groups).toEqual([{ type: 'SWORD', count: 5 }]);
        expect(preview.special.triggers).toContainEqual(expect.objectContaining({ id: '3-1', axis: 'column' }));
        expect(grid.grid[3][1].special).toBe(true);
    });

    it.each([long, double])('reveals Perfect Shot only in the aimed %s preview', skill => {
        start(skill === long ? line : draw);
        skills.execute(skill);
        const plan = plans(skill).find(option => option.perfect);
        const [origin, target] = plan.pairs.at(-1);
        const label = { setText: vi.fn(), setVisible: vi.fn() };
        const layer = { clear: vi.fn(), removeAll: vi.fn(), lineStyle: vi.fn().mockReturnThis(),
            strokeRoundedRect: vi.fn() };
        const matchPreview = { clear: vi.fn(), drawPreview: vi.fn() };
        const panel = Object.assign(Object.create(ShotPanel.prototype), {
            combat: cm, grid, skill, plans: [plan], start: origin, first: skill === double ? plan.pairs[0] : null,
            board: { tileSize: 90, getX: c => 90 * c, getY: r => 90 * r, matchPreview },
            action: label, detail: label, hint: label, fire: label, undo: label,
            background: layer, lines: layer, markers: layer, ghosts: layer, project: vi.fn()
        });
        panel.draw();
        expect(layer.strokeRoundedRect).toHaveBeenCalledTimes(2);
        expect(label.setText).not.toHaveBeenCalledWith(expect.stringContaining('Perfect Shot'));
        expect(matchPreview.drawPreview).not.toHaveBeenCalled();
        panel.draw(target);
        expect(matchPreview.drawPreview).toHaveBeenCalledWith(expect.objectContaining({ perfectShot: true }));
    });

    it('blocks keyboard confirmation behind overlays and refreshes the same plan after potion use', () => {
        start(draw);
        skills.execute(double);
        const display = { setText: vi.fn(), setAlpha: vi.fn() };
        const panel = Object.assign(Object.create(ShotPanel.prototype), {
            scene: { topBar: {}, game: { input: { enabled: true } } },
            combat: cm, title: display, arrows: [], toggle: { ...display, caption: display },
            draw: vi.fn(), commit: vi.fn(), cancel: vi.fn()
        });
        panel.update();
        panel.ready = five();
        const plan = panel.ready;
        player.statusManager.applyStack('STRENGTH', 2);
        panel.update();
        expect(panel.ready).toBe(plan);
        expect(panel.draw).toHaveBeenCalledTimes(2);
        for (const name of ['guideContainer', 'settingsContainer', 'masteryDeck']) {
            panel.scene.topBar = { [name]: { visible: true } };
            panel.key({ key: 'Enter' });
            panel.rightClick({ button: 2 });
            panel.scene.topBar[name].visible = false;
            panel.rightClick({ button: 2 }, [{ parentContainer: panel.scene.topBar[name] }]);
            const content = { parentContainer: panel.scene.topBar[name] };
            panel.rightClick({ button: 2 }, [{ parentContainer: content }]);
        }
        panel.scene.topBar = {};
        panel.scene.game.input.enabled = false;
        panel.key({ key: 'Enter' });
        expect(panel.commit).not.toHaveBeenCalled();
        expect(panel.cancel).not.toHaveBeenCalled();
        panel.scene.game.input.enabled = true;
        panel.rightClick({ button: 2 });
        expect(panel.cancel).toHaveBeenCalledOnce();
        panel.key({ key: 'Enter' });
        expect(panel.commit).toHaveBeenCalledWith(plan);
    });

    it.each([[3, 0, 1, 2], [1, 1, 0, 0], [2, 1, 0, 1], [3, 0, 2, 2], [0, 0, 1, 1]])(
        'banks one unused base move only (moves %i, bonus %i, arrows %i)',
        (moves, bonus, arrows, expected) => {
            start();
            Object.assign(cm, { currentMoves: moves, bonusMoves: bonus, arrows });
            cm.endTurn();
            expect(cm.arrows).toBe(expected);
        }
    );
});
