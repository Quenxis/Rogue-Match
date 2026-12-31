import { OPPORTUNITIES, describeOpportunity } from '../combat/Opportunities.js';
import { runManager } from '../core/RunManager.js';

const colors = { gem: 0xffcd54, chest: 0x86cfff, spirit: 0x72ffd4, eclipse: 0xffda88 };
const ink = 0x0b121e;

function sun(g, x, y, r, t) {
    g.fillStyle(0xffba39).fillCircle(x, y, r * 0.67);
    g.fillStyle(0xffeea1).fillCircle(x, y, r * 0.51);
    for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + t * 0.42;
        const dx = Math.cos(a) * r;
        const dy = Math.sin(a) * r;
        g.fillTriangle(x + dx, y + dy, x + dx * 0.7 - dy * 0.15, y + dy * 0.7 + dx * 0.15,
            x + dx * 0.7 + dy * 0.15, y + dy * 0.7 - dx * 0.15);
    }
}

function moon(g, x, y, r) {
    g.fillStyle(ink).fillCircle(x, y, r);
    g.fillStyle(0x99deff).fillCircle(x, y, r * 0.83);
    g.fillStyle(ink).fillCircle(x + r * 0.34, y - r * 0.25, r * 0.71);
    glint(g, x + r * 0.39, y - r * 0.32, r * 0.27, 0xfaffff);
}

function glint(g, x, y, radius, color) {
    g.fillStyle(color);
    g.fillTriangle(x, y - radius, x - 2, y + 2, x + 2, y + 2);
    g.fillTriangle(x, y + radius, x - 2, y - 2, x + 2, y - 2);
    g.fillTriangle(x - radius, y, x + 1, y - 2, x + 1, y + 2);
    g.fillTriangle(x + radius, y, x - 1, y - 2, x - 1, y + 2);
}

function drawJewel(g, x, y, t) {
    const w = 28 + 4 * Math.cos(t * 3);
    g.fillStyle(0xd67a16).fillTriangle(x - w, y - 6, x + w, y - 6, x, y + 30);
    g.fillStyle(0xffcf3c).fillTriangle(x - w, y - 6, x + w, y - 6, x, y - 32);
    g.fillStyle(0xffed91).fillTriangle(x - 11, y - 6, x + 11, y - 6, x, y + 30);
    g.fillStyle(0xfffae1).fillTriangle(x - 11, y - 6, x + 11, y - 6, x, y - 32);
    glint(g, x + 16, y - 12, 8 + Math.sin(t * 4) * 4, 0xffffff);
}

function drawChest(g, x, y, open) {
    const lid = y - 20 - open;
    g.fillStyle(0xffc763).fillRoundedRect(x - 30, lid, 60, 22, 7);
    g.fillStyle(0x9b4726).fillRoundedRect(x - 24, lid + 4, 48, 15, 3);
    g.fillStyle(0x8ae2ff).fillRect(x - 26, lid + 22, 52, open);
    g.fillStyle(0xd69241).fillRoundedRect(x - 30, y + 3, 60, 24, 4);
    g.fillStyle(0x76382a).fillRect(x - 24, y + 7, 48, 16);
    g.fillStyle(0xffdf8b).fillRoundedRect(x - 9, y - 3, 18, 19, 3);
    g.fillStyle(ink).fillCircle(x, y + 4, 4).fillRect(x - 2, y + 5, 4, 7);
}

function drawSpirit(g, x, y, t) {
    const flap = 12 * Math.sin(t * 8);
    for (const sign of [-1, 1]) {
        g.fillStyle(0x74facc, 0.7).fillTriangle(x, y + 10, x + sign * 37, y - 25 + flap, x + sign * 28, y);
        g.fillStyle(0x1abaad).fillTriangle(x, y + 5, x + sign * 31, y + 6, x + sign * 18, y + 17);
    }
    g.fillStyle(0x36bca9).fillTriangle(x - 17, y, x + 17, y, x, y + 33);
    g.fillStyle(0xbbffed).fillCircle(x, y - 4, 18);
    g.fillStyle(0x12404a).fillEllipse(x - 6, y - 3, 5, 9).fillEllipse(x + 6, y - 3, 5, 9);
    glint(g, x, y - 25, 9, 0xffeba5);
}

export class OpportunityView {
    constructor(scene) {
        this.scene = scene;
        this.elapsed = 0;
        this.visible = false;
    }

    create(state) {
        const color = colors[state.kind];
        const root = this.root = this.scene.add.container(32, this.scene.combatHud ? 145 : 90).setDepth(15);
        const frame = this.scene.add.graphics();
        frame.fillStyle(ink, 0.95).fillRoundedRect(0, 0, 498, 146, 16);
        frame.lineStyle(2, color, 0.8).strokeRoundedRect(0, 0, 498, 146, 16);
        frame.lineStyle(1, color, 0.3).lineBetween(105, 57, 474, 57);
        this.fx = this.scene.add.graphics();
        root.add([frame, this.fx]);
        const label = (x, y, value, font, fill) => {
            const text = this.scene.add.text(x, y, value, { font, color: fill }).setResolution(2);
            root.add(text);
            return text;
        };
        label(105, 16, OPPORTUNITIES[state.kind].name, 'bold 26px Georgia', '#fff1cc');
        this.time = label(474, 20, '', 'bold 19px Arial', '#ffe4b2').setOrigin(1, 0);
        this.line = label(105, 64, '', '21px Arial', '#f7fbff');
        this.detail = label(105, 104, '', 'bold 20px Arial', '#a6e8df');
        if (state.order) {
            this.arrow = label(155, 99, '→', 'bold 24px Arial', '#a6e8df');
            this.detail.x = 239;
            this.icons = state.order.map((type, i) => {
                const icon = this.scene.add.image(128 + i * 77, 114, type).setDisplaySize(39, 39);
                root.add(icon);
                return icon;
            });
        }
        this.marks = this.scene.add.graphics().setDepth(11);
        this.visible = true;
    }

