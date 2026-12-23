
/**
 * @file MasteryManager.js
 * @description Manages Gem Mastery Traits, their definitions, and execution logic.
 */

import { GEM_TYPES, STATUS_TYPES, EVENTS, MOVESET_TYPES, SKILL_DATA } from '../core/Constants.js';
import { EventBus } from '../core/EventBus.js';
import { logManager } from '../core/LogManager.js';
import { runManager } from '../core/RunManager.js';

export const RARITY = {
    UNCOMMON: 'UNCOMMON',
    RARE: 'RARE',
    EPIC: 'EPIC',
    LEGENDARY: 'LEGENDARY'
};

export const TRIGGERS = {
    MATCH_3: 'MATCH_3',
    MATCH_4: 'MATCH_4',
    MATCH_5: 'MATCH_5', // 5+
    PASSIVE: 'PASSIVE',
    ON_SWAP: 'ON_SWAP'
};

export class MasteryManager {
    constructor() {
        this.traits = new Map(); // Base cards for drafts.
        this.ranks = new Map();
        this._initializeTraits();
    }

    _initializeTraits() {
        this._registerBowTraits();
        this._registerHeroTraits();

        // --- SWORDS ---
        this.registerTrait({
            id: 'sword_uncommon_sharpening_stone',
            name: 'Sharpening Stone',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.PASSIVE,
            values: [1, 2, 3],
            description: amount => `[icon:icon_sword] matches deal +${amount} Damage.`,
            execute: (context, amount) => ({ damageMod: amount })
        });
        this.registerTrait({
            id: 'sword_uncommon_lightweight_hilt',
            name: 'Lightweight Hilt',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.MATCH_3,
            values: [1, 2, 3],
            description: amount => `Gain ${amount} Gold per [icon:icon_sword] match (Match-3 tier).`,
            execute: (context, amount) => {
                if (context.player) {
                    context.player.addGold(amount);
                    (context.logger ?? logManager).log(`Lightweight Hilt: +${amount} Gold`, 'gold');
                }
            }
        });
        this.registerTrait({
            id: 'sword_rare_serrated_edge',
            name: 'Serrated Edge',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [2, 4, 6],
            description: amount => `Match-4 [icon:icon_sword] applies ${amount} Bleed.`,
            execute: (context, amount) => {
                const { enemy } = context;
                if (enemy) {
                    enemy.statusManager.applyStack(STATUS_TYPES.BLEED, amount);
                    (context.logger ?? logManager).log(`Serrated Edge: Applied ${amount} Bleed`, 'mastery');
                }
            }
        });
        this.registerTrait({
            id: 'sword_rare_heavy_pommel',
            name: 'Heavy Pommel',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [50, 75, 100],
            description: amount => `Match-4 [icon:icon_sword] deals +${amount}% Damage.`,
            execute: (context, amount) => ({ damageMult: 1 + amount / 100 })
        });
        this.registerTrait({
            id: 'sword_rare_parry',
            name: 'Parry',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [2, 5, 8],
            description: amount => `Match-4 [icon:icon_sword] deals +${amount} DMG but you take 1 DMG.`,
            execute: (context, amount) => {
                if (context.player) context.player.takeDamage(1);
                return { damageFlat: amount };
            }
        });
        this.registerTrait({
            id: 'sword_epic_executioner',
            name: 'Executioner',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.EPIC,
            trigger: TRIGGERS.MATCH_5,
            values: [2, 2.5, 3],
            description: amount => `Match-5 [icon:icon_sword] deals ${amount}x Damage if enemy HP < 50%.`,
            execute: (context, amount) => {
                const { enemy } = context;
                if (enemy && (enemy.currentHP / enemy.maxHP) < 0.5) {
                    (context.logger ?? logManager).log(`Executioner: ${amount}x Damage!`, 'mastery');
                    return { damageMult: amount };
                }
                return {};
            }
        });

        // --- SHIELDS ---
        this.registerTrait({
            id: 'shield_uncommon_reinforced',
            name: 'Reinforced Steel',
            type: GEM_TYPES.SHIELD,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.PASSIVE,
            values: [1, 2, 3],
            description: amount => `[icon:icon_shield] grants +${amount} Block.`,
            execute: (context, amount) => ({ blockMod: amount })
        });
        this.registerTrait({
            id: 'shield_rare_spiked_rim',
            name: 'Spiked Rim',
            type: GEM_TYPES.SHIELD,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [3, 5, 7],
            description: amount => `Match-4 [icon:icon_shield] grants ${amount} Thorns.`,
            execute: (context, amount) => {
                if (context.player) context.player.statusManager.applyStack(STATUS_TYPES.THORNS, amount);
            }
        });
        this.registerTrait({
            id: 'shield_rare_phalanx',
            name: 'Phalanx',
            type: GEM_TYPES.SHIELD,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [50, 75, 100],
            description: amount => `Match-4 [icon:icon_shield] grants +${amount}% Block.`,
            execute: (context, amount) => ({ blockMult: 1 + amount / 100 })
        });
        this.registerTrait({
            id: 'shield_epic_fortress',
            name: 'Fortress',
            type: GEM_TYPES.SHIELD,
            rarity: RARITY.EPIC,
            trigger: TRIGGERS.MATCH_5,
            values: [0, 3, 6],
            description: amount => 'Match-5 [icon:icon_shield] blocks the next hit'
                + (amount ? ` and grants ${amount} Mana.` : '.'),
            execute: (context, amount) => {
                (context.logger ?? logManager).log('Fortress: Applied Banefire (Invulnerable)!', 'mastery');
                context.player?.statusManager.applyStack(STATUS_TYPES.INVULNERABLE, 1);
                if (amount) context.player?.addMana(amount);
            }
        });

        // --- POTIONS ---
        this.registerTrait({
            id: 'potion_uncommon_larger',
            name: 'Larger Flasks',
            type: GEM_TYPES.POTION,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.PASSIVE,
            values: [2, 3, 4],
            description: amount => `[icon:icon_potion] heals +${amount} HP or adds +${amount} Toxin with Corrupted Flask.`,
            execute: (context, amount) => ({ healMod: amount })
        });
        this.registerTrait({
            id: 'potion_rare_regeneration',
            name: 'Regeneration',
            type: GEM_TYPES.POTION,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [3, 4, 5],
            description: amount => `Match-4 [icon:icon_potion] grants ${amount} Regen.`,
            execute: (context, amount) => {
                if (context.player) context.player.statusManager.applyStack(STATUS_TYPES.REGEN, amount);
            }
        });
        this.registerTrait({
            id: 'potion_rare_purification',
            name: 'Purification',
            type: GEM_TYPES.POTION,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [1, 2, 3],
            description: amount => `Match-4 [icon:icon_potion] removes ${amount} of each debuff.`,
            execute: (context, amount) => {
                if (context.player) context.player.statusManager.cleanse(amount);
            }
        });
        this.registerTrait({
            id: 'potion_rare_fire',
            name: 'Alchemist Fire',
            type: GEM_TYPES.POTION,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [5, 9, 13],
            description: amount => `Match-4 [icon:icon_potion] deals ${amount} Damage.`,
            execute: (context, amount) => {
                if (context.enemy && context.player) {
                    context.enemy.takeDamage(amount, context.player);
                }
            }
        });

        // --- MANA ---
        this.registerTrait({
            id: 'mana_uncommon_flow',
            name: 'Essence Flow',
            type: GEM_TYPES.MANA,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.PASSIVE,
            values: [1, 2, 3],
            description: amount => `Gain +${amount} Mana from [icon:icon_mana] matches.`,
            execute: (context, amount) => ({ manaMod: amount })
        });
        this.registerTrait({
            id: 'mana_rare_focus',
            name: 'Deep Focus',
            type: GEM_TYPES.MANA,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [0, 3, 6],
            description: amount => `Match-4 [icon:icon_mana] grants 1 Focus${amount ? ` and ${amount} Block` : ""}.`,
            execute: (context, amount) => {
                context.player?.statusManager.applyStack(STATUS_TYPES.FOCUS, 1);
                if (amount) context.player?.addBlock(amount);
            }
        });

        // --- COINS ---
        this.registerTrait({
            id: 'coin_uncommon_pockets',
            name: 'Deep Pockets',
            type: GEM_TYPES.COIN,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.PASSIVE,
            values: [1, 3, 5],
            description: amount => `Gain +${amount} Gold per [icon:icon_coin] match.`,
            execute: (context, amount) => ({ goldMod: amount })
        });
        this.registerTrait({
            id: 'coin_uncommon_lucky',
            name: 'Lucky Coin',
            type: GEM_TYPES.COIN,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.MATCH_4,
            values: [0, 3, 6],
            description: amount => `Match-4 [icon:icon_coin] grants 1 Critical${amount ? ` and ${amount} Block` : ""}.`,
            execute: (context, amount) => {
                context.player?.statusManager.applyStack(STATUS_TYPES.CRITICAL, 1);
                if (amount) context.player?.addBlock(amount);
            }
        });
        this.registerTrait({
            id: 'coin_rare_bribe',
            name: 'Bribe',
            type: GEM_TYPES.COIN,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [1, 2, 3],
            description: amount => `Match-4 [icon:icon_coin] applies ${amount} Weakness (-25% DMG).`,
            execute: (context, amount) => {
                if (context.enemy) context.enemy.statusManager.applyStack(STATUS_TYPES.WEAKNESS, amount);
                (context.logger ?? logManager).log('Bribe: Enemy is Weakened!', 'gold');
            }
        });
        this.registerTrait({
            id: 'coin_rare_investment',
            name: 'Investment',
            type: GEM_TYPES.COIN,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_5,
            values: [10, 20, 30],
            description: amount => `Match-5 [icon:icon_coin] grants Interest (+${amount}% Gold post-combat, stackable).`,
            execute: (context, amount) => {
                if (context.combatManager) {
                    if (!context.combatManager.interest) context.combatManager.interest = 0;
                    context.combatManager.interest += amount / 100;
                    (context.logger ?? logManager).log('Investment: Interest increased!', 'gold');
                }
            }
        });
        this.registerTrait({
            id: 'coin_rare_midas_touch',
            name: 'Midas Touch',
            type: GEM_TYPES.COIN,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [1, 2, 3],
            description: amount => `Match-4 [icon:icon_coin] turns ${amount} random `
                + (amount === 1 ? 'gem' : 'gems') + ' into Coins. On a direct swap, the first is a Midas Coin.',
            execute: (context, amount) => {
                const convert = async grid => {
                    const converted = await grid.transmuteRandomGems(amount, GEM_TYPES.COIN, {
                        enchantFirst: context.directSwap,
                        duringMatch: !!context.beforeGravity,
                        preModificationCallback: targets => new Promise(resolve => {
                            if (!targets.length) return resolve();
                            const timeout = setTimeout(resolve, 3000);
                            EventBus.emit(EVENTS.MIDAS_TOUCH_CAST, {
                                sourceTiles: context.matchTiles ?? [],
                                targets,
                                onComplete: () => {
                                    clearTimeout(timeout);
                                    resolve();
                                }
                            });
                        })
                    });
                    if (converted.length) (context.logger ?? logManager).log(`Midas Touch: ${converted.length} converted!`, 'gold');
                };
                if (context.beforeGravity) context.beforeGravity(convert);
                else if (window.grid) return convert(window.grid);
            }
        });

        // --- NEW ADDITIONS ---
        this.registerTrait({
            id: 'sword_epic_vampiric_blade',
            name: 'Vampiric Blade',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.EPIC,
            trigger: TRIGGERS.MATCH_5,
            values: [50, 75, 100],
            description: amount => `Match-5 [icon:icon_sword] heals for ${amount}% of enemy HP lost.`,
            execute: (context, amount) => ({ lifesteal: amount / 100 })
        });

        this.registerTrait({
            id: 'sword_rare_blade_waltz',
            name: 'Blade Waltz',
            type: GEM_TYPES.SWORD,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [0, 2, 4],
            description: amount => 'Match-4 [icon:icon_sword] refunds 1 Move (turn limit applies)'
                + (amount ? ` and grants ${amount} Mana.` : '.'),
            execute: (context, amount) => {
                context.combatManager?.grantBonusMove('Blade Waltz');
                if (amount) context.player?.addMana(amount);
            }
        });

        this.registerTrait({
            id: 'mana_epic_surge',
            name: 'Mana Surge',
            type: GEM_TYPES.MANA,
            rarity: RARITY.EPIC,
            trigger: TRIGGERS.MATCH_5,
            values: [2, 3, 4],
            description: amount => `Match-5 [icon:icon_mana] deals DMG equal to ${amount}x Current Mana.`,
            execute: (context, amount) => {
                if (context.player && context.enemy) {
                    const dmg = context.player.mana * amount;
                    if (dmg > 0) {
                        context.enemy.takeDamage(dmg, context.player, { isSpell: true });
                        (context.logger ?? logManager).log(`Mana Surge: ${dmg} DMG!`, 'mastery');
                    }
                }
            }
        });

        this.registerTrait({
            id: 'shield_epic_barricade',
            name: 'Barricade',
            type: GEM_TYPES.SHIELD,
            rarity: RARITY.EPIC,
            trigger: TRIGGERS.MATCH_5,
            values: [0, 5, 10],
            description: amount => 'Match-5 [icon:icon_shield] '
                + (amount ? `grants ${amount} Block and ` : '') + 'keeps Block for 1 turn.',
            execute: (context, amount) => {
                if (context.player) {
                    context.player.statusManager.applyStack(STATUS_TYPES.BARRICADE, 1);
                    if (amount) context.player.addBlock(amount);
                    (context.logger ?? logManager).log('Barricade active!', 'mastery');
                }
            }
        });
    }

