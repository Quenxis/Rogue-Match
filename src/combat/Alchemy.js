import { EVENTS, GAME_SETTINGS, STATUS_TYPES } from '../core/Constants.js';

export const RECIPES = {
    SWORD: { name: 'Acid Bomb', amount: 8, unit: 'DMG' },
    BOW: { name: 'Poison Arrow', amount: 4, unit: 'Toxin' },
    SHIELD: { name: 'Iron Skin', amount: 8, unit: 'Block' },
    MANA: { name: 'Arcane Elixir', amount: 3, unit: 'Mana' },
    COIN: { name: 'Liquid Gold', amount: 10, unit: 'Gold' },
    POTION: { name: 'Elixir of Life', amount: 10, unit: 'HP' }
};

export function brewBonus(type, strength) {
    const { amount, unit } = RECIPES[type];
    return `+${amount * strength} ${unit}`;
}

// A direct swap resolves one recipe. The first selected gem is now at the second endpoint.
export function brewStep({ brew: strength, player }, matches, swap) {
    if (!strength) return matches.some(m => m.type === 'POTION') ? { next: 1, note: 'Brew ready' } : null;
    const at = (r, c) => matches.find(m => m.r === r && m.c === c && RECIPES[m.type])?.type;
    const type = swap && (at(swap.r2, swap.c2) || at(swap.r1, swap.c1));
    if (!type) return null;
    const recipe = RECIPES[type];
    const full = recipe.amount * strength;
    let amount = full;
    if (type === 'MANA') amount = Math.min(full, Math.max(0, GAME_SETTINGS.MAX_MANA - player.mana));
    if (type === 'POTION') amount = Math.min(full, Math.max(0, player.maxHP - player.currentHP));
    const note = `${recipe.name} · +${amount} ${recipe.unit}` + (amount < full ? ' (capped)' : '');
    return { next: 0, type, amount, note };
}

export function resolveBrew(combat, step) {
    const { player, enemy } = combat;
    if (!step || player.isDead) return;
    combat.brew = step.next;
    combat.notifyRelic('experimental_formula');
    combat.logger.log(step.note, 'relic');
    const { type, amount } = step;
    switch (type) {
        case 'SWORD':
            if (!enemy.isDead) enemy.takeDamage(amount, player);
            break;
        case 'BOW':
            if (enemy.isDead) break;
            enemy.statusManager.applyStack(STATUS_TYPES.TOXIN, amount);
            combat.events.emit(EVENTS.TOXIN_APPLIED);
            combat.checkToxinOverdose(true);
            break;
        case 'SHIELD':
            player.addBlock(amount);
            break;
        case 'MANA':
            player.addMana(amount);
            break;
        case 'COIN':
            player.addGold(amount);
            break;
        case 'POTION':
            if (amount) player.heal(amount, RECIPES.POTION.name);
            break;
    }
}
