import { effectPoint } from './ForestEffects.js';
import { drawTalonHit, poseFalcon } from './TalonStrikePreview.js';

const clamp = t => Math.max(0, Math.min(1, t));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

function paint(bird, pose, x, y, scale, pitch = 0) {
    poseFalcon(bird, pose);
    bird.setPosition(x, y).setScale(scale).setAngle(pitch);
}

export function drawMarkLight(g, x, y, age) {
    if (age < 0 || age > 380) return;
    const p = age / 380;
    const alpha = Math.sin(Math.PI * p);
    const d = 13 + 36 * (1 - p) ** 3;
    g.fillStyle(0xffbb33, 0.26 * alpha).fillCircle(x, y, d + 6);
    for (const sign of [-1, 1]) {
        g.fillStyle(0xffe397, alpha).fillTriangle(x + sign * d, y, x + sign * (d + 13), y - 5,
            x + sign * (d + 10), y + 4);
        g.fillStyle(0xffffd3, alpha).fillTriangle(x, y + sign * d, x - 4, y + sign * (d + 9),
            x + 5, y + sign * (d + 12));
    }
}

// Either dive out of the sky or carry the Talon Strike takeoff into the same final pose.
export function swoop(bird, flight, view, sparks) {
    const { age, from, contact, tint } = flight;
    const chest = effectPoint(view.enemySprite, view.enemyMotion, 'body', 0.46, 0.49);
    const t = age - contact;
    const u = clamp(age / contact);
    const v = clamp(t / 365);
    const x = chest.x - 17;
    const y = chest.y - 52;
    if (t < 0 && from) {
        const angle = Math.atan2(y - from.y, x - from.x) * 180 / Math.PI;
        const frame = [4, 5, 6, 7, 8, 0, 1, 3, 4][Math.floor(u * 9)];
        const pitch = Math.sin(Math.PI * u) * angle - 12 * Math.sin(2 * Math.PI * u);
        paint(bird, frame, mix(from.x, x, smooth(u)), mix(from.y, y, smooth(u)) - 74 * Math.sin(Math.PI * u),
            0.5 - 0.08 * Math.sin(Math.PI * u), pitch);
    } else if (t < 0) {
        const frame = u < 0.28 ? 1 : u < 0.70 ? 2 : u < 0.88 ? 3 : 4;
        paint(bird, frame, x - 550 * (1 - u), mix(-115, y, smooth(u)), 0.35 + 0.15 * u);
    } else {
        const frame = t < 63 ? 4 : t < 125 ? 5 : t < 185 ? 6 : t < 245 ? 7 : 8;
        paint(bird, frame, x + 620 * v ** 1.8, y - 360 * v * v, 0.5 - 0.14 * v);
        if (!flight.hit) {
            flight.hit = true;
            view.animations.animateHit(view.enemySprite, tint, false);
        }
        sparks.setPosition(chest.x, chest.y);
        drawTalonHit(sparks, t);
    }
    bird.setVisible(t < 365);
}