    _registerBowTraits() {
        this.registerTrait({
            id: 'bow_barbed_tips',
            name: 'Barbed Tips',
            type: GEM_TYPES.BOW,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.PASSIVE,
            values: [2, 4, 6],
            description: amount => `[icon:icon_bow] deals +${amount} piercing DMG if the enemy has Block.`,
            condition: ({ enemy }) => enemy.block > 0,
            execute: (_, amount) => ({ damageMod: amount })
        });
        this.registerTrait({
            id: 'bow_recover_arrows',
            name: 'Recover Arrows',
            type: GEM_TYPES.BOW,
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.MATCH_3,
            values: [1, 2, 3],
            description: amount => `Match-3 [icon:icon_bow] grants ${amount} Mana.`,
            execute: ({ player }, amount) => { player.addMana(amount); }
        });
        this.registerTrait({
            id: 'bow_rupture',
            name: 'Rupture',
            type: GEM_TYPES.BOW,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [1, 2, 3],
            description: amount => `Match-4 [icon:icon_bow] applies ${amount} Vulnerable after the shot.`,
            execute: (_, amount) => ({ status: STATUS_TYPES.VULNERABLE, stacks: amount })
        });
        this.registerTrait({
            id: 'bow_pinning_shot',
            name: 'Pinning Shot',
            type: GEM_TYPES.BOW,
            rarity: RARITY.RARE,
            trigger: TRIGGERS.MATCH_4,
            values: [1, 2, 3],
            description: amount => `Match-4 [icon:icon_bow] applies ${amount} Weakness after the shot.`,
            execute: (_, amount) => ({ status: STATUS_TYPES.WEAKNESS, stacks: amount })
        });
        this.registerTrait({
            id: 'bow_broadhead',
            name: 'Broadhead',
            type: GEM_TYPES.BOW,
            rarity: RARITY.EPIC,
            trigger: TRIGGERS.MATCH_5,
            values: [5, 9, 13],
            description: amount => `Match-5 [icon:icon_bow] deals +${amount} piercing DMG and applies 2 Bleed.`,
            execute: (_, amount) => ({ damageMod: amount, status: STATUS_TYPES.BLEED, stacks: 2 })
        });
    }

