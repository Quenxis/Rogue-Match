// The tip arrives before the tail retracts. Both the strand and the gem use this contact point.
export const NOVA_REACH = 0.6;
export const NOVA_FADE = 235;
const LIGHT = 0xfff6d9;

function halo(fx, x, y, radius, color, alpha) {
    for (let i = 5; i > 0; i--) {
        fx.fillStyle(color, alpha * (6 - i) * 0.06).fillCircle(x, y, radius * i / 5);
    }
}

function star(fx, x, y, size, color, alpha) {
    const w = size * 0.16;
    fx.fillStyle(color, alpha);
    for (const sign of [-1, 1]) {
        fx.fillTriangle(x - w, y, x + w, y, x, y + sign * size);
        fx.fillTriangle(x, y - w, x, y + w, x + sign * size * 0.8, y);
    }
}

export function drawNovaCore(fx, { x, y, color, travel }, ms) {
    if (ms < -68 || ms > travel + 80) return;
    const charge = Math.min(1, 1 + ms / 68);
    const alpha = Math.min(charge, 1 - (ms - travel) / 80);
    const pulse = Math.max(0, 1 - Math.min(Math.abs(ms), Math.abs(ms - travel)) / 54);
    const radius = 35 + 22 * (1 - charge) + 10 * pulse;
    halo(fx, x, y, radius * 1.4, color, alpha);
    fx.lineStyle(2, LIGHT, alpha * 0.85);
    fx.beginPath().moveTo(x, y - radius).lineTo(x + radius, y).lineTo(x, y + radius)
        .lineTo(x - radius, y).closePath().strokePath();
    star(fx, x, y, radius * 1.35, color, alpha);
    star(fx, x, y, 14 + 31 * pulse, LIGHT, alpha);
}

// Keep co-linear targets distinguishable with a small, deterministic bend in each strand.
export function novaLink(source, hit) {
    const dx = hit.x - source.x;
    const dy = hit.y - source.y;
    const length = Math.hypot(dx, dy);
    const bend = Math.sin(hit.angle + 1) * Math.min(0.18, 38 / Math.max(1, length));
    return { source, dx, dy, bend, length };
}

function strand(fx, hit, progress, alpha) {
    const { source, dx, dy, bend } = hit.link;
    const { x, y, color } = source;
    const reach = Math.min(1, progress / NOVA_REACH);
    const tail = Math.max(0, (progress - 1.16) * 2);
    if (tail >= reach) return;
    let px = x;
    let py = y;
    for (const width of [6, 1.6]) {
        fx.lineStyle(width, width > 2 ? color : LIGHT, alpha * (width > 2 ? 0.32 : 0.9)).beginPath();
        for (let i = 0; i <= 12; i++) {
            const u = tail + (reach - tail) * i / 12;
            const arc = 4 * u * (1 - u) * bend;
            px = x + dx * u - dy * arc;
            py = y + dy * u + dx * arc;
            if (i === 0) fx.moveTo(px, py);
            else fx.lineTo(px, py);
        }
        fx.strokePath();
    }
    if (reach < 1) {
        halo(fx, px, py, 13, color, alpha);
        star(fx, px, py, 9, LIGHT, alpha);
    }
}

export function drawNovaHit(fx, hit, age) {
    const { x, y, angle, color, link } = hit;
    const progress = 1 + age / link.source.travel;
    if (progress <= 0 || age > NOVA_FADE) return;
    if (link.length && age < 74) {
        const brightness = Math.min(1, (74 - age) / 58) * link.source.brightness;
        strand(fx, hit, progress, brightness);
    }
    // The absorption frames supply their own light and inward motion instead of the outward burst.
    if (hit.absorbed || progress < 0.55) return;
    const light = Math.max(0, Math.min(1, (progress - 0.55) * 4, 1 - age / 110));
    if (light > 0) {
        halo(fx, x, y, 38, color, light);
        fx.lineStyle(2.5, color, light).strokeCircle(x, y, 30 + 9 * light);
        star(fx, x + 23, y - 25, 10, LIGHT, light);
    }
    if (age < 0) return;
    const t = age / NOVA_FADE;
    const flash = Math.max(0, 1 - age / 94);
    if (flash > 0) star(fx, x, y, 39 * flash, LIGHT, flash);
    const reach = 1 - (1 - t) ** 3;
    for (let i = 0; i < 8; i++) {
        const a = angle + i * 2.4;
        const radius = 3 + reach * (32 + 13 * Math.sin(i * 5 + angle));
        const px = x + Math.cos(a) * radius;
        const py = y + Math.sin(a) * radius + 10 * t * t;
        const alpha = (1 - t) * (0.75 + 0.25 * Math.cos(a + 11 * t));
        if (i % 3 === 0) {
            star(fx, px, py, 10 - 6 * t, color, alpha);
            star(fx, px, py, 6 - 4 * t, LIGHT, alpha);
        } else {
            fx.fillStyle(i % 2 ? color : LIGHT, alpha).fillCircle(px, py, 2.4 - t);
        }
    }
}
