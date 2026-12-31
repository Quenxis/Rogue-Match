import { SPECIALS } from '../logic/SpecialGems.js';
import { SHAPES } from '../logic/ShapeGems.js';
import { animateShape, drawBeam, shapeTexture } from './ShapeGemArt.js';
import { playBlastWave } from './BlastArt.js';

// The board, previews, guide and Gemsmith share one texture for each base gem and effect.
export function createSpecialTextures(scene) {
    for (const [type, spec] of Object.entries(SPECIALS)) {
        const image = scene.textures.get(type).getSourceImage();
        const tint = '#' + spec.color.toString(16).padStart(6, '0');
        const variants = [
            ['enchanted_' + type, tint, sigils[type]],
            ['infected_' + type, '#c1f535', 'M0 -18 Q-24 13 0 14 Q24 13 0 -18']
        ];
        for (const shape of Object.keys(SHAPES)) {
            const key = shapeTexture(type, shape);
            if (scene.textures.exists(key)) continue;
            const texture = scene.textures.createCanvas(key, 144, 144);
            const ctx = texture.getContext();
            const halo = ctx.createRadialGradient(72, 72, 10, 72, 72, 72);
            halo.addColorStop(0, tint + 'af');
            halo.addColorStop(1, tint + '00');
            ctx.fillStyle = halo;
            ctx.fillRect(0, 0, 144, 144);
            // Shift just the illustration to clear the badge without moving the hit area.
            ctx.drawImage(image, -6, -6, 136, 136);
            drawBadge(ctx, shape);
            texture.refresh();
        }
        for (const [key, color, path] of variants) {
            if (scene.textures.exists(key)) continue;
            const texture = scene.textures.createCanvas(key, 144, 144);
            const ctx = texture.getContext();
            const glow = ctx.createRadialGradient(72, 72, 6, 72, 72, 71);
            glow.addColorStop(0, color + 'c0');
            glow.addColorStop(0.62, color + '64');
            glow.addColorStop(1, color + '00');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, 144, 144);
            ctx.shadowColor = color;
            ctx.shadowBlur = 10;
            ctx.drawImage(image, 0, 0, 144, 144);
            ctx.fillStyle = color;
            for (const [x, y, d] of [[24, 49, 9], [42, 18, 5], [119, 72, 6]]) {
                ctx.fill(new Path2D(`M${x} ${y - d}l2 ${d - 2} 5 2 -5 2 -2 ${d - 2} -2 ${2 - d} -5 -2 5 -2Z`));
            }
            ctx.translate(111, 109);
            const rim = new Path2D('M0 -30 L30 0 0 30 -30 0 Z');
            ctx.fillStyle = '#100f20';
            ctx.fill(rim);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = color;
            ctx.lineWidth = 4;
            ctx.stroke(rim);
            ctx.fillStyle = color;
            ctx.fill(new Path2D(path));
            texture.refresh();
        }
    }
}

function drawBadge(ctx, shape) {
    // Keep the glyph inside the rings used by enemy techniques and Golden Gem.
    ctx.translate(98, 98);
    ctx.lineJoin = 'round';
    const rim = new Path2D('M0 -34 L34 0 0 34 -34 0Z');
    const brass = ctx.createLinearGradient(-20, -23, 12, 31);
    brass.addColorStop(0, '#fff0af');
    brass.addColorStop(0.5, '#ff9d59');
    brass.addColorStop(1, '#d45228');
    ctx.strokeStyle = '#1c1018';
    ctx.lineWidth = 5;
    ctx.stroke(rim);
    ctx.fillStyle = brass;
    ctx.fill(rim);
    ctx.fillStyle = '#290f1b';
    ctx.fill(new Path2D('M0 -28 L28 0 0 28 -28 0Z'));
    ctx.fillStyle = '#fff2bb';
    if (shape === 'column') ctx.rotate(Math.PI / 2);
    ctx.scale(1.2, 1.2);
    const path = shape === 'bomb' ? bombSigil : shape === 'nova' ? novaSigil : sigils.SWORD;
    ctx.fill(new Path2D(path));
}

// A round shell with a bent fuse stays distinct from the four-point Nova at board scale.
const bombSigil = 'M-2 -9 A12 12 0 1 1 -2 15 A12 12 0 1 1 -2 -9Z '
    + 'M-7 -7 V-12 H-4 Q-3 -19 5 -17 L10 -15 8 -11 Q1 -15 0 -12 H3 V-7Z';
