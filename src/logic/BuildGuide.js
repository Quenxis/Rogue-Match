import { runManager } from '../core/RunManager.js';
import { SPECIALS } from './SpecialGems.js';
import { RELICS } from '../data/relics.js';
import { masteryManager, TRIGGERS } from './MasteryManager.js';

export const gemNames = {
    SWORD: 'Sword', BOW: 'Bow', SHIELD: 'Shield', POTION: 'Potion', MANA: 'Mana', COIN: 'Coin'
};

// Only relics directly triggered by matching these gems. Turn-end effects stay in All relics.
const matchRelics = {
    SWORD: ['serrated_fang'],
    BOW: ['spellstring'],
    SHIELD: ['cracked_shield'],
    POTION: ['corrupted_flask', 'healing_herb'],
    MANA: ['arcane_overflow'],
    COIN: ['golden_armor', 'greed_pact', 'merchants_blade']
};

function relatedRelics(type, size) {
    const ids = [...matchRelics[type]];
    if (size >= 4) ids.push('vampire_ring');
    ids.push('gamblers_die', 'experimental_formula');
    return ids.filter(id => runManager.hasRelic(id));
}

function owned() {
    return Array.from(runManager.matchMasteries, id => masteryManager.getTrait(id))
        .filter(trait => trait && masteryManager.isAvailableToHero(trait));
}

function coverage(trait, ids) {
    if (trait.trigger === TRIGGERS.PASSIVE) return [3, 4, 5];
    return [3, 4, 5].filter(n => masteryManager.bestMatchTrigger(trait.type, ids, n) === trait.trigger);
}

function range(sizes) {
    const first = sizes[0];
    const last = sizes.at(-1);
    if (last === 5) return `${first}+`;
    return first === last ? String(first) : `${first}–${last}`;
}

export function buildEntries(filter, size = 3) {
    const entries = [];
    if (filter !== 'RELICS') {
        for (const trait of owned()) {
            const sizes = coverage(trait, runManager.matchMasteries);
            if (filter !== 'ALL' && (trait.type !== filter || !sizes.includes(size))) continue;
            const trigger = trait.trigger === TRIGGERS.PASSIVE ? 'Passive' : `Match ${range(sizes)}`;
            entries.push({ ...trait, label: `${trigger}   ·   Rank ${trait.rank}` });
        }
    }
    const relics = filter === 'RELICS' ? runManager.getRelics()
        : filter === 'ALL' ? [] : relatedRelics(filter, size);
    for (const id of relics) {
        const relic = RELICS[id];
        if (!relic) continue;
        const label = relic.major ? 'Major relic' : relic.heroSpecific ? 'Hero relic' : 'Relic';
        entries.push({ ...relic, id, label });
    }
    return entries;
}

// These are explanations of existing interactions, never modifiers to the draft or damage.
const pairings = [
    ['merchants_blade', 'greed_pact', 'Your first 3 Coins already reach the Blade’s 8 damage cap.'],
    ['merchants_blade', 'coin_uncommon_pockets', 'Extra Gold from Deep Pockets adds damage up to the cap.'],
    ['merchants_blade', 'golden_armor', 'Your first Coin match both attacks and adds Block.'],
    ['spellstring', 'mana_battery', 'Opening Mana helps you cast before your first Bow match.'],
    ['spellstring', 'quiver_of_plenty', 'Line up Bows with a shot to trigger Spellstring on the same move.'],
    ['serrated_fang', 'sword_rare_serrated_edge', 'Serrated Edge applies Bleed before the Fang checks for it.'],
    ['mirror_armor', 'tortoise_shell', 'The Shell adds Block before Mirror Armor deals damage.'],
    ['mirror_armor', 'heavy_plating', 'Opening Block can fuel Mirror Armor on turn one.'],
    ['mirror_armor', 'golden_armor', 'Your first Coin match adds Block for Mirror Armor.'],
    ['mirror_armor', 'enduring_guard', 'Keep Block between turns for another Mirror Armor hit.'],
    ['greed_pact', 'tortoise_shell', 'Skip Sword matches and the Shell can absorb the 5 damage penalty.'],
    ['blood_oath', 'regeneration_stone', 'Healing at turn start keeps your Rage.'],
    ['blood_oath', 'vampire_ring', 'Vampire Ring heals only outside Enrage. Healing keeps your Rage.'],
    ['arcane_overflow', 'mana_uncommon_flow', 'Extra Mana from Essence Flow counts toward overflow.'],
    ['arcane_overflow', 'mana_battery', 'Starting Mana leaves less room before your matches overflow.'],
    ['healing_herb', 'corrupted_flask', 'With Corrupted Flask, the herb deals damage instead of healing.'],
    ['mana_battery', 'mana_epic_surge', 'Starting Mana can power up an early Mana Surge.'],
    ['golden_armor', 'warrior_countercut', 'A Coin match can meet the Block requirement for Countercut.'],
    ['greed_pact', 'coin_uncommon_pockets', 'Greed Pact also triples the extra Gold from this Mastery.']
];

