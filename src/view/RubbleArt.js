// The sheet holds 40 burial poses, 24 cracks and eight 15-frame directional impacts.
export const RUBBLE_SHEET = 'rubble_fx';
const CAST_MS = 640;
const CONTACT_MS = 340;
const IMPACT_FRAMES = 15;
const STAGE = 176;
const SYMBOL = 82.5;

export function loadRubble(scene) {
    scene.load.image('icon_trash', 'assets/icons/rubble.webp');
    scene.load.image('trash', 'assets/items/rubble.webp');
    scene.load.spritesheet(RUBBLE_SHEET, 'assets/items/rubble-fx.webp', {
        frameWidth: 128, frameHeight: 128
    });
}

// Keep the real gem (including any badge) until the queued enemy attack lands.
export function stageRubble(view, id, sprite) {
    // End Turn fast-forwards grid resolution, but the queued enemy attack still plays.
    if (view.skipMode || !view.scene.textures?.exists(RUBBLE_SHEET)) {
        return false;
    }
    view.pendingRubble ??= new Map();
    view.pendingRubble.set(id, sprite);
    return true;
}

function reveal(view, id, sprite) {
    if (view.pendingRubble?.get(id) !== sprite) return;
    view.pendingRubble.delete(id);
    if (!sprite.active || view.sprites[id] !== sprite) return;
    const size = sprite.displayWidth;
    sprite.setTexture('trash').setDisplaySize(size, size).clearTint().setVisible(true);
}

export function stopRubble(view) {
    view.rubbleCast?.stop();
    // Phaser may already have disposed the tween before the scene shutdown handler runs.
    view.rubbleCast = null;
    view.pendingRubble?.forEach((sprite, id) => reveal(view, id, sprite));
}

// The 200 ms lunge precedes this sequence. Fit up to four impacts inside the existing 900 ms queue.
export function castRubble(view, targets) {
    const pending = view.pendingRubble;
    if (!pending?.size) return;
    view.rubbleCast?.stop();
    const entries = [];
    for (const { id } of targets) {
        const sprite = pending.get(id);
        if (!sprite) continue;
        if (!sprite.active || view.sprites[id] !== sprite) {
            pending.delete(id);
            continue;
        }
        // The airborne pieces need padding above and to the right of their destination.
        const scale = sprite.displayWidth / SYMBOL;
        const image = view.scene.add.image(sprite.x + 14 * scale, sprite.y - 38 * scale, RUBBLE_SHEET, 0);
        image.setDisplaySize(STAGE * scale, STAGE * scale).setVisible(false);
        view.tokenContainer.add(image);
        entries.push({ id, sprite, image });
    }
    if (!entries.length) return;
    const stagger = Math.min(50, 60 / Math.max(1, entries.length - 1));
    const duration = CAST_MS + stagger * (entries.length - 1);
    const finish = () => {
        for (const { id, sprite, image } of entries) {
            image.destroy();
            reveal(view, id, sprite);
        }
        view.rubbleCast = null;
    };
    view.rubbleCast = view.scene.tweens.addCounter({
        from: 0, to: duration, duration,
        onUpdate: tween => {
            const elapsed = tween.getValue();
            entries.forEach(({ id, sprite, image }, index) => {
                const ms = elapsed - index * stagger;
                if (ms < 0) return;
                if (!sprite.active || view.sprites[id] !== sprite) {
                    image.setVisible(false);
                    return;
                }
                if (ms >= CONTACT_MS) sprite.setVisible(false);
                image.setFrame(Math.min(39, Math.floor(ms / 16))).setVisible(true);
            });
        },
        onComplete: finish, onStop: finish
    });
}

export function rubblePlan(hit, late) {
    const sizeRatio = STAGE / SYMBOL;
    if (!hit) {
        const start = late ? 155 : 72;
        return { sheet: RUBBLE_SHEET, first: 40, count: 24, start, end: start + 336, sizeRatio };
    }
    // Clockwise from the right. Gravity stays vertical even for diagonal Bomb fragments.
    const direction = (Math.round(Math.atan2(hit.dy, hit.dx) * 4 / Math.PI) + 8) % 8;
    return {
        sheet: RUBBLE_SHEET, first: 64 + direction * IMPACT_FRAMES, count: IMPACT_FRAMES,
        start: hit.time, end: hit.time + 240, sizeRatio
    };
}
