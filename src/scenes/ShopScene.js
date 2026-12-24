import { TopBar } from '../view/TopBar.js';
import { runManager } from '../core/RunManager.js';
import { RELICS } from '../data/relics.js';
import { POTION_DATA } from '../core/Constants.js';
import { Merchant, RELIC_PRICE, RESTOCK_PRICE, salePrice } from '../logic/RouteOffers.js';
import { getRewardNote } from '../logic/BuildGuide.js';
import { action, backdrop, caption, effectText } from '../view/RouteUI.js';

export class ShopScene extends Phaser.Scene {
    constructor() {
        super('ShopScene');
    }

    create() {
        backdrop(this);
        this.topBar = new TopBar(this);
        this.merchant = new Merchant(runManager, runManager.currentNode?.stock);
        this.items = this.add.container(0, 0);
        this.pendingSale = null;

        caption(this, 960, 125, 'The Merchant', 'bold 55px Georgia', '#ffedca');
        action(this, 269, 126, 256, '📖   Your build', () => this.topBar.toggleMasteryDeck());
        action(this, 1650, 126, 256, 'Leave shop  ›', () => {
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
            caption(this, 158, 232, 'RELICS', 'bold 22px Arial', '#edcc88', undefined, 'left'),
            caption(this, 1030, 232, 'One restock per visit', '21px Arial', '#adbfcd'),
            action(this, 1510, 232, 500, label, canRestock ? () => {
                if (this.merchant.restock()) this.afterTrade();
            } : null),
            caption(this, 158, 667, 'POTIONS', 'bold 22px Arial', '#edcc88', undefined, 'left'),
            caption(this, 1630, 667, `Belt   ·   ${potions.length} / 3`, '22px Arial', '#b8d5d9')
        ]);
        if (!relics.length) {
            this.items.add(caption(this, 960, 459, 'All available relics collected.', '28px Georgia', '#cee0ea'));
        }
        this.generateShopItems();
        this.items.add(caption(this, 960, 891, 'Sell a potion for half its price', 'bold 23px Arial', '#e4ceaa'));
        if (!potions.length) {
            this.items.add(caption(this, 960, 961, 'Your belt is empty', '22px Arial', '#a8bbca'));
        }
        potions.forEach((potion, i) => {
            const x = 960 + (i - (potions.length - 1) / 2) * 465;
            const selected = this.pendingSale === i;
            const text = `${selected ? 'Confirm' : 'Sell'} ${potion.name}   ·   +${salePrice(potion)} Gold`;
            this.items.add(action(this, x, 963, 445, text, () => {
                if (selected) {
                    if (this.merchant.sell(i)) this.afterTrade();
                } else {
                    this.pendingSale = i;
                    this.refresh();
                }
            }, selected));
        });
    }

    afterTrade() {
        this.pendingSale = null;
        this.refresh();
    }

    generateShopItems() {
        this.merchant ??= new Merchant(runManager);
        const center = this.scale.width / 2;
        const relics = this.merchant.relics;
        relics.forEach((id, i) => {
            const { name, icon, description, major } = RELICS[id];
            const x = center + (i - (relics.length - 1) / 2) * 544;
            this.createShopCard(x, 455, {
                id, name: major ? 'Major · ' + name : name, icon, effect: description, type: 'RELIC', cost: RELIC_PRICE
            });
        });
        Object.values(POTION_DATA).forEach((item, i, potions) => {
            this.createShopCard(center + (i - (potions.length - 1) / 2) * 544, 774, item);
        });
    }

    createShopCard(x, y, item) {
        const isRelic = item.type === 'RELIC';
        const sold = this.merchant.sold.has(item.id);
        const full = !isRelic && runManager.player.potions.length >= 3;
        const canBuy = !sold && !full && runManager.player.gold >= item.cost;
        const price = `${item.cost} Gold`;
        const label = sold ? 'Sold' : full ? 'Belt full' : canBuy ? 'Buy   ·   ' + price : 'Need ' + price;
        const height = isRelic ? 338 : 156;
        const top = -height / 2;
        const bg = this.add.rectangle(0, 0, 516, height, 0x0d1b2b, 0.97)
            .setStrokeStyle(2, isRelic ? 0xb5945c : 0x547888);
        const content = [
            bg,
            caption(this, -207, top + 44, item.icon, '45px "Segoe UI Emoji"', '#ffffff'),
            caption(this, -160, top + 33, item.name, 'bold 27px Georgia', '#fff1d7', 397, 'left'),
            caption(this, isRelic ? 0 : -160, top + (isRelic ? 112 : 66), effectText(item.effect),
                isRelic ? '22px Arial' : '20px Arial', '#d2deea', isRelic ? 462 : 402, isRelic ? 'center' : 'left')
        ];
        if (isRelic && !sold) {
            const note = getRewardNote(item);
            content.push(caption(this, 0, 11, note.label, 'bold 19px Arial', '#81d5c1'));
            content.push(caption(this, 0, 55, note.text, '20px Arial', '#bdd4da', 462));
        }
        const buy = action(this, 0, -top - 40, 464, label, canBuy ? () => {
            if (this.merchant.buy(item)) this.afterTrade();
        } : null, canBuy);
        const card = this.add.container(x, y, [...content, buy]);
        if (sold) card.setAlpha(0.52);
        this.items.add(card);
    }
}
