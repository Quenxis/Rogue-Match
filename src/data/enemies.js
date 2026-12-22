import { ACTS } from './acts.js';
import { GEM_TYPES } from '../core/Constants.js';

// Helper to generate dynamic moves consistency
const Actions = {
    Attack: (val, weight = 1.0) => ({
        type: 'ATTACK', value: val, weight, text: `Attack (${val})`
    }),
    HeavyAttack: (val, weight = 1.0) => ({
        type: 'ATTACK', value: val, weight, text: `Heavy Attack (${val})`
    }),
    Defend: (val, weight = 1.0) => ({
        type: 'DEFEND', value: val, weight, text: `Defend (${val})`
    }),
    BuffStrength: (duration, weight = 1.0) => ({
        type: 'BUFF', effect: 'STRENGTH', value: duration, weight, text: `Roar (Power Up ${duration} Turns)`
    }),
    DebuffLock: (val, weight = 1.0, name = 'Lock') => ({
        type: 'DEBUFF', effect: 'LOCK', value: val, weight, text: `${name} (Lock ${val})`
    }),
    DebuffTrash: (val, weight = 1.0, name = 'Trash') => ({
        type: 'DEBUFF', effect: 'TRASH', value: val, weight, text: `${name} (Trash ${val})`
    }),
    Earthquake: (dmg, weight = 1.0) => ({
        type: 'ATTACK', value: dmg, weight, effect: 'SHUFFLE', text: `Earthquake (${dmg} Dmg + Shuffle)`
    }),
    PrismaticResonance: (dmg, convertCount, weight = 1.0) => ({
        type: 'ATTACK', value: dmg, count: convertCount, weight, effect: 'MANA_CONVERT',
        technique: 'RESONANCE', text: 'Prismatic Resonance'
    }),
    ManaDevour: (weight = 1.0) => ({
        type: 'DEBUFF', value: 0, weight, text: 'Mana Devour', effect: 'MANA_DEVOUR', technique: 'MANA_DEVOUR'
    })
};

