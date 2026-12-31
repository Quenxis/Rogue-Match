import { blastColor } from './BlastArt.js';

const key = ({ r, c }) => r + ',' + c;
const LOCK = 0x79dcff;
const INK = 0x160e0a;
const GOLD = 0xffedb5;

// Keep the resolver's combo footprint, including any additional specials it triggered.
export function previewGroups(matches, special) {
    const { combo, triggers, blasts, unlocks } = special;
    const groups = [];
    const available = new Set([...matches, ...blasts].map(key));
    const covered = new Set();
    const add = (cells, color, shape) => {
        if (!cells.length) return;
        groups.push({ cells, color, shape });
        for (const cell of cells) covered.add(key(cell));
    };
    for (const type of new Set(matches.map(tile => tile.type))) {
        add(matches.filter(tile => tile.type === type), blastColor(type), 'match');
    }
    const parts = combo ? [...combo.parts, ...triggers.filter(t => !combo.pair.includes(t))] : triggers;
    for (const part of parts) {
        if (!part.targets) continue;
        add(part.targets.filter(cell => available.has(key(cell))), blastColor(part.type), part.shape);
    }
    // Legacy enchantments have no shape targets.
    add(blasts.filter(tile => !covered.has(key(tile))), 0xff7946, 'single');
    add(unlocks, LOCK, 'single');
    return groups;
}

function stroke(fx, points, color, width, alpha = 1) {
    fx.lineStyle(width, color, alpha).beginPath().moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) fx.lineTo(...points[i]);
    fx.strokePath();
}

function bevel(x, y, h, cut) {
    const k = h - cut;
    return [[x-k, y-h], [x+k, y-h], [x+h, y-k], [x+h, y+k],
        [x+k, y+h], [x-k, y+h], [x-h, y+k], [x-h, y-k]];
}

function shade(fx, x, y, half, color, alpha) {
    const points = bevel(x, y, half, 9);
    fx.fillStyle(color, alpha).beginPath().moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) fx.lineTo(...points[i]);
    fx.closePath().fillPath();
}

export function drawFocus(fx, view, { r, c }, selected) {
    const x = view.getX(c);
    const y = view.getY(r);
    const h = view.tileSize / 2 - 4;
    if (selected) {
        const edge = bevel(x, y, h, 11);
        edge.push(edge[0]);
        shade(fx, x, y, h, 0xeaa041, 0.13);
        stroke(fx, edge, INK, 7);
        stroke(fx, edge, 0xf6b754, 2.4);
    }
    for (const i of [-1, 1]) {
        for (const j of [-1, 1]) {
            const corner = [[h-22, h], [h-10, h], [h, h-10], [h, h-22]]
                .map(([u, v]) => [x + i * u, y + j * v]);
            stroke(fx, corner, INK, 8);
            stroke(fx, corner, 0xe59a42, 5.5);
            stroke(fx, corner, GOLD, 2.9);
        }
    }
}

// Trace only exposed edges. Crosses, clipped blasts and holes never enclose unrelated gems.
function perimeter(view, cells, cut) {
    const half = view.tileSize / 2;
    const h = half - 3.5;
    const occupied = new Set(cells.map(key));
    const paths = [];
    for (const { r, c } of cells) {
        const x = view.getX(c);
        const y = view.getY(r);
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
            const neighbor = (out, along) => occupied.has(key({
                r: r + dy * out + dx * along, c: c + dx * out - dy * along
            }));
            if (neighbor(1, 0)) continue;
            const point = (out, along) => [x + dx * out - dy * along, y + dy * out + dx * along];
            const end = sign => neighbor(0, sign) ? half + (neighbor(1, sign) ? half - h : 0) : h - cut;
            paths.push([point(h, -end(-1)), point(h, end(1))]);
            if (!neighbor(0, 1)) {
                paths.push([point(h, h - 29), point(h, h - cut), point(h - cut, h), point(h - 29, h)]);
            }
        }
    }
    return paths;
}

export function drawGroups(fx, view, groups) {
    const areas = new Set();
    for (const { shape, cells, color } of groups) {
        if (shape === 'nova' || shape === 'single') continue;
        for (const cell of cells) {
            areas.add(key(cell));
            shade(fx, view.getX(cell.c), view.getY(cell.r), view.tileSize / 2 - 5, color, 0.09);
        }
        const paths = perimeter(view, cells, shape === 'bomb' ? 17 : 11);
        for (const path of paths) stroke(fx, path, INK, 7);
        for (const path of paths) {
            const corner = path.length === 4;
            stroke(fx, path, color, corner ? 5 : 3.5);
            if (corner) stroke(fx, path, 0xfff8dd, 2.4, 0.55);
        }
    }
    for (const { shape, cells, color } of groups) {
        if (shape !== 'nova' && shape !== 'single') continue;
        for (const cell of cells) {
            const x = view.getX(cell.c);
            const y = view.getY(cell.r);
            const h = view.tileSize / 2 - (areas.has(key(cell)) ? 10 : 5);
            const path = bevel(x, y, h, 13);
            path.push(path[0]);
            shade(fx, x, y, h, color, 0.1);
            stroke(fx, path, INK, 6);
            stroke(fx, path, color, 2.7);
        }
    }
}
