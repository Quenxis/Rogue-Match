import { primaryPress } from './PointerInput.js';
import { panel } from './RouteUI.js';
import { BLOODSTONE, SKILL_DATA } from '../core/Constants.js';
import { destinations, nextTiles, pathCost, rage, sameCell } from '../combat/Berserker.js';
import { previewPath, stepMatches } from '../combat/MatchPreview.js';

const { ENRAGE, BLOOD_LEAP } = SKILL_DATA;

export class RagePanel {
    constructor(scene) {
        this.scene = scene;
        const { add, input } = scene;
        const box = panel(scene, 229, 65, 458, 130);
        this.meter = add.graphics();
        this.overlay = add.graphics().setDepth(16);
        this.halo = add.graphics().setDepth(0.9);
        this.pulse = scene.tweens.add({
            targets: this.halo, alpha: 0.48, duration: 720, ease: 'Sine.InOut', repeat: -1, yoyo: true
        });
        this.title = add.text(18, 10, '', { font: 'bold 23px Constantia', color: '#ffd7a3' });
        this.detail = add.text(18, 65, '', { font: 'bold 21px Calibri', color: '#ffc0a3' });
        this.hint = add.text(18, 92, '', { font: '20px Calibri', color: '#f4e3d6' });
        this.root = add.container(70, 917, [box, this.meter, this.title, this.detail, this.hint]).setDepth(100);
        this.contextMenu = event => event.preventDefault();
        scene.game.canvas.addEventListener('contextmenu', this.contextMenu);
        input.keyboard?.on('keydown-ESC', this.cancel, this);
        input.on('pointerdown', this.rightClick, this);
        input.on('pointermove', this.move, this);
        input.on('pointerup', this.release, this);
        input.on('pointerupoutside', this.resetDrag, this);
        scene.game.events.on('blur', this.resetDrag, this);
    }

    destroy() {
        const { input, game } = this.scene;
        game.canvas.removeEventListener('contextmenu', this.contextMenu);
        input.keyboard?.off('keydown-ESC', this.cancel, this);
        input.off('pointerdown', this.rightClick, this);
        input.off('pointermove', this.move, this);
        input.off('pointerup', this.release, this);
        input.off('pointerupoutside', this.resetDrag, this);
        game.events.off('blur', this.resetDrag, this);
        this.pulse.stop();
        this.halo.destroy();
        this.overlay.destroy();
        this.root.destroy();
    }

    get targeting() {
        return this.scene.combatManager.skillSystem.targetSkill;
    }

    rightClick(pointer) {
        if (!primaryPress(pointer) && pointer.button === 2) this.cancel();
    }

    cancel() {
        if (!this.targeting) return;
        if (this.drag) {
            this.resetDrag();
            return;
        }
        const combat = this.scene.combatManager;
        if (!combat.canInteract()) return;
        combat.skillSystem.exitEnrage();
        combat.emitState();
    }

    resetDrag() {
        if (!this.drag) return;
        this.drag = null;
        this.scene.gridView.matchPreview.clear();
        this.update();
    }

    cell(pointer) {
        const { gridView: view, gridLogic: grid } = this.scene;
        const r = Math.round((pointer.y - view.offsetY) / view.tileSize);
        const c = Math.round((pointer.x - view.offsetX) / view.tileSize);
        const tile = grid.getItemAt(r, c);
        return tile ? { r, c, id: tile.id } : null;
    }

    press(sprite, pointer) {
        const { gridLogic: grid, gridView, combatManager: combat } = this.scene;
        const skills = combat.skillSystem;
        const point = { r: sprite.getData('row'), c: sprite.getData('col'), id: sprite.getData('id') };
        const start = grid.bloodstone();
        const onStone = sameCell(start, point);
        if (!onStone && !this.targeting) return false;
        gridView.clearSelection();
        if (this.targeting === 'ENRAGE') {
            if (onStone && pointer && !this.drag) {
                this.drag = { start, tiles: [], pointer };
                this.update();
            }
        } else if (this.targeting === 'BLOOD_LEAP') {
            skills.execute('BLOOD_LEAP', onStone ? null : point);
        } else {
            skills.step(onStone ? null : point);
        }
        return true;
    }

    move(pointer) {
        if (!this.targeting) return;
        const point = this.cell(pointer);
        if (!this.drag) {
            if (this.targeting !== 'ENRAGE' && !sameCell(this.hover, point)) {
                this.hover = point;
                this.update();
            }
            return;
        }
        if (this.drag.pointer !== pointer || !point) return;
        const { start, tiles } = this.drag;
        // Fast pointer events can skip cells. Only fill a straight segment, never infer a corner.
        const last = tiles.at(-1) ?? start;
        if (last.r !== point.r && last.c !== point.c) return;
        const dr = Math.sign(point.r - last.r);
        const dc = Math.sign(point.c - last.c);
        const distance = Math.abs(point.r - last.r) + Math.abs(point.c - last.c);
        if (!distance) return;
        const route = [...tiles];
        const min = pathCost(this.scene.combatManager.player).min;
        for (let i = 1; i <= distance; i++) {
            const r = last.r + dr * i;
            const c = last.c + dc * i;
            const prev = route.at(-2) ?? start;
            if (route.length && prev.r === r && prev.c === c) {
                route.pop();
                continue;
            }
            const next = nextTiles(this.scene.gridLogic, start, route, min).find(t => t.r === r && t.c === c);
            if (!next) return;
            route.push(next);
        }
        this.drag.tiles = route;
        this.update();
    }

