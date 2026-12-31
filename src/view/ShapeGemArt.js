import { SHAPES } from '../logic/ShapeGems.js';

export function shapeTexture(type, shape) {
    return `shape_${shape}_${type}`;
}

export function drawBeam(view, fx, row, tone) {
    const { tileSize } = view;
    const left = row ? view.getX(0) - tileSize / 2 - fx.x : 0;
    const top = row ? 0 : view.getY(0) - tileSize / 2 - fx.y;
    const right = row ? left + view.cols * tileSize : 0;
    const bottom = row ? 0 : top + view.rows * tileSize;
    for (const [width, color, alpha] of [[34, tone, 0.35], [12, tone, 0.88], [4, 0xfffce4, 1]]) {
        fx.lineStyle(width, color, alpha).lineBetween(left, top, right, bottom);
    }
}

export function animateShape(view, { r, c, shape, targets }, index) {
    if (view.destroyed || view.skipMode) return;
    const { scene, tileSize } = view;
    const tone = SHAPES[shape].color;
    const x = view.getX(c);
    const y = view.getY(r);
    const fx = scene.add.graphics().setPosition(x, y).setDepth(9).setAlpha(0);
    const row = shape === 'row';
    const column = shape === 'column';
    if (row || column) {
        drawBeam(view, fx, row, tone);
    } else {
        for (const target of targets) {
            const dx = view.getX(target.c) - x;
            const dy = view.getY(target.r) - y;
            if (shape === 'bomb') {
                const size = tileSize * 0.94;
                fx.fillStyle(tone, 0.4).fillRoundedRect(dx - size / 2, dy - size / 2, size, size, 8);
                fx.lineStyle(3, tone).strokeRoundedRect(dx - size / 2, dy - size / 2, size, size, 8);
            } else {
                fx.lineStyle(5, tone).strokeCircle(dx, dy, tileSize * 0.32);
                burst(fx, dx, dy, tileSize * 0.44, tone);
            }
        }
    }
    burst(fx, 0, 0, tileSize * 0.86, tone);
    // Scale only the beam axis. Area and Nova highlights must stay on the affected tiles.
    scene.tweens.addCounter({
        from: 0, to: 1, duration: 280, delay: Math.min(90, index * 30),
        onUpdate: tween => {
            if (view.destroyed || view.skipMode) {
                tween.stop();
                fx.destroy();
                return;
            }
            const t = tween.getValue();
            const reach = 1 - Math.max(0, 1 - t * 3) ** 2;
            fx.setScale(row ? reach : 1, column ? reach : 1);
            fx.setAlpha(Math.min(1, t * 6, (1 - t) * 1.65));
        },
        onComplete: () => fx.destroy()
    });
}

function burst(fx, x, y, radius, tone) {
    for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const dx = Math.cos(angle) * radius;
        const dy = Math.sin(angle) * radius;
        const length = i % 2 ? 0.64 : 1;
        fx.fillStyle(i % 2 ? tone : 0xfffce4);
        fx.fillTriangle(x - dy * 0.14, y + dx * 0.14, x + dx * length, y + dy * length,
            x + dy * 0.14, y - dx * 0.14);
    }
}
