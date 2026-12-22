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
    const style = { font, color, align, lineSpacing: 4 };
    if (width) style.wordWrap = { width };
    return scene.add.text(x, y, value, style).setOrigin(align === 'center' ? 0.5 : 0, 0.5).setResolution(2);
}

export function action(scene, x, y, width, label, onClick, active = false) {
    const base = !onClick ? 0x16212d : active ? 0x24524e : 0x182c3a;
    const bg = scene.add.rectangle(0, 0, width, 54, base).setStrokeStyle(1, active ? 0x84e1ce : 0x547080);
    if (onClick) {
        bg.setInteractive({ useHandCursor: true })
            .on('pointerover', () => bg.setFillStyle(0x35586b))
            .on('pointerout', () => bg.setFillStyle(base))
            .on('pointerdown', onClick);
    }
    const text = caption(scene, 0, 0, label, 'bold 22px Arial', onClick ? '#ffe4ab' : '#90a0ad');
    if (text.width > width - 18) text.setScale((width - 18) / text.width);
    return scene.add.container(x, y, [bg, text]);
}
