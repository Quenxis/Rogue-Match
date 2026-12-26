import { EQUIPMENT, exchangeReserve, reserveReady } from '../combat/Knight.js';
import { previewExchange } from '../combat/MatchPreview.js';

const gold = 0xe7be78;
const mint = 0x7cead1;
const name = type => type[0] + type.slice(1).toLowerCase();
const fit = (gem, size) => gem.setScale(size / Math.max(gem.width, gem.height));

export class ReservePanel {
    constructor(view) {
        this.scene = view.scene;
        this.combat = view.combatManager;
        this.board = this.scene.gridView;
        const { add, input } = this.scene;
        this.root = add.container(661, 864).setDepth(101);
        const frame = add.graphics();
        frame.fillStyle(0x07121d, 0.96).fillRoundedRect(0, 0, 580, 164, 16);
        frame.lineStyle(2, 0xbb945c).strokeRoundedRect(0, 0, 580, 164, 16);
        frame.lineStyle(1, 0x526071).lineBetween(255, 14, 255, 113).lineBetween(16, 123, 564, 123);
        this.root.add(frame);
        const label = (x, y, font, color, value = '') => {
            const text = add.text(x, y, value, { font, color }).setResolution(2).setOrigin(0.5);
            this.root.add(text);
            return text;
        };
        const socket = (x, y, size) => {
            const hit = add.rectangle(x, y, size, size, 0x162938).setInteractive({ useHandCursor: true });
            this.root.add(hit);
            return hit;
        };
        this.slot = socket(65, 62, 92);
        this.gem = fit(add.image(65, 62, this.combat.reserve), 80);
        this.root.add(this.gem);
        label(181, 33, 'bold 25px Georgia', '#ffe1a3', 'Reserve');
        this.status = label(181, 67, 'bold 20px Arial', '#8ff4dc');
        this.price = label(181, 94, '18px Arial', '#d2deed');
        label(347, 27, 'bold 25px Georgia', '#ffe1a3', 'Reforge');
        this.cost = label(488, 28, 'bold 21px Arial', '#94dfff');
        this.hint = label(290, 143, '19px Arial', '#e3ecef');
        this.buttons = EQUIPMENT.map((type, i) => {
            const x = 326 + 91 * i;
            const button = socket(x, 81, 65);
            const icon = fit(add.image(x, 81, type), 55);
            this.root.add(icon);
            button.on('pointerover', () => this.describe(type));
            button.on('pointerout', () => this.describe(null));
            button.on('pointerdown', pointer => this.beginForge(pointer, type));
            return { type, button, icon };
        });
        this.slot.on('pointerdown', pointer => {
            if (pointer.button === 2 || !this.ready() || this.drag) return;
            this.drag = pointer;
            this.toggleOff = this.active;
            this.select();
        });
        this.slot.on('pointerover', () => this.describe('slot'));
        this.slot.on('pointerout', () => this.describe(null));
        this.projection = add.container(0, 0).setDepth(12);
        this.rim = add.graphics();
        this.ghost = add.image(0, 0, this.combat.reserve);
        this.projection.add([this.rim, this.ghost]).setVisible(false);
        this.preventMenu = event => event.preventDefault();
        this.scene.game.canvas.addEventListener('contextmenu', this.preventMenu);
        input.on('pointerdown', this.down, this);
        input.on('pointermove', this.move, this);
        input.on('pointerup', this.release, this);
        input.on('pointerupoutside', this.cancel, this);
        input.on('gameout', this.cancel, this);
        input.keyboard?.on('keydown-ESC', this.cancel, this);
        this.update();
    }

    destroy() {
        const { game, input } = this.scene;
        game.canvas.removeEventListener('contextmenu', this.preventMenu);
        input.off('pointerdown', this.down, this);
        input.off('pointermove', this.move, this);
        input.off('pointerup', this.release, this);
        input.off('pointerupoutside', this.cancel, this);
        input.off('gameout', this.cancel, this);
        input.keyboard?.off('keydown-ESC', this.cancel, this);
        this.root.destroy();
        this.projection.destroy();
    }

    blocked() {
        const bar = this.scene.topBar;
        return bar?.guideContainer?.visible || bar?.settingsContainer?.visible
            || bar?.masteryDeck?.visible || this.board.isInputLocked;
    }

    ready() {
        return !this.blocked() && reserveReady(this.combat);
    }

    canForge() {
        return !this.blocked() && this.combat.canInteract() && this.combat.skillSystem.canUseSkill('REFORGE');
    }

    describe(hover) {
        this.hover = hover;
        this.update();
    }

    update() {
        const { reserve, turnState, currentMoves, skillSystem } = this.combat;
        const ready = this.ready();
        const affordable = this.canForge();
        if (this.active && !(this.weapon ? affordable : ready)) return this.cancel();
        const cost = skillSystem.calculateCost('REFORGE');
        fit(this.gem.setTexture(reserve), 80).setAlpha(ready ? 1 : 0.72);
        this.slot.setStrokeStyle(3, this.active || this.hover === 'slot' ? mint : gold)
            .setFillStyle(this.active ? 0x245d57 : 0x162938);
        this.status.setText(this.active && ready ? 'Selected' : name(reserve));
        this.price.setText(turnState?.exchanged || !currentMoves ? 'Next turn' : '1 move');
        this.cost.setText(cost ? cost + ' Mana' : 'Free').setColor(affordable ? '#96edff' : '#9aafc9');
        for (const { type, button, icon } of this.buttons) {
            const enabled = affordable && type !== reserve;
            button.setStrokeStyle(2, enabled ? this.hover === type ? mint : gold : 0x465269);
            button.setFillStyle(enabled && this.hover === type ? 0x245d57 : 0x162938);
            icon.setAlpha(enabled ? 1 : 0.48);
        }
        let hint = this.active ? 'Choose a gem to make a match   ·   Esc to cancel'
            : ready ? 'Drag or click to match. Keep the gem you replace.'
            : 'Your reserve carries over. You can reforge it for next turn.';
        if (this.target) {
            hint = this.aimHint;
        } else if (this.hover === 'slot' && !this.active) {
            hint = name(reserve) + ' in reserve   ·   One exchange per turn';
        } else if (EQUIPMENT.includes(this.hover)) {
            hint = this.hover === reserve ? name(reserve) + ' is already in reserve.'
                : !affordable ? 'Need ' + cost + ' Mana to reforge into ' + name(this.hover) + '.'
                : ready ? 'Click to reforge   ·   Drag to preview a match first'
                : 'Reforge into ' + name(this.hover) + '   ·   ' + cost + ' Mana   ·   No move cost';
        }
        this.hint.setText(hint);
    }

