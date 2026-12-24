import { effectPoint } from './ForestEffects.js';
import { poseFalcon } from './TalonStrikePreview.js';

export const SCOUT = 'falcon_scout';
export const ARRIVAL_MS = 1900;
export const HUNT_MS = 1070;
export const MARK_MS = 735;

const clamp = t => Math.max(0, Math.min(1, t));
const mix = (a, b, t) => a + (b - a) * t;

// Each row has its own gutters. Register the three hover drawings by the eye, the rest by the breast.
const frames = [
    // left, top, width, height, pivot x/y in the original painting
    [0, 0, 411, 414, 259, 204], [411, 0, 432, 414, 664, 194], [843, 0, 411, 414, 1065, 197],
    [0, 414, 404, 382, 218, 610], [404, 414, 445, 382, 628, 612], [849, 414, 405, 382, 1031, 610],
    [0, 796, 404, 458, 188, 1050], [404, 796, 445, 458, 628, 1060], [849, 796, 405, 458, 1084, 992]
];

export function registerScout(textures) {
    if (!textures.exists(SCOUT)) return;
    const texture = textures.get(SCOUT);
    if (texture.has('pose0')) return;
    frames.forEach(([x, y, w, h], i) => texture.add('pose' + i, 0, x, y, w, h));
}

function pose(bird, frame, x, y, size, direction = 1, angle = 0) {
    const [left, top, w, h, px, py] = frames[frame];
    bird.setTexture(SCOUT, 'pose' + frame).setOrigin((px - left) / w, (py - top) / h);
    bird.setPosition(x, y).setScale(direction * size, size).setAngle(direction * angle);
}

function glide(bird, frame, x, y, size, direction = 1, angle = 0) {
    if (bird.texture.key !== 'falcon_strike') bird.setTexture('falcon_strike', 0);
    poseFalcon(bird, frame);
    bird.setPosition(x, y).setScale(direction * size, size).setAngle(direction * angle);
}

function curve(a, b, c, d, t) {
    const v = 1 - t;
    return v ** 3 * a + 3 * v * t * (v * b + t * c) + t ** 3 * d;
}

// Cross the near side, bank away, pass behind the enemy's moving body and turn back into the climb.
export function arrive(bird, view, ms) {
    const { x, y } = effectPoint(view.enemySprite, view.enemyMotion, 'body', 0.48, 0.52);
    const radius = Math.max(201, Math.min(255, view.enemySprite.displayWidth * 0.68));
    const nearY = y + 80;
    const shoulder = view.heroSprite.getTopCenter().y - 77;
    if (ms < 340) {
        const t = ms / 340;
        const px = curve(-153, 55, 180, view.heroSprite.x + 65, t);
        const py = curve(shoulder - 130, shoulder - 30, shoulder + 35, shoulder, t);
        glide(bird, [1, 0, 5, 6, 7][Math.floor(t * 5)], px, py, 0.43);
    } else if (ms < 895) {
        const t = (ms - 340) / 555;
        const px = curve(view.heroSprite.x + 65, 794, x - 355, x, t);
        const py = curve(shoulder, shoulder - 110, nearY, nearY, t);
        glide(bird, [8, 0, 1, 2, 1, 5, 6][Math.floor(t * 7)], px, py, 0.43, 1, 7 * Math.sin(t * Math.PI));
    } else if (ms < 1540) {
        const t = (ms - 895) / 645;
        const a = t * Math.PI * 1.68;
        const px = x + radius * Math.sin(a);
        const py = y + 80 * Math.cos(a);
        const size = 0.363 + 0.067 * Math.cos(a);
        bird.setDepth(Math.cos(a) < 0 ? 98 : 115);
        if (t < 0.10) glide(bird, 7, px, py, size);
        else if (t < 0.24) pose(bird, 3, px, py, size);
        else if (t < 0.36) pose(bird, 4, px, py, size);
        else if (t < 0.49) pose(bird, 5, px, py, size);
        else if (t < 0.72) glide(bird, t < 0.62 ? 0 : 1, px, py, size, -1);
        else if (t < 0.84) pose(bird, 6, px, py, size);
        else if (t < 0.94) pose(bird, 7, px, py, size);
        else pose(bird, 6, px, py, size, -1);
    } else {
        const t = (ms - 1540) / (ARRIVAL_MS - 1540);
        const px = curve(x - radius * 0.844, x - 120, x - 55, x + 116, t);
        const py = curve(y + 43, y + 86, y - 214, -161, t);
        if (t < 0.22) glide(bird, 7, px, py, 0.4);
        else if (t < 0.48) pose(bird, 8, px, py, 0.4, 1, -8);
        else glide(bird, t < 0.72 ? 7 : 8, px, py, 0.4 - 0.09 * t, 1, -38);
    }
}

function glint(g, x, y, strength) {
    if (strength <= 0) return;
    for (let i = 1; i <= 5; i++) {
        g.fillStyle(0xff9f21, 0.13 * strength).fillCircle(x, y, 5 + i * 5 * strength);
    }
    const w = 47 * strength;
    const h = 16 * strength;
    g.fillStyle(0xffe994, strength);
    for (const sign of [-1, 1]) {
        g.fillTriangle(x, y - 3, x, y + 3, x + sign * w, y);
        g.fillTriangle(x - 3, y, x + 3, y, x, y + sign * h);
    }
    g.fillStyle(0xfffee7, strength).fillCircle(x, y, 5);
}

export function hunt(bird, sprite, light, ms, side) {
    const brake = 1 - (1 - clamp(ms / 332)) ** 3;
    const lift = clamp((ms - 650) / (HUNT_MS - 650));
    const x = 960 - side * (185 + 286 * (1 - brake) - 320 * lift ** 2);
    const y = 177 - 325 * (1 - brake) - 350 * lift ** 1.8 + 5 * Math.sin(ms / 59);
    const size = 0.42 + 0.085 * (brake - lift);
    if (ms < 120) {
        glide(bird, 1, x - 36 * side, y + 9, size, side, 14);
    } else if (ms < 710) {
        const beat = [2, 1, 0, 1, 2, 1, 0, 1][Math.floor((ms - 120) / 74)];
        pose(bird, beat, x, y, size, side);
    } else {
        pose(bird, 8, x - 24 * side, y + 42, size, side, -14 * lift);
    }

    glint(light, x, y, Math.sin(Math.PI * clamp((ms - 250) / 330)));
    // A short streak travels from the eye to the gem. Keep tracking the same ID through gravity.
    if (ms < 445 || ms >= MARK_MS + 110) return;
    const startX = 960 - side * 185;
    const startY = 177 + 5 * Math.sin(445 / 59);
    let px = startX;
    let py = startY;
    for (let i = 10; i >= 0; i--) {
        const progress = clamp((ms - 445 - 11 * i) / (MARK_MS - 445));
        const nextX = mix(startX, sprite.x, progress);
        const nextY = mix(startY, sprite.y, progress) - 38 * Math.sin(progress * Math.PI);
        if (i < 10 && (px !== nextX || py !== nextY)) {
            const alpha = (10 - i) / 10;
            light.lineStyle(10 * alpha, 0xff9f21, 0.48 * alpha).lineBetween(px, py, nextX, nextY);
            light.lineStyle(4 * alpha, 0xffedac, alpha).lineBetween(px, py, nextX, nextY);
        }
        px = nextX;
        py = nextY;
    }
    if (ms <= MARK_MS) glint(light, px, py, 0.62);
}
