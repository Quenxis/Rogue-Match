import { vi } from 'vitest';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS, GEM_DROP, GRID_SETTLE_MS } from '../src/core/Constants.js';

if (typeof globalThis.Phaser === 'undefined') {
    globalThis.Phaser = {
        Scene: class {},
        GameObjects: {
            Container: class {}
        }
    };
}

const { GridView } = await import('../src/view/GridView.js');
const { CombatView } = await import('../src/view/CombatView.js');
const { CombatLogView } = await import('../src/view/CombatLogView.js');
const { TopBar } = await import('../src/view/TopBar.js');

describe('Board drag', () => {
    function prepare() {
        const view = Object.create(GridView.prototype);
        const gem = col => ({
            active: true, setAlpha: vi.fn(),
            getData: key => key === 'row' ? 0 : col
        });
        const sprites = [gem(0), gem(1), gem(2)];
        const pointer = { button: 0 };
        const grid = {
            getItemAt: (_, c) => ({ id: c }),
            canExchange: (r, c, r2, c2) => c2 === 1,
            swapItems: vi.fn().mockResolvedValue(true)
        };
        view.matchPreview = { clear: vi.fn(), select: vi.fn() };
        view.sprites = sprites;
        view.setInteractionLock = vi.fn();
        view.scene = { gridLogic: grid, combatManager: { canInteract: () => true, skillSystem: {} } };
        view.handleInput(sprites[0], pointer);
        return { view, pointer, sprites, grid };
    }

    it('cancels on blur or turn end and removes input listeners', () => {
        const events = { on: vi.fn(), off: vi.fn() };
        const ownerDocument = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
        const canvas = { ownerDocument };
        const scene = {
            game: { events, canvas }, input: { on: vi.fn(), off: vi.fn() },
            add: { container: () => ({ setDepth() {}, destroy() {} }) }
        };
        const view = new GridView(scene, 0, 0);
        const blur = events.on.mock.calls.find(([key]) => key === 'blur')[1];
        const outsideRelease = ownerDocument.addEventListener.mock.calls[0][1];
        for (const cancel of [blur, () => EventBus.emit(EVENTS.TURN_END, {}), () => outsideRelease({ target: {} })]) {
            view.drag = { pointer: {} };
            view.selectedTile = { sprite: { active: true, setAlpha: vi.fn() } };
            outsideRelease({ target: canvas });
            expect(view.drag).not.toBeNull();
            cancel();
            expect(view.drag).toBeNull();
            expect(view.selectedTile).toBeNull();
        }
        view.destroy();
        expect(ownerDocument.removeEventListener).toHaveBeenCalledWith('mouseup', outsideRelease, true);
        expect(events.off).toHaveBeenCalledWith('blur', blur);
        expect(EventBus.events[EVENTS.TURN_END]).not.toContain(blur);
        expect(scene.input.off.mock.calls).toEqual(scene.input.on.mock.calls);
    });

    it.each(['tap', 'drag'])('makes one swap attempt via %s', mode => {
        const { view, pointer, sprites, grid } = prepare();
        view.releaseGem({}, [sprites[1]]);
        expect(grid.swapItems).not.toHaveBeenCalled();
        if (mode === 'tap') {
            view.releaseGem(pointer, [sprites[0]]);
            view.handleInput(sprites[1], pointer);
        }
        view.releaseGem(pointer, [sprites[1]]);
        view.releaseGem(pointer, [sprites[1]]);
        expect(grid.swapItems).toHaveBeenCalledExactlyOnceWith(0, 0, 0, 1);
    });

    it.each(['outside', 'far', 'stale', 'reserve', 'skill', 'cascade', 'middle', 'cancel'])(
        'guards a %s release', mode => {
            const { view, pointer, sprites, grid } = prepare();
            if (mode === 'stale') sprites[0].active = false;
            if (mode === 'reserve') view.scene.combatView = { reservePanel: { active: true } };
            if (mode === 'skill') view.scene.combatManager.skillSystem.targetSkill = 'LONGSHOT';
            if (mode === 'cascade') grid.pendingResolution = Promise.resolve();
            if (mode === 'middle') pointer.button = 1;
            if (mode === 'cancel') pointer.event = { type: 'touchcancel' };
            if (mode === 'outside') view.cancelDrag(pointer);
            else view.releaseGem(pointer, [sprites[mode === 'far' ? 2 : 1]]);
            expect(grid.swapItems).not.toHaveBeenCalled();
            expect(view.selectedTile).toBeNull();
            expect(view.drag).toBeNull();
        });
});

