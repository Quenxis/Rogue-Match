import { primaryPress } from './PointerInput.js';
import { runManager } from '../core/RunManager.js';
import { bagTypes, BAG_MIN, BAG_MAX, BAG_SIZE, canTrade, tradeGem } from '../logic/GemBag.js';
import { gemNames } from '../logic/BuildGuide.js';
import { action, caption } from './RouteUI.js';

const cream = '#fff1d2';
const mint = '#93f2cf';
const muted = '#abc1d3';
const amber = '#ffd083';

// Keep both rows visible. Only a click in the lower row commits the exchange.
export function gemBagView(scene, bag, offers, onFinish, cancelLabel = 'Keep my bag') {
    const enchanted = runManager.enchanted;
    const hasEnchanted = bagTypes.some(type => enchanted[type] > 0);
    const root = scene.add.container(0, 0);
    const label = (x, y, value, font, color) => {
        const text = caption(scene, x, y, value, font, color);
        root.add(text);
        return text;
    };
    const icon = (x, y, type, size) => {
        const image = scene.add.image(x, y, type);
        root.add(image.setScale(size / Math.max(image.width, image.height)));
    };
    const frame = (x, y, width, height) => {
        const box = scene.add.rectangle(x, y, width, height, 0x0d1b27, 0.97);
        root.add(box.setStrokeStyle(2, 0x8c795c));
        return box;
    };
    let selected;
    let done = false;
    const draw = () => {
        root.removeAll(true);
        label(960, 340, '1   ·   Choose a gem to draw more often', 'bold 31px Georgia', mint);
        offers.forEach((type, i) => {
            const x = 960 + (i - 1) * 396;
            const active = selected === type;
            const box = frame(x, 450, 374, 148);
            const paint = hover => {
                box.setFillStyle(active ? 0x413526 : hover ? 0x243b52 : 0x0d1b27);
                box.setStrokeStyle(active ? 3 : 2, active ? 0xffdb95 : hover ? 0xf6d395 : 0x8c795c);
            };
            paint(false);
            box.setInteractive({ useHandCursor: true })
                .on('pointerover', () => paint(true))
                .on('pointerout', () => paint(false))
                .on('pointerdown', pointer => {
                    if (!primaryPress(pointer)) return;
                    if (done || active) return;
                    selected = type;
                    draw();
                });
            icon(x - 110, 450, type, 88);
            label(x + 49, 427, gemNames[type], 'bold 32px Georgia', cream);
            label(x + 49, 475, `${bag[type]}  →  ${bag[type] + 1}`, 'bold 29px Arial', mint);
        });

        const title = selected ? '2   ·   Give up one ordinary gem' : `Your bag   ·   ${BAG_SIZE} gems`;
        label(960, 578, title, 'bold 30px Georgia', selected ? amber : cream);
        const help = selected ? 'Click a gem below to finish the trade. You can still change your first choice.'
            : 'Your bag shapes the opening board and every refill for the rest of this run.';
        const hint = label(960, 833, help, '24px Arial', muted);
        bagTypes.forEach((type, i) => {
            const x = 960 + (i - 2.5) * 210;
            const active = type === selected;
            const eligible = canTrade(bag, selected, type, enchanted);
            const box = frame(x, 707, 192, hasEnchanted ? 202 : 182);
            if (active) box.setStrokeStyle(2, 0xffdb95).setFillStyle(0x413526);
            const offset = hasEnchanted ? 16 : 0;
            icon(x, 664 - offset, type, 67);
            label(x, 726 - offset, gemNames[type], 'bold 24px Georgia', cream);
            const count = bag[type];
            const change = active ? `${count} → ${count + 1}` : eligible ? `${count} → ${count - 1}` : count;
            const value = selected && count === BAG_MIN && !active ? `${count} · Min` : change;
            label(x, 764 - offset, value, 'bold 24px Arial', active ? mint : eligible ? amber : muted);
            if (hasEnchanted) {
                const special = enchanted[type];
                const note = special === count ? 'All enchanted' : `${special} enchanted`;
                label(x, 782, note, '20px Arial', special ? mint : muted);
            }
            if (!eligible) return;
            box.setInteractive({ useHandCursor: true })
                .on('pointerover', () => {
                    box.setStrokeStyle(2, 0xf6c682).setFillStyle(0x403229);
                    const trade = `Trade 1 ordinary ${gemNames[type]} for 1 ordinary ${gemNames[selected]}`;
                    hint.setText(trade).setColor(amber);
                })
                .on('pointerout', () => {
                    box.setStrokeStyle(2, 0x8c795c).setFillStyle(0x0d1b27);
                    hint.setText(help).setColor(muted);
                })
                .on('pointerdown', pointer => {
                    if (!primaryPress(pointer)) return;
                    if (done || !tradeGem(bag, offers, selected, type, enchanted)) return;
                    done = true;
                    const message = `+1 ${gemNames[selected]}   ·   −1 ${gemNames[type]}`;
                    root.removeAll(true);
                    label(960, 540, 'Gem Bag updated', 'bold 48px Georgia', cream);
                    label(960, 620, message, 'bold 34px Arial', mint);
                    onFinish(message);
                });
        });
        const rules = `Keep ${BAG_MIN}–${BAG_MAX} of each type. Total stays at ${BAG_SIZE}.`;
        label(960, 876, hasEnchanted ? `${rules} Enchanted gems stay in your bag.` : rules, '21px Arial', muted);
        root.add(action(scene, 960, 940, 320, cancelLabel, () => {
            if (done) return;
            done = true;
            onFinish(null);
        }));
    };
    draw();
    return root;
}
