import { matchLines } from '../logic/ShapeGems.js';
import { SPECIALS } from '../logic/SpecialGems.js';

// Use the original match objects, before blast targets are appended. Intersections belong to shape art.
export function ordinaryTriples(matches, triggers = []) {
    const lines = matchLines(matches);
    const seen = new Set();
    const excluded = new Set();
    for (const { line } of lines) {
        for (const tile of line) {
            if (seen.has(tile) || triggers.some(t => t.r === tile.r && t.c === tile.c)) excluded.add(tile);
            seen.add(tile);
        }
    }
    const triples = lines.filter(({ line }) =>
        line.length === 3 && SPECIALS[line[0].type] && !line.some(tile => excluded.has(tile)));
    return new Set(triples.flatMap(({ line }) => line));
}

// A small anticipation before the existing shrink. Keep the end of the clear on the same frame.
export function tripleEase(t) {
    if (t < 0.46) return -0.085 * Math.sin(Math.PI * t / 0.46);
    const u = (t - 0.46) / 0.54;
    return u * u * (3 - 2 * u);
}

function drawSparks(fx, { x, y, color, angle }, size, t) {
    const travel = 1 - (1 - t) ** 3;
    const light = Math.min(1, t * 7, (1 - t) * 1.6);
    const flash = Math.max(0, 1 - Math.abs(t - 0.26) * 3.8);
    if (flash > 0) {
        for (let layer = 5; layer > 0; layer--) {
            fx.fillStyle(color, (0.18 - layer * 0.03) * flash).fillCircle(x, y, size * 0.07 * layer);
        }
        fx.fillStyle(0xfff6d8, flash).fillEllipse(x, y, size * 0.45 * flash, 4);
        fx.fillEllipse(x, y, 4, size * 0.26 * flash);
    }
    for (let i = 0; i < 5; i++) {
        const a = angle + i * Math.PI * 0.4;
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        const distance = size * (0.12 + travel * (i % 2 ? 0.24 : 0.36));
        const px = x + dx * distance;
        const py = y + dy * distance + t * t * size * 0.06;
        const length = size * (0.16 - 0.11 * t);
        fx.fillStyle(color, light).fillTriangle(px - dy * 2.6, py + dx * 2.6, px + dy * 2.6, py - dx * 2.6,
            px - dx * length, py - dy * length);
        fx.fillStyle(0xfff4d0, light).fillCircle(px, py, 1.6);
    }
}

// A Bloodstone leap can bring a gem from three cells away. Allow it to approach before the flash.
export function hasLongArrival(view, tiles) {
    for (const { id, r, c } of tiles) {
        const sprite = view.sprites[id];
        if (!sprite) continue;
        const distance = Math.hypot(sprite.x - view.getX(c), sprite.y - view.getY(r));
        if (distance > view.tileSize * 1.1) return true;
    }
    return false;
}

export function playTripleSparks(view, tiles, lateArrival) {
    const bursts = Array.from(tiles, ({ r, c, type }) => ({
        x: view.getX(c), y: view.getY(r), color: SPECIALS[type].color, angle: r * 2.3 + c * 1.7
    }));
    // One masked layer per wave, with deterministic directions independent of the run's random draws.
    const fx = view.scene.add.graphics();
    view.tokenContainer.add(fx);
    const clear = () => {
        fx.destroy();
        view.tripleSparks = null;
    };
    return view.scene.tweens.addCounter({
        from: 0, to: 1, delay: lateArrival ? 175 : 85, duration: lateArrival ? 120 : 210,
        onUpdate: tween => {
            fx.clear();
            for (const burst of bursts) drawSparks(fx, burst, view.tileSize, tween.getValue());
        },
        onComplete: clear,
        onStop: clear
    });
}
