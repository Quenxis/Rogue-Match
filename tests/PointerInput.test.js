import { primaryAction, primaryPress } from '../src/view/PointerInput.js';
import { RagePanel } from '../src/view/RagePanel.js';

describe('Confirming player choices', () => {
    it('forwards only left clicks and taps, preserving the original pointer', () => {
        const callback = vi.fn();
        const confirm = primaryAction(callback);
        for (const button of [1, 2, 3, 4]) confirm({ button });
        const tap = { wasTouch: true, button: -1 };
        confirm(tap);
        expect(callback).toHaveBeenCalledExactlyOnceWith(tap);
        expect(primaryPress({ button: 0 })).toBe(true);
    });

    it('ignores a middle release during an Enrage drag', () => {
        const pointer = { button: 1 };
        const target = { drag: { pointer }, move: vi.fn(), resetDrag: vi.fn() };
        RagePanel.prototype.release.call(target, pointer);
        expect(target.move).not.toHaveBeenCalled();
        expect(target.resetDrag).not.toHaveBeenCalled();
    });
});
