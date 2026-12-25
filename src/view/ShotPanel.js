import { QUIVER, SKILL_DATA } from '../core/Constants.js';
import { canBank, isShot, sameGem, shotOptions, shotPrice, touches } from '../combat/Sharpshooter.js';
import { previewShot } from '../combat/MatchPreview.js';

const mint = 0x71efd2;
const amber = 0xff9148;
const gold = 0xffdb68;
const ice = 0x98d8ff;
const samePair = (a, b) => a && b && a.every(t => touches(b, t));
const point = sprite => ({ r: sprite.getData('row'), c: sprite.getData('col'), id: sprite.getData('id') });

export class ShotPanel {
    constructor(view) {
        this.scene = view.scene;
        this.combat = view.combatManager;
        this.grid = this.scene.gridLogic;
        this.board = this.scene.gridView;
        const { add, input } = this.scene;
        this.background = add.graphics().setDepth(10);
        this.ghosts = add.container(0, 0).setDepth(11);
        this.markers = add.container(0, 0).setDepth(13);
        this.lines = add.graphics().setDepth(12);

        const box = add.graphics();
        box.fillStyle(0x0b1c23, 0.97).fillRoundedRect(0, 0, 490, 138, 12);
        box.lineStyle(2, 0xbd985c).strokeRoundedRect(0, 0, 490, 138, 12);
        box.lineStyle(1, 0x456053).lineBetween(16, 59, 473, 59);
        this.title = add.text(18, 15, 'Quiver', { font: 'bold 25px Georgia', color: '#ffe6ad' });
        this.arrows = Array.from({ length: QUIVER.capacity }, (_, i) =>
            add.image(207, 19 + 21 * i, 'hunter_arrow').setDisplaySize(92, 22));
        this.toggle = this.button(377, 30, 197, '', () => this.toggleArrow());
        this.detail = add.text(18, 69, '', { font: 'bold 21px Arial', color: '#93f2db' });
        this.hint = add.text(18, 102, '', { font: '18px Arial', color: '#e7eced' });
        this.root = add.container(52, 856, [
            box, this.title, ...this.arrows, this.toggle, this.detail, this.hint
        ]).setDepth(100);

        this.undo = this.button(1070, 949, 114, 'Undo', () => this.back());
        this.fire = this.button(1245, 949, 202, 'Confirm shot', () => this.commit(this.ready));
        this.action = add.text(1175, 889, '', {
            font: 'bold 20px Arial', color: '#ffe6ad', stroke: '#081017', strokeThickness: 4
        }).setOrigin(0.5).setDepth(102);
        this.action.setVisible(false);
        this.fire.setVisible(false);
        this.undo.setVisible(false);
        this.preventMenu = e => e.preventDefault();
        this.scene.game.canvas.addEventListener('contextmenu', this.preventMenu);
        input.on('pointerdown', this.rightClick, this);
        input.keyboard?.on('keydown', this.key, this);
    }

    button(x, y, width, text, click) {
        const { add } = this.scene;
        const bg = add.rectangle(0, 0, width, 43, 0x163f3d).setStrokeStyle(2, 0x58ab99)
            .setInteractive({ useHandCursor: true });
        const label = add.text(0, 0, text, { font: 'bold 20px Arial', color: '#fff2ce' }).setOrigin(0.5);
        const button = add.container(x, y, [bg, label]).setDepth(102);
        button.caption = label;
        bg.on('pointerover', () => bg.setFillStyle(0x28625a));
        bg.on('pointerout', () => bg.setFillStyle(0x163f3d));
        bg.on('pointerdown', pointer => {
            if (pointer.button !== 2 && this.combat.canInteract()) click();
        });
        return button;
    }

    destroy() {
        const { input, game } = this.scene;
        game.canvas.removeEventListener('contextmenu', this.preventMenu);
        input.off('pointerdown', this.rightClick, this);
        input.keyboard?.off('keydown', this.key, this);
        for (const part of [this.background, this.ghosts, this.lines, this.markers, this.root, this.undo, this.fire, this.action]) {
            part.destroy();
        }
    }

    get active() {
        return isShot(this.combat.skillSystem.targetSkill);
    }

    rightClick(pointer) {
        if (pointer.button === 2) this.cancel();
    }

