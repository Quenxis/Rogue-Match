import { runManager } from '../src/core/RunManager.js';
import { ACTS } from '../src/data/acts.js';

describe('RunManager - Map Generation & Logic', () => {

    it.each([[0, 'slime', ['rat']], [1, 'wolf', ['spider', 'ent']]])(
        'avoids a regular rematch only on connected paths in act index %i', (act, previous, alternatives) => {
            runManager.resetRun();
            runManager.currentActIndex = act;
            const node = { type: 'BATTLE', enemyId: previous, status: 'LOCKED' };
            const start = { ...node, status: 'AVAILABLE', next: [0, 1, 2] };
            const next = [{ ...node }, { ...node, type: 'EVENT' }, { ...node, enemyId: alternatives[0] }, { ...node }];
            runManager.map = [[start], next];
            runManager.enterNode(start);
            runManager.completeLevel();
            expect(alternatives).toContain(next[0].enemyId);
            expect(next[0].status).toBe('AVAILABLE');
            expect(next[1].enemyId).toBe(previous);
            expect(next[2].enemyId).toBe(alternatives[0]);
            expect(next[3]).toEqual(node);
            runManager.resetRun();
        }
    );

    it('clears progression, inventory and player stats before a new hero starts', () => {
        runManager.startNewRun('plague_doctor');
        runManager.startNextAct();
        runManager.currentTier = 3;
        runManager.enterNode(runManager.map[3][0]);
        runManager.unlockMastery('mana_rare_focus');
        runManager.addRelic('regeneration_stone');
        runManager.addGold(50);
        runManager.addPotion({ id: 'potion_heal' });
        runManager.player.maxHP += 10;

        runManager.resetRun();

        expect(runManager.map).toEqual([]);
        expect(runManager.currentNode).toBeNull();
        expect(runManager.currentTier).toBe(0);
        expect(runManager.currentActIndex).toBe(0);
        expect(runManager.selectedHeroId).toBeNull();
        expect(runManager.matchMasteries.size).toBe(0);
        expect(runManager.player).toEqual({
            currentHP: 0, maxHP: 0, gold: 0, deck: [], relics: [], potions: []
        });

        runManager.startNewRun('huntress');
        expect(runManager.player).toEqual({
            currentHP: 70, maxHP: 70, gold: 10, deck: ['LONGSHOT', 'DOUBLE_DRAW'], relics: ['quiver_of_plenty'], potions: []
        });
        expect(runManager.matchMasteries.size).toBe(0);
        expect(runManager.currentActIndex).toBe(0);
        expect(runManager.map.length).toBeGreaterThan(0);
    });

    it('should generate a map with 12 tiers', () => {
        runManager.startNewRun();
        const map = runManager.map;
        expect(map.length).toBe(12);
    });

    it('should ensure Start Tier is Available and future tiers are Locked', () => {
        runManager.startNewRun();
        const map = runManager.map;

        // Tier 0
        expect(map[0][0].status).toBe('AVAILABLE');

        // Tier 1+
        expect(map[1][0].status).toBe('LOCKED');
    });

    it('should ensure map connectivity (no orphans)', () => {
        // Run multiple tests to check randomness
        for (let k = 0; k < 20; k++) {
            runManager.startNewRun();
            const map = runManager.map;

            // Check tiers 1 to 9 (start tier has 0 inputs)
            for (let i = 1; i < map.length; i++) {
                const currentTierNodes = map[i];
                const prevTierNodes = map[i - 1];

                // For each node in current tier, ensure it has at least one parent
                currentTierNodes.forEach((node, idx) => {
                    let inputs = 0;
                    prevTierNodes.forEach(prevNode => {
                        if (prevNode.next.includes(idx)) {
                            inputs++;
                        }
                    });

                    // Rule: No Orphans (must have at least 1 input)
                    if (inputs === 0) {
                        throw new Error(`Node ${i}-${idx} is an ORPHAN! It has 0 inputs.`);
                    }
                });
            }
        }
    });

    it('should ensure Rest is at tier 10 and Boss is at tier 11', () => {
        runManager.startNewRun();
        const restTier = runManager.map[10];
        const lastTier = runManager.map[11];
        expect(restTier.length).toBe(1);
        expect(restTier[0].type).toBe('REST');
        expect(lastTier.length).toBe(1);
        expect(lastTier[0].type).toBe('BOSS');
    });

    it('should respect Map Balance rules (no early shops, max 2 shops per path)', () => {
        for (let k = 0; k < 20; k++) {
            runManager.startNewRun();
            const map = runManager.map;

            // Rule: No Shop in Tier 0 or 1
            for (let i = 0; i < 2; i++) {
                map[i].forEach(node => {
                    if (node.type === 'SHOP') {
                        throw new Error(`Found SHOP in Tier ${i} (Should be >= 2)`);
                    }
                });
            }

            // Rule: At most 2 SHOP nodes along any path (current RunManager._ensureFairness rule)
            const maxShopsAt = map.map(tier => tier.map(n => (n.type === 'SHOP' ? 1 : 0)));
            for (let i = 0; i < map.length - 1; i++) {
                map[i].forEach((node, idx) => {
                    const currentMax = maxShopsAt[i][idx];
                    node.next.forEach(nextIdx => {
                        const nextNode = map[i + 1][nextIdx];
                        if (!nextNode) return;
                        const candidate = currentMax + (nextNode.type === 'SHOP' ? 1 : 0);
                        if (candidate > maxShopsAt[i + 1][nextIdx]) {
                            maxShopsAt[i + 1][nextIdx] = candidate;
                        }
                    });
                });
            }

            maxShopsAt.forEach((tierCounts, tierIdx) => {
                tierCounts.forEach((count, nodeIdx) => {
                    if (count > 2) {
                        throw new Error(`Path ending at ${tierIdx}-${nodeIdx} has ${count} Shops (Max 2)`);
                    }
                });
            });
        }
    });

    it('should ensure every Start Node can reach at least one Treasure', () => {
        for (let k = 0; k < 100; k++) {
            runManager.startNewRun();
            if (k % 2) runManager.startNextAct();
            const map = runManager.map;
            const startNodes = map[0];

            startNodes.forEach(startNode => {
                let queue = [startNode];
                let visited = new Set();
                let foundTreasure = false;

                while (queue.length > 0) {
                    const current = queue.shift();
                    if (visited.has(current.id)) continue;
                    visited.add(current.id);

                    if (current.type === 'TREASURE') {
                        foundTreasure = true;
                        break;
                    }

                    const nextTier = map[current.tier + 1];
                    if (nextTier) {
                        current.next.forEach(nextIdx => {
                            if (nextTier[nextIdx]) {
                                queue.push(nextTier[nextIdx]);
                            }
                        });
                    }
                }

                if (!foundTreasure) {
                    throw new Error(`Start Node ${startNode.id} has NO path to a Treasure! Seed: ${k}`);
                }
            });
        }
    });

    it('preserves ordinary rooms in narrow tiers when adding reachable treasures', () => {
        let seed = 42;
        const random = vi.spyOn(Math, 'random').mockImplementation(() => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        });
        try {
            for (let i = 0; i < 200; i++) {
                runManager.currentActIndex = i % 2;
                runManager.generateMap();
                for (const tier of runManager.map.slice(3, 7)) {
                    if (tier.length === 3) {
                        expect(tier.some(node => ['BATTLE', 'EVENT'].includes(node.type))).toBe(true);
                    }
                    expect(tier.every(node => node.type === 'TREASURE')).toBe(false);
                }
            }
        } finally {
            random.mockRestore();
            runManager.resetRun();
        }
    });

    it('should ensure Shops are spaced out (no back-to-back Shops)', () => {
        for (let k = 0; k < 20; k++) {
            runManager.startNewRun();
            const map = runManager.map;

            for (let i = 2; i < map.length; i++) {
                const currentTier = map[i];
                const prevTier = map[i - 1];

                currentTier.forEach(node => {
                    if (node.type === 'SHOP') {
                        // Current RunManager._ensureFairness() prevents consecutive (parent) Shops.
                        // Grandparent shop spacing is not enforced by current code.
                        const parents = prevTier.filter(p => p.next.includes(node.index));
                        if (parents.some(p => p.type === 'SHOP')) {
                            throw new Error(`Consecutive Shop found at ${node.id} (Parent was Shop)`);
                        }
                    }
                });
            }
        }
    });

    it('should assign Act 2 BATTLE nodes exclusively from Act 2 enemy pool (B12)', () => {
        const act2Pool = new Set(ACTS[1].enemies);
        for (let k = 0; k < 20; k++) {
            runManager.startNewRun('warrior');
            runManager.startNextAct();

            for (let t = 0; t < runManager.map.length; t++) {
                runManager.map[t].forEach(node => {
                    if (node.type === 'BATTLE') {
                        expect(act2Pool.has(node.enemyId)).toBe(true);
                    }
                });
            }
        }
    });

});
