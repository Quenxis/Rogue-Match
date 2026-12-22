import { runManager } from '../core/RunManager.js';
import { SIZE, FULL_BONUS, SEAL_GOLD, newVault, hasVaultMove, vaultGold, vaultMove } from '../logic/Vault.js';
import { TopBar } from '../view/TopBar.js';
import { action, backdrop, caption } from '../view/RouteUI.js';
import { treasureChest } from '../view/TreasureChest.js';

const x = i => 429 + (i % SIZE) * 112;
const y = i => 305 + Math.floor(i / SIZE) * 112;
const gold = '#ffdb8d';
const pale = '#f9f0d7';

export class VaultScene extends Phaser.Scene {
    constructor() {
        super('VaultScene');
    }

    create({ id } = {}) {
        this.state = newVault(id);
        this.previous = null;
        this.undoUsed = false;
        this.busy = false;
        this.selected = null;
        this.opened = false;
        backdrop(this, 0.62);
        this.topBar = new TopBar(this);
        this.topBar.setTitle('The Vault');
        caption(this, 960, 125, 'The Vault', 'bold 54px Georgia', pale);
        caption(this, 960, 190, 'Swap neighbors to make a line of 3 or more across each gold seal.',
            '26px Arial', '#cedde6');
        this.add.rectangle(709, 585, 698, 698, 0x091320, 0.97).setStrokeStyle(2, 0xc3a16a);
        this.add.rectangle(1340, 585, 484, 698, 0x0b1927, 0.96).setStrokeStyle(2, 0x61798b);
        this.open = treasureChest(this, 1340, 408, runManager.currentActIndex === 1, 0.6);
        this.info = caption(this, 1340, 287, '', 'bold 26px Arial', pale);
        this.reward = caption(this, 1340, 559, '', 'bold 36px Georgia', gold);
        this.rates = caption(this, 1340, 616, '', '21px Arial', pale);
        this.rules = caption(this, 1340, 679, 'Gems fall without refilling.\nOnly valid matches cost a swap.',
            '22px Arial', '#b6cede');
        this.result = this.add.container(1340, 603);
        this.prompt = caption(this, 709, 987, '', 'bold 24px Arial', gold);
        this.cells = this.state.board.map((_, i) => {
            const tile = this.add.rectangle(x(i), y(i), 106, 106, 0x162638, 0.99);
            tile.setInteractive({ useHandCursor: true })
                .on('pointerdown', () => this.select(i))
                .on('pointerover', () => this.highlight(i))
                .on('pointerout', () => this.highlight());
            return tile;
        });
        this.gems = this.state.board.map((key, i) => this.add.image(x(i), y(i), key).setDisplaySize(78, 78));
        this.marks = this.state.seals.map(i => ({
            i, icon: caption(this, x(i) + 35, y(i) + 32, '🔒', '25px "Segoe UI Emoji"', pale)
        }));
        this.buttons = this.add.container(0, 0);
        this.refresh();
    }

    highlight(hover) {
        const preview = !this.busy && this.selected !== null && vaultMove(this.state, this.selected, hover);
        this.cells.forEach((cell, i) => {
            const seal = this.state.seals.includes(i);
            const selected = this.selected === i;
            const lit = preview && preview.waves[0].hits.includes(i);
            cell.setFillStyle(seal ? 0x694824 : this.state.board[i] ? 0x162638 : 0x0a1521);
            const color = selected ? 0xffffff : lit ? 0x68fcd7 : seal ? 0xffc963 : 0x2d4556;
            cell.setStrokeStyle(selected || lit || seal ? 4 : 1, color);
        });
    }

