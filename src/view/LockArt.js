// Blackened steel, double wrap B. Coordinates are percentages of a board cell.
const CELL_SIZE = 144;
const ICON_SIZE = 64;
const OPEN = 10;
const CLAMP_MS = 250;
const STAGGER_MS = 35;
const SPARK_MS = 190;
const FRAME_MS = 1000 / 60;
const CLAMP_FRAMES = Math.round(CLAMP_MS / FRAME_MS) + 7;
const SCALE = 1.44;
const PREFIX = 'board_chain_';
const EDGE = '#060508';
const STEEL = ['#25262c', '#555861', '#1c1e25', '#08090c', '#121319', '#31343d', '#0d0e12'];
const SIDE = ['#202228', '#484b54', '#1b1c21', '#090a0d', '#24262e', '#0f1014', '#060608'];

// Half span, center, tilt and distance between turns. The sword follows its blade.
const FIT = {
    SWORD: [10, -1, 1, 0.71, 14],
    BOW: [23, 0, -1, 0.12, 14],
    MANA: [17, -0.5, -1, -0.15, 13],
    SHIELD: [22, 0, -3, 0.12, 14],
    POTION: [21, 0, 6, -0.08, 13],
    COIN: [26, 0, -1, -0.14, 14],
    TRASH: [26, 0, 0, 0.08, 15]
};

function stroke(ctx, path, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(typeof path === 'string' ? new Path2D(path) : path);
}

function steel(ctx, edgeOn) {
    const grad = edgeOn ? ctx.createLinearGradient(0, -1.7, 0, 2.2) : ctx.createLinearGradient(-3, -5, 2, 6);
    const colors = edgeOn ? SIDE : STEEL;
    colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v));
    return grad;
}

function link(ctx, edgeOn) {
    if (edgeOn) {
        const path = 'M-4.1 0L4.1 0';
        stroke(ctx, path, EDGE, 5.25);
        stroke(ctx, path, steel(ctx, true), 3.12);
        stroke(ctx, 'M-3.9 -1.2L3.6 -1.1', '#737986', 1.05);
        stroke(ctx, 'M-3.8 -.9L.1 -1.05', '#acaeb4', 0.83);
        return;
    }
    const ring = new Path2D();
    ring.roundRect(-6.7, -4, 13.4, 8, 4);
    stroke(ctx, ring, EDGE, 4.8);
    stroke(ctx, ring, steel(ctx, false), 3.18);
    stroke(ctx, 'M-6.5 1Q-7 -4.5 -2 -4.7H3Q6 -4.5 6.7 -1.2', '#6e757f', 1.18);
    stroke(ctx, 'M-5 2.2Q-4 3.3 -2 3.3H3L5.1 2.5', '#646876', 1.04);
    stroke(ctx, 'M-4.1 4.7H1.5', '#0b0c11', 1.08);
    stroke(ctx, 'M-6.3 -.8Q-5.8 -4.1 -2.5 -4.1L.5 -4.1', '#abaeb3', 0.97);
    stroke(ctx, 'M1 3.9L3.1 3.9', '#9296a0', 0.86);
}

function smooth(t) {
    const p = Math.min(1, Math.max(0, t));
    return p * p * (3 - 2 * p);
}

// The outer links catch first. The two free ends meet and rebound together.
function clampLink(ctx, row, u, side, ms) {
    const lag = row === 1 ? 20 : 0;
    const t = Math.min(1, Math.max(0, (ms - lag) / (CLAMP_MS - lag)));
    const loose = 1 - t * t;
    if (!row) {
        ctx.globalAlpha = smooth(t / 0.35);
        ctx.translate(-6 * loose, 0);
        return;
    }
    const center = 1 - Math.abs(2 * u - 1);
    const swing = loose * (0.3 + 0.7 * center);
    const after = Math.max(0, ms - CLAMP_MS);
    const snap = Math.sin(after * 0.056) * Math.exp(-after / 46);
    ctx.globalAlpha = smooth((t - 0.42 * center) / 0.33);
    ctx.translate(side * (15 * swing - 1.6 * snap), row * (8 * swing - 2.7 * snap));
    ctx.rotate(row * side * (-0.92 * swing + 0.13 * snap));
}

