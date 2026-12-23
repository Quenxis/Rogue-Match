import { GEM_TYPES, STATUS_TYPES } from '../core/Constants.js';
import { previewTechnique as previewForest } from './ForestTechniques.js';

const gems = new Set(Object.values(GEM_TYPES).filter(type => type !== GEM_TYPES.EMPTY));

// An intent owns its progress. Never put mutable progress on the shared moveset.
export function prepareTechnique(intent, grid, charge) {
    if (['SOUL_ROOTS', 'HEART_PULSE', 'PICKPOCKET', 'REASSEMBLE'].includes(intent.technique)) {
        const ids = new Set(grid?.getMatchableIds?.() ?? []);
        const reachable = grid?.grid?.flat().filter(tile => ids.has(tile.id)) ?? [];
        const types = [...new Set(reachable.map(tile => tile.type))];
        if (intent.technique === 'PICKPOCKET' || intent.technique === 'REASSEMBLE') {
            const counters = intent.technique === 'PICKPOCKET' ? [GEM_TYPES.COIN] : [GEM_TYPES.SWORD, GEM_TYPES.BOW];
            // Keep the basic attack or Block if there is no immediate counter on the board.
            if (!counters.some(type => types.includes(type))) delete intent.technique;
            else intent.counters = counters;
            return;
        }
        const pulse = intent.technique === 'HEART_PULSE';
        const targets = [];
        const limit = pulse ? intent.required : intent.rootCount;
        while (types.length && targets.length < limit) {
            targets.push(types.splice(Math.floor(Math.random() * types.length), 1)[0]);
        }
        if (pulse) {
            intent.requiredTypes = targets;
            intent.rootBonus = charge?.bonus ?? 0;
            intent.exposeHeart = charge?.expose ?? false;
        } else {
            intent.roots = targets;
        }
        intent.matchedTypes = new Set();
    }
    if (intent.technique === 'CURSED_SEED' || intent.technique === 'ACID_POOL') {
        const ids = grid?.getMatchableIds?.() ?? [];
        if (!ids.length) {
            // A board without a legal target should never punish the player.
            if (intent.technique === 'CURSED_SEED') {
                intent.value = 0;
                intent.text = 'Cursed Seed fizzled';
            }
            delete intent.technique;
            return;
        }
        intent.seedId = ids[Math.floor(Math.random() * ids.length)];
    }
}

export function recordTechniqueMatches(intent, matches) {
    if (!intent?.technique) return;
    for (const match of matches) {
        if (match.isTrash || !gems.has(match.type)) continue;
        if (intent.counters?.includes(match.type)) intent.broken = true;
        if (intent.technique === 'BERSERK' && match.type === GEM_TYPES.SWORD) intent.provoked = true;
        if (intent.coolants?.includes(match.type)) intent.matched = (intent.matched ?? 0) + 1;
        if (intent.seedId != null && match.id === intent.seedId) intent.broken = true;
        if (intent.technique === 'SAP_RISE' && match.type === GEM_TYPES.POTION) intent.broken = true;
        intent.matchedTypes?.add(match.type);
    }
}

function devourTargets(grid) {
    const targets = [];
    grid?.grid?.forEach((row, r) => row.forEach((item, c) => {
        if (item.type === GEM_TYPES.MANA && !item.isTrash) targets.push({ item, r, c });
    }));
    return targets;
}

