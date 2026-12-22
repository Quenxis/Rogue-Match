import { newVault, hasVaultMove, vaultMove, vaultGold, placeVault } from '../src/logic/Vault.js';
import { runManager } from '../src/core/RunManager.js';

describe('The Vault', () => {
    const solutions = [
        [[10, 16], [19, 25], [32, 33]],
        [[13, 19], [10, 16], [22, 28]],
        [[0, 1], [31, 32], [16, 17]],
        [[8, 9], [18, 19], [34, 35]],
        [[21, 27], [13, 19], [13, 19], [22, 28]],
        [[6, 12], [8, 9], [16, 22], [26, 27]],
        [[13, 19], [16, 17], [20, 26], [20, 21]],
        [[8, 14], [9, 15], [18, 24], [22, 23]]
    ];

    it('can open every layout in budget with no automatic matches or dead ends on its solution', () => {
        solutions.forEach((path, id) => {
            let state = newVault(id);
            expect(vaultGold(state)).toBe(0);
            for (const [a, b] of path) {
                expect(hasVaultMove(state.board)).toBe(true);
                const before = structuredClone(state);
                const next = vaultMove(state, a, b);
                expect(state).toEqual(before);
                const remaining = state.board.filter(Boolean).length - next.waves.flatMap(w => w.hits).length;
                expect(next.board.filter(Boolean)).toHaveLength(remaining);
                expect(next.moves).toBe(state.moves - 1);
                state = next;
            }
            expect(state.seals).toEqual([]);
            expect(vaultGold(state)).toBe(50);
            expect(vaultMove(state, 1, 2)).toBeUndefined();
        });
    });

    it('rejects wrapped, empty and unmatched swaps and pays for partial solutions', () => {
        const start = newVault(0);
        for (const [a, b] of [[5, 6], [1, 8], [0, 1]]) expect(vaultMove(start, a, b)).toBeUndefined();
        const state = vaultMove(start, 10, 16);
        expect(vaultGold(state)).toBe(10);
        expect(vaultMove(state, state.board.indexOf(null), 0)).toBeUndefined();
        expect(vaultMove({ ...state, moves: 0 }, 19, 25)).toBeUndefined();
        expect(hasVaultMove(Array(36).fill(null))).toBe(false);
    });

    it('preserves narrow paths and replaces only an optional event', () => {
        const map = [[], [], [{ next: [0] }], [
            { tier: 3, type: 'EVENT', index: 0 }, { tier: 3, type: 'BATTLE', index: 1 }
        ]];
        placeVault(map, 0);
        expect(map[3][0].type).toBe('EVENT');
        map[2][0].next.push(1);
        placeVault(map, 1);
        expect(map[3][0].type).toBe('VAULT');
        expect(map[3][0].vaultId).toBeGreaterThanOrEqual(4);
        expect(map[3][1].type).toBe('BATTLE');
    });

    it('allows one undo after the last swap and restores the board, seals and payout', async () => {
        vi.stubGlobal('Phaser', { Scene: class {}, GameObjects: { Container: class {} } });
        try {
            const { VaultScene } = await import('../src/scenes/VaultScene.js');
            const room = new VaultScene();
            const previous = { ...newVault(0), moves: 1 };
            const after = vaultMove(previous, 10, 16);
            room.previous = previous;
            room.state = after;
            room.done = true;
            room.gems = [];
            room.add = { image: () => ({ setDisplaySize: vi.fn() }) };
            room.refresh = vi.fn();
            room.undo();
            expect(room.state).toEqual({ ...newVault(0), moves: 1 });
            expect(vaultGold(room.state)).toBe(0);
            room.state = after;
            room.undo();
            expect(room.refresh).toHaveBeenCalledOnce();
            expect(vaultGold(room.state)).toBe(10);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('pays and advances once without incrementing battle wins', async () => {
        vi.stubGlobal('Phaser', { Scene: class {}, GameObjects: { Container: class {} } });
        try {
            const { VaultScene } = await import('../src/scenes/VaultScene.js');
            runManager.startNewRun();
            const node = runManager.map[0][0];
            node.type = 'VAULT';
            runManager.enterNode(node);
            const room = new VaultScene();
            room.state = { seals: [] };
            room.done = true;
            room.scene = { start: vi.fn() };
            room.finish();
            room.finish();
            expect(runManager.player.gold).toBe(60);
            expect(room.scene.start).toHaveBeenCalledOnce();
            expect(room.scene.start).toHaveBeenCalledWith('MapScene', { vaultReward: 50 });
            const { MapScene } = await import('../src/scenes/MapScene.js');
            const map = new MapScene();
            map.scale = { width: 1920, height: 1080 };
            const text = { setOrigin: () => text, setDepth: () => text, y: 974 };
            map.add = { text: vi.fn(() => text) };
            map.tweens = { add: vi.fn() };
            const payload = room.scene.start.mock.calls[0][1];
            map.showVaultReceipt(payload);
            map.showVaultReceipt(payload);
            expect(map.add.text).toHaveBeenCalledOnce();
            expect(runManager.currentTier).toBe(1);
            expect(runManager.regularWins).toBe(0);
        } finally {
            runManager.resetRun();
            vi.unstubAllGlobals();
        }
    });
});
