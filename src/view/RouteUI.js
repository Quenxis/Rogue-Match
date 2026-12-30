import { primaryAction } from './PointerInput.js';
import { GaolView } from './GaolView.js';
import { GroveView } from './GroveView.js';
import { runManager } from '../core/RunManager.js';
import { gemNames } from '../logic/BuildGuide.js';

export function effectText(description) {
    return description.replace(/\[icon:icon_(\w+)\]/g, (_, key) => gemNames[key.toUpperCase()])
        .replace(/\s+/g, ' ');
}

export function backdrop(scene, dim = 0.66, act = runManager.currentAct) {
    const { width, height } = scene.scale;
    const forest = act?.background === 'bg_grove';
    const stage = forest ? new GroveView(scene, 'bg_grove') : new GaolView(scene, 'bg_gaol');
    scene.add.rectangle(width / 2, height / 2, width, height, 0x050c18, dim).setDepth(-7);
    const tick = (_, delta) => stage.update(delta * 0.68);
    scene.events.on('update', tick);
    scene.events.once('shutdown', () => scene.events.off('update', tick));
}

export function caption(scene, x, y, value, font, color, width, align = 'center') {
    font = font.replace('Georgia', 'Constantia').replace('Arial', 'Calibri');
    const style = { font, color, align, lineSpacing: 4 };
    if (width) style.wordWrap = { width };
    return scene.add.text(x, y, value, style).setOrigin(align === 'center' ? 0.5 : 0, 0.5).setResolution(2);
}

// The art has cut corners, but the control keeps a rectangular pointer target.
export function panel(scene, x, y, width, height, edge = 0x99805b, fill = 0x0d1b27) {
    const g = scene.add.graphics().setPosition(x, y);
    const outline = inset => {
        const w = width / 2 - inset;
        const h = height / 2 - inset;
        const cut = Math.min(16, h / 3);
        return [
            { x: -w + cut, y: -h }, { x: w - cut, y: -h }, { x: w, y: -h + cut }, { x: w, y: h - cut },
            { x: w - cut, y: h }, { x: -w + cut, y: h }, { x: -w, y: h - cut }, { x: -w, y: -h + cut }
        ];
    };
    g.fillStyle(fill, 0.98).fillPoints(outline(0), true);
    g.lineStyle(2, edge).strokePoints(outline(0), true);
    g.lineStyle(1, edge, 0.32).strokePoints(outline(6), true);
    return g;
}

export function crest(scene, x, y, width = 300) {
    const g = scene.add.graphics().setPosition(x, y);
    for (const sign of [-1, 1]) {
        g.lineStyle(1.5, 0xd1ae73, 0.7).lineBetween(sign * 33, 0, sign * width / 2, 0);
        g.fillStyle(0xd7ac69).fillPoints([
            { x: 12 * sign, y: 0 }, { x: 18 * sign, y: -8 },
            { x: 24 * sign, y: 0 }, { x: 18 * sign, y: 8 }
        ], true);
    }
    const gem = [{ x: 0, y: -13 }, { x: 8, y: 0 }, { x: 0, y: 13 }, { x: -8, y: 0 }];
    g.lineStyle(2, 0xe7be82).strokePoints(gem, true);
    g.fillStyle(0xffdf98).fillTriangle(-3, 0, 3, 0, 0, 7).fillTriangle(-3, 0, 3, 0, 0, -7);
    return g;
}

export function action(scene, x, y, width, label, onClick, active = false) {
    const base = !onClick ? 0x16212d : active ? 0x392920 : 0x122330;
    const bg = scene.add.rectangle(0, 0, width, 54, base, active ? 0 : 1);
    if (!active) bg.setStrokeStyle(1, onClick ? 0x766c56 : 0x314252);
    if (onClick) {
        bg.setInteractive({ useHandCursor: true })
            .on('pointerover', () => bg.setFillStyle(active ? 0x68472a : 0x253d48, active ? 0.54 : 1))
            .on('pointerout', () => bg.setFillStyle(base, active ? 0 : 1))
            .on('pointerdown', primaryAction(onClick));
    }
    const text = caption(scene, 0, 0, label, 'bold 24px Constantia', onClick ? '#ffe4ab' : '#90a0ad');
    if (text.width > width - 18) text.setScale((width - 18) / text.width);
    const layers = active ? [panel(scene, 0, 0, width, 54, 0xc49962, base), bg, text] : [bg, text];
    return scene.add.container(x, y, layers);
}

export function confirmPanel(scene, title, detail, warning, label, onCancel, onConfirm) {
    return scene.add.container(0, 0, [
        scene.add.rectangle(960, 540, 1920, 1080, 0x030916, 0.77).setInteractive(),
        panel(scene, 960, 540, 810, 410),
        caption(scene, 960, 416, title, 'bold 45px Constantia', '#ffe4aa'),
        caption(scene, 960, 504, detail, '26px Calibri', '#dddeda'),
        caption(scene, 960, 560, warning, '26px Calibri', '#ffa798'),
        action(scene, 776, 656, 285, 'Cancel', onCancel),
        action(scene, 1144, 656, 285, label, onConfirm, true)
    ]).setDepth(3500);
}