export function previewTechnique(enemy, grid, moves, gold) {
    const intent = enemy.currentIntent;
    switch (intent?.technique ?? intent?.effect) {
        case 'ACID_POOL': {
            const active = !intent.broken && grid?.grid?.some(row =>
                row.some(tile => tile.id === intent.seedId && tile.type !== GEM_TYPES.EMPTY));
            return {
                name: 'Acid Pool', value: active ? intent.value : 0, seedId: active ? intent.seedId : null,
                countered: !active, cancelled: !active,
                description: 'Clear the gem marked in green this turn to cancel the attack. Blasts also work.',
                hint: active ? 'Acid ready' : 'Acid cleared · no attack'
            };
        }
        case 'PICKPOCKET': {
            const steal = intent.broken ? 0 : Math.min(gold, intent.steal);
            return {
                name: 'Pickpocket', value: intent.value, steal, countered: !steal,
                description: `Match Coins to stop the theft of up to ${intent.steal} Gold. The rat still attacks.`,
                hint: steal ? `${steal} Gold at risk` : 'Gold safe · attack remains'
            };
        }
        case 'REASSEMBLE':
            return {
                name: 'Reassemble', value: intent.value, heal: intent.broken ? 0 : intent.heal,
                countered: !!intent.broken,
                description: `Match Swords or Bows to stop up to ${intent.heal} healing. Block remains.`,
                hint: intent.broken ? 'Bones scattered · no healing' : 'Bones knitting'
            };
        case 'BERSERK': {
            const threshold = Math.floor(enemy.maxHP / 2);
            const enraged = enemy.currentHP <= threshold;
            const bonus = enraged ? intent.bonus : intent.provoked ? intent.swordBonus : 0;
            return {
                name: 'Berserk', value: intent.value + bonus, countered: !bonus,
                description: `Matching Swords adds ${intent.swordBonus} damage this turn. Bows do not provoke.`
                    + ` At ${threshold} HP or less, the Orc always gains ${intent.bonus} damage instead.`,
                hint: enraged ? `Enraged · +${bonus} DMG`
                    : bonus ? `Provoked · +${bonus} DMG` : 'Calm · avoid Swords'
            };
        }
        case 'INFERNO': {
            const max = intent.steps * intent.gemsPerStep;
            const count = Math.min(max, intent.matched ?? 0);
            const reduction = Math.floor(count / intent.gemsPerStep) * intent.reduction;
            return {
                name: 'Inferno', value: intent.value - reduction, countered: count === max,
                progress: `${count}/${max}`,
                description: `Match Mana, Coins or Potions. Every ${intent.gemsPerStep} such gems cut`
                    + ` ${intent.reduction} damage this turn, up to ${intent.steps} times. Cascades count.`,
                hint: count ? `Inferno · ${count}/${max} gems · −${reduction} DMG` : 'Inferno at full power'
            };
        }
        case 'RESONANCE':
            return {
                name: 'Prismatic Resonance', value: intent.value,
                description: `Turns up to ${intent.count} gems into Mana. Next turn the boss consumes all Mana gems.`,
                hint: `Leave ${enemy.manaDevourConfig.threshold} or fewer for Mana Devour`
            };
        case 'MANA_DEVOUR': {
            const { threshold, damagePerGem, healPerGem } = enemy.manaDevourConfig;
            const manaTargets = devourTargets(grid);
            const count = manaTargets.length;
            const countered = count <= threshold;
            const selfDamage = countered ? count * damagePerGem : 0;
            // Devour hits after the animation, one enemy turn-end decay later.
            const stillVulnerable = enemy.statusManager.getStack(STATUS_TYPES.VULNERABLE) > 1;
            const damage = stillVulnerable ? enemy.damageAfterVulnerability(selfDamage) : selfDamage;
            const heal = countered ? 0 : count * healPerGem;
            return {
                name: 'Mana Devour', value: 0, count, manaTargets, countered, selfDamage, heal,
                description: `Consumes all Mana gems. At ${threshold} or fewer the boss takes ${damagePerGem} damage`
                    + ` per gem and becomes Vulnerable. Above ${threshold} it heals ${healPerGem} per gem and gains Strength.`,
                hint: countered ? `${count} Mana · boss takes ${damage} DMG + Vulnerable`
                    : `${count} Mana · boss heals up to ${heal} HP + Strength`
            };
        }
        default:
            return previewForest(enemy, grid, moves);
    }
}
