import { vi } from 'vitest';
import { EventBus } from '../src/core/EventBus.js';
import { EVENTS } from '../src/core/Constants.js';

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

describe('View listener cleanup and duplicate removal (B8)', () => {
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

    it('TopBar unsubscribes relic_added and mastery_updated on destroy', () => {
        const topBar = Object.create(TopBar.prototype);
        topBar.render = () => {};
        topBar.onMasteryUpdated = () => {};
        topBar.relicTooltip = { destroy: vi.fn() };
        topBar.container = { destroy: vi.fn() };

        EventBus.on('ui:refresh_topbar', topBar.render);
        EventBus.on('relic_added', topBar.render);
        EventBus.on('mastery_updated', topBar.onMasteryUpdated);

        topBar.destroy();
        expect(EventBus.events['ui:refresh_topbar']).toHaveLength(0);
        expect(EventBus.events['relic_added']).toHaveLength(0);
        expect(EventBus.events['mastery_updated']).toHaveLength(0);
    });
});
