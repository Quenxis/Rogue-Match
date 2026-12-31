/**
 * @file Constants.js
 * @description Single Source of Truth for all game constants.
 */

export const EVENTS = Object.freeze({
    // Combat
    MATCHES_FOUND: 'combat:matches_found',
    MATCH_GROUP_RESOLVED: 'combat:match_group_resolved',
    PLAYER_ATTACK: 'combat:player_attack',
    PLAYER_HEAL: 'combat:player_heal',
    PLAYER_DEFEND: 'combat:player_defend',
    ENEMY_ATTACK: 'combat:enemy_attack',
    ENEMY_DEFEND: 'combat:enemy_defend',
    ENEMY_HEAL: 'combat:enemy_heal',
    ENEMY_LOCK: 'combat:enemy_lock',
    ENEMY_TRASH: 'combat:enemy_trash',
    TOXIN_APPLIED: 'combat:toxin_applied',
    OUTBREAK_CAST: 'combat:outbreak_cast',
    EXTRACTION_CAST: 'combat:extraction_cast',
    MIDAS_TOUCH_CAST: 'combat:midas_touch_cast',
    TURN_START: 'combat:turn_start',
    TURN_END: 'combat:turn_end',
    VICTORY: 'combat:victory',
    VICTORY_GAME: 'game:victory',
    DEFEAT: 'game:defeat',
    GAME_OVER: 'game:over',
    ENTITY_DIED: 'combat:entity_died',

    // Grid / Match-3
    GRID_CREATED: 'grid:created',
    ITEM_SWAPPED: 'item:swapped',
    ITEM_SWAP_REVERTED: 'item:swap_reverted',
    GRID_GRAVITY: 'grid:gravity',
    BLOODSTONE_MOVED: 'grid:bloodstone_moved',
    GRID_REFILLED: 'grid:refilled',

    // UI
    UI_ANIMATION_COMPLETE: 'ui:animation_complete',
    UI_REFRESH_TOPBAR: 'ui:refresh_topbar',
    UI_UPDATE: 'ui:update_stats',
    SHOW_NOTIFICATION: 'ui:show_notification',
    POTION_USE_REQUESTED: 'potion:use_requested',
    SCENE_READY: 'scene:ready',
    RELIC_TRIGGERED: 'ui:relic_triggered',
    GRID_ITEM_UPDATED: 'grid:item_updated',

    // Generic Entity Events (Animation Drivers)
    ENTITY_HEALED: 'entity:healed',
    ENTITY_DAMAGED: 'entity:damaged',
    ENTITY_DEFENDED: 'entity:defended'
});

export const ASSETS = {
    HERO: 'hero_sprite',
    ENEMY_PLACEHOLDER: 'tex_enemy_placeholder',

    // Gem Textures (matching GEM_TYPES keys usually)
    SWORD: 'SWORD',
    SHIELD: 'SHIELD',
    POTION: 'POTION',
    COIN: 'COIN',
    MANA: 'MANA',
    BOW: 'BOW',

    // UI Icons
    ICON_SWORD: 'icon_sword',
    ICON_SHIELD: 'icon_shield',
    ICON_MANA: 'icon_mana',
    ICON_LOCK: 'icon_lock',
    ICON_TRASH: 'icon_trash',
    ICON_BOW: 'icon_bow',
    ICON_TOXIN: 'icon_toxin'
};

export const ENTITIES = {
    PLAYER: 'PLAYER',
    ENEMY: 'ENEMY',
    ENDED: 'ENDED' // Turn State
};

export const PREY = { count: 3, direct: 5, blast: 2, bonus: 6 };

export const QUIVER = { capacity: 2, initial: 1, discount: 3, perfectDamage: 9, perfectSize: 5 };

export const SKILLS = {
    FIREBALL: 'FIREBALL',
    HEAL: 'HEAL',
    SHIELD_SLAM: 'SHIELD_SLAM',
    REFORGE: 'REFORGE',
    BLOOD_LEAP: 'BLOOD_LEAP',
    ENRAGE: 'ENRAGE',
    LONGSHOT: 'LONGSHOT',
    DOUBLE_DRAW: 'DOUBLE_DRAW',
    HUNT: 'HUNT',
    TALON_STRIKE: 'TALON_STRIKE',
    DISTILL: 'DISTILL',
    OVERCHARGE: 'OVERCHARGE',
    EXTRACTION: 'EXTRACTION',
    OUTBREAK: 'OUTBREAK'
};

