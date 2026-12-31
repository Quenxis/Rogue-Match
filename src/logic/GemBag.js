import { GEM_TYPES } from '../core/Constants.js';

export const bagTypes = Object.values(GEM_TYPES).filter(type => type !== GEM_TYPES.EMPTY);
export const BAG_BASE = 6;
export const BAG_MIN = 5;
export const BAG_MAX = 8;
export const BAG_SIZE = BAG_BASE * bagTypes.length;

export function newGemBag() {
    return Object.fromEntries(bagTypes.map(type => [type, BAG_BASE]));
}

export function validGemBag(bag) {
    return !!bag && Object.keys(bag).length === bagTypes.length
        && bagTypes.every(type => Number.isInteger(bag[type]) && bag[type] >= BAG_MIN && bag[type] <= BAG_MAX)
        && bagTypes.reduce((sum, type) => sum + bag[type], 0) === BAG_SIZE;
}

// Draw with replacement. Keep the original gem order so a neutral bag preserves seeded boards.
export function gemPool(bag) {
    return bagTypes.flatMap(type => Array(bag[type]).fill(type));
}

export function offerGems(bag, random = Math.random) {
    const available = bagTypes.filter(type => bag[type] < BAG_MAX);
    const choices = [];
    while (choices.length < 3) {
        const index = Math.floor(random() * available.length);
        choices.push(available.splice(index, 1)[0]);
    }
    return choices;
}

export function canTrade(bag, add, remove, enchanted = {}) {
    return add !== remove && bagTypes.includes(add) && bagTypes.includes(remove)
        && bag[add] < BAG_MAX && bag[remove] > Math.max(BAG_MIN, enchanted[remove] ?? 0);
}

// Pick one complete offer uniformly from legal pairs, without changing the bag.
export function offerGemTrade(bag, enchanted, random = Math.random) {
    const offers = [];
    for (const add of bagTypes) {
        for (const remove of bagTypes) {
            if (canTrade(bag, add, remove, enchanted)) offers.push({ add, remove });
        }
    }
    return offers.length ? offers[Math.floor(random() * offers.length)] : null;
}

export function tradeGem(bag, choices, add, remove, enchanted) {
    if (!choices.includes(add) || !canTrade(bag, add, remove, enchanted)) return false;
    bag[add]++;
    bag[remove]--;
    return true;
}
