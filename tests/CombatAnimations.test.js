import { vi } from 'vitest';
import { CombatAnimations } from '../src/view/CombatAnimations.js';

function createMockScene() {
    const mockObj = () => ({
        setDepth: function () { return this; },
        setDisplaySize: function () { return this; },
        setOrigin: function () { return this; },
        destroy: vi.fn(),
        scale: 1,
        scaleX: 1,
        scaleY: 1
    });
    return {
        scale: { width: 1920, height: 1080 },
        gridView: { offsetX: 100, offsetY: 100, tileSize: 64, sprites: {} },
        textures: { exists: () => true },
        add: {
            circle: () => mockObj(),
            image: () => mockObj(),
            text: () => mockObj()
        },
        tweens: {
            add: (cfg) => {
                if (cfg.onComplete) cfg.onComplete();
            }
        }
    };
}

describe('CombatAnimations callback safety (B10)', () => {
    beforeEach(() => {
        window.grid = {};
    });

    afterEach(() => {
        delete window.grid;
    });

    it('animateMidasTouch calls both callbacks immediately when targets is empty', () => {
        const anim = new CombatAnimations(createMockScene());
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animateMidasTouch([{ r: 0, c: 0 }], { targets: [], onComplete: dataDone }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it('animateOutbreak calls data.onComplete and onComplete strictly once with multiple targets', () => {
        const anim = new CombatAnimations(createMockScene());
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animateOutbreak(null, {
            targets: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }],
            onComplete: dataDone
        }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it('animatePrismaticResonance calls data.onComplete and onComplete strictly once with multiple targets', () => {
        const anim = new CombatAnimations(createMockScene());
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animatePrismaticResonance(null, {
            targets: [{ r: 0, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 2 }],
            onComplete: dataDone
        }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it('invokes callbacks when this.scene is null to avoid stalling animationQueue', () => {
        const anim = new CombatAnimations(null);
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animateMidasTouch([], { targets: [], onComplete: dataDone }, queueDone);
        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);

        anim.animateOutbreak(null, { targets: [], onComplete: dataDone }, queueDone);
        anim.animateExtraction(null, null, { onComplete: dataDone }, queueDone);
        anim.animatePrismaticResonance(null, { targets: [], onComplete: dataDone }, queueDone);
        anim.animateManaDevour(null, { targets: [], onComplete: dataDone }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(5);
        expect(queueDone).toHaveBeenCalledTimes(5);
    });
});
