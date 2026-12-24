import { RichTextHelper } from './RichTextHelper.js';
import { HEROES } from '../data/heroes.js';

export class MasteryCard extends Phaser.GameObjects.Container {
    /**
     * @param {Phaser.Scene} scene 
     * @param {number} x 
     * @param {number} y 
     * @param {object} traitData - Expected { name, type, rarity, description, title? }
     * @param {number} width 
     * @param {number} height 
     */
    constructor(scene, x, y, traitData, width = 230, height = 320) {
        super(scene, x, y);
        this.scene = scene;
        this.width = width;
        this.height = height;
        this.trait = traitData;

        this._build();
    }

    _build() {
        const { width, height, scene, trait } = this;
        const top = -height / 2;
        const large = !!trait.note;
        const rarity = (trait.rarity || 'COMMON').toUpperCase();
        const color = {
            RELIC: 0xf0c574, 'MAJOR RELIC': 0x79e6d0, UNCOMMON: 0x7fdbb5, RARE: 0x78c6f5, EPIC: 0xcf98ff,
            LEGENDARY: 0xffc448
        }[rarity] ?? 0xb2c1cd;
        const accent = '#' + color.toString(16);
        const text = (value, y, font, fill, wrap = false) => {
            const style = { font, color: fill, align: 'center', lineSpacing: 4 };
            if (wrap) style.wordWrap = { width: width - 58 };
            const line = scene.add.text(0, top + y, value, style).setOrigin(0.5).setResolution(2);
            if (line.width > width - 40) line.setScale((width - 40) / line.width);
            this.add(line);
            return line;
        };
        this.bg = scene.add.rectangle(0, 0, width, height, 0x0d1826)
            .setStrokeStyle(2, color, 0.8).setInteractive({ useHandCursor: true });
        this.add(this.bg);

        const art = scene.add.graphics();
        this.add(art);
        art.fillGradientStyle(color, color, color, color, 0.19, 0.19, 0, 0);
        art.fillRect(-width / 2, top, width, height * 0.5);
        art.lineStyle(1, color, 0.28).strokeRect(-width / 2 + 8, top + 8, width - 16, height - 16);
        art.fillStyle(color, 1).fillRect(-34, top - 2, 68, 5);
        const hero = HEROES[trait.heroId];
        const category = hero ? `${hero.name.toUpperCase()}   ·   ${rarity}` : rarity;
        const label = trait.rank > 1 ? `${category}   ·   RANK ${trait.rank}` : category;
        text(label, large ? 42 : 28, large ? 'bold 18px Arial' : 'bold 14px Arial', accent);

        const y = top + (large ? 124 : 80);
        if (trait.icon && (rarity.endsWith('RELIC') || rarity === 'SUPPLY')) {
            this.add(scene.add.text(0, y, trait.icon, { font: '66px "Segoe UI Emoji"' }).setOrigin(0.5));
        } else {
            const type = (trait.type || trait.gemType || '').toUpperCase();
            const key = { HEAL: 'POTION', MAX_HP: 'POTION', GOLD: 'COIN' }[type] ?? type;
            const icon = scene.add.image(0, y, scene.textures.exists(key) ? key : 'trash');
            this.add(icon.setScale((large ? 91 : 61) / Math.max(icon.width, icon.height)));
        }
        text(trait.name || trait.title, large ? 216 : 135, large ? 'bold 33px Georgia' : 'bold 20px Arial', '#fff1d7');

        const maxWidth = width - (large ? 56 : 30);
        const description = scene.add.container(-maxWidth / 2 - 10, 0);
        const size = large ? 22 : 16;
        const bounds = RichTextHelper.renderRichText(scene, description, trait.description || '', {
            fontSize: size + 'px', font: size + 'px Arial', color: '#edf2f8', maxWidth,
            lineHeight: size + 8, center: true, iconSize: size + 4
        });
        description.y = top + (large ? 304 : 226) - bounds.height / 2;
        this.add(description);

        if (large) {
            const footer = top + height - 162;
            art.fillStyle(color, 0.06).fillRect(-width / 2 + 10, footer, width - 20, 152);
            art.lineStyle(1, color, 0.45).lineBetween(-width / 2 + 26, footer, width / 2 - 26, footer);
            art.fillStyle(color, 1).fillPoints([
                { x: 0, y: footer - 6 }, { x: 6, y: footer }, { x: 0, y: footer + 6 }, { x: -6, y: footer }
            ], true);
            text(trait.note.label, height - 123, 'bold 20px Arial', accent);
            const note = text(trait.note.text, height - 65, '21px Arial', '#d2dde8', true);
            if (note.height > 82) note.setScale(82 / note.height);
        }
    }

    disableInteractive() {
        if (this.bg) this.bg.disableInteractive();
        return this;
    }
}