describe('Late swap settlement', () => {
    it.each(['destroyed', 'replaced', 'live'])('guards the %s grid', async mode => {
        const view = Object.create(GridView.prototype);
        const grid = { swapItems: vi.fn().mockResolvedValue(mode !== 'live') };
        view.scene = { gridLogic: grid };
        view.matchPreview = { clear: vi.fn() };
        view.setInteractionLock = vi.fn();
        view.selectedTile = { r: 0, c: 1, sprite: { setAlpha: vi.fn() } };
        view.handleInput({ getData: () => 0 });
        expect(grid.swapItems).toHaveBeenCalledOnce();
        if (mode === 'destroyed') grid.isDestroyed = true;
        if (mode === 'replaced') view.scene.gridLogic = {};
        await Promise.resolve();
        expect(view.setInteractionLock.mock.calls).toEqual(mode === 'live' ? [[true], [false]] : [[true]]);
    });
});

describe('Enemy intent hover', () => {
    it('keeps the technique text on its own badge when moving directly to the attack', () => {
        const view = Object.create(CombatView.prototype);
        view.intentContainer = { x: 100, y: 80, visible: true };
        view.showTooltip = vi.fn();
        view.hideTooltip = vi.fn();
        view.currentIntentTooltip = 'Attack (23)';
        view.currentTechniqueTooltip = 'Heart Pulse';
        const target = () => {
            const icon = { visible: true, parentContainer: view.intentContainer };
            icon.on = (event, handler) => { icon[event] = handler; };
            view.bindIntentTooltip(icon);
            return icon;
        };
        const badge = target();
        view.techniqueBadge = { root: badge };
        const sword = target();
        badge.pointerover();
        expect(view.showTooltip).toHaveBeenLastCalledWith(100, 80, 'Heart Pulse', true);
        sword.pointerover();
        badge.pointerout();
        expect(view.hideTooltip).not.toHaveBeenCalled();
        expect(view.showTooltip).toHaveBeenLastCalledWith(100, 80, 'Attack (23)', true);
        sword.pointerout();
        expect(view.hideTooltip).toHaveBeenCalledOnce();
    });
});

