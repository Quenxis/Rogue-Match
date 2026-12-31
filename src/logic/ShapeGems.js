// The gem keeps its base resource. Its special field names the blast geometry.
export const SHAPES = {
    row: {
        name: 'Horizontal Blast', recipe: '4 across', color: 0xffae55,
        description: 'Clears the row it lands in.'
    },
    column: {
        name: 'Vertical Blast', recipe: '4 down', color: 0x84e8ff,
        description: 'Clears the column it lands in.'
    },
    bomb: {
        name: 'Bomb', recipe: 'T, L or +', color: 0xff804d,
        description: 'Blasts a 3 × 3 square around it.'
    },
    nova: {
        name: 'Nova', recipe: '5+ in a line', color: 0xffdc77,
        description: 'Clears all gems of its own type.'
    }
};

export const SHAPE_TOOLS = { row: 'SWORD', column: 'MANA', bomb: 'BOW' };

export function movesSpecial(a, b) {
    return !!(SHAPES[a.special] || SHAPES[b.special]);
}

export function swappedCells(swap) {
    if (!swap) return [];
    if (swap.exchange) return [swap.exchange];
    const pairs = swap.second ? [swap, swap.second] : [swap];
    return pairs.flatMap(({ r1, c1, r2, c2 }) => [{ r: r1, c: c1 }, { r: r2, c: c2 }]);
}

// Only the two directly exchanged gems can combine. All other triggers keep their own footprints.
// The second position is where the gem selected first lands.
export function shapeCombo(board, swap, triggers) {
    if (!swap || swap.exchange || swap.shot) return null;
    const { r1, c1, r2, c2 } = swap;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return null;
    const at = (r, c) => triggers.find(t => t.shape && t.r === r && t.c === c);
    const first = at(r1, c1);
    const second = at(r2, c2);
    if (!first || !second) return null;

    const pair = [first, second];
    const beams = pair.filter(t => t.shape === 'row' || t.shape === 'column');
    const novas = pair.filter(t => t.shape === 'nova');
    const bomb = pair.find(t => t.shape === 'bomb');
    const area = (center, contains) => {
        const targets = [];
        board.forEach((row, r) => row.forEach((_, c) => {
            if (contains(r, c)) targets.push({ r, c });
        }));
        return { ...center, shape: 'bomb', targets };
    };

    if (beams.length === 2) {
        const horizontal = first.shape === 'row';
        const parallel = first.shape === second.shape;
        if (parallel && (horizontal ? r1 === r2 : c1 === c2)) {
            const shape = horizontal ? 'column' : 'row';
            const targets = horizontal
                ? board.map((_, r) => ({ r, c: c2 }))
                : board[r2].map((_, c) => ({ r: r2, c }));
            return { name: 'Cross Blast', pair, parts: [first, { ...second, shape, targets }] };
        }
        return { name: parallel ? 'Twin Blast' : 'Cross Blast', pair, parts: pair };
    }

    if (bomb && beams.length) {
        const horizontal = beams[0].shape === 'row';
        const spread = area(bomb, (r, c) => Math.abs(r - bomb.r) <= (horizontal ? 1 : 2)
            && Math.abs(c - bomb.c) <= (horizontal ? 2 : 1));
        return { name: 'Explosive Beam', pair, parts: [spread, beams[0]] };
    }

    const doubleNova = novas.length === 2;
    if (!novas.length || (doubleNova && first.type === second.type)) {
        const blast = area(second, (r, c) => pair.some(t => Math.abs(r - t.r) + Math.abs(c - t.c) <= 2));
        const parts = doubleNova ? [first, blast] : [blast];
        return { name: doubleNova ? 'Double Nova' : 'Chain Blast', pair, parts };
    }
    return { name: doubleNova ? 'Double Nova' : 'Nova Combo', pair, parts: pair };
}

// Find maximal runs inside the actual matches. Touching triples need not intersect.
export function matchLines(matches) {
    const cells = new Map(matches.map(tile => [`${tile.r},${tile.c}`, tile]));
    const lines = [];
    for (const { r, c, type } of matches) {
        if (!type || type === 'TRASH') continue;
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
            const at = i => cells.get(`${r + i * dr},${c + i * dc}`);
            if (at(-1)?.type === type) continue;
            const line = [];
            while (at(line.length)?.type === type) line.push(at(line.length));
            if (line.length >= 3) lines.push({ line, axis: dr ? 'column' : 'row' });
        }
    }
    return lines;
}

// Share the actual intersecting lines with the formation effect. Adjacent runs stay separate.
export function* matchGroups(matches) {
    const remaining = new Set(matchLines(matches));
    for (const first of remaining) {
        remaining.delete(first);
        const group = [first];
        const crossings = new Set();
        for (const { line } of group) {
            for (const other of remaining) {
                const shared = other.line.find(tile => line.includes(tile));
                if (!shared) continue;
                crossings.add(shared);
                remaining.delete(other);
                group.push(other);
            }
        }
        yield { group, crossings };
    }
}

// One reward per intersecting set of lines. Prefer a Nova over a Bomb over a beam.
export function shapeCreations(matches, swap, placement) {
    const result = [];
    const cells = placement ? [placement] : swappedCells(swap);
    const moved = ({ r, c }) => cells.some(cell => r === cell.r && c === cell.c);
    for (const { group, crossings } of matchGroups(matches)) {
        const { line, axis } = group.sort((a, b) => b.line.length - a.line.length)[0];
        if (!crossings.size && line.length < 4) continue;
        const shape = line.length >= 5 ? 'nova' : crossings.size ? 'bomb' : axis;
        const positions = shape === 'bomb' ? [...crossings] : line;
        const anchor = positions.find(moved) ?? positions[Math.floor((positions.length - 1) / 2)];
        result.push({ r: anchor.r, c: anchor.c, type: anchor.type, special: shape });
    }
    return result;
}
