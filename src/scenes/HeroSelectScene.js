import { primaryAction } from '../view/PointerInput.js';
import { action, backdrop, caption, confirmPanel, crest, panel } from '../view/RouteUI.js';
import { TopBar } from '../view/TopBar.js';
import { drawRunSummary } from '../view/RunSummary.js';
import { SKILL_DATA } from '../core/Constants.js';
import { HEROES, ALTERNATES, heroLabel } from '../data/heroes.js';
import { runManager } from '../core/RunManager.js';
import { readRun, readSlot, restoreRun } from '../core/RunSave.js';
import { ACTS } from '../data/acts.js';
import { EXPERIMENT_NAME, SHAPES, SHAPE_TOOLS } from '../logic/ShapeGems.js';
import { shapeTexture } from '../view/ShapeGemArt.js';

export class HeroSelectScene extends Phaser.Scene {
    constructor() {
        super({ key: 'HeroSelectScene' });
    }

    create(data = {}) {
        for (const scene of this.scene.manager.scenes) {
            if (scene === this || scene.scene.key === 'BootScene') continue;
            if (scene.sys.isActive() || scene.sys.isSleeping() || scene.sys.isVisible()) {
                this.scene.stop(scene.scene.key);
            }
        }
        // Phaser retains data across starts. Consume the requested view once.
        const { summary, choose } = data;
        delete data.summary;
        delete data.choose;
        this.inputEnabled = true;
        this.confirmation = null;
        this.topBar = null;
        if (summary) drawRunSummary(this, summary);
        else if (choose) this.chooseHero();
        else this.mainMenu();
        const stats = document.getElementById('open-stats');
        stats.hidden = true;
        const back = () => {
            if (document.getElementById('run-stats').open) return;
            if (this.confirmation) this.cancelOverwrite();
            else if (this.topBar?.guideContainer.visible) this.topBar.toggleGuide();
            else if (this.topBar?.settingsContainer.visible) this.topBar.toggleSettings();
            else if (choose || summary) this.scene.restart({});
        };
        this.input.keyboard.on('keydown-ESC', back);
        this.events.once('shutdown', () => {
            stats.hidden = false;
            this.input.keyboard.off('keydown-ESC', back);
        });
    }

    mainMenu() {
        // Reports and Continue read the saved run while the menu is open.
        if (runManager.selectedHeroId) runManager.resetRun();
        backdrop(this, 0.18, ACTS[1]);
        const tree = this.add.image(1420, 567, 'tex_corrupted_treant');
        tree.setScale(1170 / Math.max(tree.width, tree.height));
        const veil = this.add.graphics();
        for (let i = 0; i < 80; i++) {
            veil.fillStyle(0x040b17, 0.023).fillRect(0, 0, 1360 - i * 14, 1080);
            veil.fillStyle(0x030916, 0.032).fillRect(0, 1080 - i * 3, 1920, i * 3);
        }
        this.topBar = new TopBar(this, { menu: true });
        const save = readRun();
        const y = save ? 224 : 272;
        const title = caption(this, 546, y, 'Rogue-Match', 'bold 108px Constantia', '#ffedca');
        title.setShadow(1, 5, '#25181d', 4, true, true);
        crest(this, 546, y + 88, 645);
        let cursor = y + 216;
        const option = (name, callback, detail = '') => {
            const h = detail ? 126 : 78;
            const selected = cursor === y + 216;
            const root = this.add.container(210, cursor);
            const light = this.add.graphics();
            for (let i = 0; i < 40; i++) {
                light.fillStyle(0xba7952, 0.007).fillRect(0, -h / 2, 680 - 16 * i, h);
            }
            light.fillStyle(0xd9ae6e).fillRect(0, -h / 2, 4, h);
            const text = caption(this, 41, detail ? -23 : 0, name, 'bold 40px Constantia', '#f7e6c6', 600, 'left');
            const hit = this.add.zone(332, 0, 664, h).setInteractive({ useHandCursor: true });
            root.add([light, text, hit]);
            if (detail) root.add(caption(this, 42, 26, detail, '25px Calibri', '#e3ded2', 639, 'left'));
            const highlight = hover => {
                text.setColor(hover || selected ? '#ffdb95' : '#f7e6c6');
                light.setAlpha(hover ? 1 : 0);
            };
            highlight(false);
            hit.on('pointerover', () => highlight(true)).on('pointerout', () => highlight(false));
            hit.on('pointerdown', primaryAction(callback));
            cursor += detail ? 121 : 82;
        };
        if (save) {
            const hero = heroLabel(save.selectedHeroId, save.specialization);
            const act = ACTS[save.currentActIndex];
            option('Continue', () => this.resume(), `${hero}   ·   ${act.name}   ·   ${save.currentTier + 1} / ${act.length}`);
        }
        option('New run', () => this.scene.restart({ choose: true }));
        option(EXPERIMENT_NAME, () => this.showExperiment());
        option('Adventurer’s Guide', () => this.topBar.toggleGuide());
        option('Run history', () => document.getElementById('open-stats').click());
        option('Settings', () => this.topBar.toggleSettings());
    }

