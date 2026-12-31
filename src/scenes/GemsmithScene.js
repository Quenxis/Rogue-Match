import { primaryAction } from '../view/PointerInput.js';
import { SIZE, TOOLS, newForge, placeTool, resolveForge, toolRange } from '../logic/Gemsmith.js';
import { SPECIALS } from '../logic/SpecialGems.js';
import { offerGemTrade, tradeGem } from '../logic/GemBag.js';
import { gemNames } from '../logic/BuildGuide.js';
import { SHAPES, SHAPE_TOOLS } from '../logic/ShapeGems.js';
import { shapeTexture } from '../view/ShapeGemArt.js';
import { runManager } from '../core/RunManager.js';
import { FORGE_TRADE_COST, rewardService } from '../logic/RewardService.js';
import { TopBar } from '../view/TopBar.js';
import { LIGHT } from '../view/BattleStage.js';
import { action, backdrop, caption, panel } from '../view/RouteUI.js';

const gold = '#ffdb8d';
const pale = '#f9f0d7';
const silver = '#bfd6e5';
const mint = '#85ffde';
const accents = [0xffc167, 0x62e6c6];
const ranges = { SWORD: 'Entire row', BOW: '3 × 3 area', MANA: 'Entire column' };
const toolShapes = Object.fromEntries(Object.entries(SHAPE_TOOLS).map(([shape, type]) => [type, shape]));
const toolArt = type => runManager.shapeRun ? shapeTexture(type, toolShapes[type]) : 'enchanted_' + type;
const toolName = type => runManager.shapeRun ? SHAPES[toolShapes[type]].name : SPECIALS[type].name;
const x = i => 704 + i % SIZE * 128;
const y = i => 320 + Math.floor(i / SIZE) * 128;

function frame(scene, cx, width) {
    panel(scene, cx, 576, width, 690);
}

function crystal(scene, cx, cy) {
    const glow = scene.add.image(0, 0, LIGHT).setTint(0x15c9ff).setDisplaySize(142, 142).setAlpha(0.75);
    const cut = scene.add.graphics();
    cut.fillStyle(0x041025, 0.8).fillEllipse(0, 41, 52, 10);
    cut.fillStyle(0xcbffff).fillTriangle(0, -43, -30, -5, -12, 0);
    cut.fillStyle(0x86f5ff).fillTriangle(0, -43, -12, 0, 12, 0);
    cut.fillStyle(0x37bff8).fillTriangle(0, -43, 12, 0, 30, -5);
    cut.fillStyle(0x27a1fc).fillTriangle(-30, -5, -12, 0, 0, 40);
    cut.fillStyle(0x3461df).fillTriangle(12, 0, 30, -5, 0, 40);
    cut.fillStyle(0x4fdfff).fillTriangle(-12, 0, 12, 0, 0, 40);
    cut.lineStyle(2, 0xc3ffff).strokePoints([
        { x: 0, y: -43 }, { x: -30, y: -5 }, { x: 0, y: 40 }, { x: 30, y: -5 }
    ], true);
    cut.fillStyle(0xffffff).fillTriangle(-14, -32, -16, -12, -9, -15);
    cut.fillTriangle(-23, -20, -3, -21, -14, -17);
    return scene.add.container(cx, cy, [glow, cut]);
}

export class GemsmithScene extends Phaser.Scene {
    constructor() {
        super('GemsmithScene');
    }

    create({ id } = {}) {
        this.state = newForge(id);
        this.offer = runManager.shapeRun ? offerGemTrade(runManager.gemBag, runManager.enchanted) : null;
        this.selected = TOOLS[0];
        this.phase = 'plan';
        this.result = null;
        backdrop(this, 0.6);
        this.topBar = new TopBar(this);
        this.topBar.setTitle("Gemsmith's Workshop");
        caption(this, 960, 122, "Gemsmith's Workshop", 'bold 54px Georgia', pale);
        caption(this, 960, 186, 'Break as many crystals as you can in one shot. Hit the second tool to set it off.',
            '26px Arial', silver);
        frame(this, 375, 420);
        frame(this, 960, 690);
        frame(this, 1545, 420);
        this.buildBoard();
        this.buildPanels();
        this.refresh();
    }

