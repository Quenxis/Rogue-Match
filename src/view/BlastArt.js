import { SPECIALS } from '../logic/SpecialGems.js';
import { bombPath, drawBombCore, drawBombHit, drawBombPath } from './BombArt.js';
import { drawNovaCore, drawNovaHit, novaLink, NOVA_FADE } from './NovaArt.js';

const IVORY = 0xfff3cf;
const TRAVEL = 100;
const FADE = 135;

export function blastColor(type) {
    return type === 'SWORD' ? 0xff532e : SPECIALS[type].color;
}

// Schedule the presentation only. The resolved list decides which cells break, even under crossed beams.
export function planBlastWave(view, parts, cleared, lateArrival, unlockTimes) {
    const { rows, cols, tileSize } = view;
    const cells = new Set(cleared.map(({ r, c }) => r * cols + c));
    const hits = new Map();
    const bursts = parts.map(({ r, c, type, shape, index, targets }) => {
        const x = view.getX(c);
        const y = view.getY(r);
        const color = blastColor(type);
        // A chain starts at the incoming front. Compress long chains into the existing resolution window.
        const incoming = index && hits.get(r * cols + c);
        const direct = lateArrival ? 155 : 90 + Math.min(index * 28, 56);
        const nova = shape === 'nova';
        // A linked special must not fire before the Nova and replace its own incoming strand.
        const latest = nova ? 155 : incoming?.link ? 217 : 196;
        const start = incoming ? Math.min(latest, incoming.time) : direct;
        // All Nova links land together. Later triggers shorten the flight, never the collapse.
        const travel = nova ? Math.min(112, 217 - start) : Math.min(TRAVEL, 252 - start);
        const row = shape === 'row';
        const bomb = shape === 'bomb';
        const back = row ? c + 0.5 : r + 0.5;
        const ahead = (row ? cols : rows) - back;
        const extent = bomb ? 1.5 : Math.max(back, ahead);
        const burst = { x, y, color, type, start, travel, row, bomb, nova, back, ahead, extent, tileSize };
        if (nova) burst.brightness = Math.min(1, Math.sqrt(12 / Math.max(1, targets.length)));
        for (const tile of targets) {
            const key = tile.r * cols + tile.c;
            const distance = Math.hypot(tile.r - r, tile.c - c);
            const time = start + travel * (nova ? 1 : Math.min(1, distance / extent));
            if (!cells.has(key)) {
                // A lock absorbs the contact. No blast hit, Nova link or chained trigger on the survivor.
                if (unlockTimes?.has(key)) unlockTimes.set(key, Math.min(time, unlockTimes.get(key)));
                continue;
            }
            if (hits.has(key) && hits.get(key).time <= time) continue;
            const delay = Math.min(205, Math.max(lateArrival ? 155 : 0, time - 12));
            const hit = { x: view.getX(tile.c), y: view.getY(tile.r), angle: key * 2.4, type, color, time, delay, bomb };
            hit.dx = distance ? (tile.c - c) / distance : 0;
            hit.dy = distance ? (tile.r - r) / distance : 0;
            if (nova) hit.link = novaLink(burst, hit);
            if (bomb) hit.path = bombPath(burst, hit);
            hits.set(key, hit);
        }
        return burst;
    });
    return { bursts, hits };
}

function glow(fx, x, y, radius, color, alpha) {
    for (let i = 6; i > 0; i--) {
        fx.fillStyle(color, alpha * (7 - i) * 0.048).fillCircle(x, y, radius * i / 6);
    }
}

function shard(fx, x, y, angle, length, width, color, alpha) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    fx.fillStyle(color, alpha).fillTriangle(x - dy * width, y + dx * width,
        x + dy * width, y - dx * width, x + dx * length, y + dy * length);
}

function beamImpact(fx, hit, t) {
    const { x, y, angle, color, type } = hit;
    const alpha = 1 - t * t;
    const reach = 1 - (1 - t) ** 2;
    glow(fx, x, y, 34, color, (1 - t) * 0.8);
    const count = 5;
    for (let i = 0; i < count; i++) {
        const variation = Math.sin(i * 5 + angle);
        const a = angle + i * Math.PI * 2 / count + variation * 0.32;
        const distance = 5 + reach * (31 + 13 * variation);
        const px = x + Math.cos(a) * distance;
        const py = y + Math.sin(a) * distance + t * t * 9;
        const length = 13 * (1 - t * 0.7) * (1 + variation * 0.42);
        if (type === 'POTION' && i % 2) {
            fx.fillStyle(color, alpha * 0.24).fillCircle(px, py, 5 + 9 * t);
            fx.fillStyle(IVORY, alpha).fillCircle(px, py, 1.8);
            continue;
        }
        if (type === 'COIN' && i % 2) {
            fx.fillStyle(IVORY, alpha).fillEllipse(px, py, length, 2).fillEllipse(px, py, 2, length);
            continue;
        }
        const width = type === 'SHIELD' ? 5 : 2.6;
        shard(fx, px, py, a + Math.PI, length, width, color, alpha);
        shard(fx, px, py, a + Math.PI, length * 0.65, 1.3, IVORY, alpha);
    }
}

