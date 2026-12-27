import { shotGrid } from './shotGrid.js';
import { vi } from 'vitest';
import { GAME_SETTINGS, POTION_DATA, SKILL_DATA, STATUS_TYPES } from '../src/core/Constants.js';
import { HEROES } from '../src/data/heroes.js';
import { STATUS_GUIDE } from '../src/data/statusGuide.js';
import { runManager } from '../src/core/RunManager.js';
import { CombatManager } from '../src/combat/CombatManager.js';
import { CombatView } from '../src/view/CombatView.js';
import { CombatHud } from '../src/view/CombatHud.js';
import { RichTextHelper } from '../src/view/RichTextHelper.js';

globalThis.Phaser ??= { Scene: class {}, GameObjects: { Container: class {} } };
vi.mock('../src/view/UIHelper.js', () => ({ createVersionWatermark: vi.fn() }));
const { TopBar } = await import('../src/view/TopBar.js');
const { ShopScene } = await import('../src/scenes/ShopScene.js');

function display(x, y, text) {
    const obj = { text, data: {}, handlers: {} };
    for (const method of [
        'add', 'setInteractive', 'setAlpha', 'setScale', 'setDisplaySize', 'setOrigin',
        'setTint', 'setVisible', 'clearTint', 'setColor', 'setPosition', 'setFontSize',
        'setResolution', 'setShadow', 'setWordWrapWidth', 'setSize', 'setFlipX', 'setDepth',
        'setStrokeStyle', 'setFillStyle', 'addAt', 'setFont', 'setX', 'setY'
    ]) {
        obj[method] = () => obj;
    }
    obj.setFrame = frame => Object.assign(obj, { frame });
    obj.setText = value => Object.assign(obj, { text: value });
    obj.setTexture = key => Object.assign(obj, { key });
    obj.setDisplaySize = (w, h) => Object.assign(obj, { displayWidth: w, displayHeight: h });
    obj.setData = (key, value) => obj.data[key] = value;
    obj.on = (key, callback) => obj.handlers[key] = callback;
    obj.getWorldTransformMatrix = () => ({ tx: x, ty: y });
    return obj;
}

function sceneStub() {
    return {
        scale: { width: 1920 },
        textures: { exists: () => true },
        tweens: { add: () => ({ stop: vi.fn() }) },
        add: { text: vi.fn(display), image: vi.fn(display), rectangle: display, container: display }
    };
}