function pairing(id) {
    for (const [a, b, text] of pairings) {
        const other = id === a ? b : id === b ? a : null;
        if (!other || !(runManager.hasRelic(other) || runManager.hasMastery(other))) continue;
        return { name: (RELICS[other] ?? masteryManager.getTrait(other)).name, text };
    }
    return null;
}

function masteryNote(trait) {
    const ids = new Set([...runManager.matchMasteries, trait.id]);
    const sizes = coverage(trait, ids);
    const label = `${gemNames[trait.type]}   ·   Match ${range(sizes)}`;
    const sameGem = owned().filter(other => other.type === trait.type);
    const displaced = sameGem.filter(other => coverage(other, ids).length
        < coverage(other, runManager.matchMasteries).length);
    if (displaced.length) {
        const names = displaced.map(t => t.name).join(' + ');
        return { label, text: `Replaces ${names} only on these matches.` };
    }
    const pair = pairing(trait.id);
    if (pair) return { label, text: pair.text };
    const together = sameGem.filter(t => sizes.some(n => coverage(t, ids).includes(n)));
    if (together.length) {
        const extra = together.length > 1 ? ` and ${together.length - 1} more` : '';
        return { label, text: `Can trigger alongside ${together[0].name}${extra}.` };
    }
    if (sameGem.length) return { label, text: 'Adds a new match size. Your other tiers stay active.' };
    return { label, text: `Your first ${gemNames[trait.type]} Mastery this run.` };
}

export function getRewardNote(choice) {
    const p = runManager.player;
    switch (choice.type) {
        case 'TRAIT':
            return masteryNote(masteryManager.getTrait(choice.id));
        case 'RELIC': {
            const relic = RELICS[choice.id];
            if (runManager.shapeRun && choice.id === 'blast_buckler') {
                return { label: 'Special gems', text: 'Beams, Bombs and Novas can all blast Shields.' };
            }
            if (relic?.requiresAny) {
                const compatible = relic.requiresAny.filter(t => runManager.enchanted[t] > 0);
                const names = compatible.map(t => SPECIALS[t].name).join(' · ');
                return { label: relic.major ? 'Major · Compatible gems' : 'Compatible gems', text: names };
            }
            if (choice.id === 'phantom_gloves') {
                return { label: 'Set up a combo', text: 'Move a gem into position. Check the cost before swapping.' };
            }
            const trio = ['merchants_blade', 'greed_pact', 'golden_armor'];
            if (trio.includes(choice.id) && trio.every(id => id === choice.id || runManager.hasRelic(id))) {
                return {
                    label: 'First Coin match each turn', text: '3 Coins give 9+ Gold, 8 base damage and 6 Block.'
                };
            }
            const pair = pairing(choice.id);
            if (pair) return { label: 'With ' + pair.name, text: pair.text };
            const synergy = gemSynergies[choice.id];
            if (synergy && runManager.enchanted[synergy[0]]) {
                return { label: 'With ' + SPECIALS[synergy[0]].name, text: synergy[1] };
            }
            if (choice.id === 'travelers_backpack') {
                return { label: 'After equipping', text: `${p.currentHP + 25} / ${p.maxHP + 25} HP` };
            }
            if (relic?.major) return { label: 'Major relic', text: 'Always active once taken. Check the trade-off before choosing.' };
            return { label: 'After equipping', text: `Relics   ${p.relics.length} → ${p.relics.length + 1}` };
        }
        case 'GOLD':
            return { label: 'After collecting', text: `${p.gold} → ${p.gold + choice.value} Gold` };
        case 'POTION':
            return { label: 'Potion belt', text: `${p.potions.length} → ${p.potions.length + 1} of 3 slots filled` };
        case 'HEAL':
        case 'MAX_HP': {
            const max = p.maxHP + (choice.type === 'MAX_HP' ? choice.value : 0);
            const hp = Math.min(max, p.currentHP + choice.value);
            return { label: 'After collecting', text: `${p.currentHP}/${p.maxHP} → ${hp}/${max} HP` };
        }
    }
}

const gemSynergies = {
    spellstring: ['BOW', 'Cast before matching the Arrow. Blasted Bows alone do not spend the bonus.'],
    arcane_overflow: ['MANA', 'Blasts can fill your Mana. Only a Mana match pays overflow damage.'],
    healing_herb: ['POTION', 'Match the Flask for the herb bonus. Infected gems alone do not trigger it.'],
    serrated_fang: ['SWORD', 'Match the Flaming Sword to apply Bleed. Blast hits alone do not count.'],
    spiked_shield: ['SHIELD', 'Converted Shields can form a match and protect you before a hit.'],
    merchants_blade: ['COIN', 'Converted Coins can form a match and fire the Blade, even in a cascade.'],
    golden_armor: ['COIN', 'New Coins can trigger the Armor by forming a match after the fall.'],
    greed_pact: ['COIN', 'A cascade of converted Coins counts for the Pact. Blast hits alone do not.'],
    mirror_armor: ['SHIELD', 'Extra Shield matches can fuel your end-of-turn hit.'],
    tortoise_shell: ['BOW', 'Swords destroyed by the explosion do not break the Shell bonus.']
};
