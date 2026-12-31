
/**
 * @file RewardService.js
 * @description Logic for generating loot drafts (Traits, Currency, Consumables).
 */

import { masteryManager, RARITY } from '../logic/MasteryManager.js';
import { runManager } from '../core/RunManager.js';
import { POTION_DATA } from '../core/Constants.js';
import { ACTS } from '../data/acts.js';

export const FORGE_TRADE_COST = 15;

export const REWARD_TYPES = {
    TRAIT: 'TRAIT',
    POTION: 'POTION',
    GOLD: 'GOLD',
    HEAL: 'HEAL',
    MAX_HP: 'MAX_HP'
};

// [Rare chance for slot 2, Rare-or-better chance for slot 3, Epic chance within slot 3 roll]
export const DRAFT_RATES = {
    early: [0.10, 0.30, 0],
    late: [0.30, 0.75, 0.10],
    forest: [0.50, 0.90, 0.22]
};

function prefer(pool, predicate) {
    const matches = pool.filter(predicate);
    return matches.length ? matches : pool;
}

export class RewardService {

    // The current win is counted when the node is completed, after the player picks a reward.
    victoryPlan(nodeType, completedBattles, actIndex, completedInAct) {
        if (nodeType === 'BOSS') {
            if (actIndex === ACTS.length - 1) return { victory: true };
            return { relic: true, mastery: true };
        }
        if (nodeType === 'ELITE') return { relic: true, mastery: false };
        if (nodeType === 'BATTLE' && completedInAct === 1) {
            return runManager.shapeRun ? { mastery: false } : { mastery: false, gemBag: true };
        }
        if (nodeType === 'BATTLE' && actIndex === 0 && completedInAct === 2) {
            return runManager.shapeRun ? { mastery: false, goldOnly: true } : { mastery: false, enchant: 2 };
        }
        const win = completedBattles + 1;
        return { mastery: nodeType === 'BATTLE' && (win <= 3 || win % 2 === 1) };
    }

    forgeGold(count) {
        return runManager.shapeRun ? count * 15 : 0;
    }

    forgeTradeGold(count) {
        if (!runManager.shapeRun || count < 2) return null;
        return this.forgeGold(count) - FORGE_TRADE_COST;
    }

    treasure() {
        const ids = runManager.getAvailableRelicIds(false, runManager.getAllStartingRelics());
        return ids.length ? { type: 'RELIC', id: ids[Math.floor(Math.random() * ids.length)] }
            : { type: REWARD_TYPES.GOLD, value: 50 };
    }

    generateSupplies() {
        const coins = { type: REWARD_TYPES.GOLD, value: 10, title: 'Coin Pouch', description: 'Gain 10 Gold.' };
        if (runManager.player.potions.length >= 3) {
            const missing = runManager.player.maxHP - runManager.player.currentHP;
            if (missing <= 0) return [coins];
            const heal = Math.min(10, missing);
            const bandages = { type: REWARD_TYPES.HEAL, value: heal, title: 'Bandages', description: `Heal ${heal} HP.` };
            return [coins, bandages];
        }
        const pool = Object.values(POTION_DATA);
        pool.splice(Math.floor(Math.random() * pool.length), 1);
        return [coins, ...pool.map(potion => ({
            type: REWARD_TYPES.POTION, potion, title: potion.name, description: potion.effect
        }))];
    }

    /**
     * Generates 3 reward options for the player.
     * @param {number} tier - Current Run Tier (affects rarity)
     * @returns {Array} - Array of 3 Reward Objects
     */
    generateRewards(tier = 1) {
        const rates = runManager.currentActIndex > 0
            ? DRAFT_RATES.forest
            : tier >= 5 ? DRAFT_RATES.late : DRAFT_RATES.early;
        const [rare, power, epic] = rates;
        const rewards = [this._generateUtilityReward(tier)];
        const drafted = [];
        for (const [threshold, epicChance] of [[rare, 0], [power, epic]]) {
            const roll = Math.random();
            const rarity = roll < epicChance ? RARITY.EPIC : roll < threshold ? RARITY.RARE : RARITY.UNCOMMON;
            const opening = runManager.currentActIndex === 0 && tier === 0;
            const choice = this._generateTraitReward(rarity, drafted, opening);
            rewards.push(choice);
            if (choice.type === REWARD_TYPES.TRAIT) drafted.push(choice);
        }
        runManager.previousDraft = drafted.map(choice => choice.id);
        return rewards;
    }

    _generateUtilityReward(tier) {
        const roll = Math.random();
        const heal = Math.min(15, runManager.player.maxHP - runManager.player.currentHP);
        if (roll < 0.4 || (roll < 0.7 && heal <= 0)) {
            return {
                type: REWARD_TYPES.GOLD,
                value: 20 + (tier * 5),
                title: 'Coin Pouch',
                description: `Gain ${20 + (tier * 5)} Gold.`
            };
        } else if (roll < 0.7) {
            return {
                type: REWARD_TYPES.HEAL,
                value: heal,
                title: 'Bandages',
                description: `Heal ${heal} HP.`
            };
        } else {
            return {
                type: REWARD_TYPES.MAX_HP,
                value: 2,
                title: 'Vitality',
                description: 'Gain +2 Max HP.'
            };
        }
    }

    _generateTraitReward(rarity, drafted, opening) {
        const available = Array.from(masteryManager.traits.values()).filter(trait =>
            runManager.supportsUpgrade(trait.id) && masteryManager.isAvailableToHero(trait)
            && !runManager.matchMasteries.has(trait.id)
            && !drafted.some(choice => choice.id === trait.id)
        );
        // Exhausted pools fall back to another non-Epic trait, never unlock Epics early.
        let candidates = [];
        for (const group of [rarity, RARITY.UNCOMMON, RARITY.RARE]) {
            candidates = available.filter(trait => trait.rarity === group);
            if (candidates.length) break;
        }
        if (candidates.length === 0) {
            // Fallback if collected everything in this pool
            return {
                type: REWARD_TYPES.GOLD,
                value: 50,
                title: 'Coin Pouch',
                description: 'Gain 50 Gold (No Traits available).'
            };
        }

        candidates = prefer(candidates, trait => !runManager.previousDraft.includes(trait.id));
        if (opening && !drafted.some(choice => choice.heroId)) {
            candidates = prefer(candidates, trait => trait.heroId);
        }
        candidates = prefer(candidates, trait => !drafted.some(choice => choice.gemType === trait.type));
        const selected = candidates[Math.floor(Math.random() * candidates.length)];

        return {
            type: REWARD_TYPES.TRAIT,
            id: selected.id,
            heroId: selected.heroId,
            rarity: selected.rarity,
            gemType: selected.type,
            title: selected.name,
            description: selected.description
        };
    }
}

export const rewardService = new RewardService();
