import { primaryAction, primaryPress } from '../view/PointerInput.js';
import { action, backdrop, panel } from '../view/RouteUI.js';
import { bagTypes, offerGems } from '../logic/GemBag.js';
import { gemBagView } from '../view/GemBagView.js';
import { runManager } from '../core/RunManager.js';
import { masteryManager } from '../logic/MasteryManager.js';
import { TopBar } from '../view/TopBar.js';
import { RichTextHelper } from '../view/RichTextHelper.js';
import { createCampfire } from '../view/Campfire.js';

const PAGE_SIZE = 6;
const RANKS = ['', 'I', 'II', 'III'];

export class RestScene extends Phaser.Scene {
    constructor() {
        super('RestScene');
    }

    create() {
        this.hasActed = false;
        this.hasContinued = false;
        this.actionPending = false;
        this.topBar = new TopBar(this);
        this.topBar.setTitle('Rest Site');

        backdrop(this, 0.51);
        this.options = this.add.container(0, 0);
        const title = this.label(960, 133, 'At the Campfire', 56, '#ffe2ac', 'Constantia');
        this.options.add([title, this.label(960, 198, 'Choose one camp action before the boss.', 25)]);
        this.bagOffers = null;
        if (!runManager.campBagUsed) {
            const label = runManager.shapeRun ? 'Trade 1 gem of your choice   ·   Once per run'
                : 'Reshape Gem Bag   ·   Once per run at camp';
            this.options.add(action(this, 960, 986, 585, label, () => {
                this.openBag();
            }, true));
        }
        this.options.add(panel(this, 1240, 598, 978, 666));
        this.options.add(this.label(455, 325, 'Recover', 36, '#ffc986', 'Constantia'));
        this.options.add(this.label(1240, 325, 'Train a Mastery', 36, '#bde7ff', 'Constantia'));
        this.options.add(createCampfire(this, 455, 653));

        this.ids = [...runManager.matchMasteries].filter(id => masteryManager.nextRank(id));
        this.page = 0;
        this.list = this.add.container(0, 0);
        this.preview = this.add.container(0, 0);
        this.options.add([this.list, this.preview]);
        this.options.add(this.label(1240, 894, 'Upgrades last for this run.', 20, '#a3b8cc'));
        if (this.ids.length) {
            this.showPage(0);
        } else {
            this.options.add(this.label(1240, 575, 'No Masteries available to upgrade.', 28, '#a3b8cc'));
        }

        const { currentHP, maxHP } = runManager.player;
        const heal = Math.min(maxHP - currentHP, Math.floor(maxHP * 0.3));
        const hp = heal ? `${currentHP}  →  ${currentHP + heal} / ${maxHP}` : `${currentHP} / ${maxHP}`;
        this.options.add(this.label(455, 744, `${hp} HP`, 30, '#afefba'));
        this.options.add(this.label(455, 894, 'Restore up to 30% of max HP.', 20, '#d6b7a5'));
        if (heal > 0) {
            this.restBtn = this.createButton(455, 828, `REST   +${heal} HP`, 0x3f3026, () => this.handleRest(heal));
        } else if (this.ids.length) {
            this.restBtn = this.label(455, 828, 'Already at full health', 24, '#c2aaa5');
        } else {
            this.restBtn = this.createButton(455, 828, 'CONTINUE', 0x3f3026, () => this.handleContinue());
        }
    }

    label(x, y, text, size, color = '#ebedf1', family = 'Calibri') {
        return this.add.text(x, y, text, { font: `${size}px ${family}`, color }).setOrigin(0.5).setResolution(2);
    }

    showPage(page) {
        this.page = page;
        this.list.removeAll(true);
        const start = page * PAGE_SIZE;
        const ids = this.ids.slice(start, start + PAGE_SIZE);
        this.rows = [];
        ids.forEach((id, index) => {
            const trait = masteryManager.getTrait(id);
            const y = 422 + index * 71;
            const row = this.add.rectangle(991, y, 409, 62, 0x1a283b).setInteractive({ useHandCursor: true });
            row.on('pointerdown', primaryAction(() => this.selectMastery(id)));
            row.on('pointerover', () => row.setStrokeStyle(2, 0xffdd9d));
            row.on('pointerout', () => row.setStrokeStyle(2, this.selectedId === id ? 0x94dafe : 0x34445b));
            this.rows.push({ id, row });
            const icon = this.add.image(823, y, trait.type).setDisplaySize(44, 44);
            const name = this.label(858, y, trait.name, 23).setOrigin(0, 0.5);
            if (name.width > 266) name.setScale(266 / name.width);
            const rank = this.label(1157, y, RANKS[trait.rank], 22, '#ffdc9c', 'Constantia');
            this.list.add([row, icon, name, rank]);
        });
        const pages = Math.ceil(this.ids.length / PAGE_SIZE);
        if (pages > 1) {
            this.list.add(this.label(991, 850, `${page + 1} / ${pages}`, 23));
            for (const step of [-1, 1]) {
                const arrow = this.label(991 + step * 138, 850, step < 0 ? '‹  Prev' : 'Next  ›', 24, '#a8dafa');
                arrow.setInteractive({ useHandCursor: true }).on('pointerdown', pointer => {
                    if (!primaryPress(pointer)) return;
                    if (!this.actionPending) this.showPage((page + step + pages) % pages);
                });
                this.list.add(arrow);
            }
        }
        this.selectMastery(ids[0]);
    }

