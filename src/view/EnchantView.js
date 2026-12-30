import { primaryAction } from './PointerInput.js';
import { gemNames } from '../logic/BuildGuide.js';
import { SPECIALS, enchantOffers, enchant } from '../logic/SpecialGems.js';
import { action, caption } from './RouteUI.js';

const cream = '#fff1d2';
const gold = '#ffdb95';
const mint = '#93f2cf';
const muted = '#bdd0e1';
const pageSize = 3;

function icon(scene, x, y, key, size) {
    const image = scene.add.image(x, y, key);
    return image.setScale(size / Math.max(image.width, image.height));
}

function summary(type, special, total) {
    return `${gemNames[type]}   ·   ${special} of ${total} enchanted`;
}

function offerCard(scene, x, run, type, count, choose) {
    const { name, description, color } = SPECIALS[type];
    const total = run.gemBag[type];
    const current = run.enchanted[type];
    const gain = Math.min(count, total - current);
    const card = scene.add.container(x, 0);
    const frame = scene.add.rectangle(0, 611, 456, 550, 0x0d1b27, 0.98).setStrokeStyle(2, 0x8c795c);
    const button = scene.add.rectangle(0, 837, 380, 58, 0x413526).setStrokeStyle(1, 0xe9bd7e);
    const effect = caption(scene, 0, 660, description, '24px Arial', muted, 404);
    if (effect.height > 100) effect.setScale(100 / effect.height);
    card.add([
        frame,
        scene.add.rectangle(0, 338, 454, 4, color),
        scene.add.circle(76, 459, 90, color, 0.08).setStrokeStyle(2, color, 0.5),
        scene.add.circle(76, 459, 81, color, 0.09),
        icon(scene, -127, 459, type, 82),
        caption(scene, -42, 459, '→', 'bold 42px Arial', gold),
        icon(scene, 76, 459, 'enchanted_' + type, 135),
        caption(scene, 0, 584, name, 'bold 35px Georgia', cream),
        effect,
        caption(scene, 0, 771, summary(type, current + gain, total), 'bold 24px Arial', mint),
        button,
        caption(scene, 0, 837, gain === 1 ? 'Enchant 1 copy' : `Enchant ${gain} copies`, 'bold 24px Arial', cream)
    ]);

    // One segment per copy. The brighter segments are the copies this pick adds.
    const step = 360 / total;
    for (let i = 0; i < total; i++) {
        const tint = i < current ? 0x56a794 : i < current + gain ? 0x99ffdf : 0x344c61;
        card.add(scene.add.rectangle((i - (total - 1) / 2) * step, 729, step - 6, 11, tint));
    }

    frame.setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
            frame.setFillStyle(0x1a3246).setStrokeStyle(3, color);
            button.setFillStyle(0x30675f);
        })
        .on('pointerout', () => {
            frame.setFillStyle(0x0d1b27, 0.98).setStrokeStyle(2, 0x8c795c);
            button.setFillStyle(0x413526);
        })
        .on('pointerdown', primaryAction(() => choose(type)));
    return card;
}

export function enchantView(scene, run, count, debug, onFinish) {
    const offers = enchantOffers(run, count, debug);
    const root = scene.add.container(0, 0);
    let done = false;
    function choose(type) {
        if (done) return;
        done = true;
        root.removeAll(true);
        const changed = type ? enchant(run, type, count) : 0;
        if (changed) {
            root.add([
                icon(scene, 960, 450, 'enchanted_' + type, 186),
                caption(scene, 960, 600, SPECIALS[type].name, 'bold 48px Georgia', cream),
                caption(scene, 960, 669, summary(type, run.enchanted[type], run.gemBag[type]), 'bold 32px Arial', mint)
            ]);
        }
        onFinish(changed);
    }

    function draw(start) {
        if (done) return;
        root.removeAll(true);
        if (!offers.length) {
            root.add(caption(scene, 960, 483, 'Every gem is enchanted', 'bold 50px Georgia', cream));
            root.add(action(scene, 960, 609, 330, 'Return to map', () => choose()));
            return;
        }
        root.add(caption(scene, 960, 209, 'Enchant your gems', 'bold 58px Georgia', cream));
        const hint = 'Choose one type for this run. Enchanted gems match as usual and trigger when cleared.';
        root.add(caption(scene, 960, 278, hint, '26px Arial', muted));
        const page = offers.slice(start, start + pageSize);
        page.forEach((type, i) => {
            const x = 960 + (i - (page.length - 1) / 2) * 494;
            root.add(offerCard(scene, x, run, type, count, choose));
        });
        if (offers.length > pageSize) {
            const next = start + pageSize < offers.length ? start + pageSize : 0;
            root.add(action(scene, 775, 955, 332, next ? 'More gems  ›' : '‹  Previous gems', () => draw(next)));
        }
        if (debug) {
            const x = offers.length > pageSize ? 1145 : 960;
            root.add(action(scene, x, 955, 332, 'Return without changes', () => choose()));
        }
    }
    draw(0);
    return root;
}
