import { primaryAction } from './PointerInput.js';
import { panel } from './RouteUI.js';
import { atlas } from './HudArt.js';
import { relicArt } from './RelicArt.js';
import { runManager } from '../core/RunManager.js';
import { HEROES, heroLabel } from '../data/heroes.js';
import { buildEntries, gemNames } from '../logic/BuildGuide.js';
import { BAG_BASE, BAG_SIZE } from '../logic/GemBag.js';
import { SPECIALS } from '../logic/SpecialGems.js';
import { SHAPES } from '../logic/ShapeGems.js';
import { shapeTexture } from './ShapeGemArt.js';

const gold = '#edca85';
const muted = '#a4bdce';

export class MasteryDeckOverlay extends Phaser.GameObjects.Container {
    constructor(scene) {
        super(scene, 0, 0);
        this.setDepth(3000).setScrollFactor(0).setVisible(false);
        const { width, height } = scene.scale;
        this.add(scene.add.rectangle(width / 2, height / 2, width, height, 0x040a12, 0.65).setInteractive());
        this.add(panel(scene, 960, 540, 1720, 958));
        this.add(scene.add.rectangle(522, 592, 1, 773, 0x877960));
        this.add(scene.add.rectangle(960, 183, 1622, 1, 0x877960));
        this.add(scene.add.image(182, 122, atlas, 'book').setDisplaySize(66, 66));
        this.content = scene.add.container(0, 0);
        this.add(this.content);
        this.filter = 'ALL';
        this.sizeChoice = 3;
        this.page = 0;
        scene.add.existing(this);
    }

    toggle(forceState = null) {
        this.setVisible(forceState ?? !this.visible);
        if (!this.visible) return;
        this.filter = runManager.matchMasteries.size ? 'ALL' : 'RELICS';
        this.sizeChoice = 3;
        this.page = 0;
        this.refresh();
    }

    text(x, y, value, font, color, center = false, wrap = 0) {
        const style = { font, color, lineSpacing: 4 };
        if (wrap) style.wordWrap = { width: wrap };
        const line = this.scene.add.text(x, y, value, style).setOrigin(center ? 0.5 : 0, 0.5).setResolution(2);
        this.content.add(line);
        return line;
    }

    button(x, y, w, h, active, onClick) {
        const base = active ? 0x3e3329 : 0x11212e;
        const rect = this.scene.add.rectangle(x, y, w, h, base).setInteractive({ useHandCursor: true });
        if (active) rect.setStrokeStyle(2, 0xcda760);
        rect.on('pointerover', () => rect.setFillStyle(0x304b60));
        rect.on('pointerout', () => rect.setFillStyle(base));
        rect.on('pointerdown', primaryAction(onClick));
        this.content.add(rect);
    }

    gem(x, y, key, size) {
        const image = this.scene.add.image(x, y, key);
        this.content.add(image.setScale(size / Math.max(image.width, image.height)));
    }

    refreshStats() {
        const hero = heroLabel(runManager.selectedHeroId, runManager.specialization);
        const player = runManager.player;
        const stats = `${hero}     ·     ${player.currentHP}/${player.maxHP} HP     ·     ${player.gold} Gold`;
        this.stats.setText(stats);
    }