// Single source of truth for skill balance
export const SKILL_DATA = {
    FIREBALL: {
        cost: 6,
        damage: 8,
        icon: 'ability_1',
        color: 0xff4400,
        name: 'Fireball',
        desc: 'Deal 8 damage to enemy'
    },
    HEAL: {
        cost: 6,
        heal: 10,
        icon: 'ability_2',
        color: 0x44ff44,
        name: 'Heal',
        desc: 'Restore 10 HP'
    },
    BLOOD_LEAP: {
        cost: 6,
        range: 3,
        maxRage: 20,
        rageStep: 5,
        discount: 1,
        icon: 'BLOODSTONE',
        color: 0xff8764,
        name: 'Blood Leap',
        get desc() {
            return `Swap the Bloodstone with a gem up to ${this.range} steps away. Count across and down. `
                + 'Once per turn, outside Enrage. Spends all Rage. No move or HP cost.';
        }
    },
    ENRAGE: {
        cost: 0,
        firstHP: 2,
        firstPercent: 150,
        percentStep: 50,
        firstLength: 3,
        nextLength: 2,
        maxLength: 5,
        icon: 'enchanted_SWORD',
        color: 0xff482c,
        name: 'Enrage',
        desc: 'Drag from the Bloodstone through 3–5 Swords or Bows. Turn corners. Release to attack. '
            + 'Chain 2–5 for no moves. HP cost doubles, damage rises by 50 points. No healing or new Block.'
    },
    REFORGE: {
        name: 'Reforge',
        cost: 6,
        icon: 'ability_reforge',
        color: 0xf3cb82,
        desc: 'Turn your reserve into a Sword, Shield or Bow. Costs no moves. Keep it across turns.'
    },
    SHIELD_SLAM: {
        cost: 8, // Mana Cost
        shieldCost: 6, // Block/Shield Cost
        damage: 14,
        icon: 'ability_3',
        color: 0x2222aa,
        name: 'Shield Slam',
        desc: 'Spend 6 Block to deal 14 DMG.'
    },
    LONGSHOT: {
        cost: 5,
        range: 3,
        extended: 5,
        icon: 'ability_4',
        name: 'Longshot',
        desc: 'Swap gems 2–3 spaces apart in a line. Spend an arrow to reach 4–5 instead of saving Mana. '
            + 'Costs 1 move. Choose one shot per turn.'
    },
    DOUBLE_DRAW: {
        cost: 7,
        minSize: 4,
        icon: 'double_draw',
        name: 'Double Draw',
        desc: 'Plan two adjacent swaps on four different cells. Both must build the same match of 4+. '
            + 'Confirm for 1 move. Choose one shot per turn.'
    },
    HUNT: {
        cost: 4,
        icon: 'falcon_strike',
        frame: 0,
        name: 'Hunt',
        desc: 'Mark an unlocked gem as extra Prey.\nThe mark stays until caught.'
    },
    TALON_STRIKE: {
        cost: 6,
        icon: 'falcon_strike',
        frame: 4,
        name: 'Talon Strike',
        desc: `Remove a marked gem for ${PREY.direct} piercing DMG.\nFire its special effect without making a match.`
    },
    DISTILL: {
        cost: 4,
        icon: 'POTION',
        name: 'Distill',
        desc: 'Prepare a brew without matching Potions.\nRequires an empty flask.'
    },
    OVERCHARGE: {
        cost: 6,
        icon: 'enchanted_MANA',
        name: 'Overcharge',
        desc: 'Double your prepared brew.\nCan only be used once per brew.'
    },
    EXTRACTION: {
        cost: 3,
        damagePerStack: 1,
        healRatio: 1.5,
        icon: 'ability_5', // Placeholder
        color: 0x88ff00,
        name: 'Extraction',
        get desc() {
            return 'Consume all ☣️. Deal 1 DMG per stack.\n'
                + `Heal for ${this.healRatio * 100}% of enemy HP lost, rounded down.`;
        }
    },
    OUTBREAK: {
        cost: 8,
        transmuteCount: 3,
        threshold: 6, // Toxin Threshold for Extra Move
        icon: 'ability_6', // Placeholder
        color: 0x44cc00,
        name: 'Outbreak',
        desc: 'Convert 3 gems into [icon:icon_potion].\nAt 6+ ☣️ gain 1 Move (subject to the turn limit).'
    }
};

