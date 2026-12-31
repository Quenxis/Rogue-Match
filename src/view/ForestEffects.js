import { isLockTexture } from './LockArt.js';

const SHATTER_MS = 490;

// Anchors are measured from the top left of each uncropped enemy texture.
export function effectPoint(sprite, motion, joint, x, y) {
    if (motion?.joints[joint]) return motion.point(joint, x, y);
    return {
        x: sprite.x + (x - sprite.originX) * sprite.displayWidth,
        y: sprite.y + (y - sprite.originY) * sprite.displayHeight
    };
}

function halo(g, x, y, radius, color, strength) {
    for (let i = 8; i > 0; i--) {
        g.fillStyle(color, strength * (9 - i) / 36).fillCircle(x, y, radius * i / 8);
    }
}

function drawEye(g, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time / 130);
    halo(g, 0, 0, 26 + pulse * 7, 0xff0715, 1.8);
    g.lineStyle(2, 0xff3420, 0.7).lineBetween(-21, 5, 13, -3);
    g.fillStyle(0xff2914).fillTriangle(-8, 3, 7, -6, 3, 3);
    g.fillStyle(0xffec96).fillTriangle(-4, 2, 4, -3, 1, 2);
}

function drawThorn(g, time, shattered) {
    const t = shattered ? time / SHATTER_MS : 0;
    const spread = 1 - (1 - t) ** 3;
    const growth = shattered ? 1 : 1 - (1 - Math.min(time / 480, 1)) ** 3;
    const size = growth * (1 - t) * (1 + 0.06 * Math.sin(time / 230));
    halo(g, 0, 0, 52 * size, 0xd219ff, 1.3);
    for (let i = 0; i < 7; i++) {
        const angle = i * 2 * Math.PI / 7 - Math.PI / 2 + t * 0.64;
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        const r = (7 + spread * (58 + (i % 3) * 13)) * growth;
        const h = (i % 2 ? 15 : 25) * size;
        const w = 7 * size;
        const cx = x * r;
        const cy = y * r + 52 * t * t;
        const tipX = cx + h * x - w * y;
        const tipY = cy + h * y + w * x;
        const edgeX = cx + w * (x + y);
        const edgeY = cy + w * (y - x);
        g.fillStyle(0x6a127c).fillTriangle(cx - w * y, cy + w * x, edgeX, edgeY, tipX, tipY);
        g.fillStyle(0xff9bfa).fillTriangle(cx, cy, edgeX, edgeY, tipX, tipY);
        g.fillStyle(0xd739c9).fillTriangle(cx, cy, cx + 1.6 * w * y, cy - 1.6 * w * x, edgeX, edgeY);
    }
    const core = size * (shattered ? 21 : 11);
    g.fillStyle(0xff5fe6).fillCircle(0, 0, core);
    g.fillStyle(0xffedff).fillEllipse(0, 0, core * 0.8, core * 1.6);
}

// Follow the fissures in the Guardian's two forearms.
function drawSpikes(g, time, stacks, sprite, motion) {
    const growth = Math.min(1, time / 320) * (stacks > 1 ? 1 : 0.72);
    for (const side of [-1, 1]) {
        const joint = side < 0 ? 'left' : 'right';
        const armX = side < 0 ? 0.165 : 0.825;
        const pulse = 0.9 + 0.15 * Math.sin(time / 300);
        for (let i = 0; i < 3; i++) {
            const { x, y } = effectPoint(sprite, motion, joint,
                armX + i * 13 / sprite.displayWidth, 0.59 + (16 - i * 14) / sprite.displayHeight);
            const dx = side * growth * (i === 1 ? 43 : 32);
            const tipY = y - growth * (21 + i * 4);
            halo(g, x, y, 22, 0xfd297d, pulse);
            const tipX = x + dx;
            g.fillStyle(0x5c173e).fillTriangle(x + side * 6, y + 9, x - side * 6, y - 10, tipX, tipY);
            g.fillStyle(0xff5295).fillTriangle(x + side * 4, y + 5, x - side * 4, y - 8, tipX, tipY);
            g.fillStyle(0xffdbdd).fillTriangle(x + side * 2, y - 2, x - side * 4, y - 8, tipX, tipY);
        }
    }
}

function drawSilk(g, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (!length) return;
    const nx = -dy / length;
    const ny = dx / length;
    const width = Math.min(19, length * 0.09);
    const segments = Math.ceil(length / 43);
    let x = a.x;
    let y = a.y;
    g.lineStyle(2, 0xe7dfff, 0.7).lineBetween(x, y, b.x, b.y);
    for (let i = 1; i <= segments; i++) {
        const t = i / segments;
        const bend = width * Math.sin(t * Math.PI) * (i % 2 ? 1 : 0.7);
        const nextX = a.x + dx * t + nx * bend;
        const nextY = a.y + dy * t + ny * bend;
        g.lineStyle(1.5, 0xcac0ff, 0.6).lineBetween(x, y, nextX, nextY);
        const knot = (i - 0.55) / segments;
        g.lineStyle(1.3, 0xffffff, 0.45).lineBetween(nextX, nextY, a.x + dx * knot, a.y + dy * knot);
        if (i % 3 === 1) g.fillStyle(0xffffff, 0.82).fillCircle(nextX, nextY, 2.2);
        x = nextX;
        y = nextY;
    }
}