    key(event) {
        if (!this.active || event.repeat || !this.combat.canInteract()) return;
        const bar = this.scene.topBar;
        if (bar?.guideContainer?.visible || bar?.settingsContainer?.visible || bar?.masteryDeck?.visible
            || !this.scene.game.input.enabled) return;
        if (event.key === 'Escape') this.cancel();
        if (event.key === 'Backspace') this.back();
        if (event.key === 'Enter' && this.ready) this.commit(this.ready);
    }

    cancel() {
        if (!this.active) return;
        this.combat.skillSystem.cancelTarget();
        this.combat.emitState();
    }

    back() {
        if (this.ready) this.ready = null;
        else if (this.start) this.start = null;
        else this.first = null;
        this.draw();
    }

    toggleArrow() {
        const cm = this.combat;
        if (!cm.arrows || cm.turnState?.fired || !cm.currentMoves
            || cm.player.statusManager.getStack('FOCUS') >= 2) return;
        cm.useDiscount = !cm.useDiscount;
        if (this.active && !cm.skillSystem.canUseSkill(this.skill)) cm.skillSystem.cancelTarget();
        cm.emitState();
    }

    update() {
        const cm = this.combat;
        this.title.setText(`Quiver  ${cm.arrows}/${QUIVER.capacity}`);
        this.arrows.forEach((arrow, i) => arrow.setAlpha(i < cm.arrows ? 1 : 0.16));
        const free = cm.player.statusManager.getStack('FOCUS') >= 2;
        this.toggle.caption.setText(!cm.arrows ? 'No arrows' : free ? 'Focus · Free'
            : cm.useDiscount ? `✓  Save ${QUIVER.discount} Mana` : 'Discount off');
        this.toggle.setAlpha(cm.arrows && !free && !cm.turnState?.fired && cm.currentMoves ? 1 : 0.46);
        const skill = this.active ? cm.skillSystem.targetSkill : null;
        const state = [skill, cm.arrows, cm.useDiscount, cm.player.mana, cm.player.statusManager.getStack('FOCUS')];
        if (this.skill !== skill || (skill && this.priceKey !== state.join('/'))) {
            this.priceKey = state.join('/');
            if (skill !== this.skill) this.first = this.start = this.ready = null;
            this.skill = skill;
            this.plans = skill ? [...shotOptions(cm, skill)] : [];
            if (this.ready) {
                this.ready = this.plans.find(plan => plan.pairs.every(pair =>
                    this.ready.pairs.some(other => samePair(pair, other))));
            }
            if (this.first && !this.plans.some(plan => plan.pairs.some(pair => samePair(pair, this.first)))) {
                this.first = null;
            }
            if (this.start && !this.choices().length) this.start = null;
            this.draw();
        } else if (this.ready) {
            // Belt potions can change healing and damage without changing the shot price.
            this.draw();
        }
        if (skill) return;
        this.detail.setText(cm.turnState?.fired ? 'Shot used  ·  Ready next turn'
            : `Perfect Shot  ·  2 groups or 5+  ·  +${QUIVER.perfectDamage} pierce`);
        this.hint.setText(canBank(cm) ? 'End turn with a base move left to bank 1 arrow.'
            : cm.arrows === QUIVER.capacity ? 'Quiver full. Use an arrow to save Mana or extend.'
            : 'One shot per turn. Arrows carry over.');
    }

    // Only offer first swaps that can be completed. Either pair can go first.
    choices() {
        const choices = [];
        for (const shot of this.plans) {
            if (this.first && !shot.pairs.some(pair => samePair(pair, this.first))) continue;
            for (const pair of shot.pairs) {
                if (samePair(pair, this.first) || (this.start && !touches(pair, this.start))) continue;
                choices.push({ pair, shot });
            }
        }
        return choices;
    }

    press(sprite) {
        if (this.ready) return;
        const tile = point(sprite);
        if (sameGem(tile, this.start)) {
            this.start = null;
        } else {
            const choice = this.choices().find(({ pair }) => touches(pair, tile));
            if (!choice) return;
            if (!this.start) this.start = tile;
            else if (this.skill === 'LONGSHOT') {
                this.commit(choice.shot);
                return;
            } else {
                if (this.first) this.ready = choice.shot;
                else this.first = choice.pair;
                this.start = null;
            }
        }
        this.draw();
    }

    commit(shot) {
        if (!shot || !this.active || !this.combat.canInteract()) return;
        if (!this.combat.skillSystem.execute(this.skill, shot)) this.cancel();
    }

    hover(sprite) {
        if (!this.ready && this.start) this.draw(sprite && point(sprite));
    }