    showExperiment() {
        if (!this.inputEnabled || this.confirmation) return;
        const start = () => {
            if (!this.inputEnabled || !this.confirmation) return;
            this.inputEnabled = false;
            runManager.startNewRun('warrior', 'knight', { shapeRun: true });
            this.scene.start('MapScene');
        };
        const line = (y, text) => caption(this, 960, y, text, '28px Calibri', '#e4e6e1');
        const examples = Object.entries(SHAPES).flatMap(([shape, spec], i) => {
            const x = 596 + (i % 2) * 423;
            const y = 409 + Math.floor(i / 2) * 97;
            const key = shapeTexture(SHAPE_TOOLS[shape] ?? 'COIN', shape);
            return [
                this.add.image(x, y, key).setDisplaySize(78, 78),
                caption(this, x + 56, y - 17, spec.recipe, 'bold 26px Calibri', '#ffcf88', 330, 'left'),
                caption(this, x + 56, y + 18, spec.description, '23px Calibri', '#e4e6e1', 338, 'left')
            ];
        });
        this.confirmation = this.add.container(0, 0, [
            this.add.rectangle(960, 540, 1920, 1080, 0x030916, 0.77).setInteractive(),
            panel(this, 960, 522, 960, 650),
            caption(this, 960, 260, EXPERIMENT_NAME + '   ·   Knight', 'bold 46px Constantia', '#ffe4aa'),
            crest(this, 960, 305, 382),
            line(335, 'Make these shapes with any gem type to create a special.'),
            ...examples,
            line(580, 'Swap, match or blast a special to fire it.'),
            line(618, 'Swap two adjacent specials for 1 move to combine them.'),
            caption(this, 960, 678, 'No saves or history. Your saved run stays intact.', 'bold 26px Calibri', '#ffcf88'),
            action(this, 776, 750, 285, 'Cancel', () => this.cancelOverwrite()),
            action(this, 1144, 750, 285, 'Play as Knight', start, true)
        ]).setDepth(3500);
    }

    resume() {
        if (!this.inputEnabled) return;
        if (!restoreRun(runManager, readRun())) return this.scene.restart({});
        this.inputEnabled = false;
        this.scene.start('MapScene');
    }

