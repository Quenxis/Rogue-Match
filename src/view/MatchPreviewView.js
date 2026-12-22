import { previewSwap } from '../combat/MatchPreview.js';

const label = key => key === 'currentHP' ? 'HP' : key[0].toUpperCase() + key.slice(1).toLowerCase().replace('_', ' ');
const amounts = changes => Object.entries(changes).map(([key, n]) => `${n > 0 ? '+' : '−'}${Math.abs(n)} ${label(key)}`);

export class MatchPreviewView {
    constructor(view) {
        this.view = view;
        this.scene = view.scene;
    }

    clear() {
        this.root?.destroy();
        this.root = null;
    }

    show(sprite) {
        this.clear();
        const { selectedTile, scene, isInputLocked } = this.view;
        const { combatManager: combat, gridLogic: grid } = scene;
        if (!selectedTile || isInputLocked || grid.pendingResolution || !combat?.canInteract()) return;
        if (combat.currentMoves <= 0 || !selectedTile.sprite.scene) return;
        const target = { r: sprite.getData('row'), c: sprite.getData('col') };
        if (Math.abs(selectedTile.r - target.r) + Math.abs(selectedTile.c - target.c) !== 1) return;
        const result = previewSwap(combat, grid, selectedTile, target);
        if (!result) return;

        this.root = scene.add.container(0, 0).setDepth(16);
        const frame = scene.add.graphics();
        this.root.add(frame);
        const width = 498;
        const x = 56;
        const top = scene.opportunityView?.visible ? 278 : 116;
        let y = top;
        const text = (left, top, value, size, color, wrap, bold = true) => {
            const line = scene.add.text(left, top, value, {
                font: `${bold ? 'bold ' : ''}${size}px Arial`, color, wordWrap: { width: wrap }, lineSpacing: 4
            }).setResolution(2);
            this.root.add(line);
            return line.height;
        };

        text(x, y, 'FIRST WAVE', 20, '#eac281', 150);
        let cursor = x + 170;
        for (const { type, count } of result.groups) {
            if (cursor > x + width - 95) {
                y += 40;
                cursor = x + 170;
            }
            const icon = scene.add.image(cursor, y + 11, type);
            icon.setScale(37 / Math.max(icon.width, icon.height));
            this.root.add(icon);
            text(cursor + 24, y - 2, '×' + count, 24, '#f8ead6', 68);
            cursor += 100;
        }
        y += 47;

        const player = amounts(result.player);
        if (result.moves) player.push(`+${result.moves} move${result.moves === 1 ? '' : 's'}`);
        if (result.interest) player.push(`+${result.interest}% interest`);
        const enemy = amounts(result.enemy);
        const row = (title, items, color) => {
            if (!items.length) return;
            text(x, y + 4, title, 19, color, 90);
            y += text(x + 95, y, items.join('  ·  '), 24, '#fff8ec', width - 138) + 10;
        };
        row('YOU', player, '#7ce5cf');
        row('ENEMY', enemy, '#ff978b');
        if (!player.length && !enemy.length) y += text(x, y, 'No stat change', 23, '#dadbd9', 440) + 10;
        const notes = [];
        if (result.reckoning) {
            const { from, to } = result.reckoning;
            notes.push(`Reckoning   ${from} → ${to} base DMG`);
        }
        if (result.possibleCrit) notes.push('50% crit chance · shown without crit');
        if (result.randomConversion) notes.push('Random conversion after match');
        if (result.technique) notes.push(result.technique);
        if (result.opportunity) notes.push(result.opportunity);
        for (const note of notes) y += text(x, y, note, 21, '#ffda91', width - 44, false) + 8;
        if (result.sources.length) {
            const sources = result.sources.slice(0, 5).join('  ·  ');
            const extra = result.sources.length > 5 ? `  +${result.sources.length - 5}` : '';
            y += text(x, y + 3, sources + extra, 20, '#afc8d6', width - 44, false) + 6;
        }
        frame.fillStyle(0x0b141f, 0.96).fillRoundedRect(x - 24, top - 24, width, y - top + 42, 16);
        frame.lineStyle(2, 0xb8915a, 0.85).strokeRoundedRect(x - 24, top - 24, width, y - top + 42, 16);

        // Mark the actual gems before the swap, even when both endpoints score.
        const side = this.view.tileSize - 7;
        for (const match of result.matches) {
            const gem = this.view.sprites[match.id];
            if (!gem) continue;
            const left = gem.x - side / 2;
            const top = gem.y - side / 2;
            frame.fillStyle(0xffdf8f, 0.1).fillRoundedRect(left, top, side, side, 14);
            frame.lineStyle(3, 0xffdf8f, 0.9).strokeRoundedRect(left, top, side, side, 14);
        }
    }
}
