import { GEM_DROP, GRID_SETTLE_MS } from '../src/core/Constants.js';
import { hasLongArrival, ordinaryTriples, tripleEase } from '../src/view/TripleMatchArt.js';
import { GridView } from '../src/view/GridView.js';
import { formationSources, startFormation } from '../src/view/GemFormation.js';
import { shapeCreations } from '../src/logic/ShapeGems.js';

const row = (r, type = 'SWORD', length = 3) => Array.from({ length }, (_, c) => ({ r, c, type }));

describe('special gem formation', () => {
    it('links only the participating cells to each actual reward, even in touching rows', () => {
        const upper = row(0, 'MANA', 4);
        const lower = row(1, 'MANA', 5);
        const matches = [...upper, ...lower, ...row(3, 'TRASH'), ...row(4)];
        const creations = shapeCreations(matches, null, upper[3]);
        const groups = formationSources(matches, creations);
        expect(groups).toEqual([
            { anchor: { ...upper[3], special: 'row' }, sources: upper.slice(0, 3) },
            { anchor: { ...lower[2], special: 'nova' }, sources: lower.filter(t => t.c !== 2) }
        ]);
        expect(formationSources(matches, [])).toEqual([]);
    });

    it('uses the single crossing for a bomb and includes every contributing arm once', () => {
        const matches = [...row(1), ...[0, 2].map(r => ({ r, c: 1, type: 'SWORD' }))];
        const [group] = formationSources(matches, shapeCreations(matches));
        expect(group.anchor).toEqual({ r: 1, c: 1, type: 'SWORD', special: 'bomb' });
        expect(group.sources).toHaveLength(4);
        expect(new Set(group.sources)).toEqual(new Set(matches.filter(t => t !== matches[1])));
    });

    it.each([1, 3])('aligns the clear and gathering window for a %i-cell arrival', distance => {
        const matches = row(0, 'BOW', 4).map((tile, id) => ({ ...tile, id }));
        const addCounter = vi.fn();
        const add = vi.fn();
        const sprites = matches.map(({ c }) => ({
            x: (c === 1 ? c + distance : c) * 90, y: 0, clearTint: vi.fn()
        }));
        const view = Object.assign(Object.create(GridView.prototype), {
            scene: { sys: {}, add: { graphics: () => ({}) }, tweens: { addCounter, add } },
            tokenContainer: { add: vi.fn() }, tileSize: 90, offsetX: 0, offsetY: 0,
            sprites, animatingIds: new Set(), removeOverlay: vi.fn(), setInteractionLock: vi.fn()
        });
        vi.stubGlobal('window', { grid: { grid: [matches] } });
        try {
            const special = { creations: shapeCreations(matches, null, matches[1]), blasts: [], triggers: [] };
            view.animateMatches({ matches, special });
            const gather = addCounter.mock.calls[0][0];
            expect(gather.delay).toBe(distance === 3 ? 155 : 65);
            expect(gather.delay + gather.duration).toBe(295);
            expect(add).toHaveBeenCalledTimes(4);
            for (const [clear] of add.mock.calls) expect(clear.delay).toBe(distance === 3 ? 155 : 0);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it.each(['skip', 'complete'])('releases the masked layer on %s', outcome => {
        const fx = { destroy: vi.fn() };
        const stop = vi.fn();
        const addCounter = vi.fn(() => ({ stop }));
        const view = Object.assign(Object.create(GridView.prototype), {
            scene: { sys: {}, add: { graphics: () => fx }, tweens: { addCounter } },
            tokenContainer: { add: vi.fn() }, tileSize: 90, offsetX: 120, offsetY: 165,
            sprites: {}, animatingIds: new Set(), syncVisuals: vi.fn(), setInteractionLock: vi.fn()
        });
        const matches = row(0, 'COIN', 4);
        view.formation = startFormation(view, matches, shapeCreations(matches));
        expect(view.tokenContainer.add).toHaveBeenCalledWith(fx);
        if (outcome === 'skip') {
            view.skipAnimations();
        } else {
            view.formation.reveal();
            view.formation.reveal();
            expect(addCounter).toHaveBeenCalledTimes(2);
            const reveal = addCounter.mock.calls[1][0];
            expect(reveal.duration).toBeLessThan(GEM_DROP.delay);
            reveal.onComplete();
        }
        expect(stop).toHaveBeenCalledOnce();
        expect(fx.destroy).toHaveBeenCalledOnce();
        expect(view.formation).toBeNull();
    });
});

describe('gem motion', () => {
    it('keeps the original drop and bounce with 350 ms to rest before the next wave', () => {
        expect(GEM_DROP).toEqual({ delay: 200, duration: 400, ease: 'Bounce.easeOut' });
        expect(GRID_SETTLE_MS).toBe(950);
        expect(GRID_SETTLE_MS - GEM_DROP.delay - GEM_DROP.duration).toBe(350);
    });

    it('pulses once, then shrinks to zero within the original clear tween', () => {
        expect(tripleEase(0)).toBeCloseTo(0);
        expect(tripleEase(0.23)).toBeCloseTo(-0.085);
        expect(tripleEase(0.46)).toBeCloseTo(0);
        expect(tripleEase(0.73)).toBeCloseTo(0.5);
        expect(tripleEase(1)).toBe(1);
    });

    it('keeps independent triples in the same wave, including touching rows and vertical matches', () => {
        const vertical = [1, 2, 3].map(r => ({ r, c: 4, type: 'COIN' }));
        const matches = [...row(1), ...row(2), ...vertical];
        const selected = ordinaryTriples([...matches, ...row(3, 'TRASH'), ...row(5, 'MANA', 4)]);
        expect(selected).toEqual(new Set(matches));
    });

    it('leaves crossings and triggering lines to the special effects', () => {
        const crossing = [0, 2].map(r => ({ r, c: 1, type: 'SWORD' }));
        const keep = row(6, 'SHIELD');
        const matches = [...row(1), ...crossing, ...row(4, 'MANA'), ...keep];
        expect(ordinaryTriples(matches, [{ r: 4, c: 0 }])).toEqual(new Set(keep));
    });

    it('uses the late clear window for long arrivals but not an adjacent swap', () => {
        const bow = { x: 360, y: 270 };
        const view = { sprites: { bow }, getX: c => 90 * c, getY: r => 90 * r, tileSize: 90 };
        const triple = row(3, 'BOW');
        triple[1].id = 'bow';
        expect(hasLongArrival(view, triple)).toBe(true);
        bow.x = 180;
        expect(hasLongArrival(view, triple)).toBe(false);
    });

    it('stops active sparks on fast-forward and destruction', () => {
        const view = Object.assign(Object.create(GridView.prototype), {
            scene: { sys: {} }, sprites: {}, animatingIds: new Set(), tripleSparks: { stop: vi.fn() },
            syncVisuals: vi.fn(), setInteractionLock: vi.fn()
        });
        view.setSkipMode(true);
        expect(view.tripleSparks.stop).toHaveBeenCalledOnce();
        view.tripleSparks = { stop: vi.fn() };
        view.destroy();
        expect(view.tripleSparks.stop).toHaveBeenCalledOnce();
    });
});