// Probabilities sum to 1.0 (or logic handles weight)
export const ENEMIES = {
    'slime': {
        name: 'Acid Slime',
        texture: 'tex_slime',
        scale: 1.1,
        hp: 40,
        maxHP: 40,
        goldReward: 15,
        cycle: true,
        moveset: [
            { ...Actions.Attack(6), technique: 'ACID_POOL' },
            Actions.Attack(9),
            Actions.DebuffLock(2, 1, 'Sticky Spit')
        ]
    },
    'rat': {
        name: 'Giant Rat',
        texture: 'tex_rat',
        scale: 1.2,
        hp: 30,
        maxHP: 30,
        goldReward: 10,
        moveset: [
            { ...Actions.Attack(9, 0.6), technique: 'PICKPOCKET', steal: 5 },
            Actions.DebuffTrash(3, 0.2, 'Kick Dirt'),
            Actions.Defend(12, 0.2)
        ]
    },
    'orc': {
        name: 'Orc Warrior',
        texture: 'tex_orc',
        scale: 1.3,
        xOffset: -30,
        hp: 80,
        maxHP: 80,
        goldReward: 25,
        moveset: [
            { ...Actions.Attack(15, 0.7), technique: 'BERSERK', bonus: 4, swordBonus: 3 },
            Actions.Defend(12, 0.3)
        ]
    },
    'skeleton': {
        name: 'Skeleton',
        texture: 'tex_skeleton',
        scale: 1.2, // Manual override to make him bigger
        hp: 60,
        maxHP: 60,
        goldReward: 20,
        moveset: [
            Actions.Attack(12, 0.5),
            { ...Actions.Defend(10, 0.3), technique: 'REASSEMBLE', heal: 8 },
            Actions.HeavyAttack(18, 0.2)
        ]
    },
    'dragon': {
        name: 'Young Dragon',
        texture: 'tex_dragon',
        hp: 100,
        scale: 1.4,
        maxHP: 100,
        goldReward: 70,
        isElite: true,
        cycle: true,
        moveset: [
            Actions.Attack(15),
            {
                ...Actions.Attack(24), technique: 'INFERNO', gemsPerStep: 3, steps: 2, reduction: 6,
                coolants: [GEM_TYPES.MANA, GEM_TYPES.COIN, GEM_TYPES.POTION]
            },
            Actions.DebuffTrash(4, 1, 'Tail Sweep'),
            Actions.BuffStrength(3)
        ]
    },
    'crystal_burrower': {
        name: 'Crystal Burrower',
        texture: 'tex_crystal_burrower',
        hp: 200,
        maxHP: 200,
        scale: 1.6,
        goldReward: 100,
        isBoss: true,
        cycle: true,
        strengthMagnitude: 12,
        moveset: [
            Actions.Earthquake(12, 1.0), // Turn 1
            Actions.DebuffLock(3, 1.0, 'Crystal Spores'), // Turn 2
            Actions.PrismaticResonance(8, 3, 1.0), // Turn 3: 8 DMG + Convert 3
            Actions.ManaDevour(1.0) // Turn 4
        ],
        manaDevourConfig: {
            threshold: 6,      // > 6 = Positive, <= 6 = Negative
            healPerGem: 2,      // HP Healed per gem (Positive)
            damagePerGem: 5,    // HP Lost per gem (Negative)
            strengthStacks: 2,  // Strength derived from success
            vulnerableStacks: 3 // Vulnerable derived from failure
        }
    },
    // --- ACT 2 ENEMIES ---
    'spider': {
        name: 'Giant Spider',
        texture: 'tex_giant_spider',
        cycle: true,
        scale: 0.86,
        hp: 55,
        maxHP: 55,
        goldReward: 18,
        moveset: [
            Actions.DebuffLock(2, 1, 'Web Shot'),
            { ...Actions.Attack(7), technique: 'WEB_BITE', perLock: 4, maxLocks: 2 }
        ]
    },
    'wolf': {
        name: 'Dire Wolf',
        texture: 'tex_dire_wolf',
        scale: 1.1,
        hp: 75,
        maxHP: 75,
        goldReward: 22,
        moveset: [
            { ...Actions.Attack(12, 0.6), technique: 'BLOOD_HUNT', bonus: 5 },
            Actions.BuffStrength(2, 0.4)
        ]
    },
    'ent': {
        name: 'Rotten Ent',
        texture: 'tex_rotten_ent',
        scale: 0.96,
        hp: 110,
        maxHP: 110,
        goldReward: 28,
        attackAfterSupport: true,
        moveset: [
            Actions.Attack(10, 0.4),
            { ...Actions.Defend(12, 0.4), technique: 'SAP_RISE', heal: 8 },
            Actions.DebuffTrash(2, 0.2, 'Root Rot')
        ]
    },
    'thorn_guardian': {
        name: 'Thorn Guardian',
        texture: 'tex_thorn_guardian',
        scale: 1.18,
        cycle: true,
        hp: 125,
        maxHP: 125,
        goldReward: 80,
        isElite: true,
        moveset: [
            { ...Actions.Defend(12), technique: 'CURSED_SEED', recoil: 8, thorns: 2 },
            Actions.Attack(16),
            Actions.Attack(12),
            Actions.DebuffLock(4, 1, 'Briar Cage'),
            Actions.BuffStrength(2)
        ]
    },
    'corrupted_treant': {
        name: 'Corrupted Treant',
        texture: 'tex_corrupted_treant',
        cycle: true,
        hp: 240,
        maxHP: 240,
        scale: 1.36,
        goldReward: 150,
        isBoss: true,
        moveset: [
            { ...Actions.Attack(8), technique: 'SOUL_ROOTS', rootCount: 2, perRoot: 4 },
            { ...Actions.Attack(14), technique: 'HEART_PULSE', bonus: 6, types: 3, required: 2 },
            { ...Actions.Attack(10), technique: 'THORNFALL', locks: 3, matchSize: 4 }
        ]
    }
};

// Boss moves are tuned individually. Never modify a shared moveset between battles.
export function getEncounter(id, actIndex, tier) {
    const enemy = ENEMIES[id] ?? ENEMIES.slime;
    const scaling = ACTS[actIndex]?.scaling;
    if (!scaling || enemy.isBoss) return enemy;
    const steps = scaling.baseSteps + Math.floor(tier / 4);
    const maxHP = Math.round(enemy.maxHP * (1 + steps * scaling.hpPerStep));
    const moveset = enemy.moveset.map(move => {
        if (move.type !== 'ATTACK') return move;
        const value = move.value + steps * scaling.damagePerStep;
        return { ...move, value, text: move.text.replace(String(move.value), String(value)) };
    });
    return { ...enemy, hp: maxHP, maxHP, moveset };
}
