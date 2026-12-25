import { BLOODSTONE } from '../core/Constants.js';
import { bagTypes } from './GemBag.js';

export const SPECIALS = {
    SWORD: { name: 'Flaming Sword', color: 0xff7946, description: 'Burn through the entire row.' },
    BOW: { name: 'Explosive Arrow', color: 0xffbf4f, description: 'Blast the surrounding 3 × 3 area.' },
    MANA: { name: 'Arcane Crystal', color: 0xce90ff, description: 'Strike the entire column with lightning.' },
    SHIELD: { name: 'Magnetic Shield', color: 0x62cfff, description: 'Turn 2 nearby ordinary gems into Shields.' },
    COIN: { name: 'Midas Coin', color: 0xffe472, description: 'Turn 3 ordinary gems into Coins on a swap, 1 otherwise.' },
    POTION: {
        name: 'Plague Flask', color: 0x95ee66,
        description: 'Infect 2 ordinary gems. Clear each for 2 Toxin. At 12 Toxin deal 25 piercing damage.'
    }
};

export function emptyEnchants() {
    return Object.fromEntries(bagTypes.map(type => [type, 0]));
}

export function validEnchants(counts, bag) {
    return counts && bag && Object.keys(counts).length === bagTypes.length && bagTypes.every(type =>
        Number.isInteger(counts[type]) && counts[type] >= 0 && counts[type] <= bag[type]);
}

export function enchant(run, type, count) {
    if (!bagTypes.includes(type) || !Number.isInteger(count) || count < 1) return 0;
    const added = Math.min(count, run.gemBag[type] - run.enchanted[type]);
    run.enchanted[type] += added;
    return added;
}

export function enchantOffers(run, count, debug = false) {
    const room = type => run.gemBag[type] - run.enchanted[type];
    const available = bagTypes.filter(type => room(type) > 0);
    if (debug) return available;
    const offers = [];
    while (offers.length < 3 && available.length) {
        const full = available.filter(type => room(type) >= count);
        const pool = full.length ? full : available;
        const type = pool[Math.floor(Math.random() * pool.length)];
        offers.push(type);
        available.splice(available.indexOf(type), 1);
    }
    return offers;
}

// Shared by combat, the deterministic preview and the workshop.
export function blastCells(type, r, c, rows, cols) {
    const cells = [];
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if ((type === 'BOW' && Math.abs(y - r) <= 1 && Math.abs(x - c) <= 1)
                || (type === 'SWORD' && y === r) || (type === 'MANA' && x === c)) {
                cells.push({ r: y, c: x });
            }
        }
    }
    return cells;
}

// Read the post-swap board before any tiles disappear. Reserve scoring tiles first so
// crossing beams cannot pay them twice. Locked collateral absorbs the entire wave.
export function planSpecials(board, matches, compassSwap = null) {
    const blasts = [];
    const unlocks = [];
    const triggers = [];
    const seen = new Set();
    let toxin = 0;
    const visit = (r, c, direct) => {
        const key = r * board[0].length + c;
        if (seen.has(key)) return;
        seen.add(key);
        const item = board[r][c];
        if (!item || item.type === 'EMPTY' || item.type === BLOODSTONE.type) return;
        const tile = { r, c, type: item.type, id: item.id };
        if (!direct && item.isLocked) {
            unlocks.push(tile);
            return;
        }
        if (!direct) blasts.push(tile);
        if (item.isTrash) return;
        if (item.infected) toxin += 2;
        if (!item.special) return;
        if (direct && compassSwap && (tile.type === 'SWORD' || tile.type === 'MANA')) {
            for (const swap of [compassSwap, compassSwap.second]) {
                if (!swap) continue;
                const { r1, c1, r2, c2 } = swap;
                if ((r === r1 && c === c1) || (r === r2 && c === c2)) {
                    const axis = r1 === r2 ? 'row' : 'column';
                    if ((tile.type === 'SWORD') !== (axis === 'row')) tile.axis = axis;
                }
            }
        }
        triggers.push(tile);
    };
    for (const { r, c } of matches) visit(r, c, true);
    for (const { type, r, c, axis } of triggers) {
        const shape = axis === 'row' ? 'SWORD' : axis === 'column' ? 'MANA' : type;
        for (const cell of blastCells(shape, r, c, board.length, board[0].length)) visit(cell.r, cell.c, false);
    }
    return { blasts, unlocks, triggers, toxin };
}

export function changesBoard(type) {
    return ['POTION', 'SHIELD', 'COIN'].includes(type);
}

// These targets are intentionally rolled only during live resolution, before gravity.
export function transformSurvivors(board, triggers, notify, directSwap) {
    const changed = new Set();
    for (const { type, r, c } of triggers) {
        if (!changesBoard(type)) continue;
        const targets = [];
        board.forEach((row, y) => row.forEach((item, x) => {
            if (item.type === 'EMPTY' || item.type === BLOODSTONE.type || item.isLocked || item.isTrash || item.special
                || item.infected || changed.has(item)) return;
            if (type !== 'POTION' && item.type === type) return;
            if (type === 'SHIELD' && (Math.abs(y - r) > 1 || Math.abs(x - c) > 1)) return;
            targets.push(item);
        }));
        const count = type === 'COIN' ? (directSwap ? 3 : 1) : 2;
        for (let i = 0; i < count && targets.length; i++) {
            const [item] = targets.splice(Math.floor(Math.random() * targets.length), 1);
            changed.add(item);
            if (type === 'POTION') item.infected = true;
            else item.type = type;
            notify(item);
        }
    }
}
