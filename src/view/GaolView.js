import { TOP, WATER, LIGHT, paintBackdrop, createLight } from './BattleStage.js';

function wall(scene, x, direction) {
    const y = TOP + 353;
    const glow = (dx, cy, width, height, color) => scene.add.image(x + direction * dx, cy, LIGHT)
        .setDisplaySize(width, height).setTint(color).setDepth(-9).setBlendMode(Phaser.BlendModes.ADD);
    return {
        x, y, direction,
        fire: glow(0, y - 25, 335, 368, 0xff7624),
        stone: glow(56, TOP + 622, 350, 78, 0xff993a),
        frost: glow(83, TOP + 529, 215, 232, 0x29f8ff)
    };
}

function drawTorch(g, side, t) {
    const { x, y, direction } = side;
    const flicker = 0.5 + 0.23 * Math.sin(t * 7) + 0.16 * Math.sin(t * 13) + 0.1 * Math.sin(t * 21);
    side.fire.setAlpha(0.12 + flicker * 0.31);
    side.stone.setAlpha(0.06 + flicker * 0.17);
    side.frost.setAlpha(0.1 + 0.08 * Math.sin(t * 1.6));

    // Sway the hot cores above the iron basket. The painted torch supplies the silhouette.
    for (let i = -1; i <= 1; i++) {
        const base = x + i * 12;
        const tip = base + 9 * Math.sin(t * 5 + i) - direction * 7;
        const rise = 42 + (i === 0 ? 23 : 0) + 11 * Math.sin(t * 8 + i * 2);
        g.fillStyle(0xff9421, 0.52).fillTriangle(base - 11, y, tip, y - rise, base + 10, y);
        g.fillStyle(0xffde56, 0.68).fillTriangle(base - 6, y, tip, y - rise * 0.7, base + 6, y);
    }
    for (let i = 0; i < 9; i++) {
        const age = (t * (0.32 + (i % 4) * 0.07) + i * 0.618) % 1;
        const drift = Math.sin(i * 35) * 20 + Math.sin(i + age * 10) * 11 + age * 22;
        const px = x + direction * drift;
        const py = y - 32 - age * (106 + i * 9);
        g.fillStyle(0xffb345, Math.sin(Math.PI * age) * 0.85).fillEllipse(px, py, 2.8, 4.5);
    }
    for (let i = 0; i < 12; i++) {
        const wave = t * 1.8 + i * 2.4;
        const px = x + direction * (10 + 16 * Math.sin(wave));
        const py = TOP + WATER + 30 + 12 * i + 2 * Math.sin(wave);
        g.fillStyle(0xff9f3c, 0.2 + 0.16 * Math.cos(wave)).fillEllipse(px, py, 46 + 28 * Math.sin(wave), 3);
    }
}

export class GaolView {
    constructor(scene, key) {
        paintBackdrop(scene, key);
        const { width } = scene.scale;
        // Recede the chain behind enemy intents without dimming the fighter or HUD.
        const shade = scene.add.graphics().setDepth(-9);
        for (let i = 0; i < 16; i++) {
            shade.fillStyle(0x020918, 0.075).fillEllipse(width - 365, TOP + 246, 478 - i * 18, 302 - i * 12);
        }
        createLight(scene);
        this.left = wall(scene, 84, 1);
        this.right = wall(scene, scene.scale.width - 82, -1);
        this.fx = scene.add.graphics().setDepth(-8).setBlendMode(Phaser.BlendModes.ADD);
        this.time = 0;
        this.update(0);
    }

    update(delta) {
        this.time += delta / 1000;
        this.fx.clear();
        drawTorch(this.fx, this.left, this.time);
        drawTorch(this.fx, this.right, this.time * 0.91 + 3);
    }
}
