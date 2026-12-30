import { primaryAction } from './PointerInput.js';
import { relicArt } from './RelicArt.js';
import { ASSETS } from '../core/Constants.js';
import { runManager } from '../core/RunManager.js';

export const atlas = 'huntress_hud';
const icons = [
    'map', 'gold', 'quiver', 'book', 'scroll', 'gear', 'slot', 'potion_heal',
    'potion_mana', 'potion_strength', 'drop', 'fang', 'pip', 'LONGSHOT', 'DOUBLE_DRAW', 'shade'
];
const ivory = '#f6e8ca';
const gold = '#ffdb95';
const serif = 'Constantia';

export class HudArt {
    static preload(scene) {
        if (!scene.textures.exists(atlas)) scene.load.svg(atlas, 'assets/ui/huntress.svg');
    }

    static create(scene) {
        if (!scene.textures.exists(atlas)) return null;
        const texture = scene.textures.get(atlas);
        if (!texture.has('map')) {
            icons.forEach((name, i) => texture.add(name, 0, (i % 8) * 128, Math.floor(i / 8) * 128, 128, 128));
            texture.add('tray', 0, 0, 256, 800, 128);
            texture.add('fang_gray', 0, 800, 256, 128, 128);
            texture.add('turn', 0, 0, 390, 240, 84);
            texture.add('hover', 0, 256, 390, 380, 114);
            texture.add('aim', 0, 640, 390, 380, 114);
        }
        return new this(scene);
    }

    constructor(scene) {
        this.scene = scene;
        this.add = scene.add;
    }

    art(name, x, y, w, h = w) {
        return this.add.image(x, y, atlas, name).setDisplaySize(w, h);
    }

    text(x, y, label, font, color = ivory) {
        return this.add.text(x, y, label, { font, color }).setOrigin(0, 0.5).setResolution(2)
            .setShadow(1, 2, '#030812', 3, true, true);
    }

    control(name, x) {
        const icon = this.art(name, x, 43, 44);
        icon.on('pointerover', () => icon.setTint(0xffce88));
        icon.on('pointerout', () => icon.clearTint());
        return icon;
    }

    header(bar) {
        bar.bg.setVisible(false);
        const battle = !!this.scene.logView;
        bar.hpText.setVisible(!battle).setPosition(164, 110).setFont('bold 24px Calibri').setColor(ivory);
        bar.goldText.setPosition(80, 110).setFont('bold 26px ' + serif).setColor(gold);
        bar.relicContainer.setPosition(battle ? 164 : 334, 110);
        const act = ['I', 'II'][runManager.currentActIndex] ?? runManager.currentActIndex + 1;
        bar.container.addAt(this.art('shade', 166, 45, 870, 300), 0);
        bar.container.addAt(this.art('shade', 1740, 24, 800, 186), 0);
        bar.container.add([
            this.art('map', 55, 48, 56).setAngle(-8),
            this.text(96, 29, 'A C T  ' + act, 'bold 18px Georgia', '#dcc08b'),
            this.text(95, 61, runManager.currentAct.name, 'bold 30px ' + serif),
            this.add.image(55, 110, ASSETS.COIN).setDisplaySize(44, 44),
            this.add.rectangle(151, 110, 1, 28, 0xb8996a),
            this.add.rectangle(battle ? 1725 : 1770, 43, 1, 32, 0xb8996a)
        ]);
        bar.guideBtn.setPosition(1890, 43).setFont('bold 30px ' + serif).setColor(ivory);
        const log = this.scene.logView;
        if (!log) {
            bar.container.add(this.add.rectangle(314, 110, 1, 28, 0xb8996a));
            return;
        }
        log.shortcut = this.control('scroll', 1803).setInteractive({ useHandCursor: true });
        log.shortcut.on('pointerdown', primaryAction(() => log.toggleExpand()));
        bar.container.add(log.shortcut);
        log.shortcut.setVisible(log.container.visible);
        log.container.setVisible(log.shortcut.visible && log.isExpanded);
    }

    relic(x, id, data, solo) {
        const icon = relicArt(this.scene, id, 0, 0, solo ? 45 : 38);
        const root = this.add.container(x, 0, [icon]);
        if (solo) root.add(this.text(26, 0, data.name, '22px Calibri'));
        return root;
    }

}
