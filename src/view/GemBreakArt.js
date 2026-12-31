import { NOVA_REACH } from './NovaArt.js';

// Material study B. Each block contains 20 full poses, 15 quieter cascade poses and 5 impact poses.
export const GEM_BREAK_SHEET = 'gem_fracture';
export const NOVA_SHEET = 'nova_absorb';
const ABSORB_POSES = 16;
const ABSORB_FRAME_MS = 16;
const TYPES = ['SWORD', 'POTION', 'MANA', 'BOW', 'SHIELD', 'COIN'];
const POSES = 40;
const TAKEOVER = 45;
const CRACK = 90;
const TRIPLE_MS = 380;
const IMPACT = 85;

export function loadGemBreaks(scene) {
    scene.load.spritesheet(GEM_BREAK_SHEET, 'assets/items/gem-fracture.webp', {
        frameWidth: 128, frameHeight: 128
    });
    scene.load.spritesheet(NOVA_SHEET, 'assets/items/nova-absorb.webp', {
        frameWidth: 128, frameHeight: 128
    });
}

// Study C. The first light follows the tip of the strand, even on compressed chains.
export function absorptionPlan(type, hit) {
    const index = TYPES.indexOf(type);
    if (index < 0 || !hit?.link) return null;
    const { start, travel } = hit.link.source;
    const contact = start + travel * NOVA_REACH;
    return {
        sheet: NOVA_SHEET, first: index * ABSORB_POSES, count: ABSORB_POSES,
        start: contact, end: contact + ABSORB_POSES * ABSORB_FRAME_MS
    };
}

// The impact uses the material of the target, independent of the color of the incoming wave.
export function breakPlan(type, directSwap, hit, late) {
    const index = TYPES.indexOf(type);
    if (index < 0 || hit?.link) return null;
    const base = index * POSES;
    if (hit) {
        return { first: base + 35, count: 5, start: hit.time, end: hit.time + IMPACT, hit };
    }
    // Long shots and leaps stay intact until arrival. Only the detached artwork may outlive the clear.
    return {
        first: base + (directSwap ? 0 : 20), count: directSwap ? 20 : 15,
        start: late ? 155 : TAKEOVER, end: TRIPLE_MS
    };
}

export function breakPose(plan, ms) {
    const { first, count, start, end, hit } = plan;
    if (ms < start || ms >= end) return null;
    if (hit || plan.sheet) return first + Math.floor(count * (ms - start) / (end - start));
    const crack = start + CRACK - TAKEOVER;
    if (ms < crack) return first + Math.floor((ms - start) / 15);
    return first + 3 + Math.floor((count - 3) * (ms - crack) / (end - crack));
}

function drawBreak(entry, ms, tileSize) {
    const { plan, sprite, image, x, y } = entry;
    const frame = breakPose(plan, ms);
    if (frame == null) {
        image.setVisible(false);
        return;
    }
    // Follow the original swap through anticipation. Never look up a replacement gem by cell or ID.
    if (sprite.active) sprite.setVisible(false);
    image.setFrame(frame).setVisible(true);
    if (plan.sheet) {
        image.setPosition(x, y);
        return;
    }
    const { hit, start } = plan;
    const phase = Math.min(1, (ms - start) / (hit ? IMPACT : 120));
    const follow = sprite.active ? (1 - phase) ** 2 : 0;
    const travel = hit ? tileSize * 0.32 * phase : 0;
    image.setPosition(
        x + (sprite.x - x) * follow + travel * (hit?.dx ?? 0),
        y + (sprite.y - y) * follow + travel * (hit?.dy ?? 0)
    );
}

// One clock for debris and light, including their tails during the pre-gravity delay.
export function playGemBreaks(view, entries) {
    for (const entry of entries) {
        const { sprite, plan } = entry;
        const image = view.scene.add.image(sprite.x, sprite.y, plan.sheet ?? GEM_BREAK_SHEET, plan.first);
        // The 144-unit symbol is centered on a padded 214-unit stage.
        const size = sprite.displayWidth * (plan.sizeRatio ?? 214 / 144);
        image.setDisplaySize(size, size).setVisible(false);
        view.tokenContainer.addAt(image, view.tokenContainer.getIndex(sprite) + 1);
        entry.image = image;
    }
    const duration = Math.max(...entries.map(entry => entry.plan.end));
    const clear = () => {
        for (const { image } of entries) image.destroy();
        view.fractures = null;
    };
    return view.scene.tweens.addCounter({
        from: 0, to: duration, duration,
        onUpdate: tween => {
            const ms = tween.getValue();
            for (const entry of entries) drawBreak(entry, ms, view.tileSize);
        },
        onStop: clear,
        onComplete: clear
    });
}
