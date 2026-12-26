import { SKILL_DATA, ENTITIES, GAME_SETTINGS, GEM_TYPES, STATUS_TYPES, PREY, QUIVER } from '../core/Constants.js';

const bladeCap = 8;
const spellstringDamage = 5;
export const HOURGLASS_BLEED = 6;

// Both accepted swaps and Enrage can spend the final move. Only swaps can be reverted.
export function triggerHourglass(manager, swap) {
    const state = manager.turnState;
    state.crimsonDelta = null;
    if (manager.currentMoves !== 0 || state.crimsonTriggered) return false;
    const status = manager.player.statusManager;
    const before = status.getStack('BLEED');
    status.applyStack('BLEED', HOURGLASS_BLEED);
    const delta = status.getStack('BLEED') - before;
    if (swap) state.crimsonDelta = delta;
    if (swap?.accepted && delta > 0) manager.battleStats?.recordRelic('crimson_hourglass', 'swap');
    state.crimsonTriggered = true;
    return delta > 0;
}

export function relicStatus(id, combat) {
    const turn = combat?.turnState;
    const relic = RELICS[id];
    if (!turn || !relic) return null;
    if (id === 'phantom_gloves') {
        return { label: combat.scene?.gridLogic?.freeSetupUsed ? 'Free swap spent · paid swaps available'
            : 'First special + ordinary setup is free' };
    }
    if (relic.turnFlag && turn[relic.turnFlag]) return { spent: true, label: 'Used this turn' };
    if (relic.hooks?.onCombatStart || (id === 'cracked_shield' && combat.hasDefended)) {
        return { spent: true, label: 'Used this battle' };
    }
    if (id === 'gamblers_die'
        && combat.bonusMoves >= GAME_SETTINGS.MAX_BONUS_MOVES) {
        return { spent: true, label: 'Bonus move cap reached' };
    }
    if (combat.turn !== ENTITIES.PLAYER) return null;
    if (id === 'greed_pact') return { label: turn.goldCollected ? 'Safe this turn' : 'Match Coins this turn' };
    if (id === 'tortoise_shell') return { label: turn.damageDealt ? 'Sword matched · no Block' : 'Block pending' };
    if (relic.chargeFlag) {
        const charged = !!turn[relic.chargeFlag];
        return { charged, label: charged ? relic.chargedHint : relic.waitingHint };
    }
    if (relic.turnFlag) return { label: relic.hint?.(turn) ?? 'Ready this turn' };
    return null;
}

function chooseLuckyGem(manager) {
    const grid = manager.scene?.gridLogic;
    const ids = new Set(grid?.getMatchableIds?.() ?? []);
    const reachable = grid?.grid?.flat().filter(tile => tile && ids.has(tile.id)) ?? [];
    const types = [...new Set(reachable.map(tile => tile.type))];
    if (!types.length) return null;
    const pool = types.length > 1 ? types.filter(type => type !== manager.lastLuckyGem) : types;
    return pool[Math.floor(Math.random() * pool.length)];
}