    _registerHeroTraits() {
        const passive = trait => this.registerTrait({
            rarity: RARITY.UNCOMMON,
            trigger: TRIGGERS.PASSIVE,
            ...trait
        });
        passive({
            id: 'warrior_brace',
            name: 'Brace',
            heroId: 'warrior',
            type: GEM_TYPES.SHIELD,
            values: [2, 3, 4],
            description: amount => `[icon:icon_shield] grants +${amount} Block if the enemy plans to attack.`,
            condition: ({ enemy }) => enemy.currentIntent?.type === MOVESET_TYPES.ATTACK,
            execute: (_, amount) => ({ blockMod: amount })
        });
        passive({
            id: 'warrior_countercut',
            name: 'Countercut',
            heroId: 'warrior',
            type: GEM_TYPES.SWORD,
            values: [2, 4, 6],
            description: amount => `[icon:icon_sword] deals +${amount} DMG while you have at least 6 Block.`,
            condition: ({ player }) => player.block >= 6,
            execute: (_, amount) => ({ damageMod: amount })
        });
        const maxSwords = SKILL_DATA.AIMED_SHOT.maxSwords;
        passive({
            id: 'huntress_clear_sight',
            name: 'Clear Sight',
            heroId: 'huntress',
            type: GEM_TYPES.BOW,
            values: [2, 4, 6],
            description: amount => `[icon:icon_bow] deals +${amount} piercing DMG with ${maxSwords} or fewer Swords on the board.`,
            condition: ({ combatManager }) => combatManager.skillSystem.getSwordCount() <= maxSwords,
            execute: (_, amount) => ({ damageMod: amount })
        });
        passive({
            id: 'huntress_draw',
            name: 'Quick Draw',
            heroId: 'huntress',
            type: GEM_TYPES.SWORD,
            values: [1, 2, 3],
            description: amount => `[icon:icon_sword] matches grant ${amount} Mana.`,
            execute: ({ player }, amount) => { player.addMana(amount); }
        });
        passive({
            id: 'doctor_antidote',
            name: 'Antidote',
            heroId: 'plague_doctor',
            type: GEM_TYPES.POTION,
            values: [2, 3, 4],
            description: amount => `[icon:icon_potion] grants ${amount} Block if the enemy already has Toxin.`,
            condition: ({ enemy }) => enemy.statusManager.getStack(STATUS_TYPES.TOXIN) > 0,
            execute: ({ player }, amount) => { player.addBlock(amount); }
        });
        passive({
            id: 'doctor_scalpel',
            name: 'Septic Blade',
            heroId: 'plague_doctor',
            type: GEM_TYPES.SWORD,
            values: [2, 4, 6],
            description: amount => `[icon:icon_sword] deals +${amount} DMG against enemies with at least 6 Toxin.`,
            condition: ({ enemy }) => enemy.statusManager.getStack(STATUS_TYPES.TOXIN) >= 6,
            execute: (_, amount) => ({ damageMod: amount })
        });
    }