    setDescription(text) {
        // Keep a single line above the Spirit icons, which start at y = 94.5.
        this.line.setText(text);
        this.line.setScale(Math.min(1, 368 / this.line.width, 24 / this.line.height));
    }

    update(delta) {
        const state = this.scene.combatManager?.opportunity;
        if (!state || this.done) return;
        if (!this.root) this.create(state);
        this.elapsed += delta;
        const t = this.elapsed / 1000;
        const active = state.status === 'active';
        if (!active) {
            this.fade = (this.fade ?? 0) + delta;
            this.root.alpha = Phaser.Math.Clamp((1800 - this.fade) / 400, 0, 1);
            if (this.fade >= 1800) return this.destroy();
        } else {
            this.root.alpha = Math.min(1, t * 5);
            this.root.x = 32 - 24 * (1 - this.root.alpha);
        }

        const full = runManager.player.potions.length >= 3;
        const { status, progress, turns, blastLoss, strikeLoss } = state;
        const enraged = this.scene.combatManager.player.enraged;
        const key = [status, progress, turns, blastLoss, strikeLoss, full, enraged].join('/');
        if (key !== this.key) {
            this.key = key;
            this.time.setText(active ? (state.turns === 1 ? 'Last turn' : '2 turns') : '');
            this.setDescription(describeOpportunity(state, full, enraged));
            let detail = '';
            if (active && state.kind === 'chest') detail = `${state.progress} / 2 seals broken`;
            if (active && state.kind === 'gem') detail = 'Follows the gem as it falls';
            if (active && state.order) detail = 'In order · 1 per wave';
            if (active && state.kind === 'eclipse') {
                detail = state.blastLoss ? 'One target lost in the blast' : 'Match one or both in the same wave';
                if (state.strikeLoss) detail = 'One target lost to Talon Strike';
            }
            if (state.status === 'won') detail = 'Reward collected';
            if (state.status === 'won' && state.kind === 'eclipse' && state.progress === 2) {
                detail = 'Eclipse! Both rewards collected';
            }
            if (state.moonBlocked) detail = state.progress === 2 ? 'Only Gold collected' : 'No reward';
            this.detail.setText(detail);
            this.arrow?.setVisible(active);
            if (!active) this.detail.x = 105;
            this.icons?.forEach((icon, i) => icon.setVisible(active).setAlpha(i < state.progress ? 0.28 : 1));
        }

        const color = colors[state.kind];
        const g = this.fx.clear();
        const y = 72 + Math.sin(t * 3) * 4;
        for (let i = 1; i <= 5; i++) g.fillStyle(color, 0.07).fillCircle(53, y, 10 + i * 7);
        if (state.kind === 'gem') drawJewel(g, 53, y, t);
        if (state.kind === 'chest') drawChest(g, 53, y, state.progress * 6);
        if (state.kind === 'spirit') drawSpirit(g, 53, y, t);
        if (state.kind === 'eclipse') {
            const offset = 12 + 6 * Math.sin(t * 2);
            sun(g, 53 - offset, y - 9, 26, t);
            moon(g, 53 + offset, y + 8, 24);
        }
        for (let i = 0; i < 7; i++) {
            const angle = i * 2.4 + t;
            const radius = 37 + (this.fade ?? 0) * 0.07;
            glint(g, 53 + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 4 + 2 * Math.sin(i + t * 4), color);
        }

        this.marks.clear();
        if (active) this.drawTargets(state, t);
    }

    drawTargets(state, t) {
        const view = this.scene.gridView;
        const g = this.marks;
        const radius = view.tileSize * 0.4;
        if (state.kind === 'eclipse') {
            for (const id of [state.sun, state.moon]) {
                const sprite = view.displayedGem(id);
                if (!sprite?.visible) continue;
                const { x, y } = sprite;
                const day = id === state.sun;
                const color = day ? colors.gem : colors.chest;
                g.lineStyle(9, ink, 0.86).strokeCircle(x, y, radius);
                g.lineStyle(4, color).strokeCircle(x, y, radius);
                const dx = x + radius * 0.71;
                const dy = y - radius * 0.71;
                g.fillStyle(ink).fillCircle(dx, dy, 18);
                if (day) sun(g, dx, dy, 17, t);
                else moon(g, dx, dy, 16);
            }
        }
        if (state.kind === 'gem') {
            const sprite = view.displayedGem(state.id);
            if (!sprite?.visible) return;
            const { x, y } = sprite;
            g.lineStyle(10, ink, 0.85).strokeCircle(x, y, radius);
            g.lineStyle(4, colors.gem).strokeCircle(x, y, radius);
            for (let i = 0; i < 3; i++) {
                const a = i * 2.094 + t;
                glint(g, x + radius * Math.cos(a), y + radius * Math.sin(a), 10, 0xfff5bd);
            }
        }
        state.cells?.forEach(({ r, c }, i) => {
            if (state.opened & (1 << i)) return;
            const x = view.getX(c);
            const y = view.getY(r);
            for (const [width, color] of [[9, ink], [4, colors.chest]]) {
                g.lineStyle(width, color, 0.95).strokeRoundedRect(x - radius, y - radius, 2 * radius, 2 * radius, 9);
            }
            glint(g, x, y - radius, 10 + 3 * Math.sin(t * 5), 0xf1ffff);
        });
    }

    destroy() {
        this.root?.destroy();
        this.marks?.destroy();
        this.root = null;
        this.marks = null;
        this.done = true;
        this.visible = false;
    }
}