    release(pointer) {
        if (!this.drag || this.drag.pointer !== pointer) return;
        if (!primaryPress(pointer)) return;
        this.move(pointer);
        const { start, tiles } = this.drag;
        this.resetDrag();
        if (sameCell(tiles.at(-1), this.cell(pointer)) && this.targeting === 'ENRAGE') {
            this.scene.combatManager.skillSystem.execute('ENRAGE', { start, tiles });
        }
    }

    preview(skill) {
        this.previewing = skill;
        this.update();
    }

    outline({ r, c }, color, width = 3) {
        const view = this.scene.gridView;
        const size = view.tileSize - 7;
        this.overlay.lineStyle(width, color).strokeRoundedRect(
            view.getX(c) - size / 2, view.getY(r) - size / 2, size, size, 10
        );
    }

    update() {
        const { gridLogic: grid, combatManager: combat, gridView: view } = this.scene;
        const { player, skillSystem: skills, turnState } = combat;
        const value = rage(player);
        const steps = BLOODSTONE.maxSteps - (turnState?.bloodSteps ?? 0);
        const active = this.targeting;
        if (!active) this.hover = null;
        if (this.drag && active !== 'ENRAGE') {
            this.drag = null;
            view.matchPreview.clear();
        }
        this.meter.clear();
        this.overlay.clear();
        this.halo.clear();
        this.title.setText(`${player.enraged ? 'Unstoppable' : 'Blood Rage'}   ${value} / ${BLOOD_LEAP.maxRage}`);
        const width = 424 / BLOOD_LEAP.maxRage;
        for (let i = 0; i < BLOOD_LEAP.maxRage; i++) {
            const gap = (i + 1) % BLOOD_LEAP.rageStep ? 2 : 6;
            this.meter.fillStyle(i < value ? 0xff6945 : 0x583039).fillRect(18 + width * i, 46, width - gap, 10);
        }

        const start = grid.bloodstone();
        if (!start) return;
        const busy = grid.pendingResolution || view.isAnimating;
        if (!busy) {
            const x = view.getX(start.c);
            const y = view.getY(start.r);
            for (let i = 1; i <= 4; i++) {
                this.halo.fillStyle(0xfa2919, active ? 0.21 : 0.13).fillCircle(x, y, 22 + i * 6);
            }
        }
        const mode = active || this.previewing;
        if (mode === 'ENRAGE' && !busy && (active || !turnState?.usedEnrage)) {
            this.showPath(start);
        } else if (mode && mode !== 'ENRAGE' && !busy && (active || !turnState?.leaped)) {
            const leap = mode === 'BLOOD_LEAP';
            const options = destinations(grid, leap);
            for (const tile of options) this.outline(tile, 0xd89057);
            const target = options.find(t => sameCell(t, this.hover));
            if (target) {
                this.outline(target, 0x9cffca, 5);
                for (const cell of stepMatches(grid, start, target)) this.outline(cell, 0xffdd85, 5);
            }
            this.detail.setText(leap ? `Blood Leap  ·  ${skills.calculateCost(mode)} Mana  ·  0 moves`
                : `Step  ·  ${BLOODSTONE.stepHP} HP  ·  0 moves`);
            this.hint.setText('Choose an outlined gem · Esc to cancel');
        } else if (busy && player.enraged) {
            const power = pathCost(player).percent - ENRAGE.percentStep;
            this.detail.setText(`Path ${player.enrageDepth}  ·  ${power}% attack`);
            this.hint.setText('Resolving the board…');
        } else {
            const count = `Steps ${steps}/${BLOODSTONE.maxSteps}`;
            this.detail.setText(`Bloodstone  ·  ${count}  ·  ${BLOODSTONE.stepHP} HP each`);
            this.hint.setText(turnState?.usedEnrage ? 'Enrage used this turn'
                : 'Click the stone to move it. Enrage to draw a path.');
        }
    }

    showPath(start) {
        const { gridLogic: grid, gridView: view, combatManager: combat } = this.scene;
        const cost = pathCost(combat.player);
        const tiles = this.drag?.tiles ?? [];
        const choices = nextTiles(grid, start, tiles, cost.min);
        this.outline(start, 0xff6540, 4);
        for (const next of choices) this.outline(next, 0xffba57);
        if (tiles.length) {
            const points = [start, ...tiles].map(t => ({ x: view.getX(t.c), y: view.getY(t.r) }));
            this.overlay.lineStyle(12, 0x8c1414).strokePoints(points);
            this.overlay.lineStyle(5, 0xffb066).strokePoints(points);
            for (const { x, y } of points) this.overlay.fillStyle(0xffedb5).fillCircle(x, y, 6);
            this.outline(tiles.at(-1), 0xfff0a3, 5);
        }
        if (this.drag) {
            view.matchPreview.clear();
            const result = previewPath(combat, grid, this.drag);
            if (result) view.matchPreview.drawPreview(result);
        }
        const price = cost.moves ? '1 move' : '0 moves';
        this.detail.setText(`Path ${combat.player.enrageDepth + 1}  ·  ${cost.hp} HP  ·  ${price}  ·  ${cost.percent}%`);
        let hint = `Drag from the stone through ${cost.min}–${ENRAGE.maxLength} Swords or Bows.`;
        if (!choices.length && !tiles.length) hint = 'No path here. Reposition the Bloodstone.';
        if (this.drag) hint = tiles.length < cost.min ? `Connect ${cost.min - tiles.length} more · Esc cancels`
            : 'Release to strike · Trace back to undo';
        this.hint.setText(hint);
    }
}