    chooseHero() {
        backdrop(this, 0.44, ACTS[0]);
        caption(this, 960, 82, 'N E W   R U N', 'bold 22px Calibri', '#e9bd7e');
        caption(this, 960, 143, 'Choose your hero', 'bold 59px Constantia', '#fff0d6');
        crest(this, 960, 205, 369);
        panel(this, 1360, 509, 802, 506);
        this.details = this.add.container(0, 0);
        this.portrait = this.add.image(468, 450, 'huntress').setOrigin(0.5, 1);
        this.choices = [];
        Object.entries(HEROES).forEach(([id, hero], i) => {
            const x = 686 + i * 274;
            const art = this.add.image(x, 892, hero.texture);
            art.setScale(134 / Math.max(art.width, art.height));
            const label = caption(this, x, 986, hero.name, 'bold 26px Constantia', '#f6e8ca');
            const underline = this.add.rectangle(x, 959, 152, 3, 0xe9bd7e);
            const area = this.add.zone(x, 920, 252, 205).setInteractive({ useHandCursor: true });
            area.on('pointerdown', primaryAction(() => this.selectHero(id, 0)));
            area.on('pointerover', () => label.setColor('#ffdb95'));
            area.on('pointerout', () => label.setColor(this.heroId === id ? '#ffdb95' : '#f6e8ca'));
            this.choices.push({ id, label, art, underline });
        });
        this.selectHero('huntress', 0);
    }

    selectHero(id, index) {
        this.heroId = id;
        const hero = HEROES[id];
        const kit = index ? ALTERNATES[id] : hero;
        this.portrait.setTexture(hero.texture).setY(728);
        this.portrait.setScale(578 / Math.max(this.portrait.width, this.portrait.height));
        for (const item of this.choices) {
            item.label.setColor(item.id === id ? '#ffdb95' : '#f6e8ca');
            item.underline.setVisible(item.id === id);
            item.art.setAlpha(item.id === id ? 1 : 0.72);
        }
        const content = this.details;
        content.removeAll(true);
        const left = (y, value, font, color = '#f6e8ca') =>
            caption(this, 1016, y, value, font, color, 680, 'left');
        content.add([
            left(325, hero.name, 'bold 46px Constantia'),
            caption(this, 1640, 325, kit.maxHP + ' HP', 'bold 27px Calibri', '#e9bd7e'),
            this.add.rectangle(1360, 434, 688, 1, 0x726444),
            left(494, kit.skills.map(key => SKILL_DATA[key].name).join('   &   '), 'bold 32px Constantia'),
            left(574, kit.style, '27px Calibri', '#dde2df'),
            action(this, 1126, 692, 220, 'Back', () => this.scene.restart({})),
            action(this, 1552, 692, 301, 'Begin run', () => this.begin(id, kit), true)
        ]);
        [hero, ALTERNATES[id]].forEach(({ styleName }, i) => {
            const x = 1128 + 233 * i;
            const tab = caption(this, x, 399, styleName, 'bold 26px Calibri', index === i ? '#ffdc94' : '#cad4da');
            const area = this.add.zone(x, 400, 226, 60).setInteractive({ useHandCursor: true });
            area.on('pointerdown', primaryAction(() => this.selectHero(id, i)));
            content.add([tab, area]);
            if (index === i) content.add(this.add.rectangle(x, 433, 224, 3, 0xf6c776));
        });
    }

    begin(id, kit) {
        if (!this.inputEnabled || this.confirmation) return;
        const { save, raw } = readSlot();
        const start = () => {
            if (!this.inputEnabled) return;
            if (save && raw !== readSlot().raw) {
                // A second tab may have advanced the run while the dialog was open.
                this.cancelOverwrite();
                this.begin(id, kit);
                return;
            }
            this.inputEnabled = false;
            runManager.startNewRun(id, kit.specialization);
            runManager.expectedCheckpoint = raw;
            this.scene.start('MapScene');
        };
        if (!save) return start();
        const current = heroLabel(save.selectedHeroId, save.specialization);
        const room = ACTS[save.currentActIndex].name + '  ·  Room ' + (save.currentTier + 1);
        this.confirmation = confirmPanel(this, 'Replace saved run?', current + '  ·  ' + room,
            'Starting a new run will replace this save.', 'Start new run', () => this.cancelOverwrite(), start);
    }

    cancelOverwrite() {
        this.confirmation?.destroy();
        this.confirmation = null;
    }
}
