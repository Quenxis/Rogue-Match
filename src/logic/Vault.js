export const SIZE = 6;
export const MOVE_LIMIT = 4;
export const SEAL_GOLD = 10;
export const FULL_BONUS = 20;

function matches(board) {
    const hits = new Set();
    board.forEach((gem, i) => {
        if (!gem) return;
        for (const step of [1, SIZE]) {
            if (step === 1 && i % SIZE >= SIZE - 2) continue;
            if (gem === board[i + step] && gem === board[i + 2 * step]) {
                hits.add(i).add(i + step).add(i + 2 * step);
            }
        }
    });
    return [...hits];
}

function swap(board, a, b) {
    if (!board[a] || !board[b] || board[a] === board[b]) return;
    const distance = Math.abs(a - b);
    if (distance !== SIZE && (distance !== 1 || Math.floor(a / SIZE) !== Math.floor(b / SIZE))) return;
    const next = [...board];
    [next[a], next[b]] = [next[b], next[a]];
    if (matches(next).length) return next;
}

export function hasVaultMove(board) {
    return board.some((_, i) => swap(board, i, i + 1) || swap(board, i, i + SIZE));
}

// The seals belong to cells. Only gems fall. There is no refill or combat event stream.
export function vaultMove(state, a, b) {
    if (!state.moves || !state.seals.length) return;
    const board = swap(state.board, a, b);
    if (!board) return;
    let seals = state.seals;
    const waves = [];
    for (let hits = matches(board); hits.length; hits = matches(board)) {
        const broken = seals.filter(i => hits.includes(i));
        seals = seals.filter(i => !broken.includes(i));
        hits.forEach(i => { board[i] = null; });
        const falls = [];
        for (let col = 0; col < SIZE; col++) {
            let to = board.length - SIZE + col;
            for (let from = to; from >= 0; from -= SIZE) {
                if (!board[from]) continue;
                if (to !== from) {
                    falls.push({ from, to });
                    board[to] = board[from];
                    board[from] = null;
                }
                to -= SIZE;
            }
        }
        waves.push({ hits, broken, falls });
    }
    return { board, seals, moves: state.moves - 1, waves };
}

const gems = { A: 'SWORD', B: 'MANA', C: 'SHIELD', D: 'POTION', E: 'COIN' };
const puzzles = [
    ['ABACCBDBACDCADCDADCDAADAABDDAACDDBDD', [15, 25, 34]],
    ['ADBDCDDDADAAAACABDADABBCCCDBDBBCBADA', [7, 16, 29]],
    ['ABCBADBBABAABCBABBCCACDACBDADBDCBCCD', [12, 23, 32]],
    ['BBCCBDBADCDBACCDADBCBDBCCBCCBBCCBDCB', [15, 22, 30]],
    ['DADECCECEEBDCDBAACBEDADCDCBDCACCDBDC', [15, 25, 35]],
    ['EAEBEAEACEDECBEBEAEEACCBECBDEDBABEEB', [14, 25, 27]],
    ['ADBABEEACEBACECDABBCDECADAEAACACDCBA', [12, 16, 32]],
    ['EDBDECEACDBECCABABBAEDECEEAACCBCCBCD', [9, 18, 28]]
];

export function newVault(id) {
    const [layout, cells] = Number.isInteger(id) && puzzles[id] ? puzzles[id] : puzzles[0];
    return { board: [...layout].map(key => gems[key]), seals: [...cells], moves: MOVE_LIMIT };
}

export function vaultGold(state) {
    return (3 - state.seals.length) * SEAL_GOLD + (state.seals.length ? 0 : FULL_BONUS);
}

// Replace at most one optional event. Preserve treasure access and an ordinary room in narrow tiers.
export function placeVault(map, act) {
    const choices = map.slice(3, 10).flat().filter(node => {
        if (node.type !== 'EVENT') return false;
        const tier = map[node.tier];
        if (tier.length <= 3 && !tier.some(n => n !== node && ['EVENT', 'BATTLE'].includes(n.type))) return false;
        const parents = map[node.tier - 1].filter(n => n.next.includes(node.index));
        return parents.length && parents.every(n => n.next.length > 1);
    });
    if (!choices.length) return;
    const node = choices[Math.floor(Math.random() * choices.length)];
    node.type = 'VAULT';
    node.vaultId = pickVault(act);
}

export function pickVault(act) {
    const perAct = puzzles.length / 2;
    return (act ? perAct : 0) + Math.floor(Math.random() * perAct);
}