function strand(ctx, from, bend, to, thickness, open, row, clampMs) {
    const point = u => [0, 1].map(k =>
        from[k] * (1 - u) ** 2 + 2 * bend[k] * (1 - u) * u + to[k] * u ** 2);
    const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const span = length(from, point(0.5)) + length(point(0.5), to);
    const pairs = Math.max(1, Math.round(span / (16 * thickness)));
    const samples = [0];
    for (let i = 1; i <= 32; i++) {
        samples.push(samples[i - 1] + length(point(i / 32), point((i - 1) / 32)));
    }
    for (const odd of [1, 0]) {
        for (let i = odd; i <= 2 * pairs; i += 2) {
            const target = samples[32] * (i / (2 * pairs));
            const slot = Math.max(1, samples.findIndex(s => s >= target));
            const u = (slot - 1 + (target - samples[slot - 1]) / (samples[slot] - samples[slot - 1])) / 32;
            const [x, y] = point(u);
            const side = i < pairs ? -1 : 1;
            const pivot = side === -1 ? from : to;
            const tangent = [0, 1].map(k => (bend[k] - from[k]) * (1 - u) + (to[k] - bend[k]) * u);
            ctx.save();
            if (clampMs != null) {
                ctx.translate(x, y);
                clampLink(ctx, row, u, side, clampMs);
            } else {
                ctx.translate(...pivot);
                ctx.rotate(-side * open * 0.9);
                ctx.translate(x - pivot[0], y - pivot[1] + open * 9);
            }
            ctx.rotate(Math.atan2(tangent[1], tangent[0]));
            const end = i === 0 || i === 2 * pairs;
            if (end) {
                ctx.translate(-side * 1.1, 0);
                ctx.rotate(side * 0.2);
            }
            ctx.scale((end ? 0.74 : 1) * span / (16 * pairs), thickness);
            link(ctx, !odd);
            ctx.restore();
        }
    }
}

function wrap(ctx, type, special, open, clampMs) {
    if (special) {
        // Keep the bottom-right shape badge exposed throughout the motion.
        const mask = new Path2D('M16.42 -6.8L39.64 16.42L16.42 39.64L-6.8 16.42Z');
        mask.rect(-49, -49, 98, 98);
        ctx.clip(mask, 'evenodd');
    }
    ctx.scale(SCALE, SCALE);
    if (special) {
        ctx.translate(-5.3, -5.3);
        ctx.scale(0.945, 0.945);
    }
    const [base, cx, cy, tilt, gap] = FIT[type];
    const sword = type === 'SWORD';
    const weight = 1.22;
    const limit = 46.5 / SCALE;
    const available = special ? (limit - 5.3) / 0.945 : limit;
    const width = Math.min(base + (weight - 1) * (sword ? 10 : 12), available - (sword ? 8 : 6.5));
    const pitch = gap + (weight - 1) * 11;
    ctx.translate(cx, cy - (weight - 1) * (special ? 8 : 2));
    ctx.rotate(tilt);
    const turn = sword ? 2.5 : 4.3;
    const tx = -width + (type === 'MANA' ? 1 : type === 'SHIELD' ? -1 : 0);
    strand(ctx, [tx, -pitch / 2 - turn], [tx - 5, -turn], [tx, pitch / 2 - turn], 0.62 * weight, open, 0, clampMs);
    for (const k of [-1, 1]) {
        const y = k * pitch / 2;
        const w = width + (type === 'MANA' ? k * 1.7 : type === 'SHIELD' ? -k * 1.25 : 0);
        const x = sword ? -k * 0.85 : 0;
        strand(ctx, [x - w, y - turn], [x - 2, y + turn + 1.1], [x + w, y - turn * 0.72],
            0.73 * weight, Math.min(1, open * (k < 0 ? 1.26 : 1)), k, clampMs);
    }
}

// Keep the release and clamp poses in one sheet per silhouette, under 2048 px per axis.
export function lockTexture(scene, item) {
    const type = item?.type ?? 'icon';
    const special = !!(item?.special || item?.infected);
    const key = PREFIX + type + (special ? '_badge' : '');
    if (scene.textures.exists(key)) return key;
    const cols = item ? OPEN + 1 : 1;
    const count = item ? cols + CLAMP_FRAMES : 1;
    // The fallback HUD shares the base dimensions and hit area of the other intent icons.
    const size = item ? CELL_SIZE : ICON_SIZE;
    const texture = scene.textures.createCanvas(key, cols * size, Math.ceil(count / cols) * size);
    const ctx = texture.getContext();
    for (let i = 0; i < count; i++) {
        const x = (i % cols) * size;
        const y = Math.floor(i / cols) * size;
        ctx.save();
        ctx.translate(x + size / 2, y + size / 2);
        ctx.scale(size / 100, size / 100);
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.clip(new Path2D('M-49 -49H49V49H-49Z'));
        if (item) {
            const frame = i - OPEN;
            wrap(ctx, type, special, i / OPEN, frame > 0 ? frame * FRAME_MS : null);
            texture.add(frame > 0 ? 'clamp' + frame : 'link' + i, 0, x, y, size, size);
        } else {
            // At guide and intent sizes only two large, silver-edged links remain legible.
            ctx.rotate(-0.68);
            ctx.scale(3.35, 3.35);
            for (const x of [-7, 7]) {
                ctx.translate(x, 0);
                link(ctx, false);
                stroke(ctx, 'M-6 0Q-6 -4 -2 -4H3Q6 -4 6 -1', '#e3e5e9', 1.65);
                stroke(ctx, 'M-4 3.6H4', '#98a3b2', 1.5);
                ctx.translate(-x, 0);
            }
            link(ctx, true);
        }
        ctx.restore();
    }
    texture.refresh();
    return key;
}

