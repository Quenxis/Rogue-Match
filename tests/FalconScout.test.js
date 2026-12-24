import { describe, expect, it, vi } from 'vitest';
import { arrive, hunt, registerScout, ARRIVAL_MS, MARK_MS, SCOUT } from '../src/view/FalconScout.js';
import { FalconView } from '../src/view/FalconView.js';

function flight() {
    const chain = () => vi.fn().mockReturnThis();
    const bird = {
        texture: { key: 'falcon_strike' },
        setTexture(key, frame) {
            this.texture.key = key;
            return this.setFrame(frame);
        },
        setFrame: chain(), setOrigin: chain(), setPosition: chain(), setDepth: chain(),
        setAngle: chain(), setScale: chain()
    };
    const light = {
        fillStyle: chain(), fillCircle: chain(), fillTriangle: chain(), lineStyle: chain(), lineBetween: chain()
    };
    return { bird, light };
}

describe('Falcon scouting flights', () => {
    it('clears Hunt when a turn ends before the spark reaches the gem', () => {
        const view = Object.assign(Object.create(FalconView.prototype), {
            scene: { combatManager: { skillSystem: {}, prey: null } },
            flight: { kind: 'hunt', id: 'caught', age: 520 },
            light: { clear: vi.fn() }, sparks: { clear: vi.fn() }, bird: { setVisible: vi.fn() }
        });
        view.updateFlight(16);
        expect(view.flight).toBeNull();
        expect(view.light.clear).toHaveBeenCalledOnce();
        expect(view.bird.setVisible).toHaveBeenCalledWith(false);
    });

    it('registers nine separate frames once across battle restarts', () => {
        const texture = { has: vi.fn(() => false), add: vi.fn() };
        const textures = { exists: () => true, get: () => texture };
        registerScout(textures);
        texture.has.mockReturnValue(true);
        registerScout(textures);
        expect(texture.add).toHaveBeenCalledTimes(9);
        for (const [, , x, y, w, h] of texture.add.mock.calls) {
            expect(x + w).toBeLessThanOrEqual(1254);
            expect(y + h).toBeLessThanOrEqual(1254);
        }
    });

    it('passes behind the enemy once, then climbs clear of the screen', () => {
        const { bird } = flight();
        const view = {
            heroSprite: { x: 350, getTopCenter: () => ({ y: 380 }) },
            enemySprite: { displayWidth: 350 },
            enemyMotion: { joints: { body: {} }, point: () => ({ x: 1570, y: 520 }) }
        };
        const layers = [];
        for (let ms = 0; ms < ARRIVAL_MS; ms += 10) {
            bird.setDepth(115);
            arrive(bird, view, ms);
            const [layer] = bird.setDepth.mock.lastCall;
            const [x, y] = bird.setPosition.mock.lastCall;
            expect(Number.isFinite(x + y)).toBe(true);
            if (layers.at(-1) !== layer) layers.push(layer);
        }
        expect(layers).toEqual([115, 98, 115]);
        expect(bird.setPosition.mock.lastCall[1]).toBeLessThan(-100);
    });

    it.each([-1, 1])('pins the glint to the eye and tracks a moving gem on side %i', side => {
        const { bird, light } = flight();
        const target = { x: 960 + side * 310, y: 175 };
        const poses = new Set();
        for (const ms of [305, 375, 445]) {
            hunt(bird, target, light, ms, side);
            expect(bird.texture.key).toBe(SCOUT);
            expect(Math.sign(bird.setScale.mock.lastCall[0])).toBe(side);
            expect(light.fillCircle.mock.lastCall.slice(0, 2)).toEqual(bird.setPosition.mock.lastCall);
            poses.add(bird.setFrame.mock.lastCall[0]);
        }
        expect(poses.size).toBe(3);
        target.y = 772;
        hunt(bird, target, light, MARK_MS, side);
        expect(light.lineBetween.mock.lastCall.slice(2)).toEqual([target.x, target.y]);
    });
});
