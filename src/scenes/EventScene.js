import { runManager } from '../core/RunManager.js';
import { showRunResult } from '../view/RunSummary.js';
import { clearRun } from '../core/RunSave.js';
import { RELICS } from '../data/relics.js';
import { TopBar } from '../view/TopBar.js';
import { drawEventEmblem } from '../view/EventEmblems.js';
import { action, backdrop, caption, effectText } from '../view/RouteUI.js';
import {
    eventsForAct, inspectOption, resolveOption, tradeableRelics, trainableMasteries
} from '../logic/RouteOffers.js';
import { masteryManager } from '../logic/MasteryManager.js';

export class EventScene extends Phaser.Scene {
    constructor() {
        super('EventScene');
    }

    init(data = {}) {
        const events = eventsForAct(this.cache.json.get('events'), runManager.currentActIndex);
        this.event = events.find(e => e.id === data.eventId) ?? events[0];
        this.relicId = runManager.currentNode?.eventRelic;
        this.potionIndex = 0;
        this.training = this.event?.options.some(o => o.effects.train);
        this.targets = this.training ? trainableMasteries(runManager)
            : this.event?.options.some(o => o.effects.tradeRelic) ? tradeableRelics(runManager) : null;
        if (this.targets?.length === 0 && !this.training) {
            const options = this.event.options.map(option => option.withoutSpare ?? option);
            this.event = { ...this.event, options };
        }
        this.targetIndex = 0;
        this.optionButtons = [];
        this.resolved = false;
    }

    create() {
        backdrop(this);
        this.topBar = new TopBar(this);
        if (!this.event) {
            caption(this, 960, 450, 'This event could not load.', 'bold 34px Georgia', '#fff1d7');
            caption(this, 960, 512, 'Reload to retry, or pass through without a reward.', '24px Arial', '#d2deea');
            action(this, 960, 630, 306, 'Pass through  ›', () => {
                runManager.completeLevel();
                this.scene.start('MapScene');
            });
            return;
        }

        const { title, description, options } = this.event;
        if (this.relicId && options.some(option => option.effects.relic)) {
            runManager.recordRelic(this.relicId, 'offers');
        }
        caption(this, 960, 146, runManager.currentAct.name.toUpperCase(), 'bold 22px Arial', '#e4be7e');
        caption(this, 960, 222, title, 'bold 61px Georgia', '#fff1d7');
        const art = this.add.graphics();
        art.fillStyle(0x0b1825, 0.92).fillRoundedRect(160, 319, 620, 592, 24);
        art.lineStyle(2, 0xba975e, 0.8).strokeRoundedRect(160, 319, 620, 592, 24);
        const center = 470;
        const y = 503;
        art.fillStyle(0x213644, 0.65).fillCircle(center, y, 122);
        art.lineStyle(2, 0xbe9a65, 0.6).strokeCircle(center, y, 125);
        for (let i = 0; i < 32; i++) {
            const angle = i * Math.PI / 16;
            const size = i % 4 === 0 ? 150 : 136;
            const dx = Math.cos(angle);
            const dy = Math.sin(angle);
            art.lineBetween(center + dx * 130, y + dy * 130, center + dx * size, y + dy * size);
        }
        drawEventEmblem(this, this.event, center, y);
        caption(this, center, 767, description, '29px Georgia', '#e7e4dc', 517);

        if (options.some(o => o.effects.relic) && RELICS[this.relicId]) {
            const relic = RELICS[this.relicId];
            const tag = relic.major ? 'Major · ' : '';
            caption(this, 1310, 348, `${relic.icon}  ${tag}${relic.name}`, 'bold 30px Georgia', '#f4cd82');
            caption(this, 1310, 408, effectText(relic.description), '23px Arial', '#d2e0eb', 835);
        } else if (!this.training) {
            caption(this, 1310, 396, 'Choose your path', 'bold 32px Georgia', '#f4cd82');
        }
        this.renderOptions();
    }

    get selectedId() {
        return this.targets?.[this.targetIndex];
    }

