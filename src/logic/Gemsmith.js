import { blastCells } from './SpecialGems.js';

export const SIZE = 5;
export const TOOLS = ['SWORD', 'BOW', 'MANA'];

// Row-major crystal positions. Act I has six targets, Act II has eight.
const layouts = [
    [2, 5, 8, 12, 17, 22],
    [3, 10, 11, 12, 14, 23],
    [0, 1, 4, 7, 12, 14],
    [2, 10, 12, 15, 17, 21],
    [1, 2, 5, 7, 10, 11, 12, 21],
    [1, 2, 3, 5, 6, 8, 12, 13],
    [11, 12, 14, 15, 17, 20, 21, 22],
    [4, 7, 9, 12, 14, 17, 18, 24]
];

// Prefer a detour through an event. Keep treasure routes, elites and the final rest intact.
export function placeGemsmith(map, act) {
    const choices = map.slice(4, 10).flat().filter(node => {
        if (!['EVENT', 'BATTLE', 'SHOP'].includes(node.type)) return false;
        const tier = map[node.tier];
        return node.tier >= 7 || tier.length > 3 || tier.some(n => n !== node && ['EVENT', 'BATTLE'].includes(n.type));
    });
    const optional = choices.filter(node => map[node.tier - 1].every(n =>
        !n.next.includes(node.index) || n.next.length > 1));
    const pool = optional.length ? optional : choices;
    for (const type of ['EVENT', 'BATTLE', 'SHOP']) {
        const rooms = pool.filter(n => n.type === type);
        if (!rooms.length) continue;
        const node = rooms[Math.floor(Math.random() * rooms.length)];
        node.type = 'GEMSMITH';
        node.forgeId = pickForge(act);
        return;
    }
}

export function pickForge(act) {
    const perAct = layouts.length / 2;
    return (act === 1 ? perAct : 0) + Math.floor(Math.random() * perAct);
}

export function newForge(id) {
    const crystals = Number.isInteger(id) && layouts[id] ? layouts[id] : layouts[0];
    return { crystals: [...crystals], tools: [] };
}

export function placeTool({ crystals, tools }, type, cell) {
    if (!TOOLS.includes(type) || tools.length >= 2 || !Number.isInteger(cell) || cell < 0 || cell >= SIZE * SIZE) {
        return;
    }
    if (crystals.includes(cell) || tools.some(tool => tool.type === type || tool.cell === cell)) return;
    return { crystals, tools: [...tools, { type, cell }] };
}

export function toolRange({ type, cell }) {
    return blastCells(type, Math.floor(cell / SIZE), cell % SIZE, SIZE, SIZE).map(({ r, c }) => r * SIZE + c);
}

export function resolveForge({ crystals, tools }) {
    if (tools.length !== 2) return;
    const waves = [toolRange(tools[0])];
    if (waves[0].includes(tools[1].cell)) waves.push(toolRange(tools[1]));
    const hits = crystals.filter(i => waves.some(wave => wave.includes(i)));
    const count = hits.length === crystals.length ? 3 : hits.length * 2 >= crystals.length ? 2 : 1;
    return { waves, hits, count };
}
