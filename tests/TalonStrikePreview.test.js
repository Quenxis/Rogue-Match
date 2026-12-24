import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import { dive, previewTalonStrike, takeOffFromGem } from '../src/view/TalonStrikePreview.js';
import { FalconView } from '../src/view/FalconView.js';
import { swoop } from '../src/view/FalconFlight.js';
import { HUNT_MS } from '../src/view/FalconScout.js';

function battle() {
    const chain = () => vi.fn().mockReturnThis();
    const layer = { setDepth: chain(), add: vi.fn(), destroy: vi.fn() };
    const bird = { setFrame: chain(), setOrigin: chain(), setAngle: chain(), setPosition: chain(), setScale: chain() };
    const graphics = {
        clear: chain(), fillStyle: chain(), lineStyle: chain(), beginPath: chain(),
        arc: chain(), strokePath: chain(), fillCircle: chain(), fillTriangle: chain()
    };
    const scene = {
        gridView: { rows: 8, cols: 8, getX: c => 640 + c * 90, getY: r => 168 + r * 90 },
        combatManager: { canInteract: vi.fn(() => true) },
        events: new EventEmitter(),
        scale: { width: 1920 },
        textures: { exists: () => true },
        add: { container: () => layer, graphics: vi.fn(() => graphics), image: () => bird }
    };
    return { scene, layer, bird };
}

describe('Talon Strike visual preview', () => {
    it('does not resurrect a cancelled preview when its fallback image finishes loading', async () => {
        const { scene, layer } = battle();
        scene.textures.exists = () => false;
        scene.textures.addSpriteSheet = vi.fn();
        let finish;
        vi.stubGlobal('Image', class {
            decode() {
                return new Promise(resolve => { finish = resolve; });
            }
        });
        try {
            const view = Object.assign(Object.create(FalconView.prototype), { scene });
            const loading = previewTalonStrike(scene);
            expect(view.start({ kind: 'hunt' })).toBe(false);
            finish();
            await loading;
            expect(scene.textures.addSpriteSheet).not.toHaveBeenCalled();
            expect(layer.add).not.toHaveBeenCalled();
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('postpones the idle shadow and gives Hunt priority over a running preview', async () => {
        const { scene, layer } = battle();
        const view = Object.assign(Object.create(FalconView.prototype), { scene, idle: 18950 });
        scene.falconView = view;
        await previewTalonStrike(scene);
        expect(view.idle).toBe(0);
        expect(view.start({ kind: 'hunt', id: 'target', duration: HUNT_MS })).toBe(true);
        expect(layer.destroy).toHaveBeenCalledOnce();
        expect(scene.events.listenerCount('update')).toBe(0);
        expect(view.flight.kind).toBe('hunt');
    });

    it('hands off the live dive once and keeps the slash layer until the gem hit fades', async () => {
        const { scene, bird, layer } = battle();
        bird.setVisible = vi.fn();
        bird.setPosition.mockImplementation((x, y) => Object.assign(bird, { x, y }));
        const contact = dive(scene, { r: 4, c: 2 });
        scene.events.emit('update', 880, 880);
        await contact;
        const view = Object.assign(Object.create(FalconView.prototype), { scene });
        expect(view.attack(0xff0000)).toBe(true);
        expect(view.flight.from).toEqual({ x: 820 - 17, y: 528 - 52 });
        expect(bird.setVisible).toHaveBeenCalledWith(false);
        expect(takeOffFromGem(scene.gridView)).toBeNull();
        view.victory();
        expect(view.flight.kind).toBe('bonus');
        expect(layer.destroy).not.toHaveBeenCalled();
        scene.events.emit('update', 1650, 770);
        expect(layer.destroy).toHaveBeenCalledOnce();
        expect(scene.events.listenerCount('update')).toBe(0);
    });

    it.each([null, { x: 734, y: 430 }])('lands on a moving enemy once, starting from %j', from => {
        const { scene, bird } = battle();
        bird.setVisible = vi.fn();
        const sparks = scene.add.graphics();
        sparks.setPosition = vi.fn();
        const enemySprite = {};
        const point = vi.fn(() => ({ x: 1550, y: 510 }));
        const view = {
            enemySprite, enemyMotion: { joints: { body: {} }, point },
            animations: { animateHit: vi.fn() }
        };
        const flight = { age: 0, contact: 360, from, tint: 0x888888 };
        swoop(bird, flight, view, sparks);
        if (from) expect(bird.setPosition).toHaveBeenCalledWith(from.x, from.y);
        expect(view.animations.animateHit).not.toHaveBeenCalled();
        point.mockReturnValue({ x: 1568, y: 517 });
        flight.age = flight.contact;
        swoop(bird, flight, view, sparks);
        expect(bird.setFrame).toHaveBeenLastCalledWith(4);
        expect(bird.setPosition).toHaveBeenLastCalledWith(1568 - 17, 517 - 52);
        expect(sparks.setPosition).toHaveBeenCalledWith(1568, 517);
        flight.age += 80;
        swoop(bird, flight, view, sparks);
        expect(view.animations.animateHit).toHaveBeenCalledOnce();
        expect(view.animations.animateHit).toHaveBeenCalledWith(enemySprite, flight.tint, false);
    });

    it('registers the talons at the selected gem and removes the effect before replay', async () => {
        const { scene, bird, layer } = battle();
        scene.gridView.selectedTile = Object.freeze({ r: 0, c: 1 });
        await previewTalonStrike(scene);
        await previewTalonStrike(scene);
        expect(scene.events.listenerCount('update')).toBe(1);
        scene.events.emit('update', 880, 880);
        expect(scene.add.graphics).toHaveBeenCalledWith({ x: 730, y: 168 });
        expect(bird.setFrame).toHaveBeenCalledWith(4);
        expect(bird.setPosition).toHaveBeenCalledWith(730 - 17, 168 - 52);
        scene.events.emit('update', 1680, 800);
        expect(layer.destroy).toHaveBeenCalledOnce();
        expect(scene.events.listenerCount('shutdown')).toBe(0);
        await previewTalonStrike(scene);
        scene.events.emit('shutdown');
        expect(scene.events.listenerCount('update')).toBe(0);
        expect(layer.destroy).toHaveBeenCalledTimes(2);
    });

    it('defaults to a central cell and stops when the player starts a move', async () => {
        const { scene, layer } = battle();
        await previewTalonStrike(scene);
        expect(scene.add.graphics).toHaveBeenCalledWith({ x: 1000, y: 528 });
        scene.combatManager.canInteract.mockReturnValue(false);
        scene.events.emit('update', 100, 100);
        expect(layer.destroy).toHaveBeenCalledOnce();
        expect(scene.events.listenerCount('update')).toBe(0);
    });
});
