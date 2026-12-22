export const ACTS = [
    {
        id: 'act_1_dungeon',
        name: 'The Dark Dungeon',
        length: 12,
        scaling: { baseSteps: 0, hpPerStep: 0.04, damagePerStep: 1 },
        enemies: ['slime', 'rat', 'skeleton', 'orc'],
        elites: ['dragon'], // Mini-Bosses
        bosses: ['crystal_burrower'], // Main Boss
        background: 'bg_gaol',
        floorY: 0.624,
        combatOffsets: { x: 0, y: -34 }
    },
    {
        id: 'act_2_forest',
        name: 'The Cursed Forest',
        length: 12,
        scaling: { baseSteps: 1, hpPerStep: 0.05, damagePerStep: 1 },
        enemies: ['spider', 'wolf', 'ent'],
        elites: ['thorn_guardian'],
        bosses: ['corrupted_treant'],
        background: 'bg_grove',
        floorY: 0.632,
        combatOffsets: { x: 0, y: -25 }
    }
];
