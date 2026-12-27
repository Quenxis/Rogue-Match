import { panel } from './RouteUI.js';
import { atlas } from './HudArt.js';
import { relicArt } from './RelicArt.js';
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
        this.bg = scene.add.rectangle(0, 0, width, height, 0x0d1826, 0.001)
            .setInteractive({ useHandCursor: true });
        this.add(this.bg);
        this.add(panel(scene, 0, 0, width, height, 0x84775f));
        this.selection = panel(scene, 0, 0, width, height, 0xffde9b, 0x192f37).setVisible(false);
        this.add(this.selection);
        const art = scene.add.graphics();
        this.add(art);
        const hero = HEROES[trait.heroId];
        const category = hero ? `${hero.name.toUpperCase()}   ·   ${rarity}` : rarity;
        const label = trait.rank > 1 ? `${category}   ·   RANK ${trait.rank}` : category;
        text(label, large ? 42 : 28, large ? 'bold 18px Calibri' : 'bold 14px Calibri', accent);

        const y = top + (large ? 135 : 80);
        if (large) {
            this.add(scene.add.rectangle(0, y, 94, 94, 0x08131e).setAngle(45).setStrokeStyle(2, 0x718680));
            this.add(scene.add.rectangle(0, y, 106, 106).setAngle(45).setStrokeStyle(1, 0x476367));
        }
        if (trait.relicId) {
            this.add(relicArt(scene, trait.relicId, 0, y, 92));
        } else if (trait.potion) {
            this.add(scene.add.image(0, y, atlas, trait.potion.id).setDisplaySize(95, 95));
        } else {
            const type = (trait.type || trait.gemType || '').toUpperCase();
            const key = { HEAL: 'POTION', MAX_HP: 'POTION', GOLD: 'COIN' }[type] ?? type;
            const icon = scene.add.image(0, y, scene.textures.exists(key) ? key : 'trash');
            this.add(icon.setScale((large ? 91 : 61) / Math.max(icon.width, icon.height)));
        }
        text(trait.name || trait.title, large ? 245 : 135, large ? 'bold 33px Constantia' : 'bold 20px Calibri', '#fff1d7');

        const maxWidth = width - (large ? 56 : 30);
        const description = scene.add.container(-maxWidth / 2 - 10, 0);
        const size = large ? 24 : 16;
        const bounds = RichTextHelper.renderRichText(scene, description, trait.description || '', {
            fontSize: size + 'px', font: size + 'px Calibri', color: '#edf2f8', maxWidth,
            lineHeight: size + 8, center: true, iconSize: size + 4
        });
        description.y = top + (large ? 332 : 226) - bounds.height / 2;
        if (large && bounds.height > 125) {
            description.setScale(125 / bounds.height);
            description.setPosition((-maxWidth / 2 - 10) * description.scaleX, top + 332 - 62);
        }
        this.add(description);

        if (large) {
            const footer = top + height - 152;
            art.lineStyle(1, color, 0.45).lineBetween(-width / 2 + 26, footer, width / 2 - 26, footer);
            art.fillStyle(color, 1).fillPoints([
                { x: 0, y: footer - 6 }, { x: 6, y: footer }, { x: 0, y: footer + 6 }, { x: -6, y: footer }
            ], true);
            text(trait.note.label, height - 123, 'bold 20px Calibri', accent);
            const note = text(trait.note.text, height - 65, '21px Calibri', '#d2dde8', true);
            if (note.height > 82) note.setScale(82 / note.height);
        }
    }

    disableInteractive() {
        if (this.bg) this.bg.disableInteractive();
        return this;
    }
}