export function isLockTexture(key) {
    return key === 'lock' || key?.startsWith(PREFIX);
}

function pose(chain, open) {
    chain.setFrame('link' + Math.round(OPEN * open));
    chain.setAlpha(1 - open);
}

const SPARKS = [[-2.48, 61], [-0.77, 54], [0.35, 49]];

function drawImpact(fx, chain, scale, index, ms) {
    const p = ms / SPARK_MS;
    const inset = chain.texture.key.endsWith('_badge') ? 8 * scale : 0;
    const x = chain.x - inset;
    const y = chain.y - inset;
    const flash = 1 - smooth(p * 3.1);
    const shine = 1 - smooth((p - 0.28) / 0.72);
    for (let ring = 1; ring <= 5; ring++) {
        fx.fillStyle(0xffd9a1, 0.16 * flash).fillCircle(x, y, ring * 4 * scale);
    }
    for (const [angle, speed] of SPARKS) {
        const direction = angle + (index % 2) * 0.35;
        const vx = Math.cos(direction) * speed;
        const vy = Math.sin(direction) * speed - 21;
        const dx = x + (0.13 + 0.87 * p) * vx * scale;
        const dy = y + ((0.13 + 0.87 * p) * vy + 34 * p * p) * scale;
        const tail = 0.19 * (1 - p) * scale;
        const endX = dx - vx * tail;
        const endY = dy - (vy + 68 * p) * tail;
        fx.fillStyle(0xffb34a, 0.19 * shine).fillCircle(dx, dy, 4 * scale);
        fx.lineStyle((2.6 * (1 - p) + 0.25) * scale, 0xffae48, shine).lineBetween(dx, dy, endX, endY);
        fx.lineStyle((1.3 * (1 - p) + 0.15) * scale, 0xfff9d8, shine).lineBetween(dx, dy, endX, endY);
    }
}

// Start at the enemy lunge apex. Keep even a full-board cast inside the existing queue window.
export function castLocks(view, targets) {
    const locks = targets.map(({ id }) => ({ id, chain: view.overlays[id] })).filter(lock => lock.chain);
    if (!locks.length) return;
    view.lockCast?.stop();
    const stagger = Math.min(STAGGER_MS, 600 / Math.max(1, locks.length - 1));
    const duration = CLAMP_MS + SPARK_MS + stagger * (locks.length - 1);
    const fx = view.scene.add.graphics().setBlendMode('ADD');
    view.tokenContainer.add(fx);
    const current = ({ id, chain }) => chain.active && view.overlays[id] === chain;
    const finish = () => {
        fx.destroy();
        for (const lock of locks) {
            if (current(lock)) pose(lock.chain, 0);
        }
        view.lockCast = null;
    };
    view.lockCast = view.scene.tweens.addCounter({
        from: 0, to: duration, duration,
        onUpdate: tween => {
            fx.clear();
            const elapsed = tween.getValue();
            locks.forEach((lock, index) => {
                const ms = elapsed - stagger * index;
                if (ms <= 0 || !current(lock)) return;
                const frame = Math.max(1, Math.round(ms / FRAME_MS));
                const { chain } = lock;
                chain.setFrame(frame <= CLAMP_FRAMES ? 'clamp' + frame : 'link0');
                chain.setAlpha(1);
                const after = ms - CLAMP_MS;
                if (after >= 0 && after < SPARK_MS) drawImpact(fx, chain, view.tileSize / 100, index, after);
            });
        },
        onComplete: finish, onStop: finish
    });
}

export function breakLock(view, id, delay) {
    const chain = view.overlays?.[id];
    if (!chain) return;
    delete view.overlays[id];
    if (view.skipMode || view.scene.gridLogic?.isFastForward) {
        chain.destroy();
        return;
    }
    view.tokenContainer.bringToTop(chain);
    const finish = () => {
        view.lockBreaks.delete(tween);
        chain.destroy();
    };
    const tween = view.scene.tweens.addCounter({
        from: 0, to: 1, duration: Math.min(170, 295 - delay), delay,
        onUpdate: progress => pose(chain, progress.getValue()),
        onComplete: finish, onStop: finish
    });
    view.lockBreaks.add(tween);
}

export function stopLocks(view) {
    view.lockCast?.stop();
    view.lockBreaks?.forEach(tween => tween.stop());
}
