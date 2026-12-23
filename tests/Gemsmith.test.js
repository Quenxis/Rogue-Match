import { newForge, pickForge, placeTool, resolveForge } from '../src/logic/Gemsmith.js';

const solutions = [
    ['SWORD', 6, 'MANA', 7],
    ['MANA', 8, 'SWORD', 13],
    ['BOW', 8, 'SWORD', 2],
    ['BOW', 16, 'MANA', 22],
    ['MANA', 16, 'BOW', 6],
    ['SWORD', 9, 'BOW', 7],
    ['BOW', 16, 'SWORD', 10],
    ['BOW', 13, 'MANA', 19]
];

function plan(state, a, i, b, j) {
    return placeTool(placeTool(state, a, i), b, j);
}

describe("Gemsmith's Workshop", () => {
    it('can break every crystal in one chain on each distinct layout in both acts', () => {
        const layouts = new Set();
        const random = vi.spyOn(Math, 'random');
        try {
            solutions.forEach((path, id) => {
                random.mockReturnValue((id % 4 + 0.5) / 4);
                const act = Math.floor(id / 4);
                expect(pickForge(act)).toBe(id);
                const start = newForge(id);
                layouts.add(start.crystals.join(','));
                expect(new Set(start.crystals).size).toBe(act ? 8 : 6);
                const result = resolveForge(plan(start, ...path));
                expect(result.waves).toHaveLength(2);
                expect(result.hits).toEqual(start.crystals);
                expect(result.count).toBe(3);
                expect(start.tools).toEqual([]);
            });
        } finally {
            random.mockRestore();
        }
        expect(layouts.size).toBe(solutions.length);
    });

    it('rejects occupied tiles, duplicate tools, incomplete shots and out-of-range placements', () => {
        for (const id of [-1, 0.1, 8, undefined, '2']) expect(newForge(id)).toEqual(newForge(0));
        const first = placeTool(newForge(0), 'SWORD', 6);
        for (const cell of [-1, 6, 8, 25, 4.5, '7']) expect(placeTool(first, 'MANA', cell)).toBeUndefined();
        expect(placeTool(first, 'SWORD', 7)).toBeUndefined();
        expect(placeTool(first, 'COIN', 7)).toBeUndefined();
        expect(resolveForge(first)).toBeUndefined();
        const both = placeTool(first, 'MANA', 7);
        expect(placeTool(both, 'BOW', 9)).toBeUndefined();
    });

    it('uses the firing order and guarantees one gem even for a complete miss', () => {
        const state = plan(newForge(0), ...solutions[0]);
        state.tools.reverse();
        const reverse = resolveForge(state);
        expect(reverse.waves).toHaveLength(1);
        expect(reverse.hits).toEqual([2, 12, 17, 22]);
        expect(reverse.count).toBe(2);
        const miss = resolveForge(plan(newForge(0), 'MANA', 4, 'BOW', 6));
        expect(miss.hits).toEqual([]);
        expect(miss.count).toBe(1);
    });

    it('counts shared targets once and pays two gems at exactly half', () => {
        const state = plan(newForge(0), 'SWORD', 6, 'BOW', 7);
        const result = resolveForge(state);
        expect(result.waves.every(wave => wave.includes(8))).toBe(true);
        expect(result.hits).toEqual([2, 5, 8, 12]);
        const partial = resolveForge(plan(newForge(0), 'SWORD', 6, 'BOW', 9));
        expect(partial.hits).toEqual([5, 8]);
        expect(partial.count).toBe(1);
        const half = resolveForge(plan(newForge(0), 'BOW', 6, 'MANA', 9));
        expect(half.hits).toHaveLength(3);
        expect(half.count).toBe(2);
    });

    it('locks the shot, ignores early exits and opens the enchantment choice only once', async () => {
        vi.stubGlobal('Phaser', { Scene: class {}, GameObjects: { Container: class {} } });
        try {
            const { GemsmithScene } = await import('../src/scenes/GemsmithScene.js');
            const room = new GemsmithScene();
            room.phase = 'plan';
            room.state = plan(newForge(0), ...solutions[0]);
            room.buttons = { removeAll: vi.fn() };
            room.prompt = { setText: vi.fn() };
            room.time = { delayedCall: vi.fn() };
            room.scene = { start: vi.fn() };
            room.fire();
            room.fire();
            room.place(6);
            room.finish();
            expect(room.state.tools).toHaveLength(2);
            expect(room.time.delayedCall).toHaveBeenCalledTimes(3);
            expect(room.scene.start).not.toHaveBeenCalled();
            room.phase = 'done';
            room.finish();
            room.finish();
            expect(room.scene.start).toHaveBeenCalledOnce();
            expect(room.scene.start).toHaveBeenCalledWith('RewardScene', { forgeCount: 3 });
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
