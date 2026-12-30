import { primaryPress } from '../view/PointerInput.js';
import { relicArt } from '../view/RelicArt.js';
import { atlas } from '../view/HudArt.js';
import { TopBar } from '../view/TopBar.js';
import { runManager } from '../core/RunManager.js';
import { RELICS } from '../data/relics.js';
import { POTION_DATA } from '../core/Constants.js';
import { Merchant, RELIC_PRICE, RESTOCK_PRICE, salePrice } from '../logic/RouteOffers.js';
import { getRewardNote } from '../logic/BuildGuide.js';
import { action, backdrop, caption, crest, effectText, panel } from '../view/RouteUI.js';

export class ShopScene extends Phaser.Scene {
    constructor() {
        super('ShopScene');
    }

    create() {
        backdrop(this, 0.53);
        this.topBar = new TopBar(this);
        this.merchant = new Merchant(runManager, runManager.currentNode?.stock);
        this.pendingSale = null;

        this.selectedId = null;
        caption(this, 960, 102, 'S H O P', 'bold 22px Calibri', '#e9bd7e');
        caption(this, 960, 164, 'The Merchant', 'bold 56px Constantia', '#ffedca');
        crest(this, 960, 218);
        panel(this, 576, 567, 664, 628);
        this.items = this.add.container(0, 0);
        action(this, 1345, 958, 250, 'Your build', () => this.topBar.toggleMasteryDeck());
        action(this, 1622, 958, 250, 'Leave shop  ›', () => {
            runManager.completeLevel();
            this.scene.start('MapScene');
        });
        this.refresh();
    }

    refresh() {
        this.items.removeAll(true);
        this.topBar.render();
        const { replacements, relics } = this.merchant;
        const { gold, potions } = runManager.player;
        const canRestock = replacements > 0 && gold >= RESTOCK_PRICE;
        const label = replacements
            ? `Replace ${replacements} unsold   ·   ${RESTOCK_PRICE} Gold` : 'No more stock';
        this.items.add([
            caption(this, 336, 300, 'RELICS', 'bold 22px Calibri', '#edcc88'),
            this.add.image(829, 300, 'COIN').setDisplaySize(39, 39),
            action(this, 576, 565, 557, label, canRestock ? () => {
                if (this.merchant.restock()) this.afterTrade();
            } : null),
            caption(this, 352, 635, 'POTIONS', 'bold 22px Calibri', '#edcc88'),
            caption(this, 784, 635, `Belt   ·   ${potions.length} / 3`, '22px Calibri', '#b8d5d9')
        ]);
        if (!relics.length) {
            this.items.add(caption(this, 576, 423, 'All available relics collected.', '27px Calibri', '#cee0ea'));
        }
        this.generateShopItems();
        const item = this.stock.find(i => i.id === this.selectedId)
            ?? this.stock.find(i => !this.merchant.sold.has(i.id)) ?? this.stock[0];
        this.selectedId = item.id;
        this.stock.forEach(({ id }, index) => {
            if (id === item.id) this.rows[index].setFillStyle(0x413526).setStrokeStyle(1, 0xb79761);
        });
        this.showItem(item);
        potions.forEach((potion, i) => {
            const x = 225 + i * 384;
            const selected = this.pendingSale === i;
            const text = `${selected ? 'Confirm' : 'Sell'} ${potion.name}   ·   +${salePrice(potion)} Gold`;
            this.items.add(action(this, x, 958, 370, text, () => {
                if (selected) {
                    if (this.merchant.sell(i)) this.afterTrade();
                } else {
                    this.pendingSale = i;
                    this.refresh();
                }
            }, selected));
        });
        if (!potions.length) this.items.add(caption(this, 573, 958, 'Your belt is empty', '23px Calibri', '#d2dedc'));
    }

    afterTrade() {
        this.pendingSale = null;
        this.refresh();
    }

    generateShopItems() {
        this.merchant ??= new Merchant(runManager);
        this.stock = [];
        this.rows = [];
        this.merchant.relics.forEach((id, i) => {
            const { name, description, major } = RELICS[id];
            this.createShopCard(576, 354 + i * 67, {
                id, name: major ? 'Major · ' + name : name, effect: description, type: 'RELIC', cost: RELIC_PRICE
            });
        });
        Object.values(POTION_DATA).forEach((item, i) => this.createShopCard(576, 692 + i * 67, item));
    }

    icon(item, x, y, size) {
        if (item.type === 'RELIC') return relicArt(this, item.id, x, y, size);
        return this.add.image(x, y, atlas, item.id).setDisplaySize(size, size);
    }

    createShopCard(x, y, item) {
        const sold = this.merchant.sold.has(item.id);
        const row = this.add.rectangle(x, y, 580, 60, 0x142534).setInteractive({ useHandCursor: true });
        this.stock.push(item);
        this.rows.push(row);
        const name = caption(this, x - 219, y, item.name, 'bold 25px Constantia', sold ? '#91a4ac' : '#f6e8ca');
        name.setOrigin(0, 0.5).setScale(Math.min(1, 395 / name.width));
        const price = caption(this, x + 267, y, sold ? 'Sold' : String(item.cost), 'bold 25px Calibri', '#edcc88');
        this.items.add([row, this.icon(item, x - 254, y, 48), name, price.setOrigin(1, 0.5)]);
        row.on('pointerover', () => row.setStrokeStyle(1, 0xd7b576));
        row.on('pointerout', () => row.setStrokeStyle(item.id === this.selectedId ? 1 : 0, 0xb79761));
        row.on('pointerdown', pointer => {
            if (!primaryPress(pointer)) return;
            this.selectedId = item.id;
            this.pendingSale = null;
            this.refresh();
        });
    }

    showItem(item) {
        const x = 1376;
        const sold = this.merchant.sold.has(item.id);
        const full = item.type === 'POTION' && runManager.player.potions.length >= 3;
        const canBuy = !sold && !full && runManager.player.gold >= item.cost;
        const label = sold ? 'Sold' : full ? 'Belt full' : (canBuy ? 'Buy' : 'Need') + '        ' + item.cost;
        const name = caption(this, x, 469, item.name, 'bold 44px Constantia', '#fff1d7');
        name.setScale(Math.min(1, 705 / name.width));
        const buy = action(this, x, 801, 302, label, canBuy ? () => {
            if (this.merchant.buy(item)) this.afterTrade();
        } : null, canBuy);
        if (!sold && !full) buy.add(this.add.image(5, 0, 'COIN').setDisplaySize(40, 40));
        this.items.add([
            this.add.rectangle(x, 342, 111, 111, 0x0b1624, 0.93).setAngle(45).setStrokeStyle(2, 0xb69863),
            this.icon(item, x, 342, 104), name,
            caption(this, x, 554, effectText(item.effect), '27px Calibri', '#ecf1ee', 700),
            buy
        ]);
        if (item.type === 'RELIC' && !sold) {
            const note = getRewardNote(item);
            this.items.add([
                caption(this, x, 651, note.label, 'bold 23px Calibri', '#9de3d5'),
                caption(this, x, 709, note.text, '23px Calibri', '#dddeda', 717)
            ]);
        }
    }
}