    refresh() {
        const { moves, seals, board } = this.state;
        this.done = !seals.length || !moves || !hasVaultMove(board);
        const swaps = moves === 1 ? '1 swap' : moves + ' swaps';
        this.info.setText(`${swaps} left     ·     ${3 - seals.length} / 3 seals`);
        const payout = vaultGold(this.state);
        this.reward.setVisible(!this.done).setText(payout + ' Gold');
        this.rates.setVisible(!this.done).setText(`${SEAL_GOLD} Gold per seal   ·   +${FULL_BONUS} for all three`);
        this.rules.setVisible(!this.done);
        this.tweens.killTweensOf(this.result);
        this.result.removeAll(true);
        this.prompt.setText(!seals.length ? 'Vault unlocked!' : !moves ? 'Out of swaps'
            : this.done ? 'No matches left' : 'Select a gem and hover over a neighbor to preview a match.');
        if (!seals.length && !this.opened) {
            this.opened = true;
            this.open();
        }
        this.highlight();
        this.marks.forEach(({ i, icon }) => icon.setVisible(seals.includes(i)));
        this.buttons.removeAll(true);
        const undo = this.previous && !this.undoUsed && seals.length ? () => this.undo() : null;
        const label = this.undoUsed ? 'Undo used' : 'Undo last swap  ·  1 use';
        this.buttons.add(action(this, 1340, 787, 380, label, undo));
        if (this.done) {
            this.showResult(payout);
            const take = payout ? `Collect ${payout} Gold  ›` : 'Back to map';
            this.buttons.add(action(this, 1340, 866, 380, take, () => this.finish(), true));
        }
    }

    showResult(payout) {
        const left = this.state.seals.length;
        const bonus = left ? '' : `    +${FULL_BONUS} full clear`;
        const breakdown = `${3 - left} × ${SEAL_GOLD} Gold${bonus}`;
        const purse = runManager.player.gold;
        this.result.add([
            this.add.rectangle(0, 18, 430, 222, 0x221e1c).setStrokeStyle(2, 0xc49953),
            caption(this, 0, -60, payout ? 'VAULT REWARD' : 'NO SEALS OPENED', 'bold 21px Arial', gold),
            this.add.image(-118, -4, 'COIN').setDisplaySize(64, 64),
            caption(this, 30, -4, `+${payout} Gold`, 'bold 48px Georgia', gold),
            caption(this, 0, 52, breakdown, '22px Arial', pale),
            caption(this, 0, 93, `Purse   ${purse}  →  ${purse + payout} Gold`, 'bold 22px Arial', '#9de3cb')
        ]);
        this.result.setAlpha(0).setScale(0.8);
        this.tweens.add({ targets: this.result, alpha: 1, scale: 1, duration: 330, ease: 'Back.out' });
    }

    undo() {
        if (this.busy || !this.previous || this.undoUsed || !this.state.seals.length) return;
        this.undoUsed = true;
        this.state = this.previous;
        this.selected = null;
        this.gems.forEach(gem => gem?.destroy());
        this.gems = this.state.board.map((key, i) => key
            ? this.add.image(x(i), y(i), key).setDisplaySize(78, 78) : null);
        this.refresh();
    }

    select(i) {
        if (this.busy || this.done || !this.state.board[i]) return;
        const a = this.selected;
        const next = a === null ? null : vaultMove(this.state, a, i);
        if (!next) {
            this.selected = i === a ? null : i;
            this.highlight();
            return;
        }
        this.selected = null;
        this.highlight();
        this.previous = this.state;
        this.busy = true;
        const gems = this.gems;
        [gems[a], gems[i]] = [gems[i], gems[a]];
        for (const to of [a, i]) this.slide(to, 135);
        this.time.delayedCall(150, () => this.resolve(next, 0));
    }

    slide(to, duration) {
        this.tweens.add({ targets: this.gems[to], x: x(to), y: y(to), duration, ease: 'Quad.out' });
    }

    resolve(next, index) {
        const wave = next.waves[index];
        if (!wave) {
            this.state = next;
            this.busy = false;
            this.refresh();
            return;
        }
        for (const i of wave.broken) {
            this.marks.find(mark => mark.i === i).icon.setVisible(false);
            this.cells[i].setStrokeStyle(5, 0x70ffe4).setFillStyle(0x21736c);
        }
        const targets = wave.hits.map(i => this.gems[i]);
        this.tweens.add({ targets, alpha: 0, scale: 0, duration: 155 });
        this.time.delayedCall(170, () => {
            for (const i of wave.hits) {
                this.gems[i].destroy();
                this.gems[i] = null;
            }
            for (const { from, to } of wave.falls) {
                this.gems[to] = this.gems[from];
                this.gems[from] = null;
                this.slide(to, 175);
            }
            this.time.delayedCall(195, () => this.resolve(next, index + 1));
        });
    }

    finish() {
        if (this.busy || !this.done) return;
        this.busy = true;
        const vaultReward = vaultGold(this.state);
        runManager.addGold(vaultReward);
        runManager.completeLevel();
        this.scene.start('MapScene', { vaultReward });
    }
}
