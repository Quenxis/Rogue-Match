import { QUIVER, SKILL_DATA, STATUS_TYPES, ENTITIES } from '../core/Constants.js';

const { LONGSHOT, DOUBLE_DRAW } = SKILL_DATA;
export const isShot = id => id === 'LONGSHOT' || id === 'DOUBLE_DRAW';
export const sameGem = (a, b) => !!a && !!b && a.r === b.r && a.c === b.c && a.id === b.id;
export const touches = (pair, tile) => pair.some(point => sameGem(point, tile));

export function canBank(combat) {
    // All generated moves are spent after base moves. Free swaps consume neither.
    return combat.turn === ENTITIES.PLAYER && combat.arrows !== undefined && combat.arrows < QUIVER.capacity
        && combat.currentMoves > combat.bonusMoves && !combat.player.isDead && !combat.enemy.isDead;
}

export function shotPrice(combat, skill, extended = false) {
    const { player, arrows, useDiscount } = combat;
    const base = SKILL_DATA[skill].cost;
    const focus = player.statusManager.getStack(STATUS_TYPES.FOCUS);
    const discount = !extended && useDiscount && arrows > 0 && focus < 2;
    const mana = Math.floor((base - (discount ? QUIVER.discount : 0)) * Math.max(0, 1 - focus / 2));
    return { mana, arrow: !!(extended || discount), extended };
}

export function payShot(combat, shot) {
    combat.player.mana -= shot.mana;
    if (shot.arrow) combat.arrows--;
    combat.player.statusManager.consumeStacks(STATUS_TYPES.FOCUS);
    combat.turnState.castSkill = true;
    combat.turnState.fired = true;
}

function exchange(board, [a, b]) {
    const first = board[a.r][a.c];
    board[a.r][a.c] = board[b.r][b.c];
    board[b.r][b.c] = first;
}

export function projectedBoard(grid, pairs) {
    const board = grid.grid.map(row => row.slice());
    for (const pair of pairs) exchange(board, pair);
    return board;
}

function direction([a, b]) {
    return { r1: a.r, c1: a.c, r2: b.r, c2: b.c };
}

export function shotSwap(shot) {
    const [first, second] = shot.pairs;
    return { ...direction(first), second: second && direction(second), shot, accepted: true };
}

// The two placements must be distinct members of one connected scoring group, including L and T shapes.
function evaluate(combat, grid, pairs, price) {
    const board = projectedBoard(grid, pairs);
    const matches = grid.getAllMatches(board).map(({ r, c }) => {
        const { type, id } = board[r][c];
        return { r, c, type, id };
    });
    if (!matches.length) return null;
    const groups = [];
    for (const type of new Set(matches.map(t => t.type))) {
        groups.push(...combat.findConnectedGroups(matches.filter(t => t.type === type)));
    }
    if (pairs.length === 2 && !groups.some(group => group.length >= DOUBLE_DRAW.minSize
        && pairs.every(pair => group.some(t => pair.some(p => t.r === p.r && t.c === p.c))))) return null;

    const perfect = groups.length > 1 || groups[0].length >= QUIVER.perfectSize;
    return { pairs, matches, perfect, ...price };
}

// A generator lets button availability stop at the first legal plan. Full enumeration is only needed for targeting.
export function* shotOptions(combat, skill) {
    const grid = combat.scene?.gridLogic;
    if (!isShot(skill) || !combat.player.skills.includes(skill) || !grid?.getAllMatches
        || combat.turn !== ENTITIES.PLAYER || combat.turnState?.fired || combat.currentMoves < 1
        || grid.pendingResolution || grid.isDestroyed || combat.player.isDead || combat.enemy.isDead) return;
    const price = shotPrice(combat, skill);
    if (combat.player.mana < price.mana) return;
    const extended = shotPrice(combat, skill, true);
    const reach = combat.arrows && combat.player.mana >= extended.mana ? LONGSHOT.extended : LONGSHOT.range;
    const adjacent = new Map();
    const available = tile => tile && !tile.isLocked && !tile.isTrash && tile.type !== 'TRASH' && tile.type !== 'EMPTY';
    for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cols; c++) {
            const item = grid.getItemAt(r, c);
            if (!available(item)) continue;
            const a = { r, c, id: item.id };
            if (skill === 'LONGSHOT') {
                for (let step = 2; step <= reach; step++) {
                    for (const [y, x] of [[r + step, c], [r, c + step]]) {
                        const other = grid.getItemAt(y, x);
                        if (!available(other) || item.type === other.type) continue;
                        const pair = [a, { r: y, c: x, id: other.id }];
                        const plan = evaluate(combat, grid, [pair], step > LONGSHOT.range ? extended : price);
                        if (plan) yield plan;
                    }
                }
            } else {
                // Both swaps must supply the same gem type. Index each undirected pair under both of its types.
                for (const [y, x] of [[r + 1, c], [r, c + 1]]) {
                    const other = grid.getItemAt(y, x);
                    if (!available(other) || item.type === other.type) continue;
                    const pair = [a, { r: y, c: x, id: other.id }];
                    const candidates = new Set([...(adjacent.get(item.type) ?? []), ...(adjacent.get(other.type) ?? [])]);
                    for (const first of candidates) {
                        if (pair.some(t => touches(first, t))) continue;
                        const plan = evaluate(combat, grid, [first, pair], price);
                        if (plan) yield plan;
                    }
                    for (const type of [item.type, other.type]) {
                        if (!adjacent.has(type)) adjacent.set(type, []);
                        adjacent.get(type).push(pair);
                    }
                }
            }
        }
    }
}

// Neither the preview nor the caller is authoritative for costs, tile identities or damage.
export function confirmShot(combat, skill, pending) {
    if (combat.skillSystem.targetSkill !== skill || !Array.isArray(pending?.pairs)) return null;
    for (const shot of shotOptions(combat, skill)) {
        if (shot.pairs.length !== pending.pairs.length || shot.mana !== pending.mana || shot.arrow !== pending.arrow) {
            continue;
        }
        if (shot.pairs.every(pair => pending.pairs.some(other => Array.isArray(other) && other.length === 2
            && pair.every(point => touches(other, point))))) return shot;
    }
    return null;
}