function drawWeb(g, overlays) {
    let previous;
    for (const id in overlays) {
        const lock = overlays[id];
        if (!lock.visible || !lock.alpha || !isLockTexture(lock.texture?.key)) continue;
        if (previous) drawSilk(g, previous, lock);
        previous = lock;
        for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4;
            const r = i % 2 ? 44 : 33;
            const x = lock.x + r * Math.cos(angle);
            const y = lock.y + r * Math.sin(angle);
            g.lineStyle(1.6, 0xf6edff, 0.8).lineBetween(lock.x, lock.y, x, y);
            const mid = angle + Math.PI / 8;
            const next = angle + Math.PI / 4;
            g.lineStyle(1.4, 0xd0c8ff, 0.65).lineBetween(
                lock.x + 32 * Math.cos(angle), lock.y + 32 * Math.sin(angle),
                lock.x + 24 * Math.cos(mid), lock.y + 24 * Math.sin(mid)
            ).lineBetween(
                lock.x + 24 * Math.cos(mid), lock.y + 24 * Math.sin(mid),
                lock.x + 32 * Math.cos(next), lock.y + 32 * Math.sin(next)
            );
        }
    }
}

function drawSap(g, t) {
    halo(g, 0, 0, 62, 0x97ff41, Math.sin(Math.PI * t) * 1.15);
    for (let i = 0; i < 16; i++) {
        const progress = (t - (i % 4) * 0.065) / 0.8;
        if (progress <= 0 || progress >= 1) continue;
        const angle = i * 2.4 + progress * 0.95;
        const radius = (1 - progress ** 2) * (105 + (i % 3) * 20);
        const x = Math.cos(angle) * radius;
        const y = (0.5 + Math.sin(angle) * 0.8) * radius;
        const size = Math.sin(Math.PI * progress);
        halo(g, x, y, 14 * size, 0x70ff36, 1.6);
        g.fillStyle(0xf4ffac).fillCircle(x, y, 3.6 * size);
    }
}

export class ForestEffects {
    constructor(scene, sprite, motion = null) {
        this.scene = scene;
        this.sprite = sprite;
        this.motion = motion;
    }

    anchor(graphics, joint, x, y) {
        const point = effectPoint(this.sprite, this.motion, joint, x, y);
        graphics.setPosition(point.x, point.y);
    }

    sync(key, technique, spikes = 0) {
        let mode = null;
        if (key === 'BLOOD_HUNT' && !technique.countered) mode = 'eye';
        if (key === 'WEB_BITE' && !technique.countered) mode = 'web';
        if (key === 'CURSED_SEED') {
            if (technique.seedId) mode = 'bloom';
            if (technique.recoil) mode = 'shatter';
        }
        this.spikes = spikes;
        if (spikes > 0) mode = 'spikes';
        if (this.mode === mode) return;
        this.mode = mode;
        this.elapsed = 0;
        this.layer?.clear();
        if (!mode || this.layer) return;
        this.layer = this.scene.add.graphics();
        if (mode === 'web') {
            // Same mask and movement as the locks, behind all interactive gems.
            this.scene.gridView.tokenContainer.addAt(this.layer, 0);
        } else {
            this.layer.setDepth(this.sprite.depth + 1);
        }
    }

    update(delta) {
        if (this.flow) this.anchor(this.sap, 'body', 0.53, 0.348);
        if (!this.mode || (this.mode === 'shatter' && this.elapsed >= SHATTER_MS)) return;
        this.elapsed += delta;
        const g = this.layer.clear();
        if (this.mode === 'web') {
            drawWeb(g, this.scene.gridView.overlays);
        } else if (this.mode === 'eye') {
            this.anchor(g, 'head', 0.165, 0.528);
            drawEye(g, this.elapsed);
        } else if (this.mode === 'spikes') {
            g.setPosition(0, 0);
            drawSpikes(g, this.elapsed, this.spikes, this.sprite, this.motion);
        } else {
            if (this.mode === 'shatter' && this.elapsed >= SHATTER_MS) return;
            this.anchor(g, 'body', 0.508, 0.449);
            drawThorn(g, this.elapsed, this.mode === 'shatter');
        }
    }

    // Occupy the same 600 ms queue slot as the standard heal.
    animateSap(done) {
        const g = this.sap ??= this.scene.add.graphics().setDepth(this.sprite.depth + 1);
        this.flow = this.scene.tweens.addCounter({
            from: 0, to: 1, duration: 600,
            onUpdate: tween => {
                drawSap(g.clear(), tween.getValue());
            },
            onComplete: () => {
                g.clear();
                this.flow = null;
                done();
            }
        });
    }

    destroy() {
        this.flow?.stop();
        this.sap?.destroy();
        this.layer?.destroy();
    }
}
