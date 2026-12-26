import { GEM_TYPES } from '../core/Constants.js';
import { bagTypes } from '../logic/GemBag.js';

export const EQUIPMENT = [GEM_TYPES.SWORD, GEM_TYPES.SHIELD, GEM_TYPES.BOW];

export function reserveReady(combat) {
    return !!combat.reserve && !combat.isDestroyed && !combat.turnState?.exchanged
        && combat.currentMoves > 0 && combat.canInteract();
}

// Keep the target's ID so marks on the board resolve in the same wave as a normal match.
export function planExchange(combat, target, type = combat.reserve) {
    if (!target || !reserveReady(combat)) return null;
    const reforge = type !== combat.reserve;
    if (reforge && (!EQUIPMENT.includes(type) || !combat.skillSystem.canUseSkill('REFORGE'))) return null;
    const grid = combat.scene.gridLogic;
    const { r, c, id } = target;
    if (!Number.isInteger(r) || !Number.isInteger(c)) return null;
    const item = grid.getItemAt(r, c);
    if (!item || item.id !== id || !bagTypes.includes(item.type) || item.type === type
        || item.isLocked || item.isTrash || item.special || item.infected) return null;

    const tiles = grid.grid.map(row => row.slice());
    tiles[r][c] = { ...item, type };
    const coords = grid.getAllMatches(tiles);
    if (!coords.some(point => point.r === r && point.c === c)) return null;
    const matches = coords.map(({ r, c }) => ({ r, c, id: tiles[r][c].id, type: tiles[r][c].type }));
    const exchange = { r, c, id, type, next: item.type, reforge };
    return { tiles, matches, exchange };
}

export function exchangeReserve(combat, target, type = combat.reserve) {
    const plan = planExchange(combat, target, type);
    if (!plan) return false;
    if (plan.exchange.reforge && !combat.skillSystem.execute('REFORGE', type)) return false;
    combat.turnState.exchanged = true;
    combat.reserve = plan.exchange.next;
    combat.scene.gridLogic.exchangeReserve(plan);
    return true;
}