    buildBoard() {
        this.crystals = new Map();
        this.tiles = Array.from({ length: SIZE * SIZE }, (_, i) => {
            const tile = this.add.rectangle(x(i), y(i), 120, 120, 0x162638);
            if (this.state.crystals.includes(i)) {
                this.crystals.set(i, crystal(this, x(i), y(i)));
            } else {
                this.add.rectangle(x(i), y(i), 11, 11, 0x355064).setAngle(45);
                tile.setInteractive({ useHandCursor: true })
                    .on('pointerover', () => this.preview(i))
                    .on('pointerout', () => this.preview())
                    .on('pointerdown', primaryAction(() => this.place(i)));
            }
            return tile;
        });
        this.ghost = this.add.image(0, 0, this.selected).setAlpha(0.55);
        this.pieces = this.add.container(0, 0);
    }

    buildPanels() {
        caption(this, 375, 290, 'Pick two tools', 'bold 34px Georgia', gold);
        caption(this, 375, 345, 'Select a tool, then an empty tile.', '23px Arial', silver);
        this.cards = TOOLS.map((type, i) => {
            const cy = 450 + i * 139;
            const card = this.add.rectangle(375, cy, 354, 118, 0x192b3a)
                .setInteractive({ useHandCursor: true }).on('pointerdown', primaryAction(() => this.choose(type)));
            this.add.image(253, cy, toolArt(type)).setDisplaySize(80, 80);
            const label = (dy, value, font, color) => caption(this, 308, cy + dy, value, font, color, 236, 'left');
            label(-17, toolName(type), 'bold 25px Arial', pale);
            label(18, ranges[type], '22px Arial', silver);
            const order = caption(this, 535, cy - 40, '', 'bold 20px Arial', gold);
            return { card, order };
        });

        const total = this.state.crystals.length;
        const title = runManager.shapeRun ? 'Earn Gold' : 'Enchant your bag';
        caption(this, 1545, this.offer ? 277 : 290, title, 'bold 34px Georgia', gold);
        this.rates = ['Guaranteed', `${total / 2}+ crystals`, `All ${total} crystals`].map((goal, i) => {
            const cy = this.offer ? 335 + i * 50 : 366 + i * 62;
            const bg = this.add.rectangle(1545, cy, 354, this.offer ? 44 : 54, 0x182b3c);
            caption(this, 1390, cy, goal, '23px Arial', silver, 170, 'left');
            const coins = rewardService.forgeGold(i + 1);
            const prize = coins ? `${coins} Gold` : i ? `${i + 1} gems` : '1 gem';
            caption(this, 1645, cy, prize, 'bold 24px Arial', gold);
            return bg;
        });
        if (this.offer) this.buildOffer(total / 2);
        this.add.rectangle(1545, this.offer ? 628 : 550, 338, 2, 0x806344);
        this.status = caption(this, 1545, this.offer ? 659 : 610, '', 'bold 31px Georgia', mint);
        this.note = caption(this, 1545, this.offer ? 709 : 683, '', '23px Arial', silver, 356);
        this.prompt = caption(this, 960, 982, '', 'bold 25px Arial', pale);
        this.buttons = this.add.container(0, 0);
    }

    buildOffer(threshold) {
        const { add, remove } = this.offer;
        const gem = (cx, type, change, color) => {
            const count = runManager.gemBag[type];
            this.add.image(cx, 528, type).setDisplaySize(48, 48);
            caption(this, cx, 567, `${gemNames[type]}  ${count} → ${count + change}`, 'bold 23px Arial', color);
        };
        caption(this, 1545, 482, 'Gem Bag trade', 'bold 26px Georgia', gold);
        gem(1454, remove, -1, '#ffb194');
        gem(1636, add, 1, mint);
        caption(this, 1545, 528, '→', 'bold 34px Arial', gold);
        this.tradeHint = caption(this, 1545, 600, `Break ${threshold}+ to trade for ${FORGE_TRADE_COST} Gold`,
            '22px Arial', silver);
    }