export const RELICS = {
    'twisted_compass': {
        name: 'Twisted Compass',
        icon: '🧭',
        type: 'PASSIVE',
        major: true,
        requiresAny: ['SWORD', 'MANA'],
        description: 'Match a Flaming Sword or Arcane Crystal by moving it. Its beam follows your swap direction.'
    },
    'blast_buckler': {
        name: 'Blast Buckler',
        icon: '💥',
        type: 'PASSIVE',
        requiresAny: ['SWORD', 'BOW', 'MANA'],
        turnFlag: 'bucklerUsed',
        block: 4,
        description: 'Blast 2+ Shields in the first wave of a swap for +4 Block. Once per turn.'
    },
    'merchants_blade': {
        name: "Merchant's Blade",
        description: `First Coin match each turn deals 1 DMG per Gold gained (up to ${bladeCap}). Keep the Gold.`,
        icon: '🗡️',
        type: 'PASSIVE',
        turnFlag: 'bladeUsed',
        hooks: {
            onCoinMatch: (combat, gold) => {
                const { turnState, turn } = combat.manager;
                if (turn !== ENTITIES.PLAYER || turnState.bladeUsed) return false;
                turnState.bladeUsed = true;
                const damage = Math.min(gold, bladeCap);
                combat.log(`Merchant's Blade turns ${gold} Gold into ${damage} base DMG.`);
                combat.enemy.takeDamage(damage, combat.player);
                return true;
            }
        }
    },
    'spellstring': {
        name: 'Spellstring',
        description: `Cast a skill, then match Bows this turn for +${spellstringDamage} piercing DMG. Once per turn.`,
        icon: '🪄',
        type: 'PASSIVE',
        damage: spellstringDamage,
        turnFlag: 'spellstringUsed',
        chargeFlag: 'castSkill',
        waitingHint: 'Cast a skill first',
        chargedHint: `Next Bow match · +${spellstringDamage} piercing DMG`
    },
    'gamblers_die': {
        name: "Gambler's Die",
        description: 'Match the lucky gem type for +1 Move once per turn. Rerolls each turn. Move cap applies.',
        icon: '🎲',
        type: 'PASSIVE',
        turnFlag: 'dieUsed',
        hint: turn => turn.luckyGem ? 'Lucky gem · ' + turn.luckyGem : 'No target this turn',
        hooks: {
            onTurnStart: combat => {
                const manager = combat.manager;
                const type = chooseLuckyGem(manager);
                manager.turnState.luckyGem = type;
                manager.lastLuckyGem = type;
                if (type) combat.log(`Gambler's Die · Match ${type} for +1 Move.`);
            },
            onMatchGroup: (combat, type) => {
                const manager = combat.manager;
                const state = manager.turnState;
                if (state.dieUsed || type !== state.luckyGem || manager.endingAfterCascade) return false;
                if (!manager.grantBonusMove("Gambler's Die")) return false;
                state.dieUsed = true;
                return true;
            }
        }
    },
    'vampire_ring': {
        name: 'Vampire Ring',
        description: 'Heal 2 HP per gem type with 4+ matched tiles in a wave. Separate groups count together.',
        icon: '💍',
        color: 0xff0000,
        type: 'PASSIVE',
        // Hook logic will be handled by CombatManager looking up this ID
        hooks: {
            onMatch: (combat, count, type, source) => {
                if (count >= 4 && !combat.player.enraged) {
                    if (combat.player.currentHP < combat.player.maxHP) {
                        combat.manager.battleStats?.recordRelic('vampire_ring', source);
                    }
                    combat.player.heal(2, 'Vampire Ring');
                    combat.log('Vampire Ring healed 2 HP!');
                    return true; // Triggered
                }
                return false;
            }
        }
    },
    'golden_idol': {
        retired: true,
        name: 'Golden Idol',
        description: 'Gain 5 extra [icon:icon_coin] after winning a battle.',
        icon: '🗿',
        color: 0xffd700,
        type: 'PASSIVE',
        hooks: {
            onVictory: (combat) => {
                combat.player.addGold(5);
                combat.log('Golden Idol: +5 [icon:icon_coin]');
                return true;
            }
        }
    },
    'spiked_shield': {
        name: 'Spiked Shield',
        description: 'Reflects 3 damage when attacked while has at least 1[icon:icon_shield].',
        icon: '🛡️',
        type: 'PASSIVE',
        hooks: {
            onDefend: (combat, damage, hadBlock) => {
                const hasBlock = hadBlock ?? (combat.player.block > 0);
                if (hasBlock) {
                    combat.enemy.takeDamage(3); // Fixed thorns damage
                    combat.log('Spiked Shield reflected 3 [icon:icon_sword]!');
                    return true;
                }
                return false;
            }
        }
    },
    'phantom_gloves': {
        requiresConsent: true,
        name: 'Phantom Gloves',
        description: 'Swap without matching for 1 move. First special + ordinary setup each battle is free.',
        icon: '👻',
        color: 0xE4ACE4,
        type: 'PASSIVE',
        hooks: {} // Logic handled in GridData
    },
    'crimson_hourglass': {
        major: true,
        turnFlag: 'crimsonTriggered',
        name: 'Crimson Hourglass',
        description: 'Start with 4 Moves. Spending your last Move applies 6🩸 once per turn.',
        icon: '⏳',
        color: 0x990000,
        type: 'PASSIVE',
        hooks: {
            onTurnStart: (combat) => {
                combat.maxMoves = 4;
                combat.currentMoves = 4;
                // Add tracking flag to turnState
                if (combat.manager && combat.manager.turnState) {
                    combat.manager.turnState.crimsonTriggered = false;
                }
                combat.log('Crimson Hourglass: +1 Move. Beware the cost!');
                return true;
            },
            onSwap: (combat, swap = {}) => triggerHourglass(combat.manager, swap),
            onSwapReverted: (combat) => {
                const state = combat.manager.turnState;
                // Refund only what this swap added, even at the Bleed cap.
                if (state.crimsonDelta == null) return false;
                combat.player.statusManager.removeStack('BLEED', state.crimsonDelta);
                state.crimsonTriggered = false;
                state.crimsonDelta = null;
                return true;
            }
        }
    },
    'greed_pact': {
        major: true,
        name: 'Greed Pact',
        description: 'Coin matches give triple Gold. Take 5 DMG at turn end without a Coin match. Blasts do not count.',
        icon: '💰',
        color: 0xffd700,
        type: 'PASSIVE',
        hooks: {
            onTurnStart: (combat) => {
                // Apply visual marker status
                // We use applyStack to ensure it's visible. 1 Stack is enough.
                const hasCurse = combat.player.statusManager.getStack('GREED_CURSE') > 0;
                if (!hasCurse) {
                    combat.player.statusManager.applyStack('GREED_CURSE', 1);
                }
                return true;
            },
            onTurnPenalty: (combat) => {
                const cm = combat.manager;
                if (cm && cm.turnState && !cm.turnState.goldCollected) {
                    combat.log('Greed Curse claims its price: 5 DMG!', 'warning');
                    combat.player.takeDamage(5);
                    return true;
                }
                return false;
            }
        }
    },
    // Keep the save ID for Huntress checkpoints.
    'quiver_of_plenty': {
        name: "Hunter's Patience",
        description: `End with a base move left to bank 1 arrow (max ${QUIVER.capacity}). `
            + `Save ${QUIVER.discount} Mana or extend Longshot. `
            + `A shot making two matches or a ${QUIVER.perfectSize}+ adds ${QUIVER.perfectDamage} piercing damage.`,
        icon: '🏹',
        color: 0x228B22,
        type: 'PASSIVE',
        hooks: {}, // Handled in CombatManager
        heroSpecific: true
    },
    'marked_prey': {
        name: 'Marked Prey',
        description: `Marks and catches carry over. Match or strike for ${PREY.direct} piercing DMG, `
            + `blast for ${PREY.blast}. Catch ${PREY.count} for ${PREY.bonus} bonus DMG. New hunt next turn.`,
        icon: '🦅',
        color: 0xffc463,
        type: 'PASSIVE',
        hooks: {},
        heroSpecific: true
    },
    'experimental_formula': {
        name: 'Experimental Formula',
        description: 'Match Potions to brew instead of healing. Your next manual match picks the recipe. '
            + 'Blasts and cascades skip brewing.',
        icon: '⚗️',
        color: 0x73edbb,
        type: 'PASSIVE',
        hooks: {},
        heroSpecific: true
    },
    'corrupted_flask': {
        name: 'Corrupted Flask',
        description: 'Potion matches apply Toxin instead of healing.\n' +
            '3 / 4 / 5+ tiles give 3 / 5 / 8 ☣️.\nEvery 12 ☣️ deals 25 piercing DMG. Keep excess Toxin.',
        icon: '⚗️',
        type: 'PASSIVE',
        hooks: {}, // Handled in CombatManager
        heroSpecific: true
    },
    // Keep the original ID so existing Berserker checkpoints retain the starting passive.
    'blood_oath': {
        name: 'Blood Rage',
        get description() {
            const { maxRage, rageStep, discount } = SKILL_DATA.BLOOD_LEAP;
            return `Lose or spend 1 HP to gain 1 Rage (max ${maxRage}). Each ${rageStep} Rage saves ${discount} Mana `
                + 'on Blood Leap. Casting spends all Rage. Healing keeps it.';
        },
        icon: '🩸',
        color: 0xe74837,
        type: 'PASSIVE',
        heroSpecific: true,
        hooks: {}
    },
    'always_prepared': {
        name: 'Always Prepared',
        description: 'Start each battle with a Sword. Once per turn, swap your reserve into a match for 1 move. '
            + 'Keep the replaced gem until you use or reforge it.',
        icon: '⚔️',
        color: 0xf3cb82,
        type: 'PASSIVE',
        heroSpecific: true,
        hooks: {}
    },
    'enduring_guard': {
        retired: true,
        name: 'Enduring Guard',
        description: 'Keep half your Block at the start of your turn.',
        icon: '🛡️',
        color: 0x708090, // Slate Gray
        type: 'PASSIVE',
        hooks: {}, // Handled in Entity.resetBlock or CombatManager
        heroSpecific: true
    },
    'tortoise_shell': {
        name: 'Tortoise Shell',
        description: 'If you made no Sword match this turn, gain +5 [icon:icon_shield]',
        icon: '🐢',
        type: 'PASSIVE',
        hooks: {
            onTurnEnd: (combat) => {
                const cm = combat.manager;
                if (cm && cm.turnState && !cm.turnState.damageDealt) {
                    combat.player.addBlock(5);
                    combat.log('Tortoise Shell grants +5 Block!', 'relic');
                    return true;
                }
                return false;
            }
        }
    },
    'travelers_backpack': {
        name: 'Traveler\'s Backpack',
        description: 'Increases Max HP by 25.',
        icon: '🎒',
        type: 'PASSIVE',
        color: 0x8B5E3C,
        hooks: {
            onEquip: (manager) => {
                manager.player.maxHP += 25;
                manager.player.currentHP += 25;
                // manager.log('Traveler\'s Backpack: +25 Max HP'); // RunManager doesn't have log method easily accessible for UI, but console is fine
            }
        }
    },
    'phoenix_feather': {
        name: 'Phoenix Feather',
        description: 'If you would die, instead survive with 50% HP. (Consumed on use)',
        icon: '🪶',
        color: 0xFF8C1A,
        type: 'PASSIVE',
        hooks: {} // Logic in CombatManager.checkWinCondition
    },
    'healing_herb': {
        name: 'Healing Herb',
        description: 'Potion matches heal 2 extra HP. With Corrupted Flask they deal 2 damage instead.',
        icon: '🌿',
        type: 'PASSIVE',
        hooks: {} // Logic in CombatManager.resolveMatchGroup
    },
    'cracked_shield': {
        retired: true,
        name: 'Cracked Shield',
        description: 'Your first [icon:icon_shield] match of combat gives +50% Block.',
        icon: '🛡️', // Maybe broken shield icon if available?
        color: 0x8B6A4A,
        type: 'PASSIVE',
        hooks: {} // Logic in CombatManager
    },
    'heavy_plating': {
        name: 'Heavy Plating',
        description: 'Start each battle with 12 Block.',
        icon: '🧱',
        type: 'PASSIVE',
        hooks: {
            onCombatStart: combat => {
                combat.player.addBlock(12);
                combat.log('Heavy Plating grants 12 Block.');
                return true;
            }
        }
    },
    'mirror_armor': {
        name: 'Mirror Armor',
        description: 'End your turn dealing 1 DMG per 4 Block. Keep the Block.',
        icon: '🪞',
        type: 'PASSIVE',
        hooks: {
            afterTurnEnd: combat => {
                const damage = Math.floor(combat.player.block / 4);
                if (!damage) return false;
                combat.enemy.takeDamage(damage);
                combat.log(`Mirror Armor reflects ${damage} DMG.`);
                return true;
            }
        }
    },
    'mana_battery': {
        name: 'Mana Battery',
        description: 'Start each battle with 5 Mana.',
        icon: '🔋',
        type: 'PASSIVE',
        hooks: {
            onCombatStart: combat => {
                combat.player.addMana(5);
                combat.log('Mana Battery grants 5 Mana.');
                return true;
            }
        }
    },
    'arcane_overflow': {
        name: 'Arcane Overflow',
        description: 'Mana matches deal 2 DMG per Mana above the cap.',
        icon: '⚡',
        type: 'PASSIVE',
        hooks: {
            onMatchGroup: (combat, type, overflow) => {
                if (type !== GEM_TYPES.MANA || overflow <= 0) return false;
                const damage = 2 * overflow;
                combat.enemy.takeDamage(damage, combat.player, { isSpell: true });
                combat.log(`Arcane Overflow converts ${overflow} excess Mana to ${damage} DMG.`);
                return true;
            }
        }
    },
    'golden_armor': {
        turnFlag: 'goldenArmor',
        name: 'Golden Armor',
        description: 'Your first Coin match each turn grants 6 Block.',
        icon: '🏅',
        type: 'PASSIVE',
        hooks: {
            onMatchGroup: (combat, type) => {
                const turn = combat.manager.turnState;
                if (type !== GEM_TYPES.COIN || turn.goldenArmor) return false;
                turn.goldenArmor = true;
                if (combat.player.enraged) return false;
                combat.player.addBlock(6);
                combat.log('Golden Armor grants 6 Block.');
                return true;
            }
        }
    },
    'serrated_fang': {
        turnFlag: 'serratedFang',
        name: 'Serrated Fang',
        description: 'First Sword match each turn adds 1 Bleed, or 3 if already bleeding.',
        icon: '🦷',
        type: 'PASSIVE',
        hooks: {
            onMatchGroup: (combat, type) => {
                const turn = combat.manager.turnState;
                if (type !== GEM_TYPES.SWORD || turn.serratedFang) return false;
                turn.serratedFang = true;
                const status = combat.enemy.statusManager;
                const bleed = status.getStack(STATUS_TYPES.BLEED) > 0 ? 3 : 1;
                status.applyStack(STATUS_TYPES.BLEED, bleed);
                combat.log(`Serrated Fang adds ${bleed} Bleed.`);
                return true;
            }
        }
    },
    'regeneration_stone': {
        name: 'Regeneration Stone',
        description: 'At the start of your turn, heal 2 HP.',
        icon: '💎',
        color: 0x3FAF6C,
        type: 'PASSIVE',
        hooks: {
            onTurnStart: (combat) => {
                const manager = combat.manager;
                const regenerate = () => {
                    if (manager?.isDestroyed || manager?.turn === ENTITIES.ENDED || combat.player.isDead) return;
                    if (combat.player.currentHP < combat.player.maxHP) {
                        manager.battleStats?.recordRelic('regeneration_stone');
                    }
                    combat.player.heal(2, 'Regeneration Stone');
                    combat.log('Regeneration Stone: +2 HP');
                    combat.emitEvent('combat:player_heal', { value: 2, type: 'RELIC', skipAnimation: false });
                    combat.emitState();
                };
                if (manager?.scene?.time) {
                    manager.scene.time.delayedCall(500, regenerate);
                } else {
                    setTimeout(regenerate, 500);
                }
                return true;
            }
        }
    }
};
