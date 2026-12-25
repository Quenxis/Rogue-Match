import { effectPoint } from './ForestEffects.js';

// Match the Huntress sprite's pale feathers, dark binding and silver broadhead at both HUD and combat sizes.
export function createShotTextures(scene) {
    if (scene.textures.exists('double_draw')) return;
    const texture = scene.textures.createCanvas('hunter_arrow', 160, 38);
    const ctx = texture.getContext();
    const face = (color, path) => {
        ctx.fillStyle = color;
        ctx.fill(new Path2D(path));
    };
    face('#101116', 'M1 2L38 4 53 14H115L102 0 159 19 102 38 115 24H53L38 34 1 36 13 19Z');
    face('#797e83', 'M12 16H130V22H12Z');
    face('#fafaf7', 'M12 16H130V19H12Z');
    face('#b3b4af', 'M6 5L37 7 47 15H17ZM6 33L17 23H47L37 31Z');
    face('#fffef6', 'M6 5L37 7 42 11 15 13ZM9 31L17 23H46Z');
    for (const x of [18, 28, 38]) {
        face('#505358', `M${x} 15l-7 -9 10 9Z M${x} 23l-7 9 10 -9Z`);
    }
    face('#d2d6d7', 'M110 6L152 19 110 32 121 19Z');
    face('#fffefa', 'M110 6L152 19 119 13Z');
    face('#878d93', 'M110 32L121 19H152Z');
    face('#ffffff', 'M119 17L152 19 119 21Z');
    for (const x of [52, 57, 105, 110]) {
        ctx.fillStyle = '#292a2c';
        ctx.fillRect(x, 13, 5, 12);
        ctx.fillStyle = '#f2eee3';
        ctx.fillRect(x, 14, 3, 7);
    }
    texture.refresh();
    const icon = scene.textures.createCanvas('double_draw', 144, 144);
    const brush = icon.getContext();
    brush.translate(72, 72);
    brush.rotate(-Math.PI / 4);
    brush.shadowColor = '#bcc8d0';
    brush.shadowBlur = 6;
    brush.drawImage(texture.getSourceImage(), -79, -39);
    brush.rotate(Math.PI);
    brush.drawImage(texture.getSourceImage(), -79, -39);
    icon.refresh();
}

export function animatePerfectShot(view, tint, done) {
    const { scene, heroSprite, enemySprite, heroMotion, enemyMotion } = view;
    const start = effectPoint(heroSprite, heroMotion, 'bow', 0.72, 0.47);
    const end = effectPoint(enemySprite, enemyMotion, 'body', 0.49, 0.47);
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const ring = scene.add.graphics().setPosition(end.x, end.y).setDepth(44);
    ring.lineStyle(3, 0xfffefa).strokeCircle(0, 0, 49);
    ring.lineStyle(1, 0xaab5bf).strokeCircle(0, 0, 56);
    for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        const x = Math.cos(a), y = Math.sin(a);
        ring.lineStyle(4, 0xe1e6e9).lineBetween(x * 35, y * 35, x * 68, y * 68);
    }
    ring.setScale(1.7);
    scene.tweens.add({ targets: ring, scale: 0.66, duration: 245, ease: 'Quad.Out' });
    const trail = scene.add.graphics();
    trail.fillStyle(0xc3cdd5, 0.26).fillTriangle(-252, 0, -64, -7, -64, 7);
    trail.fillStyle(0xfffefa, 0.86).fillTriangle(-226, 0, -64, -2, -64, 2);
    const arrow = scene.add.container(start.x, start.y, [
        trail,
        scene.add.image(0, 0, 'hunter_arrow')
    ]).setRotation(angle).setDepth(45);
    scene.tweens.add({
        targets: arrow, x: end.x, y: end.y, duration: 245, ease: 'Quad.In',
        onComplete: () => {
            arrow.destroy();
            view.animations.animateHit(enemySprite, tint, false);
            const label = scene.add.text(end.x, end.y - 88, 'PERFECT SHOT', {
                font: 'bold 34px Georgia', color: '#ffdf86', stroke: '#251911', strokeThickness: 6
            }).setOrigin(0.5).setDepth(120);
            scene.tweens.add({
                targets: ring, alpha: 0, scale: 2, duration: 290, onComplete: () => ring.destroy()
            });
            scene.tweens.add({
                targets: label, y: label.y - 42, alpha: 0, duration: 620, delay: 220,
                onComplete: () => label.destroy()
            });
            done();
        }
    });
}