    choose(type) {
        if (this.phase !== 'plan') return;
        const placed = this.state.tools.find(tool => tool.type === type);
        if (placed) return this.place(placed.cell);
        if (this.state.tools.length === 2) return;
        this.selected = type;
        this.refresh();
    }

    place(i) {
        if (this.phase !== 'plan') return;
        const { tools } = this.state;
        const placed = tools.find(tool => tool.cell === i);
        if (placed) {
            this.state.tools = tools.filter(tool => tool !== placed);
            this.selected = placed.type;
        } else {
            const next = placeTool(this.state, this.selected, i);
            if (!next) return;
            this.state = next;
            this.selected = tools.length ? null : TOOLS.find(type => type !== this.selected);
        }
        this.refresh();
    }

    preview(i) {
        if (this.phase !== 'plan') return;
        const next = placeTool(this.state, this.selected, i);
        const { tools } = next || this.state;
        const waves = resolveForge(next || this.state)?.waves || tools.map(toolRange);
        this.ghost.setVisible(!!next);
        if (next) this.ghost.setTexture(toolArt(this.selected)).setPosition(x(i), y(i)).setDisplaySize(86, 86);
        this.tiles.forEach((tile, cell) => {
            const wave = waves.findIndex(cells => cells.includes(cell));
            const slot = tools.findIndex(tool => tool.cell === cell);
            const color = slot >= 0 ? accents[slot] : accents[wave];
            const fill = wave === 0 ? 0x5b4129 : wave === 1 ? 0x16524f : 0x172b3d;
            tile.setFillStyle(fill).setStrokeStyle(slot >= 0 ? 5 : color ? 3 : 1, color || 0x3e5a71);
        });
    }

    refresh() {
        const { tools } = this.state;
        const plan = resolveForge(this.state);
        const linked = plan?.waves.length === 2;
        this.preview();
        this.pieces.removeAll(true);
        tools.forEach(({ type, cell }, i) => {
            this.pieces.add([
                this.add.image(x(cell), y(cell), toolArt(type)).setDisplaySize(86, 86),
                this.add.circle(x(cell) - 41, y(cell) - 41, 16, accents[i]),
                caption(this, x(cell) - 41, y(cell) - 41, String(i + 1), 'bold 21px Arial', '#091321')
            ]);
        });
        this.cards.forEach(({ card, order }, i) => {
            const slot = tools.findIndex(tool => tool.type === TOOLS[i]);
            const selected = this.selected === TOOLS[i];
            const color = selected ? accents[tools.length] : accents[slot];
            card.setStrokeStyle(color ? 3 : 1, color || 0x51677b);
            card.setFillStyle(selected ? 0x35485a : 0x192b3a);
            order.setText(slot >= 0 ? String(slot + 1) : '').setColor(slot ? mint : gold);
        });
        this.status.setText(plan ? linked ? 'Chain ready' : 'Out of reach' : `${tools.length} / 2 tools placed`)
            .setColor(plan && !linked ? '#ffac85' : mint);
        this.note.setText(!plan ? 'The first tool fires once.\nThe second must be in its path.'
            : linked ? 'Both tools will fire.\nEach crystal counts once.'
                : 'Only the first tool will fire.\nTry a different order or tile.');
        this.prompt.setText(plan ? 'Click a placed tool to pick it up. Firing ends your attempt.'
            : `Place ${toolName(this.selected)} on an empty tile. You can move it before firing.`);
        this.buttons.removeAll(true);
        const reset = () => {
            this.state.tools = [];
            this.selected = TOOLS[0];
            this.refresh();
        };
        const reverse = () => {
            tools.reverse();
            this.refresh();
        };
        const fire = plan ? `Fire ${toolName(tools[0].type)}` : 'Fire';
        this.buttons.add([
            action(this, 375, 850, 354, 'Reset tools', tools.length ? reset : null),
            action(this, 1545, 776, 354, 'Reverse order', plan ? reverse : null),
            action(this, 1545, 850, 354, fire, plan ? () => this.fire() : null, !!plan)
        ]);
    }