    renderTarget() {
        const y = this.training ? 317 : 895;
        const count = this.targets.length;
        const id = this.selectedId;
        const show = (dy, value, font, color, width) => {
            const text = caption(this, 1310, y + dy, value, font, color);
            if (text.width > width) text.setScale(width / text.width);
            this.optionButtons.push(text);
        };
        if (!id) {
            const empty = this.training ? 'No Mastery can be trained' : 'No spare relic to melt down';
            show(30, empty, 'bold 26px Georgia', '#d2e0eb', 765);
            return;
        }
        const current = this.training ? masteryManager.getTrait(id) : RELICS[id];
        const title = this.training ? current.name : 'Offer  ·  ' + current.name;
        show(0, title + `    ${this.targetIndex + 1}/${count}`, 'bold 27px Georgia', '#f4cd82', 665);
        const prefix = this.training ? 'Now   ·   ' : '';
        show(49, prefix + effectText(current.description), '22px Arial', '#d2e0eb', 858);
        if (this.training) {
            const next = masteryManager.nextRank(id);
            show(90, 'Next   ·   ' + effectText(next.description), 'bold 22px Arial', '#89dec9', 858);
        }
        if (count < 2) return;
        for (const step of [-1, 1]) {
            this.optionButtons.push(action(this, 1310 + 402 * step, y, 80, step < 0 ? '◀' : '▶', () => {
                this.targetIndex = (this.targetIndex + step + count) % count;
                this.renderOptions();
            }));
        }
    }

    renderOptions() {
        this.optionButtons.forEach(button => button.destroy());
        this.optionButtons = [];
        if (this.targets) this.renderTarget();
        const { options } = this.event;
        options.forEach((option, i) => {
            const check = inspectOption(runManager, option.effects, this.relicId, this.potionIndex, this.selectedId);
            const disabled = !!check.blocked;
            const base = disabled ? 0x141d29 : check.lethal ? 0x492327 : 0x142738;
            const bg = this.add.rectangle(0, 0, 900, 108, base)
                .setStrokeStyle(2, disabled ? 0x3c4651 : check.lethal ? 0xc65356 : 0x536e7d);
            if (!disabled) {
                bg.setInteractive({ useHandCursor: true })
                    .on('pointerover', () => bg.setFillStyle(check.lethal ? 0x68282e : 0x244456))
                    .on('pointerout', () => bg.setFillStyle(base))
                    .on('pointerdown', () => this.selectOption(option));
            }
            const title = caption(this, -407, -21, option.text, 'bold 27px Arial', '#ffedca', 795, 'left');
            const details = check.changes.join('   ·   ') || (disabled ? 'Unavailable' : 'Leave without a reward');
            const warning = check.blocked || (check.lethal ? 'FATAL' : '');
            const summary = warning ? `${details}   ·   ${warning}` : details;
            const detail = caption(this, -407, 21, summary, '22px Arial', warning ? '#ffaf97' : '#b2d8d6',
                undefined, 'left');
            if (detail.width > 822) detail.setScale(822 / detail.width);
            if (disabled) title.setAlpha(0.55);
            this.optionButtons.push(this.add.container(1310, 522 + 126 * i, [bg, title, detail]));
        });
        if (options.some(o => o.effects.tradePotion === true) && runManager.player.potions.length > 1) {
            const bottles = runManager.player.potions;
            bottles.forEach((bottle, index) => {
                const x = 1310 + (index - (bottles.length - 1) / 2) * 295;
                this.optionButtons.push(action(this, x, 897, 276, `Give ${bottle.name}`, () => {
                    this.potionIndex = index;
                    this.renderOptions();
                }, index === this.potionIndex));
            });
        }
    }

    selectOption(option) {
        if (this.resolved) return;
        const result = resolveOption(runManager, option.effects, this.relicId, this.potionIndex, this.selectedId);
        if (!result) return;
        this.resolved = true;
        this.optionButtons.forEach(button => button.destroy());
        this.topBar.render();
        if (result.defeated) {
            clearRun(runManager, 'Event defeat');
            this.add.text(1310, 620, 'You have fallen.', {
                font: 'bold 40px Georgia', color: '#ff9386'
            }).setOrigin(0.5);
            this.time.delayedCall(1500, () => showRunResult(this, runManager));
            return;
        }
        caption(this, 1310, 543, option.resultText, '29px Georgia', '#fff2db', 785);
        caption(this, 1310, 646, result.summary, 'bold 26px Arial', '#89dec9', 816);
        if (result.relic) {
            caption(this, 1310, 735, effectText(result.relic.description), '22px Arial', '#d3e2ec', 760);
        }
        if (result.battle) {
            this.time.delayedCall(1200, () => this.scene.start('BattleScene', { enemyId: result.battle }));
            return;
        }
        this.time.delayedCall(420, () => {
            action(this, 1310, 858, 326, 'Continue  ›', () => {
                runManager.completeLevel();
                this.scene.start('MapScene');
            });
        });
    }
}