    refresh() {
        this.content.removeAll(true);
        this.text(232, 123, 'Your build', 'bold 43px Constantia', '#fff1d7');
        this.stats = this.text(570, 125, '', '25px Calibri', muted);
        this.refreshStats();
        this.button(1740, 123, 66, 60, false, () => this.toggle(false));
        this.text(1740, 122, '×', '38px Calibri', '#ffffff', true);

        const labels = { ALL: 'All Masteries', RELICS: 'All relics', ...gemNames };
        const all = buildEntries('ALL');
        const relics = buildEntries('RELICS');
        Object.entries(labels).forEach(([key, title], index) => {
            const y = index < 2 ? 249 + index * 84 : 487 + (index - 2) * 78;
            const selected = this.filter === key;
            this.button(312, y, 352, 70, selected, () => {
                this.filter = key;
                this.page = 0;
                this.refresh();
            });
            if (index >= 2) this.gem(177, y, key, 44);
            this.text(index < 2 ? 162 : 221, y, title, 'bold 24px Calibri', selected ? gold : '#e1ecf5');
            if (index < 2) {
                this.text(447, y, String(index ? relics.length : all.length), 'bold 23px Calibri', muted, true);
            } else {
                const count = runManager.gemBag[key];
                const color = count === BAG_BASE ? muted : count > BAG_BASE ? '#93f2cf' : '#ffc381';
                const special = runManager.enchanted[key];
                if (special) {
                    this.gem(358, y, 'enchanted_' + key, 38);
                    this.text(394, y, String(special), 'bold 22px Calibri', '#93f2cf', true);
                }
                this.text(447, y, String(count), 'bold 24px Calibri', color, true);
            }
        });
        this.text(153, 401, `GEM BAG   ·   ${BAG_SIZE} GEMS`, 'bold 19px Calibri', gold);
        const hasSpecials = Object.values(runManager.enchanted).some(count => count > 0);
        const bagHint = hasSpecials ? 'Totals include enchanted copies.' : 'More copies draw more often.';
        this.text(153, 430, bagHint, '20px Calibri', muted);
        if (hasSpecials) {
            this.text(153, 936, 'Matches draw from your bag.', '20px Calibri', muted);
            this.text(153, 964, 'Blasts refill with ordinary gems.', 'bold 20px Calibri', gold);
            this.text(153, 992, 'Your bag keeps its enchantments.', '20px Calibri', muted);
        }
        const byGem = !!gemNames[this.filter];
        const entries = byGem ? buildEntries(this.filter, this.sizeChoice) : this.filter === 'ALL' ? all : relics;
        this.text(570, 247, labels[this.filter] + (byGem ? ' matches' : ''), 'bold 35px Constantia', '#fff1d7');
        if (byGem) {
            if (runManager.shapeRun) this.drawShapes(this.filter);
            else this.drawEnchantment(this.filter);
            [3, 4, 5].forEach((size, i) => {
                const x = 1325 + i * 172;
                this.button(x, 245, 156, 58, size === this.sizeChoice, () => {
                    this.sizeChoice = size;
                    this.page = 0;
                    this.refresh();
                });
                const label = size === 5 ? '5+' : size;
                this.text(x, 245, 'Match ' + label, 'bold 22px Calibri', '#fff1d7', true);
            });
        }
        const hint = byGem ? 'Eligible bonuses for this match size. Conditions and turn limits still apply.'
            : this.filter === 'ALL' ? 'Passives stack with the highest matching tier. Select a gem to compare sizes.'
                : 'All collected relics are active. Major relics change the rules.';
        this.text(570, 302, hint, '22px Calibri', muted);
        const pageSize = byGem ? 6 : 8;
        const pages = Math.max(1, Math.ceil(entries.length / pageSize));
        this.page = Math.min(this.page, pages - 1);
        const start = this.page * pageSize;
        entries.slice(start, start + pageSize).forEach((entry, i) => {
            const row = Math.floor(i / 2) + (byGem ? 1 : 0);
            this.drawEntry(566 + (i % 2) * 613, 345 + row * 149, entry);
        });
        if (!entries.length) {
            const title = byGem ? 'No Masteries or relics for this match' : 'No bonuses yet';
            const hint = byGem ? 'This match still gives its normal effect.' : 'Find upgrades on your journey.';
            this.text(1168, byGem ? 677 : 602, title, 'bold 32px Constantia', gold, true);
            this.text(1168, byGem ? 727 : 652, hint, '23px Calibri', muted, true);
        }
        if (pages > 1) {
            this.text(1170, 966, `${this.page + 1}  /  ${pages}`, '22px Calibri', muted, true);
            for (const step of [-1, 1]) {
                if (this.page + step < 0 || this.page + step >= pages) continue;
                const x = 1170 + 160 * step;
                this.button(x, 966, 134, 54, false, () => {
                    this.page += step;
                    this.refresh();
                });
                this.text(x, 966, step < 0 ? '‹  Prev' : 'Next  ›', 'bold 22px Calibri', gold, true);
            }
        }
    }

    drawShapes(type) {
        this.content.add(this.scene.add.rectangle(566, 345, 1207, 136, 0x162635).setOrigin(0));
        Object.entries(SHAPES).forEach(([shape, spec], i) => {
            const x = 618 + i * 300;
            this.gem(x, 394, shapeTexture(type, shape), 74);
            this.text(x + 49, 377, spec.recipe, 'bold 22px Calibri', gold);
            this.text(x + 49, 408, spec.name, '22px Calibri', '#fff1d7');
        });
        const mode = runManager.shapeCascades ? 'can' : 'cannot';
        this.text(1168, 456, `Swap two specials to combine them. Cascades ${mode} create specials (Shift+C).`,
            '21px Calibri', muted, true);
    }

    drawEnchantment(type) {
        const { name, description, color } = SPECIALS[type];
        const count = runManager.enchanted[type];
        const total = runManager.gemBag[type];
        this.content.add(this.scene.add.rectangle(566, 345, 1207, 136, 0x162635).setOrigin(0));
        this.content.add(this.scene.add.rectangle(568, 413, 4, 136, color));
        this.gem(638, 413, 'enchanted_' + type, 100);
        this.text(713, 384, name, 'bold 28px Constantia', '#fff1d7');
        const status = `${count} of ${total} enchanted`;
        this.text(1597, 384, status, 'bold 24px Calibri', count ? '#93f2cf' : muted, true);
        this.text(713, 435, description, '22px Calibri', '#d2deea', false, 1018);
    }

    drawEntry(x, y, entry) {
        this.content.add(this.scene.add.rectangle(x, y + 136, 573, 1, 0x455356).setOrigin(0));
        if (entry.icon) this.content.add(relicArt(this.scene, entry.id, x + 46, y + 43, 58));
        else this.gem(x + 46, y + 43, entry.type, 50);
        const name = this.text(x + 89, y + 28, entry.name, 'bold 25px Constantia', '#fff5e3');
        if (name.width > 478) name.setScale(478 / name.width);
        const category = entry.heroId ? HEROES[entry.heroId].name + '   ·   ' : '';
        const label = entry.icon ? entry.label : `${entry.label}   ·   ${category}${entry.rarity}`;
        this.text(x + 89, y + 59, label, 'bold 18px Calibri', entry.icon ? gold : '#81d5c1');
        const effect = entry.icon ? entry.description
            : entry.description.replace(/^Match-[345] /, '').replace(' (Match-3 tier)', '');
        const desc = effect.replace(/\[icon:icon_(\w+)\]/g, (_, key) => gemNames[key.toUpperCase()])
            .replace(/\s+/g, ' ');
        const body = this.text(x + 23, y + 101, desc, '20px Calibri', '#d2deea', false, 550);
        if (body.height > 58) body.setScale(58 / body.height);
    }
}
