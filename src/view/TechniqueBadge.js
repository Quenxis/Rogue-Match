import { techniqueTexture } from './TechniqueIcons.js';

// Keep the attack / Block number separate from the counterplay icon.
export class TechniqueBadge {
    constructor(scene, parent, bindTooltip) {
        this.scene = scene;
        this.root = scene.add.container(-51, 0);
        parent.add(this.root);
        const strip = !!scene.combatHud;
        this.root.setInteractive({
            hitArea: strip ? new Phaser.Geom.Rectangle(-30, -30, 60, 60) : new Phaser.Geom.Circle(0, 0, 24),
            hitAreaCallback: strip ? Phaser.Geom.Rectangle.Contains : Phaser.Geom.Circle.Contains,
            useHandCursor: true
        });
        bindTooltip(this.root);
        this.glyph = scene.add.image(0, 0, '__WHITE');
        this.progress = scene.add.text(0, 21, '', {
            font: 'bold 17px Arial', color: '#f5eaff', stroke: '#120c24', strokeThickness: 4
        }).setOrigin(0.5).setResolution(2);
        this.root.add([this.glyph, this.progress]);
        this.targets = [];
    }

    update(key, technique) {
        this.root.setVisible(!!technique);
        if (!technique) {
            this.key = null;
            this.stopPulse();
            return;
        }
        const { countered, progress } = technique;
        const size = progress ? 44 : 52;
        this.glyph.setTexture(techniqueTexture(this.scene, key, countered)).setDisplaySize(size, size);
        this.glyph.y = progress ? -7 : 0;
        this.progress.setVisible(!!progress).setText(progress ?? '').setColor(countered ? '#cdccd1' : '#f5eaff');
        const targets = technique.targets ?? [];
        while (this.targets.length < targets.length) {
            const x = -52 - this.targets.length * 42;
            const icon = this.scene.add.image(x, 0, '__WHITE');
            this.root.add(icon);
            this.targets.push(icon);
        }
        this.targets.forEach((icon, index) => {
            const type = targets[index];
            icon.setVisible(!!type);
            if (type) icon.setTexture(type).setDisplaySize(40, 40);
        });

        if (key !== this.key || countered !== this.countered) {
            this.stopPulse();
            this.pulse = this.scene.tweens.add({
                targets: this.glyph, alpha: { from: 0.45, to: 1 }, duration: 240, ease: 'Sine.easeOut'
            });
        }
        this.key = key;
        this.countered = countered;
    }

    stopPulse() {
        this.pulse?.stop();
        this.pulse = null;
        this.glyph.setAlpha(1);
    }
}