    beginForge(pointer, type) {
        if (pointer.button === 2 || this.drag || type === this.combat.reserve || !this.canForge()) return;
        this.drag = pointer;
        this.weapon = type;
        this.select();
    }

    forge(type) {
        if (!this.combat.skillSystem.execute('REFORGE', type)) return;
        this.board.clearSelection();
        this.clearAim();
        this.active = this.ready();
        this.update();
        this.flash();
    }

    select() {
        this.board.clearSelection();
        this.active = true;
        this.update();
    }

    clearAim() {
        this.target = null;
        this.board.matchPreview.clear();
        this.projection.setVisible(false);
    }

    cancel() {
        if (!this.active) return;
        this.active = false;
        this.drag = null;
        this.weapon = undefined;
        this.clearAim();
        this.update();
    }

    cell(pointer) {
        const { offsetX, offsetY, tileSize } = this.board;
        const r = Math.round((pointer.y - offsetY) / tileSize);
        const c = Math.round((pointer.x - offsetX) / tileSize);
        const item = this.scene.gridLogic.getItemAt(r, c);
        return item && { r, c, id: item.id };
    }

    down(pointer) {
        if (!this.active) return;
        if (pointer.button === 2) return this.cancel();
        if (this.drag || this.root.getBounds().contains(pointer.x, pointer.y)) return;
        if (!this.ready() || !this.cell(pointer)) return this.cancel();
        this.drag = pointer;
        this.toggleOff = false;
        this.move(pointer);
    }

    move(pointer) {
        if (!this.active || (this.drag && this.drag !== pointer)) return;
        if (this.weapon && !this.ready()) return;
        if (!this.ready()) return this.cancel();
        const target = this.cell(pointer);
        if (target && this.target?.id === target.id) return;
        this.clearAim();
        this.rim.clear();
        const size = this.board.tileSize - 6;
        fit(this.ghost.setTexture(this.weapon ?? this.combat.reserve), size - 7).setVisible(true);
        if (!target) {
            if (this.drag) this.projection.setPosition(pointer.x, pointer.y).setVisible(true);
            this.update();
            return;
        }
        this.target = target;
        const result = previewExchange(this.combat, target, this.weapon);
        const half = size / 2;
        this.projection.setPosition(this.board.getX(target.c), this.board.getY(target.r)).setVisible(true);
        this.ghost.setVisible(!!result);
        this.rim.lineStyle(4, result ? mint : 0xed8773).strokeRoundedRect(-half, -half, size, size, 12);
        if (!result) {
            this.aimHint = 'Choose an ordinary unlocked gem that completes a match.';
            this.hint.setText(this.aimHint);
            return;
        }
        this.rim.fillStyle(0x103036).fillRoundedRect(-half, -half, size, size, 12);
        this.board.matchPreview.drawPreview(result);
        const mana = this.weapon ? this.combat.skillSystem.calculateCost('REFORGE') + ' Mana   ·   ' : '';
        this.aimHint = mana + '1 move   ·   Keep ' + name(result.exchange.next) + ' in reserve';
        this.hint.setText(this.aimHint);
    }

    release(pointer) {
        if (!this.active || pointer !== this.drag) return;
        this.drag = null;
        if (pointer.button === 2 || this.blocked()) return this.cancel();
        const target = this.cell(pointer);
        if (!target) {
            if (this.weapon) {
                const { button, type } = this.buttons.find(option => option.type === this.weapon);
                this.cancel();
                if (button.getBounds().contains(pointer.x, pointer.y)) this.forge(type);
                return;
            }
            if (this.toggleOff || !this.slot.getBounds().contains(pointer.x, pointer.y)) return this.cancel();
            this.clearAim();
            return;
        }
        if (!this.ready()) return this.cancel();
        this.move(pointer);
        if (!this.target) return;
        if (exchangeReserve(this.combat, this.target, this.weapon) || this.weapon) this.cancel();
    }

    flash() {
        const glow = this.scene.add.circle(0, 0, 39, 0xffdb8a, 0.5).setStrokeStyle(3, mint);
        this.root.add(glow.setPosition(this.slot.x, this.slot.y));
        this.scene.tweens.add({
            targets: glow, alpha: 0, scale: 1.5, duration: 310, onComplete: () => glow.destroy()
        });
    }

    receive({ r, c, next }) {
        const gem = fit(this.scene.add.image(this.board.getX(c), this.board.getY(r), next), 76).setDepth(185);
        this.scene.tweens.add({
            targets: gem, x: this.root.x + this.slot.x, y: this.root.y + this.slot.y,
            duration: 300, ease: 'Cubic.easeInOut',
            onComplete: () => {
                gem.destroy();
                if (this.root.active) this.flash();
            }
        });
    }
}