    selectMastery(id) {
        if (this.actionPending || this.hasActed) return;
        const next = masteryManager.nextRank(id);
        if (!next) return;
        this.selectedId = id;
        for (const entry of this.rows) {
            const selected = id === entry.id;
            entry.row.setFillStyle(selected ? 0x294965 : 0x1a283b);
            entry.row.setStrokeStyle(2, selected ? 0x94dafe : 0x34445b);
        }
        this.preview.removeAll(true);
        const current = masteryManager.getTrait(id);
        this.preview.add(this.label(1460, 422, next.name, 30, '#ffde9a', 'Constantia'));
        this.showRank(current, 492, '#b5c3d6');
        this.showRank(next, 650, '#9df2c8');
        this.preview.add(this.createButton(1460, 828, `UPGRADE TO ${RANKS[next.rank]}`, 0x255780, () => {
            this.handleUpgrade(id);
        }));
    }

    showRank(trait, y, color) {
        const line = this.add.container(1240, y + 13);
        this.preview.add([this.label(1460, y, `RANK ${RANKS[trait.rank]}`, 21, color), line]);
        RichTextHelper.renderRichText(this, line, trait.description, {
            maxWidth: 420, fontSize: '22px', iconSize: 28, lineHeight: 32, color, center: true
        });
    }

    createButton(x, y, label, color, callback) {
        const container = this.add.container(x, y);
        const bg = this.add.rectangle(0, 0, 320, 66, color).setStrokeStyle(2, 0xebcf9e);
        const text = this.add.text(0, 0, label, { font: 'bold 24px Constantia', color: '#ffffff' }).setOrigin(0.5);
        bg.setInteractive({ useHandCursor: true })
            .on('pointerdown', pointer => {
                if (!primaryPress(pointer)) return;
                if (this.actionPending) return;
                this.actionPending = true;
                bg.disableInteractive();
                this.tweens.add({
                    targets: container, scale: 0.96, yoyo: true, duration: 85,
                    onComplete: () => {
                        this.actionPending = false;
                        callback();
                    }
                });
            })
            .on('pointerover', () => bg.setFillStyle(color, 0.75))
            .on('pointerout', () => bg.setFillStyle(color, 1));
        container.add([bg, text]);
        return container;
    }

    openBag() {
        if (this.hasActed || this.actionPending || runManager.campBagUsed) return;
        this.options.setVisible(false);
        this.restBtn.setVisible(false);
        const title = this.label(960, 171, 'Reshape your Gem Bag', 54, '#ffe2ac', 'Constantia');
        const note = this.label(960, 241, 'Trading replaces rest or training. Only one camp trade per run.', 25);
        this.bagOffers ??= runManager.shapeRun ? bagTypes : offerGems(runManager.gemBag);
        const panel = gemBagView(this, runManager.gemBag, this.bagOffers, message => {
            panel.destroy();
            title.destroy();
            note.destroy();
            if (message) {
                runManager.campBagUsed = true;
                this.finishAction(message);
            } else {
                this.options.setVisible(true);
                this.restBtn.setVisible(true);
            }
        }, 'Back to camp');
    }

    handleRest(amount) {
        if (this.hasActed) return;
        const before = runManager.player.currentHP;
        runManager.applyEffect({ heal: amount });
        this.finishAction(`Rested   ·   +${runManager.player.currentHP - before} HP`);
    }

    handleUpgrade(id) {
        if (this.hasActed || !masteryManager.upgrade(id)) return;
        const trait = masteryManager.getTrait(id);
        this.finishAction(`${trait.name}   ·   Rank ${RANKS[trait.rank]}`);
    }

    finishAction(message) {
        this.hasActed = true;
        this.topBar.render();
        this.restBtn.destroy();
        this.options?.destroy();
        this.add.text(this.scale.width / 2, this.scale.height / 2 - 35, message, {
            font: 'bold 44px Georgia', color: '#ffe2ac'
        }).setOrigin(0.5);
        this.time.delayedCall(400, () => {
            this.createButton(this.scale.width / 2, this.scale.height / 2 + 76, 'CONTINUE', 0x34506b, () => {
                this.handleContinue();
            });
        });
    }

    handleContinue() {
        if (this.hasContinued) return;
        this.hasContinued = true;
        runManager.completeLevel();
        this.scene.start('MapScene');
    }
}
