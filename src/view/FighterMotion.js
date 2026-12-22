import { FIGHTER_POSES } from './FighterPoses.js';

// All silhouettes are traced on a 300-unit square. Keep the texture frames at combat resolution.
const SIZE = 300;
const FRAME = 512;
const SCALE = FRAME / SIZE;
const WIDTH = FRAME * 2;

function bounds(path) {
    // Absolute M, L, Q and C commands with integer coordinate pairs. Include curve controls.
    const pairs = [...path.matchAll(/(\d+) (\d+)/g)];
    const axis = i => pairs.map(pair => Number(pair[i]) * SCALE);
    const xs = axis(1);
    const ys = axis(2);
    const x = Math.floor(Math.min(...xs));
    const y = Math.floor(Math.min(...ys));
    return { x, y, w: Math.ceil(Math.max(...xs)) - x, h: Math.ceil(Math.max(...ys)) - y };
}

// Pack tightly cropped pieces once per texture, with a transparent gutter against filtering bleed.
export function layoutFrames(pose) {
    const frames = Object.entries(pose.parts).map(([name, part]) => ({
        name, path: part.path, ...bounds(part.path)
    })).sort((a, b) => b.h - a.h);
    frames.unshift({ name: 'base', path: pose.base, x: 0, y: 0, w: FRAME, h: FRAME });
    let u = 0;
    let v = 0;
    let height = 0;
    for (const frame of frames) {
        if (u + frame.w > WIDTH) {
            v = height + 2;
            u = 0;
        }
        frame.u = u;
        frame.v = v;
        u += frame.w + 2;
        height = Math.max(height, v + frame.h);
    }
    return { frames, height };
}

function prepareAtlas(textures, key, source, pose) {
    const atlasKey = 'joints_' + key;
    if (textures.exists(atlasKey)) return textures.get(atlasKey);
    const { frames, height } = layoutFrames(pose);
    const atlas = textures.createCanvas(atlasKey, WIDTH, height);
    const ctx = atlas.getContext();
    ctx.imageSmoothingQuality = 'high';
    for (const { name, path, u, v, x, y, w, h } of frames) {
        ctx.save();
        ctx.translate(u - x, v - y);
        ctx.scale(SCALE, SCALE);
        ctx.clip(new Path2D(path));
        ctx.drawImage(source, 0, 0, SIZE, SIZE);
        // Keep a dark overlap at the joint, but print the foreground ink only on its own piece.
        // Source-atop preserves the transparent spaces between spikes and fingers.
        for (const front of pose.coveredBy?.[name] ?? []) {
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = pose.backing;
            ctx.fill(new Path2D(pose.parts[front].path));
            const underpaint = pose.underpaint?.[name];
            if (underpaint) {
                ctx.save();
                ctx.clip(new Path2D(pose.parts[front].path));
                for (const [color, shape] of underpaint) {
                    ctx.fillStyle = color;
                    ctx.fill(new Path2D(shape));
                }
                ctx.restore();
            }
        }
        ctx.restore();
        const frame = atlas.add(name, 0, u, v, w, h);
        frame.customData = { offset: { x: x / SCALE, y: y / SCALE } };
    }
    atlas.refresh();
    return atlas;
}

// Aim each rigid shin from its planted ankle at the moving knee. The cuff overlaps
// the thigh so the leg can flex without scaling the ink or dragging the foot.
function settleStance(pose, joints, sway, strike) {
    const { body } = joints;
    const pivot = pose.parts.body;
    body.x = pivot.x + pose.stance.sway * sway + pose.direction * pose.stance.step * strike;
    const angle = body.angle * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const name in pose.parts) {
        const part = pose.parts[name];
        if (!part.knee) continue;
        const [kx, ky] = part.knee;
        const x = kx - pivot.x;
        const y = ky - pivot.y;
        const dx = body.x + x * cos - y * sin - part.x;
        const dy = body.y + x * sin + y * cos - part.y;
        const restX = kx - part.x;
        const restY = ky - part.y;
        const cross = restX * dy - restY * dx;
        const dot = restX * dx + restY * dy;
        joints[name].angle = Math.atan2(cross, dot) * 180 / Math.PI;
    }
}

export class FighterMotion {
    static create(scene, sprite) {
        const pose = FIGHTER_POSES[sprite.texture?.key];
        return pose ? new FighterMotion(scene, sprite, pose) : null;
    }

    constructor(scene, sprite, pose) {
        this.pose = pose;
        this.sprite = sprite;
        this.restX = sprite.x;
        this.time = 0;
        this.joints = {};
        this.images = [];
        const { texture, displayWidth, displayHeight, originX, originY } = sprite;
        const atlas = prepareAtlas(scene.textures, texture.key, texture.getSourceImage(), pose);
        // Keep the original attack target and its foot contact point through every combat tween.
        sprite.setTexture(atlas.key, 'base').setOrigin(originX, originY).setDisplaySize(displayWidth, displayHeight);
        this.root = scene.add.container(0, 0).setDepth(sprite.depth);
        for (const [name, part] of Object.entries(pose.parts)) {
            const parent = part.parent;
            const pivot = pose.parts[parent];
            const bone = scene.add.container(part.x - (pivot?.x ?? 0), part.y - (pivot?.y ?? 0));
            (this.joints[parent] ?? this.root).add(bone);
            const offset = atlas.get(name).customData.offset;
            const image = scene.add.image(offset.x - part.x, offset.y - part.y, atlas.key, name);
            bone.add(image.setOrigin(0).setScale(1 / SCALE));
            this.images.push(image);
            this.joints[name] = bone;
        }
        this.update(0);
    }

    // Effect coordinates are fractions of the original painting, before articulation.
    point(name, x, y) {
        const part = this.pose.parts[name];
        return this.joints[name].getWorldTransformMatrix().transformPoint(x * SIZE - part.x, y * SIZE - part.y);
    }

    update(delta) {
        const s = this.sprite;
        if (!s.active) return;
        this.root.setPosition(s.x - s.originX * s.displayWidth, s.y - s.originY * s.displayHeight);
        this.root.setScale(s.displayWidth / SIZE, s.displayHeight / SIZE).setAlpha(s.alpha).setVisible(s.visible);
        if (s.tintTopLeft !== this.tint) {
            this.tint = s.tintTopLeft;
            for (const image of this.images) image.setTint(this.tint);
        }
        this.time += delta / 1000;
        const phase = this.time * this.pose.speed;
        const breath = Math.sin(phase + 0.13 * Math.sin(phase * 0.5));
        const sway = Math.sin(phase * 0.5 - 0.8);
        const accent = Math.max(0, Math.sin(phase * 0.34 - 0.5)) ** 6;
        const advance = (s.x - this.restX) * this.pose.direction / 50;
        const strike = Math.max(-0.5, Math.min(1, advance));
        this.pose.move(this.joints, breath, sway, accent, strike, phase);
        if (this.pose.stance) settleStance(this.pose, this.joints, sway, strike);
    }

    destroy() {
        this.root.destroy();
    }
}
