import { panel } from './RouteUI.js';
import { RECIPES, brewBonus } from '../combat/Alchemy.js';

const mint = '#9befcd';
const gold = '#ffdb91';

export class BrewPanel {
    constructor(scene) {
        const add = scene.add;
        const frame = panel(scene, 233, 69, 466, 138);
        this.root = add.container(70, 917, [frame]).setDepth(100);
        const text = (x, y, font, color, value = '') => {
            const line = add.text(x, y, value, { font, color }).setOrigin(0, 0.5).setResolution(2);
            this.root.add(line);
            return line;
        };
        this.title = text(21, 25, 'bold 22px Constantia', mint);
        this.hint = text(21, 72, '22px Calibri', '#edf4f9', 'Match Potions or cast Distill.');
        this.detail = text(21, 105, '20px Calibri', '#afc6ce', 'Your next match chooses the effect.');
        this.recipes = Object.keys(RECIPES).map((type, i) => {
            const x = 26 + (i % 3) * 148;
            const y = 66 + Math.floor(i / 3) * 42;
            const glow = add.rectangle(x + 57, y, 143, 40, 0x36554a).setVisible(false);
            const icon = add.image(x + 6, y, type);
            icon.setScale(34 / Math.max(icon.width, icon.height));
            this.root.add([glow, icon]);
            return { type, glow, icon, label: text(x + 29, y, 'bold 20px Calibri', '#f4f3e7') };
        });
        this.update(0);
    }

    update(strength) {
        this.strength = strength;
        this.title.setColor(strength === 2 ? gold : mint)
            .setText(['Empty flask', 'Brew ready', 'Overcharged brew  ×2'][strength]);
        this.hint.setVisible(!strength);
        this.detail.setVisible(!strength);
        for (const { type, icon, label } of this.recipes) {
            icon.setVisible(!!strength);
            label.setText(brewBonus(type, strength)).setVisible(!!strength);
        }
        this.highlight();
    }

    highlight(recipe) {
        if (!this.root.scene) return;
        for (const { type, glow } of this.recipes) glow.setVisible(!!this.strength && type === recipe);
    }
}
