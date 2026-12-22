import { TOP, WATER, LIGHT, paintBackdrop, createLight } from './BattleStage.js';

// Mushroom caps and the violet cracks in the two outer trunks, in painting coordinates.
const lights = [
    [52, 499, 186], [101, 528, 116], [116, 561, 110, true], [150, 260, 171],
    [1623, 505, 183], [1577, 529, 118], [1558, 564, 113, true], [1548, 315, 162],
    [96, 182, 180, true], [87, 359, 141, true], [1574, 201, 168, true], [1614, 410, 194, true]
];

export class GroveView {
    constructor(scene, key) {
        paintBackdrop(scene, key);
        createLight(scene);
        this.width = scene.scale.width;
        const pad = this.width - scene.textures.get(key).getSourceImage().width;
        const shade = scene.add.graphics().setDepth(-9);
        for (let i = 0; i < 16; i++) {
            shade.fillStyle(0x040a24, 0.075).fillEllipse(this.width - 355, 310, 505 - i * 18, 351 - i * 12);
        }
        const glow = (x, y, w, h, color) => scene.add.image(x, y, LIGHT)
            .setDisplaySize(w, h).setTint(color).setDepth(-9).setBlendMode(Phaser.BlendModes.ADD);
        this.lights = lights.map(([x, y, size, violet]) => glow(
            x > 800 ? x + pad : x, TOP + y, size, size, violet ? 0xb835ff : 0x22ffd9
        ));
        this.mist = [];
        for (const edge of [0, this.width]) {
            for (let i = 0; i < 7; i++) {
                const x = edge + (edge ? -1 : 1) * (190 + i * 57);
                const y = TOP + 516 + 56 * Math.sin(i * 4);
                const veil = glow(x, y, 420 + i * 18, 30 + 28 * (i % 3), i % 2 ? 0x9084fb : 0x91ffef);
                this.mist.push({ x, y, veil });
            }
            this.lights.push(glow(edge ? edge - 86 : 86, TOP + 627, 366, 69, 0x20eac3));
        }
        this.fx = scene.add.graphics().setDepth(-8).setBlendMode(Phaser.BlendModes.ADD);
        this.time = 0;
        this.update(0);
    }

    update(delta) {
        this.time += delta / 1000;
        const t = this.time;
        const g = this.fx.clear();
        this.lights.forEach((light, i) => {
            const wave = 0.5 + 0.5 * Math.sin(t * (1.1 + (i % 4) * 0.38) + i * 2.4);
            light.setAlpha(0.06 + 0.34 * wave ** 2);
        });
        this.mist.forEach(({ veil, x, y }, i) => {
            const drift = t * (0.23 + i % 3 * 0.04) + i * 1.5;
            veil.setPosition(x + Math.sin(drift) * 145, y + Math.sin(drift * 2.2) * 14);
            veil.setAlpha(0.034 + 0.042 * (1 + Math.cos(drift)));
        });

        // Keep fireflies in the margins, away from intents and gem highlights.
        for (let i = 0; i < 26; i++) {
            const phase = i * 2.39;
            const age = (i * 0.618 + t * (0.12 + i % 5 * 0.018)) % 1;
            const blink = Math.sin(Math.PI * age) ** 2 * (0.64 + 0.36 * Math.sin(4 * t + phase));
            const offset = 120 + 68 * Math.sin(phase + t * 0.63) + 32 * Math.cos(phase + age * 8);
            const x = i % 2 ? this.width - offset : offset;
            const y = 629 - 340 * age + 57 * Math.sin(phase + age * 5);
            g.fillStyle(0x54f76a, blink * 0.09).fillCircle(x, y, 17);
            g.fillStyle(0xa6ff45, blink * 0.34).fillCircle(x, y, 7);
            g.fillStyle(0xf6ff9a, blink).fillEllipse(x, y, 4.5, 6);
        }
        for (let i = 0; i < 18; i++) {
            const wave = t * 1.5 + i * 2.32;
            const x = this.width / 2 + 95 * Math.sin(i * 8) + 15 * Math.cos(wave);
            const y = TOP + WATER + 11 * i + 2.5 * Math.sin(wave);
            g.fillStyle(0x66e8f7, 0.075 * (1 + Math.cos(wave))).fillEllipse(x, y, 56 + 26 * Math.sin(wave), 2);
        }
    }
}
