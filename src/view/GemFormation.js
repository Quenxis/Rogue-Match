import { matchGroups } from '../logic/ShapeGems.js';
import { SPECIALS } from '../logic/SpecialGems.js';

// Use the resolved anchors, including swap, Reserve and cascade placement. Never count blast targets.
export function formationSources(matches, creations) {
    const result = [];
    for (const { group } of matchGroups(matches)) {
        const tiles = [...new Set(group.flatMap(({ line }) => line))];
        const anchor = creations.find(gem => tiles.some(t => t.r === gem.r && t.c === gem.c));
        if (!anchor) continue;
        const sources = tiles.filter(t => t.r !== anchor.r || t.c !== anchor.c);
        result.push({ anchor, sources });
    }
    return result;
}

function glow(fx, x, y, color, radius, alpha) {
    for (let i = 4; i > 0; i--) {
        fx.fillStyle(color, alpha * (5 - i) * 0.075).fillCircle(x, y, radius * i / 4);
    }
}

function gather(fx, { x, y, color, paths }, t) {
    const alpha = Math.min(1, t * 5, (1 - t) * 6);
    for (const { dx, dy, bend } of paths) {
        // A short curved tail keeps the direction visible even on a four-cell flight.
        let lastX = x;
        let lastY = y;
        for (let i = 6; i >= 0; i--) {
            const u = Math.max(0, t - i * 0.033);
            const remaining = 1 - u * u;
            const arc = Math.sin(Math.PI * u) * bend;
            const px = x + dx * remaining - dy * arc;
            const py = y + dy * remaining + dx * arc;
            if (i < 6) {
                const weight = (6 - i) / 6;
                fx.lineStyle(7 * weight, color, alpha * weight * 0.8).lineBetween(lastX, lastY, px, py);
                fx.lineStyle(2 * weight, 0xfff3cf, alpha * weight).lineBetween(lastX, lastY, px, py);
            }
            lastX = px;
            lastY = py;
        }
        glow(fx, lastX, lastY, color, 17, alpha);
        fx.fillStyle(0xfff8de, alpha).fillCircle(lastX, lastY, 4);
    }
    glow(fx, x, y, color, 12 + 22 * t, t);
    fx.fillStyle(0xffe2a2, t).fillCircle(x, y, 3 + t * 5);
}

function reveal(fx, { x, y, color, special }, t) {
    const reach = 1 - (1 - t) ** 3;
    const radius = 12 + 31 * reach;
    const alpha = 1 - t * t;
    glow(fx, x, y, color, radius, 1 - t);
    fx.lineStyle(3 - 2 * t, color, alpha).strokeCircle(x, y, radius);
    fx.lineStyle(1.5, 0xffe3aa, alpha).strokeCircle(x, y, radius - 4);
    const count = special === 'nova' ? 8 : special === 'bomb' ? 4 : 2;
    const offset = special === 'column' ? Math.PI / 2 : special === 'bomb' ? Math.PI / 4 : 0;
    for (let i = 0; i < count; i++) {
        const angle = offset + i * Math.PI * 2 / count;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const px = x + dx * radius;
        const py = y + dy * radius;
        const length = (count === 2 ? 21 : 13) * alpha;
        fx.fillStyle(0xffefbf, alpha).fillTriangle(px - dy * 4, py + dx * 4,
            px + dx * length, py + dy * length, px + dy * 4, py - dx * 4);
    }
}

export function startFormation(view, matches, creations, lateArrival) {
    const groups = formationSources(matches, creations).map(({ anchor, sources }) => ({
        x: view.getX(anchor.c), y: view.getY(anchor.r),
        color: SPECIALS[anchor.type].color, special: anchor.special,
        paths: sources.map(({ r, c }) => {
            const dx = (c - anchor.c) * view.tileSize;
            const dy = (r - anchor.r) * view.tileSize;
            return { dx, dy, bend: 18 / Math.hypot(dx, dy) };
        })
    }));
    const fx = view.scene.add.graphics();
    view.tokenContainer.add(fx);
    const play = (draw, delay, duration, onComplete) => view.scene.tweens.addCounter({
        from: 0, to: 1, delay, duration, onComplete,
        onUpdate: tween => {
            fx.clear();
            for (const group of groups) draw(fx, group, tween.getValue());
        }
    });
    const clear = () => {
        fx.destroy();
        view.formation = null;
    };
    // Hold the collected light through any conversion that delays the actual creation event.
    let tween = play(gather, lateArrival ? 155 : 65, lateArrival ? 140 : 230);
    let revealed = false;
    return {
        reveal() {
            if (revealed) return;
            revealed = true;
            tween.stop();
            tween = play(reveal, 0, 185, clear);
        },
        stop() {
            tween.stop();
            clear();
        }
    };
}
