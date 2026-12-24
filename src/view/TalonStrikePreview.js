// The live dive and the dev preview share the same talon registration and timing.
const TEXTURE = 'falcon_strike';
const CELL = 418;
const HIT = 880;
const END = HIT + 710;
const playing = new WeakMap();
const previews = new WeakMap();
const liveBirds = new WeakMap();

export function preloadFalcon(scene) {
    if (!scene.textures.exists(TEXTURE)) {
        scene.load.spritesheet(TEXTURE, 'assets/entities/falcon_strike.png', { frameWidth: CELL, frameHeight: CELL });
    }
}

// Time from impact and breast pivot in each cell. Register the body, not the changing wingspan.
const poses = [
    [-HIT, 262, 232], [-445, 260, 252], [-295, 268, 282],
    [-125, 263, 236], [-45, 242, 258], [96, 261, 200],
    [170, 281, 197], [244, 271, 214], [332, 296, 153]
];

export function poseFalcon(bird, frame) {
    const [, px, py] = poses[frame];
    bird.setFrame(frame).setOrigin(px / CELL, py / CELL);
}

function fly(bird, t, x, y, width) {
    const frame = poses.findLastIndex(([start]) => t >= start);
    poseFalcon(bird, frame);

    // In the flared pose the talons reach 34 px forward and 104 px below the breast.
    const u = Math.max(0, -t / 640);
    const v = Math.max(0, t / (END - HIT));
    const approach = u * (0.13 + u * (2.12 - 1.25 * u));
    const departure = v * (0.12 + 0.88 * v);
    // Approach high targets from the side so the flight stays below the HUD.
    const rise = Math.min(465, y - 164);
    const shallow = Math.max(0, 1 - rise / 300);
    const pitch = [0, -13, -28, -10, 0, 0, 4, 12, 14];
    bird.setAngle(shallow * pitch[frame]);
    bird.setPosition(
        x - 17 - (x + 125) * approach + (width - x + 170) * departure,
        y - 52 - rise * (u * u * (3 - 2 * u) + v * v * (2.7 - 1.7 * v))
    );
    bird.setScale(0.5 - 0.12 * (u + v));
}

function mark(g, t) {
    const fade = Math.min(1, (t + HIT) / 160, 1 - t / 140);
    if (fade <= 0) return;
    const radius = 39 + 22 * (1 - fade);
    g.fillStyle(0xffad31, 0.16 * fade).fillCircle(0, 0, radius);
    for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        g.lineStyle(5, 0x9e4b10, fade).beginPath().arc(0, 0, radius, a - 0.5, a + 0.5).strokePath();
        g.lineStyle(2, 0xffe6a1, fade).beginPath().arc(0, 0, radius, a - 0.5, a + 0.5).strokePath();
    }
}

export function drawTalonHit(g, t) {
    if (t < 0) return;
    const flash = Math.max(0, 1 - t / 150);
    g.fillStyle(0xffe8a3, flash * 0.7).fillCircle(0, 0, 47 - 18 * flash);
    for (let i = -1; i <= 1; i++) {
        const age = t - (i + 1) * 15;
        if (age < 0 || age > 360) continue;
        const alpha = Math.min(1, (360 - age) / 240);
        const length = Math.min(1, age / 75) * (i === 0 ? 53 : 39);
        const x = i * 14;
        const y = -i * 7;
        const tip = x + length * 0.68;
        g.fillStyle(0xff9226, alpha).fillTriangle(x - 23, y - 38, tip, y + length, x - 9, y);
        g.fillStyle(0xfff8cc, alpha).fillTriangle(x - 22, y - 37, tip, y + length, x - 4, y);
    }

    // Gold flecks follow short ballistic arcs, independent of the run's RNG.
    const p = t / 570;
    if (p >= 1) return;
    for (let i = 0; i < 13; i++) {
        const a = i * 2.4;
        const r = 27 + (65 + (i % 4) * 19) * (2 - p) * p;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r - 88 * p + 137 * p * p;
        g.fillStyle(i % 2 ? 0xffbb4a : 0xfff6bf, 1 - p);
        g.fillTriangle(x - 3, y, x + 3, y, x + Math.cos(a) * 9, y + Math.sin(a) * 13);
    }
}

export async function previewTalonStrike(scene) {
    const grid = scene.gridView;
    if (!grid || playing.has(grid) || !scene.combatManager?.canInteract()) return;
    if (scene.falconView?.flight?.kind === 'bonus') return;
    if (scene.falconView) {
        scene.falconView.flight = null;
        scene.falconView.idle = 0;
    }
    const request = {};
    playing.set(grid, request);
    const { r, c } = grid.selectedTile ?? { r: Math.floor(grid.rows / 2), c: Math.floor(grid.cols / 2) };
    const x = grid.getX(c);
    const y = grid.getY(r);

    try {
        if (!scene.textures.exists(TEXTURE)) {
            const sheet = new Image();
            sheet.src = 'assets/entities/falcon_strike.png';
            await sheet.decode();
            if (playing.get(grid) !== request) return;
            if (scene.gridView !== grid || !scene.combatManager?.canInteract()) {
                playing.delete(grid);
                return;
            }
            scene.textures.addSpriteSheet(TEXTURE, sheet, { frameWidth: CELL, frameHeight: CELL });
        }
    } catch (error) {
        if (playing.get(grid) === request) playing.delete(grid);
        console.warn('Could not load Talon Strike preview', error);
        return;
    }

    animate(scene, grid, x, y);
}

// Real actions take precedence over a dev preview, including its initial texture load.
export function stopPreview(grid) {
    previews.get(grid)?.();
    playing.delete(grid);
}

// Resume combat at contact. The departing bird never delays the falling gems.
export function dive(scene, { r, c }) {
    const grid = scene.gridView;
    stopPreview(grid);
    if (!scene.textures.exists(TEXTURE)) return;
    return new Promise(resolve => animate(scene, grid, grid.getX(c), grid.getY(r), resolve));
}

// Hand off the breast pivot at contact. Keep the original sparks on the gem.
export function takeOffFromGem(grid) {
    const bird = liveBirds.get(grid);
    if (!bird) return null;
    liveBirds.delete(grid);
    bird.setVisible(false);
    return { x: bird.x, y: bird.y };
}

function animate(scene, grid, x, y, onHit) {
    const layer = scene.add.container(0, 0).setDepth(120);
    const target = scene.add.graphics({ x, y });
    const bird = scene.add.image(-200, -200, TEXTURE, 0);
    const sparks = scene.add.graphics({ x, y });
    layer.add([target, bird, sparks]);
    let elapsed = 0;

    function stop() {
        scene.events.off('update', update);
        scene.events.off('shutdown', stop);
        layer.destroy();
        if (onHit) {
            if (liveBirds.get(grid) === bird) liveBirds.delete(grid);
            onHit();
        } else {
            playing.delete(grid);
            previews.delete(grid);
        }
    }

    function update(_, delta) {
        elapsed += delta;
        if (elapsed >= END || (!onHit && !scene.combatManager?.canInteract())) {
            stop();
            return;
        }
        const t = elapsed - HIT;
        if (t >= 0 && t < delta) onHit?.();
        mark(target.clear(), t);
        if (t >= -640 && (!onHit || liveBirds.get(grid) === bird)) fly(bird, t, x, y, scene.scale.width);
        drawTalonHit(sparks.clear(), t);
    }

    if (onHit) liveBirds.set(grid, bird);
    else previews.set(grid, stop);
    scene.events.on('update', update);
    scene.events.once('shutdown', stop);
}
