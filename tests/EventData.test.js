import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import { ENEMIES } from '../src/data/enemies.js';
import { runManager } from '../src/core/RunManager.js';

if (typeof globalThis.Phaser === 'undefined') {
    globalThis.Phaser = {
        Scene: class {},
        GameObjects: {
            Container: class {}
        }
    };
}

const { EventScene } = await import('../src/scenes/EventScene.js');

describe('Event data and EventScene defeat handling (B13)', () => {
    it('every start_battle id in events.json exists in ENEMIES', () => {
        const raw = readFileSync(new URL('../src/data/events.json', import.meta.url), 'utf8');
        const events = JSON.parse(raw);

        const battleIds = [];
        events.forEach(event => {
            (event.options || []).forEach(opt => {
                if (opt.effects && opt.effects.start_battle) {
                    battleIds.push({ eventId: event.id, enemyId: opt.effects.start_battle });
                }
            });
        });

        expect(battleIds.length).toBeGreaterThan(0);
        battleIds.forEach(({ eventId, enemyId }) => {
            expect(ENEMIES[enemyId], `Missing enemy '${enemyId}' in event '${eventId}'`).toBeTruthy();
        });
    });

    it('offers furnace heat without a spare relic and keeps the original trade for later visits', () => {
        runManager.startNewRun('huntress');
        const events = JSON.parse(readFileSync(new URL('../src/data/events.json', import.meta.url), 'utf8'));
        const scene = Object.create(EventScene.prototype);
        scene.cache = { json: { get: () => events } };
        scene.init({ eventId: 'ember_forge' });
        expect(scene.event.options[0].effects).toEqual({ potion: 'STRENGTH' });
        runManager.addRelic('golden_armor');
        scene.init({ eventId: 'ember_forge' });
        expect(scene.event.options[0].effects.tradeRelic).toBe(true);
        expect(scene.selectedId).toBe('golden_armor');
        runManager.resetRun();
    });

    it('should trigger standard defeat (resetRun + HeroSelectScene) when event damage drops HP to 0', () => {
        runManager.startNewRun('warrior');
        runManager.player.currentHP = 5;

        const resetSpy = vi.spyOn(runManager, 'resetRun');
        const startSpy = vi.fn();
        const delayedCallbacks = [];

        const scene = Object.create(EventScene.prototype);
        scene.optionButtons = [];
        scene.scale = { width: 1920, height: 1080 };
        scene.topBar = { render: vi.fn() };
        scene.add = {
            text: () => ({ setOrigin: () => ({}) })
        };
        scene.time = {
            delayedCall: (ms, cb) => {
                delayedCallbacks.push({ ms, cb });
            }
        };
        scene.scene = { start: startSpy };
        scene.createButton = vi.fn();

        scene.selectOption({
            resultText: 'The shrine shocks you!',
            effects: { damage: 5 }
        });

        expect(runManager.player.currentHP).toBe(0);
        expect(scene.createButton).not.toHaveBeenCalled();
        expect(delayedCallbacks).toHaveLength(1);
        expect(delayedCallbacks[0].ms).toBe(1500);

        delayedCallbacks[0].cb();
        expect(resetSpy).toHaveBeenCalledTimes(1);
        expect(startSpy).toHaveBeenCalledWith('HeroSelectScene', {
            summary: expect.objectContaining({ victory: false, enemy: null, room: 1, hero: 'warrior' })
        });

        resetSpy.mockRestore();
    });
});
