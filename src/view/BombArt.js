const HOT = 0xfff5d6;
const PALE = 0xffd69a;
const TAU = Math.PI * 2;

function glow(fx, x, y, radius, color, alpha) {
    for (let i = 8; i > 0; i--) {
        fx.fillStyle(color, alpha * (9 - i) * 0.024).fillCircle(x, y, radius * i / 8);
    }
}

function flare(fx, x, y, radius, angle, color, alpha) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const width = radius * 0.125;
    for (const sign of [-1, 1]) {
        fx.fillStyle(color, alpha).fillTriangle(x - dy * width, y + dx * width,
            x + dy * width, y - dx * width, x + dx * radius * sign, y + dy * radius * sign);
    }
}

function fragment(fx, x, y, length, width, angle, color, alpha) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const front = length * 0.44;
    const back = length * 0.56;
    const axis = [x + dx * front, y + dy * front, x - dx * back, y - dy * back];
    fx.fillStyle(color, alpha).fillTriangle(...axis, x - dy * width, y + dx * width);
    fx.fillStyle(HOT, alpha * 0.94).fillTriangle(...axis, x + dy * width * 0.5, y - dx * width * 0.5);
}

export function drawBombCore(fx, { x, y, color }, ms) {
    if (ms < -64 || ms >= 180) return;
    if (ms < 0) {
        const t = 1 + ms / 64;
        const radius = 46 - 39 * t * t;
        glow(fx, x, y, 55 - 15 * t, color, t * 0.92);
        for (let i = 0; i < 6; i++) {
            const a = i * TAU / 6 + 0.4 + t * 0.3;
            fragment(fx, x + Math.cos(a) * radius, y + Math.sin(a) * radius, 11 + 10 * t, 3, a, color, t);
        }
        return;
    }
    const t = ms / 180;
    const flash = Math.max(0, 1 - t * 1.65);
    if (flash > 0) {
        glow(fx, x, y, 42 + 48 * flash, color, flash * 0.96);
        glow(fx, x, y, 37, HOT, flash * flash);
    }
    for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12 + Math.sin(i * 2.7) * 0.23;
        const radius = (1 - (1 - t) ** 4) * (28 + 16 * Math.sin(i * 11));
        const length = (15 + 12 * Math.sin(i * 3.1)) * (1 - t);
        fragment(fx, x + Math.cos(a) * radius, y + Math.sin(a) * radius, length, 4 * (1 - t), a + t, color, 1 - t);
    }
    if (!flash) return;
    flare(fx, x, y, 75 * flash, 0.07, HOT, flash);
    flare(fx, x, y, 46 * flash, 1.64, HOT, flash);
    flare(fx, x, y, 31 * flash, 0.85, PALE, flash);
    flare(fx, x, y, 31 * flash, 2.42, PALE, flash);
}

// Each winning hit has one source. The center only needs the core flash.
export function bombPath(source, hit) {
    const dx = hit.x - source.x;
    const dy = hit.y - source.y;
    const distance = Math.hypot(dx, dy);
    if (!distance) return null;
    const nx = dy / distance;
    const ny = -dx / distance;
    const jitter = Math.sin(hit.angle + 3.1);
    const point = u => {
        const offset = Math.sin(u * Math.PI) * (jitter * 13 + Math.cos(u * 14 + hit.angle) * 4.5);
        return [source.x + u * dx - offset * nx, source.y + u * dy - offset * ny];
    };
    return { point, nx, ny, jitter, angle: Math.atan2(dy, dx), start: source.start };
}

export function drawBombPath(fx, { path, time, color }, ms) {
    const { point, nx, ny, jitter, angle, start } = path;
    const t = (ms - start) / (time - start);
    if (t <= 0 || t >= 1.9) return;
    const reach = Math.min(1, t);
    const alpha = Math.min(1, (1.9 - t) * 1.5);
    const tail = Math.min(1, Math.max(0, (t - 0.64) / 1.2));
    const points = Array.from({ length: 9 }, (_, i) => point(tail + (reach - tail) * i / 8));
    const head = points[8];
    for (const [width, tint, opacity] of [[17, color, 0.18], [6, color, 0.75], [1.8, HOT, 0.95]]) {
        fx.lineStyle(width, tint, alpha * opacity).beginPath().moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) fx.lineTo(...points[i]);
        fx.strokePath();
    }
    const [x, y] = point(Math.max(tail, reach - 0.18));
    const back = point(Math.max(tail, reach - 0.5));
    const width = (7 + 2 * jitter) * alpha;
    fx.fillStyle(color, alpha).fillTriangle(...head, ...back, x + nx * width, y + ny * width);
    fx.fillStyle(HOT, alpha * 0.97).fillTriangle(...head, ...back, x - nx * width * 0.45, y - ny * width * 0.45);
    glow(fx, ...head, 21, color, alpha * 0.86);
    flare(fx, ...head, 13, angle + Math.PI / 2, HOT, alpha);
    for (const side of [-1, 1]) {
        const u = Math.max(0, Math.min(1, t * 0.78 + 0.11 * side));
        const [px, py] = point(u);
        const offset = side * (8 + 9 * Math.sin(u * Math.PI));
        fragment(fx, px + nx * offset, py + ny * offset, 11 + 6 * jitter, 2.6, angle + side * 0.4, color, alpha);
    }
}

export function drawBombHit(fx, { x, y, color, angle, path }, t) {
    const fade = 1 - t;
    const a = path.angle;
    glow(fx, x, y, 40, color, fade * fade * 0.91);
    if (t < 0.5) {
        const flash = 1 - 2 * t;
        flare(fx, x, y, 23 * flash, a + 0.34, HOT, flash);
        flare(fx, x, y, 15 * flash, a + 1.91, HOT, flash);
    }
    for (let i = 0; i < 10; i++) {
        const variation = Math.sin(i * 18.11 + angle * 7);
        const dir = a + Math.sin(i * 2.64 + angle) * 1.73 + (i === 8 ? 3 : 0);
        const distance = (31 + 14 * variation) * (1 - fade ** 2);
        const px = x + distance * Math.cos(dir);
        const py = y + distance * Math.sin(dir) + t * t * 10;
        if (i % 3 === 0) {
            const length = (7 + 12 * fade) * (1 + 0.4 * variation);
            fragment(fx, px, py, length, 3.7 * fade, dir + variation * t * 3, color, fade);
        } else {
            const alpha = fade * (0.77 + 0.22 * Math.sin(10 * t + angle + i));
            fx.fillStyle(i % 2 ? HOT : color, alpha).fillCircle(px, py, 1.2 + 1.35 * fade);
            if (i === 2 || i === 5) flare(fx, px, py, 7 * fade, dir, color, alpha);
        }
    }
}