    center(tile) {
        return { x: this.board.getX(tile.c), y: this.board.getY(tile.r) };
    }

    outline(tile, color, width, perfect = false) {
        const { x, y } = this.center(tile);
        const size = this.board.tileSize - 9;
        const h = size / 2;
        this.lines.lineStyle(width, color, 0.96).strokeRoundedRect(x - h, y - h, size, size, 12);
        if (!perfect) return;
        this.lines.lineStyle(2, gold).strokeRoundedRect(x - h - 4, y - h - 4, size + 8, size + 8, 14);
        this.background.fillStyle(0x30200c).fillCircle(x + h - 6, y - h + 6, 11);
        const icon = this.scene.add.star(x + h - 6, y - h + 6, 4, 4, 10, gold);
        this.markers.add(icon);
    }

    // Only the projection moves. Sprite coordinates, hit areas and the live board stay unchanged until payment.
    project(pair, color) {
        for (const [to, from] of [pair, [pair[1], pair[0]]]) {
            const { x, y } = this.center(to);
            const original = this.board.sprites[from.id];
            if (!original) continue;
            const size = this.board.tileSize - 4;
            this.background.fillStyle(0x0d2931).fillRoundedRect(x - size / 2, y - size / 2, size, size, 9);
            const icon = this.scene.add.image(x, y, original.texture.key).setScale(original.scaleX, original.scaleY);
            this.ghosts.add(icon);
            this.outline(to, color, 3);
        }
        const a = this.center(pair[0]), b = this.center(pair[1]);
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > this.board.tileSize + 1) return;
        const horizontal = a.y === b.y;
        const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
        this.markers.add(this.scene.add.circle(x, y, 15, 0x0b161b, 0.96));
        const mark = this.scene.add.text(x, y, horizontal ? '↔' : '↕', {
            font: 'bold 24px Arial', color: '#fff0ca'
        }).setOrigin(0.5);
        this.markers.add(mark);
    }

    draw(hover) {
        this.background.clear();
        this.ghosts.removeAll(true);
        this.markers.removeAll(true);
        this.lines.clear();
        this.board.matchPreview.clear();
        const active = this.active;
        this.action.setVisible(active);
        this.fire.setVisible(active && !!this.ready);
        this.undo.setVisible(active && !!(this.first || this.start));
        if (!active) return;

        const long = this.skill === 'LONGSHOT';
        const finalPair = long || this.first;
        const choices = this.choices();
        const candidate = this.start && !sameGem(hover, this.start)
            ? choices.find(({ pair }) => touches(pair, hover)) : null;
        const plan = this.ready ?? (finalPair && candidate?.shot);
        const price = plan || shotPrice(this.combat, this.skill);
        const name = price.extended ? 'Extended Shot' : SKILL_DATA[this.skill].name;
        const arrow = price.arrow ? ' + 1 arrow' : '';
        this.detail.setText(`${name}  ·  ${price.mana} Mana${arrow}  ·  1 move`);
        this.hint.setText(this.ready ? 'Confirm or undo the last swap. Esc cancels.'
            : long ? 'Green 2–3  ·  Orange 4–5  ·  ★ Perfect Shot'
            : 'Use four different cells to build one match of 4+.');
        this.action.setText(this.ready ? 'Ready to fire'
            : long ? (this.start ? 'Click target to fire' : 'Choose a dotted gem')
            : `Swap ${this.first ? 2 : 1} of 2  ·  ${this.start ? 'Choose neighbor' : 'Choose dotted gem'}`);
        if (plan) {
            for (const pair of plan.pairs) this.project(pair, plan.extended ? amber : mint);
            this.board.matchPreview.drawPreview(previewShot(this.combat, this.grid, plan));
            return;
        }
        if (this.first) this.project(this.first, ice);
        const marked = new Set();
        for (const { pair, shot } of choices) {
            for (const tile of pair) {
                if (sameGem(tile, this.start) || marked.has(tile.id)) continue;
                marked.add(tile.id);
                if (!this.start) {
                    const { x, y } = this.center(tile);
                    this.lines.fillStyle(0x0b2426, 0.95).fillCircle(x - 31, y - 31, 7);
                    this.lines.fillStyle(mint).fillCircle(x - 31, y - 31, 4);
                } else {
                    this.outline(tile, shot.extended ? amber : mint, 4, finalPair && shot.perfect);
                }
            }
        }
        if (this.start) this.outline(this.start, ice, 5);
        if (candidate) this.project(candidate.pair, mint);
    }
}