    isAvailableToHero(trait) {
        return !trait.heroId || trait.heroId === runManager.selectedHeroId;
    }

    registerTrait(trait) {
        const { values, description, execute, ...base } = trait;
        // The card, preview and combat handler share the same value at each rank.
        const ranks = values ? values.map((value, index) => ({
            ...base,
            rank: index + 1,
            description: description(value),
            execute: context => execute(context, value)
        })) : [{ ...trait, rank: 1 }];
        this.ranks.set(trait.id, ranks);
        this.traits.set(trait.id, ranks[0]);
    }

    getTrait(id) {
        const rank = runManager.masteryRanks.get(id) ?? 1;
        return this.ranks.get(id)?.[rank - 1];
    }

    nextRank(id) {
        const current = this.getTrait(id);
        if (!current || !runManager.hasMastery(id) || !this.isAvailableToHero(current)) return null;
        return this.ranks.get(id)[current.rank] ?? null;
    }

    upgrade(id) {
        const next = this.nextRank(id);
        if (!next) return false;
        runManager.masteryRanks.set(id, next.rank);
        return true;
    }

    getTraitsForGem(gemType, trigger) {
        return Array.from(runManager.matchMasteries, id => this.getTrait(id))
            .filter(trait => trait?.type === gemType && trait.trigger === trigger && this.isAvailableToHero(trait));
    }

