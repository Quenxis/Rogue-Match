import { breakLock, castLocks, stopLocks } from '../src/view/LockArt.js';
import { planBlastWave } from '../src/view/BlastArt.js';
import { GridView } from '../src/view/GridView.js';
import { gemTexture } from '../src/view/SpecialGemArt.js';

function fixture() {
    const chain = {
        active: true, x: 90, y: 180, texture: { key: 'board_chain_COIN' },
        setAlpha: vi.fn(), setFrame: vi.fn(), destroy: vi.fn()
    };
    const fx = { destroy: vi.fn() };
    for (const method of ['setBlendMode', 'clear', 'fillStyle', 'fillCircle', 'lineStyle', 'lineBetween']) {
        fx[method] = vi.fn().mockReturnThis();
    }
    const addCounter = vi.fn(config => ({ stop: config.onStop }));
    const view = {
        scene: { add: { graphics: () => fx }, tweens: { addCounter } },
        tokenContainer: { add: vi.fn(), bringToTop: vi.fn() }, lockBreaks: new Set(), overlays: { 7: chain },
        rows: 8, cols: 8, tileSize: 90, getX: c => 90 * c, getY: r => 90 * r
    };
    return { view, fx, chain, addCounter };
}

describe('blackened steel locks', () => {
    it('stagger-closes in place, sparks on contact and cleans up when skipped mid-impact', () => {
        const { view, chain, fx, addCounter } = fixture();
        const second = { ...chain, setFrame: vi.fn(), setAlpha: vi.fn() };
        view.overlays[8] = second;
        castLocks(view, [{ id: 7 }, { id: 8 }]);
        const [cast] = addCounter.mock.calls[0];
        expect(view.tokenContainer.add).toHaveBeenCalledWith(fx);
        cast.onUpdate({ getValue: () => 25 });
        expect(chain.setFrame).toHaveBeenCalledWith('clamp2');
        expect(second.setFrame).not.toHaveBeenCalled();
        cast.onUpdate({ getValue: () => 240 });
        expect(second.setFrame).toHaveBeenCalled();
        expect(fx.lineBetween).not.toHaveBeenCalled();
        cast.onUpdate({ getValue: () => 250 });
        expect(fx.fillCircle).toHaveBeenCalledWith(90, 180, expect.any(Number));
        expect(fx.lineBetween).toHaveBeenCalledTimes(6);
        stopLocks(view);
        expect(chain.setFrame).toHaveBeenLastCalledWith('link0');
        expect(chain.setAlpha).toHaveBeenLastCalledWith(1);
        expect(second.setFrame).toHaveBeenLastCalledWith('link0');
        expect(fx.destroy).toHaveBeenCalledOnce();
        expect(view.lockCast).toBeNull();
    });

    it('does not spark on a replaced target or overwrite its new overlay', () => {
        const { view, chain, fx, addCounter } = fixture();
        castLocks(view, [{ id: 7 }]);
        const [cast] = addCounter.mock.calls[0];
        view.overlays[7] = { ...chain, setFrame: vi.fn() };
        cast.onUpdate({ getValue: () => 260 });
        cast.onComplete();
        expect(fx.lineBetween).not.toHaveBeenCalled();
        expect(chain.setFrame).not.toHaveBeenCalled();
        expect(view.overlays[7].setFrame).not.toHaveBeenCalled();
        expect(fx.destroy).toHaveBeenCalledOnce();
    });

    it('uses first contact without adding the surviving gem to the blast', () => {
        const { view } = fixture();
        const target = { r: 0, c: 1 };
        const nova = { r: 0, c: 0, index: 0, shape: 'nova', type: 'MANA', targets: [target] };
        const beam = { ...nova, shape: 'row', index: 1, type: 'SWORD' };
        const contacts = new Map([[1, Infinity]]);
        const { hits } = planBlastWave(view, [nova, beam], [nova], false, contacts);
        expect(contacts.get(1)).toBeCloseTo(118 + 100 / 7.5);
        expect(hits.has(1)).toBe(false);
    });

    it('keeps an unlocked special intact and releases its chain only once', () => {
        const { view, chain, addCounter } = fixture();
        const item = { id: 7, type: 'COIN', special: 'row', isLocked: false };
        view.sprites = { 7: { texture: { key: gemTexture(item) } } };
        view.createToken = vi.fn();
        GridView.prototype.handleItemUpdate.call(view, { item });
        expect(view.createToken).not.toHaveBeenCalled();
        expect(view.overlays[7]).toBe(chain);
        breakLock(view, 7, 217);
        breakLock(view, 7, 250);
        expect(view.overlays[7]).toBeUndefined();
        expect(addCounter).toHaveBeenCalledOnce();
        const [release] = addCounter.mock.calls[0];
        expect(release.delay).toBe(217);
        expect(release.delay + release.duration).toBeLessThan(300);
        stopLocks(view);
        expect(chain.destroy).toHaveBeenCalledOnce();
        expect(view.lockBreaks.size).toBe(0);
    });

    it('leaves no delayed chain on a fast-forwarded board', () => {
        const { view, chain, addCounter } = fixture();
        view.scene.gridLogic = { isFastForward: true };
        breakLock(view, 7, 90);
        expect(addCounter).not.toHaveBeenCalled();
        expect(chain.destroy).toHaveBeenCalledOnce();
        expect(view.overlays[7]).toBeUndefined();
    });
});