// Draw in the local axis of the beam. The two fronts travel at equal speed, even next to an edge.
function beam(fx, burst, ms) {
    const { x, y, row, color, extent, back, ahead, tileSize, travel } = burst;
    const alpha = Math.min(1, (travel + FADE - ms) / FADE);
    const distance = extent * tileSize * ms / travel;
    fx.save();
    fx.translateCanvas(x, y);
    if (!row) fx.rotateCanvas(Math.PI / 2);
    for (const side of [-1, 1]) {
        const edge = (side < 0 ? back : ahead) * tileSize;
        const front = side * Math.min(edge, distance);
        const tail = Math.max(0, 1 - Math.max(0, distance - edge) / (extent * tileSize));
        const width = 0.4 + 0.6 * tail;
        for (const [size, tint, opacity] of [[48, color, 0.12], [25, color, 0.3], [12, color, 0.9], [4, IVORY, 1]]) {
            fx.lineStyle(size * width, tint, opacity * alpha).lineBetween(0, 0, front, 0);
        }
        // Two fine, twisting filaments trail the hot core.
        for (const sign of [-1, 1]) {
            fx.lineStyle(2, color, alpha * 0.9).beginPath().moveTo(0, 0);
            for (let i = 1; i <= 20; i++) {
                const u = i / 20;
                const jag = burst.type === 'MANA' ? 9 * Math.sin(i * 8 + sign) : 0;
                const ripple = 12 + jag + 6 * Math.sin(front * u * 0.04 - ms * 0.045 + sign);
                fx.lineTo(front * u, sign * ripple * Math.sin(u * Math.PI) * width);
            }
            fx.strokePath();
        }
        if (distance <= edge) {
            glow(fx, front, 0, 34, color, alpha);
            const length = Math.min(distance, 26);
            shard(fx, front - side * length, 0, side > 0 ? 0 : Math.PI, length, 8, IVORY, alpha);
        }
    }
    fx.restore();
}

function drawBeam(fx, burst, ms) {
    const { x, y, color } = burst;
    if (ms < -78 || ms > burst.travel + FADE) return;
    if (ms < 0) {
        const t = 1 + ms / 78;
        glow(fx, x, y, 46 - 18 * t, color, t);
        fx.lineStyle(2, IVORY, t).strokeCircle(x, y, 41 - 32 * t);
        return;
    }
    beam(fx, burst, ms);
    const flash = Math.max(0, 1 - ms / 92);
    if (!flash) return;
    glow(fx, x, y, 65, color, flash);
    for (let i = 0; i < 8; i++) {
        shard(fx, x, y, i * Math.PI / 4, (i % 2 ? 27 : 52) * flash, 7, IVORY, flash);
    }
}

export function playBlastWave(view, parts, cleared, lateArrival, unlockTimes) {
    view.blastWave?.stop();
    const { bursts, hits } = planBlastWave(view, parts, cleared, lateArrival, unlockTimes);
    const fx = view.scene.add.graphics();
    view.tokenContainer.add(fx);
    const clear = () => {
        fx.destroy();
        view.blastWave = null;
    };
    const duration = Math.max(...bursts.map(burst => burst.start + burst.travel + (burst.nova ? NOVA_FADE : FADE)));
    view.blastWave = view.scene.tweens.addCounter({
        from: 0, to: duration, duration,
        onUpdate: tween => {
            const ms = tween.getValue();
            fx.clear();
            for (const hit of hits.values()) {
                if (hit.path) drawBombPath(fx, hit, ms);
            }
            for (const burst of bursts) {
                if (burst.bomb) drawBombCore(fx, burst, ms - burst.start);
                else if (!burst.nova) drawBeam(fx, burst, ms - burst.start);
            }
            for (const hit of hits.values()) {
                const age = ms - hit.time;
                if (hit.link) drawNovaHit(fx, hit, age);
                else if (age >= 0 && age < FADE) {
                    if (hit.path) drawBombHit(fx, hit, age / FADE);
                    else if (!hit.bomb) beamImpact(fx, hit, age / FADE);
                }
            }
            for (const burst of bursts) {
                if (burst.nova) drawNovaCore(fx, burst, ms - burst.start);
            }
        },
        onComplete: clear,
        onStop: clear
    });
    return hits;
}
