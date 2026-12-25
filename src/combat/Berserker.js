import { BLOODSTONE, SKILL_DATA } from '../core/Constants.js';

const { ENRAGE, BLOOD_LEAP } = SKILL_DATA;
const directions = [[0, 1], [1, 0], [0, -1], [-1, 0]];

export function rage(player) {
    return Math.min(BLOOD_LEAP.maxRage, player.hpLost - player.rageSpentAt);
}

export function leapMana(player) {
    return BLOOD_LEAP.cost - Math.floor(rage(player) / BLOOD_LEAP.rageStep) * BLOOD_LEAP.discount;
}

// Costs bypass mitigation and on-hit reactions, but count towards Rage and the run's HP ledger.
export function spendHP(player, amount) {
    if (player.currentHP <= amount || player.isDead) return false;
    player.currentHP -= amount;
    player.hpLost += amount;
    player.battleStats?.recordHit(player.currentHP, 0);
    return true;
}

export function pathCost(player) {
    const depth = player.enrageDepth;
    return {
        hp: ENRAGE.firstHP * 2 ** depth,
        moves: depth ? 0 : 1,
        percent: ENRAGE.firstPercent + depth * ENRAGE.percentStep,
        min: depth ? ENRAGE.nextLength : ENRAGE.firstLength
    };
}

export function destinations(grid, leap) {
    const start = grid.bloodstone?.();
    if (!start) return [];
    const radius = leap ? BLOOD_LEAP.range : 1;
    const result = [];
    grid.grid.forEach((row, r) => row.forEach((tile, c) => {
        if (Math.abs(start.r - r) + Math.abs(start.c - c) > radius) return;
        if (tile.isLocked || tile.isTrash || tile.type === BLOODSTONE.type || tile.type === 'EMPTY'
            || tile.type === 'TRASH') return;
        result.push({ r, c, id: tile.id });
    }));
    return result;
}

export function sameCell(a, b) {
    return !!a && !!b && a.r === b.r && a.c === b.c && a.id === b.id;
}

// Only show branches that can reach the minimum. The board is at most five steps deep here.
export function nextTiles(grid, start, tiles, min) {
    if (!start || tiles.length >= ENRAGE.maxLength) return [];
    const last = tiles.at(-1) ?? start;
    const options = [];
    for (const [dr, dc] of directions) {
        const r = last.r + dr;
        const c = last.c + dc;
        const item = grid.getItemAt(r, c);
        if (!item || item.isLocked || item.isTrash || !['SWORD', 'BOW'].includes(item.type)) continue;
        if (tiles.some(t => t.id === item.id)) continue;
        const tile = { r, c, id: item.id, type: item.type };
        if (tiles.length + 1 >= min || nextTiles(grid, start, [...tiles, tile], min).length) options.push(tile);
    }
    return options;
}

export function canChain(combat) {
    const { player, turnState, currentMoves, scene } = combat;
    const { hp, min, moves } = pathCost(player);
    if (player.isDead || player.currentHP <= hp || currentMoves < moves) return false;
    if (!player.enraged && turnState?.usedEnrage) return false;
    const grid = scene.gridLogic;
    return nextTiles(grid, grid.bloodstone?.(), [], min).length > 0;
}

// Rebuild from live tiles at confirmation, including the origin and every ID.
export function planPath(combat, target) {
    const grid = combat.scene.gridLogic;
    const start = grid.bloodstone();
    const cost = pathCost(combat.player);
    if (!sameCell(start, target?.start) || !canChain(combat) || !Array.isArray(target.tiles)
        || target.tiles.length < cost.min || target.tiles.length > ENRAGE.maxLength) return null;
    const tiles = [];
    for (const point of target.tiles) {
        const next = nextTiles(grid, start, tiles, cost.min).find(t => sameCell(t, point));
        if (!next) return null;
        tiles.push(next);
    }
    return { start, tiles, ...cost };
}