describe('View listener cleanup and duplicate removal (B8)', () => {
    it('drops a refill column in order, even with interleaved columns of different heights', () => {
        const view = Object.create(GridView.prototype);
        const drops = [];
        view.scene = {
            sys: {},
            add: { sprite: (x, y) => ({ x, y, setDisplaySize() {} }) },
            tweens: { add: config => drops.push(config) },
            time: { delayedCall: vi.fn() }
        };
        Object.assign(view, {
            tileSize: 90, offsetX: 120, offsetY: 165, sprites: {},
            tokenContainer: { add() {} }, bindGemInput() {}
        });
        const newItems = [[2, 3], [0, 1], [0, 3], [1, 3]].map(([row, col], id) => ({
            row, col, item: { id, type: 'SWORD' }
        }));
        view.animateRefill({ newItems });
        const column = drops.filter(d => d.targets.x === view.getX(3)).sort((a, b) => a.y - b.y);
        expect(column).toHaveLength(3);
        for (const [i, drop] of column.entries()) {
            expect(drop.targets.y).toBe(view.getY(i - 3));
            expect(drop.y).toBe(view.getY(i));
            expect(drop.delay).toBe(column[0].delay);
            expect(drop.duration).toBe(column[0].duration);
            expect(drop.ease).toBe(column[0].ease);
        }
        expect(view.sprites[1].y).toBe(view.getY(-1));
        // A visible gem just below the incoming stack must land and settle with it.
        const visible = { x: view.getX(3), y: view.getY(0), setData: vi.fn() };
        view.sprites.visible = visible;
        view.overlays = { visible: {} };
        view.animateGravity({ moves: [{ id: 'visible', fromRow: 0, toRow: 3, fromCol: 3, toCol: 3 }] });
        const gravity = drops.at(-1);
        expect(gravity.targets).toEqual([visible, view.overlays.visible]);
        expect(gravity.ease).toBe('Bounce.easeOut');
        expect(gravity).toMatchObject({ delay: 200, duration: 400 });
        expect(gravity).toMatchObject(GEM_DROP);
        expect(column[0]).toMatchObject({
            ease: gravity.ease, duration: gravity.duration, delay: gravity.delay
        });
        expect(gravity.y - column[2].y).toBe(view.tileSize);
        expect(GRID_SETTLE_MS).toBeGreaterThan(gravity.duration + gravity.delay);
        expect(view.scene.time.delayedCall).toHaveBeenCalledWith(GRID_SETTLE_MS, expect.any(Function));
    });

    it.each([false, true])('supports preview on refilled gems (skip mode %s)', skipMode => {
        const view = Object.create(GridView.prototype);
        const sprite = { setDisplaySize() {}, setInteractive() {}, setData() {}, on: vi.fn() };
        view.scene = {
            sys: {}, add: { sprite: () => sprite }, tweens: { add() {} }, time: { delayedCall() {} }
        };
        view.skipMode = skipMode;
        view.tokenContainer = { add() {} };
        view.sprites = {};
        view.matchPreview = { show: vi.fn(), clear: vi.fn() };
        view.animateRefill({ newItems: [{ row: 0, col: 1, item: { id: 'refill', type: 'COIN' } }] });
        const events = Object.fromEntries(sprite.on.mock.calls);
        events.pointerover();
        expect(view.matchPreview.show).toHaveBeenCalledWith(sprite);
        events.pointerout();
        expect(view.matchPreview.clear).toHaveBeenCalledOnce();
    });

    it('spawns above a fixed Bloodstone when the first gap is in the second row', () => {
        const view = Object.create(GridView.prototype);
        view.scene = {
            sys: {},
            add: { sprite: (x, y) => ({ x, y, setDisplaySize() {} }) },
            tweens: { add: vi.fn() },
            time: { delayedCall: vi.fn() }
        };
        Object.assign(view, {
            rows: 8, cols: 8, tileSize: 90, offsetX: 120, offsetY: 165, sprites: {},
            tokenContainer: { add() {} }, bindGemInput() {}
        });
        view.animateRefill({ newItems: [{ row: 1, col: 0, item: { id: 'sword', type: 'SWORD' } }] });
        expect(view.sprites.sword.y).toBe(view.getY(-1));
    });

    it('GridView subscribes to GRID_GRAVITY exactly once and cleans up on destroy', () => {
        const view = Object.create(GridView.prototype);
        view.tokenContainer = { destroy: vi.fn() };
        view.gridBackground = { destroy: vi.fn() };
        view.unlockTimer = { remove: vi.fn() };
        view.refillTimer = { remove: vi.fn() };

        view.bindEvents();
        expect(EventBus.events[EVENTS.GRID_GRAVITY]).toHaveLength(1);

        view.destroy();
        expect(EventBus.events[EVENTS.GRID_GRAVITY]).toHaveLength(0);
        expect(view.unlockTimer).toBeNull();
        expect(view.refillTimer).toBeNull();
    });

    it('CombatView unsubscribes TURN_START, TOXIN_APPLIED, OUTBREAK_CAST, and EXTRACTION_CAST on destroy', () => {
        const view = Object.create(CombatView.prototype);
        view.animations = { showTurnBanner: vi.fn() };
        view.updateUIBind = () => {};
        view.showNotificationBind = () => {};
        view.bloodTimer = { remove: vi.fn() };
        view.movesPulse = { stop: vi.fn() };
        view.mistSprite = { destroy: vi.fn() };
        const shadow = { destroy: vi.fn(), x: 100 };
        view.shadows = [{ shadow, sprite: { x: 150 } }];
        view.updateShadows();
        expect(shadow.x).toBe(150);

        view.bindEvents();
        expect(EventBus.events[EVENTS.TURN_START]).toHaveLength(1);
        expect(EventBus.events[EVENTS.TOXIN_APPLIED]).toHaveLength(1);
        expect(EventBus.events[EVENTS.OUTBREAK_CAST]).toHaveLength(1);
        expect(EventBus.events[EVENTS.EXTRACTION_CAST]).toHaveLength(1);

        view.destroy();
        expect(EventBus.events[EVENTS.TURN_START]).toHaveLength(0);
        expect(EventBus.events[EVENTS.TOXIN_APPLIED]).toHaveLength(0);
        expect(EventBus.events[EVENTS.OUTBREAK_CAST]).toHaveLength(0);
        expect(EventBus.events[EVENTS.EXTRACTION_CAST]).toHaveLength(0);
        expect(view.bloodTimer).toBeNull();
        expect(view.movesPulse).toBeNull();
        expect(view.mistSprite).toBeNull();
        expect(shadow.destroy).toHaveBeenCalledTimes(1);
    });

    it('CombatLogView unsubscribes settings toggle and wheel listener on destroy', () => {
        const wheelOff = vi.fn();
        const logView = Object.create(CombatLogView.prototype);
        logView.scene = { input: { off: wheelOff } };
        logView.container = { setVisible: vi.fn(), destroy: vi.fn() };
        logView.maskShape = { destroy: vi.fn() };
        logView.addEntryBind = () => {};
        logView.clearBind = () => {};
        logView.onWheel = () => {};
        logView.bindEvents();

        expect(EventBus.events['settings:toggle_combat_log']).toHaveLength(1);

        logView.destroy();
        expect(EventBus.events['settings:toggle_combat_log']).toHaveLength(0);
        expect(wheelOff).toHaveBeenCalledWith('wheel', logView.onWheel);
    });

    it('refreshes an open book on combat updates, rebuilding entries only when relics change', () => {
        const bar = Object.create(TopBar.prototype);
        bar.hpText = bar.goldText = { setText: vi.fn() };
        bar.potionSlots = [];
        bar.renderRelics = () => { bar.relicKey = 'enduring_guard'; };
        bar.relicKey = 'enduring_guard|phoenix_feather';
        const book = { visible: true, refresh: vi.fn(), refreshStats: vi.fn() };
        bar.masteryDeck = book;
        bar.render();
        expect(book.refresh).toHaveBeenCalledOnce();
        bar.render();
        expect(book.refreshStats).toHaveBeenCalledOnce();
        book.visible = false;
        bar.render();
        expect(book.refresh).toHaveBeenCalledOnce();
        expect(book.refreshStats).toHaveBeenCalledOnce();
    });

    it('TopBar unsubscribes relic_added and mastery_updated on destroy', () => {
        const topBar = Object.create(TopBar.prototype);
        topBar.scene = { events: { off: vi.fn() } };
        topBar.render = () => {};
        topBar.onMasteryUpdated = () => {};
        topBar.onRelicTriggered = () => {};
        topBar.relicTooltip = { destroy: vi.fn() };
        topBar.container = { destroy: vi.fn() };

        EventBus.on('ui:refresh_topbar', topBar.render);
        EventBus.on('relic_added', topBar.render);
        EventBus.on(EVENTS.RELIC_TRIGGERED, topBar.onRelicTriggered);
        EventBus.on(EVENTS.UI_UPDATE, topBar.refreshRelicStates);
        EventBus.on('mastery_updated', topBar.onMasteryUpdated);

        topBar.destroy();
        expect(topBar.scene.events.off).toHaveBeenCalledWith('destroy', topBar.destroy, topBar);
        expect(topBar.scene.events.off).toHaveBeenCalledWith('shutdown', topBar.destroy, topBar);
        expect(EventBus.events[EVENTS.UI_UPDATE]).toHaveLength(0);
        expect(EventBus.events['ui:refresh_topbar']).toHaveLength(0);
        expect(EventBus.events['relic_added']).toHaveLength(0);
        expect(EventBus.events[EVENTS.RELIC_TRIGGERED]).toHaveLength(0);
        expect(EventBus.events['mastery_updated']).toHaveLength(0);
    });
});