    fire() {
        if (this.phase !== 'plan') return;
        const result = resolveForge(this.state);
        if (!result) return;
        this.phase = 'firing';
        this.result = result;
        this.buttons.removeAll(true);
        this.prompt.setText('');
        result.waves.forEach((cells, wave) => {
            this.time.delayedCall(400 * wave, () => {
                this.status.setText(toolName(this.state.tools[wave].type)).setColor(wave ? mint : gold);
                this.note.setText('');
                for (const i of cells) this.strike(i, wave);
            });
        });
        this.time.delayedCall(400 * result.waves.length + 100, () => this.showResult());
    }

    strike(i, wave) {
        const flash = this.add.rectangle(x(i), y(i), 120, 120, accents[wave], 0.9);
        this.tweens.add({ targets: flash, alpha: 0, duration: 370, onComplete: () => flash.destroy() });
        const gem = this.crystals.get(i);
        if (!gem) return;
        this.crystals.delete(i);
        this.tweens.add({ targets: gem, alpha: 0, scale: 1.5, duration: 210, onComplete: () => gem.destroy() });
        for (let k = 0; k < 8; k++) {
            const angle = k * Math.PI / 4;
            const shard = this.add.rectangle(x(i), y(i), 8, 15, k % 2 ? 0xffffff : 0x54f0ff).setRotation(angle);
            this.tweens.add({
                targets: shard, x: x(i) + Math.cos(angle) * 70, y: y(i) + Math.sin(angle) * 70,
                angle: 180, alpha: 0, duration: 390, ease: 'Quad.out', onComplete: () => shard.destroy()
            });
        }
    }

    showResult() {
        this.phase = 'done';
        const { hits, count } = this.result;
        this.rates[count - 1].setFillStyle(0x24524e).setStrokeStyle(2, 0x84e1ce);
        this.status.setText(count === 3 ? 'Perfect cut!' : 'Shot complete').setColor(mint);
        this.note.setText(`${hits.length} / ${this.state.crystals.length} crystals broken`);
        const coins = rewardService.forgeGold(count);
        const net = rewardService.forgeTradeGold(count);
        if (this.offer && net !== null) {
            this.tradeHint.setText(`Trade costs ${FORGE_TRADE_COST} Gold from this reward`).setColor(mint);
            this.prompt.setText('Take all the Gold or change which gems appear more often for the rest of this run.');
            this.buttons.add(action(this, 1545, 776, 354, `Trade + ${net} Gold`, () => this.finish(true)));
        } else {
            if (this.offer) this.tradeHint.setText('Trade locked · too few crystals').setColor(silver);
            this.prompt.setText(coins ? 'Collect your Gold and return to the map.'
                : 'Choose which gem type to enchant in your Gem Bag.');
        }
        const label = coins ? `Take ${coins} Gold` : count === 1 ? 'Enchant 1 gem' : `Enchant ${count} gems`;
        this.buttons.add(action(this, 1545, 850, 354, label + '  ›', () => this.finish(), true));
    }

    finish(acceptTrade = false) {
        if (this.phase !== 'done') return;
        const { count } = this.result;
        const coins = acceptTrade ? rewardService.forgeTradeGold(count) : rewardService.forgeGold(count);
        if (acceptTrade) {
            if (!this.offer || coins === null) return;
            const { add, remove } = this.offer;
            if (!tradeGem(runManager.gemBag, [add], add, remove, runManager.enchanted)) return;
        }
        this.phase = 'leaving';
        if (coins) {
            runManager.addGold(coins);
            runManager.completeLevel();
            this.scene.start('MapScene');
            return;
        }
        this.scene.start('RewardScene', { forgeCount: this.result.count });
    }
}