const novaSigil = 'M0 -21 Q3 -4 20 0 Q3 4 0 21 Q-3 4 -20 0 Q-3 -4 0 -21Z';

const sigils = {
    SWORD: 'M-19 0 L-7 -9 -7 -4 7 -4 7 -9 19 0 7 9 7 4 -7 4 -7 9Z',
    MANA: 'M6 -20 L-12 3 -2 3 -7 20 12 -4 2 -4Z',
    SHIELD: 'M-13 -10 H-5 V2 A5 5 0 0 0 5 2 V-10 H13 V2 A13 13 0 0 1 -13 2Z',
    COIN: 'M-15 -6 L-6 -1 0 -13 6 -1 15 -6 10 9 -10 9Z',
    POTION: 'M-6 -15 H6 V-10 H4 V-5 Q22 14 0 15 Q-22 14 -4 -5 V-10 H-6Z',
    BOW: 'M0 -19 L4 -6 15 -13 8 -2 20 2 6 5 11 15 0 8 -12 15 -6 4 -19 0 -7 -4 -13 -14 -3 -7Z'
};

export function gemTexture(item) {
    if (item.isTrash || item.type === 'TRASH') return 'trash';
    if (typeof item.special === 'string') return shapeTexture(item.type, item.special);
    if (item.special) return 'enchanted_' + item.type;
    if (item.infected) return 'infected_' + item.type;
    return item.type;
}

export function animateSpecials(view, triggers, combo, cleared, lateArrival, unlockTimes) {
    const { scene, tileSize } = view;
    const parts = [];
    // Keep Nova's existing overlap priority. The wave resolves shared beam/bomb cells by arrival time.
    if (combo) {
        const drawn = new Set();
        const hasNova = combo.pair.some(gem => gem.shape === 'nova');
        const doubleNova = combo.pair.every(gem => gem.shape === 'nova');
        const beam = part => part.shape === 'row' || part.shape === 'column';
        const ordered = [...combo.parts].sort((a, b) => Number(beam(b)) - Number(beam(a)));
        for (const part of ordered) {
            if (!hasNova) {
                parts.push({ ...part, index: 0 });
                continue;
            }
            const targets = part.targets.filter(({ r, c }) => {
                const key = r * view.cols + c;
                if (drawn.has(key)) return false;
                drawn.add(key);
                return true;
            });
            animateShape(view, { ...part, targets }, 0, parts, doubleNova);
        }
    }
    triggers.forEach((trigger, index) => {
        if (combo?.pair.includes(trigger)) return;
        if (trigger.shape) return animateShape(view, trigger, index, parts);
        const { type, r, c, axis } = trigger;
        const x = view.getX(c);
        const y = view.getY(r);
        const tone = SPECIALS[type].color;
        const row = axis ? axis === 'row' : type === 'SWORD';
        const column = axis ? axis === 'column' : type === 'MANA';
        const radius = type === 'BOW' ? 1.58 : 0.9;
        const fx = scene.add.graphics().setPosition(x, y).setDepth(9);
        if (row || column) {
            drawBeam(view, fx, row, tone);
        } else {
            fx.fillStyle(tone, 0.23).fillCircle(0, 0, tileSize * radius);
            fx.lineStyle(5, tone, 0.88).strokeCircle(0, 0, tileSize * radius);
        }
        for (let i = 0; i < 12; i++) {
            const angle = i * Math.PI / 6;
            const dx = Math.cos(angle) * tileSize;
            const dy = Math.sin(angle) * tileSize;
            fx.lineStyle(4, i % 2 ? tone : 0xfff6cf).lineBetween(dx * 0.3, dy * 0.3, dx * 0.75, dy * 0.75);
        }
        fx.setScale(0.2).setAlpha(0);
        scene.tweens.add({
            targets: fx, scale: 1, alpha: 1, delay: Math.min(140, index * 45), duration: 110, ease: 'Quad.out',
            onComplete: () => scene.tweens.add({ targets: fx, alpha: 0, duration: 200, onComplete: () => fx.destroy() })
        });
    });
    if (parts.length && !scene.gridLogic?.isFastForward) {
        const cells = cleared ?? parts.flatMap(part => part.targets);
        return playBlastWave(view, parts, cells, lateArrival, unlockTimes);
    }
}