export const MOVESET_TYPES = {
    ATTACK: 'ATTACK',
    DEFEND: 'DEFEND',
    BUFF: 'BUFF',
    DEBUFF: 'DEBUFF'
};

export const GRID_STATUS = {
    LOCKED: 'LOCKED',
    TRASH: 'TRASH'
};

// Gravity and refill start together. Keep the same settling margin before checking the next wave.
export const GEM_DROP = Object.freeze({ delay: 200, duration: 400, ease: 'Bounce.easeOut' });
export const GRID_SETTLE_MS = GEM_DROP.delay + GEM_DROP.duration + 300;

export const GAME_SETTINGS = {
    MAX_MANA: 15,
    MAX_BONUS_MOVES: 2,
    MAX_MOVES: 3,
    GRID_ROWS: 8,
    GRID_COLS: 8,
    REFILL_MATCH_CHANCE: 0.5, // Chance (0.0 - 1.0) to allow a new gem to create an immediate match during refill
    VULNERABLE_MULTIPLIER: 1.25, // 25% extra damage taken
    GRID_SCALE: 1.65, // Scale for Grid and Tokens
    MAP_SCALE: 1.2    // Scale for Map nodes (separate from Grid)
};

// A fixed board piece. Never add it to the gem bag or mastery pool.
export const BLOODSTONE = { type: 'BLOODSTONE', stepHP: 2, maxSteps: 2 };

export const GEM_TYPES = {
    SWORD: 'SWORD',
    SHIELD: 'SHIELD',
    POTION: 'POTION',
    MANA: 'MANA',
    COIN: 'COIN',
    BOW: 'BOW', // New Type
    EMPTY: 'EMPTY'
};

export const STATUS_TYPES = {
    BLEED: 'BLEED',
    REGEN: 'REGEN',
    THORNS: 'THORNS',
    FOCUS: 'FOCUS',
    CRITICAL: 'CRITICAL',
    BARRICADE: 'BARRICADE', // Block retention
    VULNERABLE: 'VULNERABLE', // New Debuff
    WEAKNESS: 'WEAKNESS', // Deals 25% less damage
    STRENGTH: 'STRENGTH',
    GREED_CURSE: 'GREED_CURSE',
    TOXIN: 'TOXIN', // New
    INVULNERABLE: 'INVULNERABLE' // Blocks 1 hit completely
};

// New Match Mastery Constants
export const MATCH_MASTERY = {
    SWORD_BLEED: 'SWORD_BLEED',
    SWORD_CRUSH: 'SWORD_CRUSH',
    SHIELD_THORNS: 'SHIELD_THORNS',
    SHIELD_WALL: 'SHIELD_WALL',
    POTION_REGEN: 'POTION_REGEN',
    POTION_PURIFY: 'POTION_PURIFY',
    MANA_FOCUS: 'MANA_FOCUS',
    COIN_CRIT: 'COIN_CRIT',
    BOW_RUPTURE: 'BOW_RUPTURE'
};

export const POTION_DATA = {
    HEAL: {
        id: 'potion_heal', name: 'Health Potion', type: 'POTION', value: 20, cost: 30,
        effect: 'Heal 20 HP', color: 0xff0000, icon: '❤️'
    },
    MANA: {
        id: 'potion_mana', name: 'Mana Potion', type: 'POTION', value: 10, cost: 40,
        effect: 'Gain up to 10 Mana', color: 0x0000ff, icon: '💧'
    },
    STRENGTH: {
        id: 'potion_strength', name: 'Strength Potion', type: 'POTION', value: 2, cost: 50,
        effect: '+2 per Sword on next match', color: 0xffaa00, icon: '💪'
    }
};
