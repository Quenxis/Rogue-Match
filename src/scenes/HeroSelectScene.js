
import { action, backdrop, caption } from '../view/RouteUI.js';
import { drawRunSummary } from '../view/RunSummary.js';
import { SKILL_DATA } from '../core/Constants.js';
import { HEROES, ALTERNATES, heroLabel } from '../data/heroes.js';
import { runManager } from '../core/RunManager.js';
import { readRun, restoreRun } from '../core/RunSave.js';
import { ACTS } from '../data/acts.js';

export class HeroSelectScene extends Phaser.Scene {
    constructor() {
        super({ key: 'HeroSelectScene' });
    }

    create(data) {
        try {
            console.log('[HeroSelectScene] create() STARTED.');

            // Ensure no other gameplay scenes are running (fixes issues with cheats/parallel scenes)
            this.scene.manager.scenes.forEach(s => {
                const status = s.sys.settings.status;
                const key = s.scene.key;
                if (key !== 'HeroSelectScene' && key !== 'BootScene' && (status === Phaser.Scenes.RUNNING || status === Phaser.Scenes.SLEEPING || s.sys.settings.visible)) {
                    this.scene.stop(key);
                }
            });

            if (data?.summary) {
                const summary = data.summary;
                // Phaser keeps scene data across restarts without a new payload.
                delete data.summary;
                drawRunSummary(this, summary);
                return;
            }

            this.inputEnabled = true;
            const w = this.scale.width;
            const h = this.scale.height;

            backdrop(this, 0.6, ACTS[0]);
            caption(this, w / 2, 111, 'Rogue-Match', 'bold 70px Georgia', '#ffe4aa');
            caption(this, w / 2, 184, 'CHOOSE YOUR HERO', 'bold 24px Arial', '#d2e3e5');
            for (const side of [-1, 1]) {
                this.add.rectangle(w / 2 + side * 228, 184, 146, 2, 0xb49052);
            }
            Object.keys(HEROES).forEach((id, i) => this.createHeroCard(w / 2 + (i - 1) * 484, id));
            const save = readRun();
            if (save) {
                this.createContinue(w / 2, h - 140, save);
            } else {
                caption(this, w / 2, 906, 'Line up 3 or more matching tiles to fight.', 'bold 30px Georgia', '#ffe4aa');
                caption(this, w / 2, 958, 'Click a tile, hover over a neighbor to preview, then click to swap.',
                    '26px Arial', '#e3eff0');
                caption(this, w / 2, 1003, 'Your run saves on the map. Open ? for the game guide.',
                    '22px Arial', '#adcbcf');
            }
        } catch (error) {
            console.error('[HeroSelectScene] CRITICAL ERROR in create():', error);
            console.error(error.stack);
        }
    }

    createContinue(x, y, save) {
        const { player, selectedHeroId, currentActIndex, currentTier } = save;
        const act = ACTS[currentActIndex];
        const panel = this.add.rectangle(x, y, 1050, 110, 0x14252a)
            .setStrokeStyle(2, 0xbfa268).setInteractive({ useHandCursor: true });
        this.add.text(x - 480, y, 'CONTINUE  ›', { font: 'bold 34px Arial', color: '#ffe096' }).setOrigin(0, 0.5);
        this.add.text(x - 210, y - 19, `${heroLabel(selectedHeroId, save.specialization)}   ·   ${act.name}`, {
            font: 'bold 26px Arial', color: '#ffffff'
        }).setOrigin(0, 0.5);
        const detail = `Node ${currentTier + 1} / ${act.length}     •     HP ${player.currentHP}/${player.maxHP}`
            + `     •     ${player.gold} Gold`;
        this.add.text(x - 210, y + 20, detail, { font: '22px Arial', color: '#accacb' }).setOrigin(0, 0.5);
        panel.on('pointerover', () => panel.setFillStyle(0x224047));
        panel.on('pointerout', () => panel.setFillStyle(0x14252a));
        panel.on('pointerdown', () => {
            if (!this.inputEnabled) return;
            if (!restoreRun(runManager, readRun())) return this.scene.restart();
            this.inputEnabled = false;
            this.scene.start('MapScene');
        });
    }

    createHeroCard(x, id) {
        const hero = HEROES[id];
        const alternate = ALTERNATES[id];
        const frame = this.add.rectangle(x, 537, 450, 604, 0x0b1624, 0.94).setStrokeStyle(2, 0xb49052);
        const plate = this.add.rectangle(x, 396, 426, 298, 0x172b38);
        const art = this.add.image(x, 398, hero.texture);
        art.setScale(282 / Math.max(art.width, art.height));
        caption(this, x, 586, hero.name, 'bold 37px Georgia', '#fff0d9');
        const skills = caption(this, x, 636, '', 'bold 22px Arial', '#eacc8b');
        const hint = caption(this, x, 689, '', '22px Arial', '#d2e3e5', 415);
        let choice = hero;
        const choose = loadout => {
            choice = loadout;
            const accent = id === 'warrior' ? 0x43222b : 0x163833;
            plate.setFillStyle(choice === hero ? 0x172b38 : accent);
            const names = choice.skills.map(key => SKILL_DATA[key].name);
            skills.setText([hero.maxHP + ' HP', ...names].join('   ·   '));
            hint.setText(choice.style);
        };
        choose(hero);
        if (alternate) {
            const labels = {
                warrior: ['Guardian', 'Berserker'],
                huntress: ['Huntress', 'Falconer'],
                plague_doctor: ['Plaguebringer', 'Alchemist']
            }[id];
            for (const [offset, loadout] of [[-102, hero], [102, alternate]]) {
                const label = labels[loadout === hero ? 0 : 1];
                const button = action(this, x + offset, 784, 192, label, () => this.begin(id, loadout), true);
                button.first.on('pointerover', () => choose(loadout)).on('pointerout', () => choose(hero));
            }
        } else {
            action(this, x, 784, 396, 'Start run', () => this.begin(id, hero), true);
        }
        frame.setInteractive({ useHandCursor: true })
            .on('pointerover', () => frame.setStrokeStyle(3, 0xffdd9b))
            .on('pointerout', () => frame.setStrokeStyle(2, 0xb49052))
            .on('pointerdown', () => this.begin(id, choice));
    }

    begin(id, loadout) {
        if (!this.inputEnabled) return;
        if (readRun() && !window.confirm('Start a new run and replace your saved run?')) return;
        this.inputEnabled = false;
        runManager.startNewRun(id, loadout.specialization);
        this.scene.start('MapScene');
    }
}