    // A longer match falls back to the highest tier owned for this gem.
    bestMatchTrigger(gemType, ownedTraitIds, matchSize) {
        const eligible = new Set();
        for (const id of ownedTraitIds) {
            const trait = this.getTrait(id);
            if (trait?.type === gemType && this.isAvailableToHero(trait)) eligible.add(trait.trigger);
        }
        for (const size of [5, 4, 3]) {
            const trigger = TRIGGERS['MATCH_' + size];
            if (matchSize >= size && eligible.has(trigger)) return trigger;
        }
        return null;
    }

    triggerBestMatch(gemType, ownedTraitIds, context) {
        const trigger = this.bestMatchTrigger(gemType, ownedTraitIds, context.matchSize);
        return trigger ? this.triggerTraits(trigger, gemType, ownedTraitIds, context) : [];
    }

    triggerTraits(trigger, gemType, ownedTraitIds, context) {
        const results = [];

        ownedTraitIds.forEach(id => {
            const trait = this.getTrait(id);
            if (trait?.type === gemType && trait.trigger === trigger && this.isAvailableToHero(trait)) {
                if (trait.condition && !trait.condition(context)) return;
                context.onTrait?.(trait);
                (context.logger ?? logManager).log(`Trait Triggered: ${trait.name}`, 'mastery');
                const result = trait.execute(context);
                if (result) results.push(result);
            }
        });

        return results;
    }
}

export const masteryManager = new MasteryManager();