describe('Guide and combat HUD', () => {
    afterEach(() => {
        window.combat?.destroy();
        delete window.grid;
        vi.restoreAllMocks();
    });

    it('shows only assigned hero skills, live caps, and one entry per status', () => {
        const scene = sceneStub();
        const guide = Object.assign(Object.create(TopBar.prototype), {
            scene, guidePages: [], guidePageContainer: display()
        });
        const render = vi.spyOn(RichTextHelper, 'renderRichText').mockImplementation(() => {});
        guide.createGuidePage0();
        guide.createGuidePage1();
        guide.createGuidePage2();

        const skills = Object.values(HEROES).flatMap(hero => hero.skills).map(id => SKILL_DATA[id]);
        const icons = scene.add.image.mock.calls.map(call => call[2]).filter(key =>
            key.startsWith('ability_') || key === 'double_draw');
        expect(icons).toEqual(skills.map(skill => skill.icon));
        expect(render.mock.calls.map(call => call[2])).toEqual(skills.map(RichTextHelper.getSkillTooltipText));
        expect(STATUS_GUIDE.map(row => row.type).sort()).toEqual(Object.values(STATUS_TYPES).sort());
        const labels = scene.add.text.mock.calls.map(call => call[2]);
        for (const status of STATUS_GUIDE) expect(labels).toContain(status.name);
        expect(labels.join(' ')).toContain(`up to ${GAME_SETTINGS.MAX_MANA}`);
        expect(labels.join(' ')).toContain(`limit of ${GAME_SETTINGS.MAX_BONUS_MOVES}`);
    });

    it.each([
        ['huntress', undefined, 'Huntress'],
        ['huntress', 'falconer', 'Falconer'],
        ['warrior', 'knight', 'Knight'],
        ['warrior', 'berserker', 'Berserker'],
        ['plague_doctor', undefined, 'Plaguebringer'],
        ['plague_doctor', 'alchemist', 'Alchemist'],
        ['warrior', 'guardian', 'Guardian']
    ])('shares the combat controls for %s / %s (%s)', (hero, specialization, name) => {
        runManager.startNewRun(hero, specialization);
        const scene = sceneStub();
        const hud = new CombatHud(scene);
        const cm = new CombatManager(scene, { enemyId: 'slime' });
        const view = Object.assign(Object.create(CombatView.prototype), {
            scene, hud, combatManager: cm, skillButtons: {}, movesText: display()
        });
        hud.health(view, true);
        expect(scene.add.text.mock.calls.map(args => args[2])).toContain(name);
        view.createActionBar();
        const spells = cm.player.skills.filter(id => id !== 'REFORGE');
        expect(Object.keys(view.skillButtons)).toEqual(spells);
        expect(scene.add.image.mock.calls.some(args => args[3] === 'tray')).toBe(!cm.reserve);
        spells.forEach((id, i) => {
            const btn = view.skillButtons[id];
            const x = btn.container.getWorldTransformMatrix().tx;
            expect(x).toBe(spells.length === 1 ? 0 : i === 0 ? -132 : 131);
            view.updateSkillButton(id, false);
            expect(btn.container.data.enabled).toBe(false);
            expect(btn.label.text).toBe(SKILL_DATA[id].name);
            expect(btn.badgeText.text).toBe(String(cm.skillSystem.calculateCost(id)));
        });
        hud.pips = [];
        cm.currentMoves = 1;
        hud.resources(view);
        expect(view.movesText.text).toBe('1 move');
        expect(hud.pips).toHaveLength(cm.maxMoves + cm.bonusMoves);
        expect(view.manaText.text).toBe(`0 / ${GAME_SETTINGS.MAX_MANA}`);
    });

    it('keeps Hunt and Talon Strike distinct when targeting, with live Focus costs', () => {
        runManager.startNewRun('huntress', 'falconer');
        const scene = sceneStub();
        const cm = new CombatManager(scene, { enemyId: 'slime' });
        const view = Object.assign(Object.create(CombatView.prototype), {
            scene, hud: new CombatHud(scene), combatManager: cm, skillButtons: {}
        });
        view.createActionBar();
        cm.player.statusManager.applyStack(STATUS_TYPES.FOCUS, 1);
        cm.skillSystem.targetSkill = 'HUNT';
        view.updateSkillButton('HUNT', true);
        view.updateSkillButton('TALON_STRIKE', true);
        const { HUNT, TALON_STRIKE } = view.skillButtons;
        expect(HUNT.label.text).toBe('Cancel');
        expect(HUNT.highlight.frame).toBe('aim');
        expect(HUNT.badgeText.text).toBe('2');
        expect(TALON_STRIKE.label.text).toBe('Talon Strike');
        expect(TALON_STRIKE.highlight.frame).toBe('hover');
        expect(TALON_STRIKE.badgeText.text).toBe('3');
        expect(scene.add.image).toHaveBeenCalledWith(-94, 0, 'falcon_strike', 0);
        expect(scene.add.image).toHaveBeenCalledWith(-94, 0, 'falcon_strike', 4);
    });

    it('keeps Blood Leap clear of its live Mana price and preserves Rage through healing', () => {
        runManager.startNewRun('warrior', 'berserker');
        const scene = sceneStub();
        const cm = new CombatManager(scene, { enemyId: 'slime' });
        const view = Object.assign(Object.create(CombatView.prototype), {
            scene, combatManager: cm, skillButtons: {}, actionBar: display(),
            manaIcon: display(), manaText: display(), showTooltip: vi.fn()
        });
        scene.gridLogic = {
            grid: [[{ type: 'BLOODSTONE' }, { type: 'MANA' }]],
            bloodstone: () => ({ r: 0, c: 0 }),
            getItemAt(r, c) { return this.grid[r]?.[c]; }
        };
        view.createSpellIcon('BLOOD_LEAP', 0, 0);
        const button = view.skillButtons.BLOOD_LEAP;
        const gem = button.icon.getWorldTransformMatrix();
        const crystal = button.badge.getWorldTransformMatrix();
        const distance = Math.hypot(crystal.tx - gem.tx, crystal.ty - gem.ty);
        expect(distance - (button.icon.displayWidth + button.badge.displayWidth) / 2).toBeGreaterThan(10);
        cm.player.addMana(6);
        view.updateUI(cm);
        expect(button.container.data.enabled).toBe(true);
        expect(button.badgeText.text).toBe('6');
        expect(button.label.text).toBe('Blood Leap');
        cm.player.takeDamage(40);
        view.updateUI(cm);
        expect(button.badgeText.text).toBe('2');
        cm.player.heal(20);
        view.updateUI(cm);
        expect(button.badgeText.text).toBe('2');
        button.bg.handlers.pointerover();
        expect(view.showTooltip.mock.calls[0][2]).toContain('Blood Leap');
    });

    it('keeps the Longshot badge, enablement and tooltip in sync with Focus, arrows and the shot limit', () => {
        runManager.startNewRun('huntress');
        const scene = sceneStub();
        const cm = new CombatManager(scene, { enemyId: 'slime' });
        const view = Object.assign(Object.create(CombatView.prototype), {
            scene, combatManager: cm, skillButtons: {}, actionBar: display(),
            manaIcon: display(), manaText: display(), showTooltip: vi.fn()
        });
        scene.gridLogic = shotGrid();
        view.createSpellIcon('LONGSHOT', 0, 0);
        const button = view.skillButtons.LONGSHOT;
        cm.player.statusManager.applyStack(STATUS_TYPES.FOCUS, 2);
        view.updateUI(cm);
        expect(button.label.text).toBe('Longshot');
        expect(button.container.data.enabled).toBe(true);
        expect(button.badgeText.text).toBe('0');
        button.bg.handlers.pointerover();
        expect(view.showTooltip.mock.calls[0][2]).toContain('0[icon:icon_mana]');
        const pulse = button.pulseTween;
        cm.player.statusManager.consumeStacks(STATUS_TYPES.FOCUS);
        cm.player.addMana(SKILL_DATA.LONGSHOT.cost);
        view.updateUI(cm);
        expect(button.badgeText.text).toBe('2');
        cm.useDiscount = false;
        view.updateUI(cm);
        expect(pulse.stop).toHaveBeenCalledOnce();
        expect(button.badgeText.text).toBe(String(SKILL_DATA.LONGSHOT.cost));
        cm.turnState = { fired: true };
        view.updateUI(cm);
        expect(button.label.text).toBe('Used');
        scene.gridLogic.destroy();
        expect(button.container.data.enabled).toBe(false);
    });

    it('counts Strength once and shows the damage after Weakness', () => {
        runManager.startNewRun();
        const cm = new CombatManager(sceneStub(), { enemyId: 'dragon' });
        const view = Object.assign(Object.create(CombatView.prototype), {
            intentContainer: display(), intentText: display(), intentIcon: display(), intentEmoji: display()
        });
        cm.enemy.statusManager.applyStack(STATUS_TYPES.STRENGTH, 2);
        cm.enemy.forcedIntents.push(cm.enemy.moveset.find(move => move.type === 'ATTACK'));
        cm.generateEnemyIntent();
        view.updateUI(cm);
        expect(view.currentIntentTooltip).toBe(cm.enemy.currentIntent.text);
        cm.enemy.statusManager.applyStack(STATUS_TYPES.WEAKNESS, 1);
        view.updateUI(cm);
        const before = cm.player.currentHP;
        cm.executeEnemyIntent();
        const damage = String(before - cm.player.currentHP);
        expect(view.intentText.text).toBe(damage);
        expect(view.currentIntentTooltip).toContain(damage);
    });

    it('keeps the Huntress intent and open Blood Hunt tooltip in sync through the final move', () => {
        runManager.startNewRun('huntress');
        runManager.currentActIndex = 1;
        const scene = sceneStub();
        const cm = new CombatManager(scene, { enemyId: 'wolf' });
        cm.enemy.forcedIntents.push(cm.enemy.moveset.find(move => move.technique === 'BLOOD_HUNT'));
        cm.generateEnemyIntent();
        cm.currentMoves = 1;
        const hud = new CombatHud(scene);
        hud.techniqueStrip = vi.fn();
        const view = Object.assign(Object.create(CombatView.prototype), {
            combatManager: cm, hud, rightX: 1574, intentBaseY: 382, showTechnique: vi.fn(),
            intentContainer: display(), intentText: display(), intentIcon: display(), intentEmoji: display(),
            tooltipContainer: Object.assign(display(), { list: [] }), tooltipBg: display()
        });
        const refresh = () => view.updateUI({ enemy: cm.enemy, technique: cm.getTechnique() });
        const plate = { visible: true, parentContainer: { visible: true } };
        const strip = { visible: true, parentContainer: { visible: true } };
        view.techniqueBadge = { root: strip };
        view.hoveredIntent = plate;
        refresh();
        const { value, bonus } = cm.enemy.currentIntent;
        expect(view.intentIcon.key).toBe('SWORD');
        expect(view.intentText.text).toBe(String(value));
        expect(scene.add.text.mock.calls.map(call => call[2])).toContain(value + ' DMG');

        view.hoveredIntent = strip;
        cm.currentMoves = 0;
        scene.add.text.mockClear();
        refresh();
        expect(view.intentText.text).toBe(String(value + bonus));
        expect(scene.add.text.mock.calls.map(call => call[2])).toEqual(expect.arrayContaining([
            'Blood Hunt', (value + bonus) + ' DMG', 'Bonus included in the attack'
        ]));
        view.hoveredIntent = null;
        cm.enemy.currentIntent = { type: 'DEFEND', value: 10 };
        refresh();
        expect(view.intentIcon.key).toBe('SHIELD');
        expect(view.intentText.text).toBe('10');
    });

    it('offers the same potions as the combat data', () => {
        runManager.startNewRun();
        const shop = new ShopScene();
        shop.scale = { width: 1920 };
        shop.createShopCard = vi.fn();
        shop.generateShopItems();
        const offers = shop.createShopCard.mock.calls.map(call => call[2]).filter(item => item.type === 'POTION');
        expect(offers).toEqual(Object.values(POTION_DATA));
    });
});
