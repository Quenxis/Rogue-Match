// Joint anchors and ink contours in the original 512 px Plague Doctor painting.
// Each part is a rigid piece. Sleeves overlap inside the cuffs and the cloak covers the shoulders.
const ATLAS = 'doctor_joints';
const parts = {
    feet: {
        slot: [0, 0], bounds: [0, 0, 512, 512],
        mask: 'M130 453 H187 V512 H130 Z M290 437 H378 V493 H290 Z'
    },
    rearBoot: {
        slot: [800, 150], bounds: [143, 405, 54, 60], pivot: [162, 458],
        mask: 'M156 409 L192 421 L174 462 L145 461 Z'
    },
    shin: {
        slot: [723, 150], bounds: [286, 352, 62, 98], pivot: [315, 441],
        mask: 'M293 358 Q318 373 340 355 L342 377 L346 395 L331 444 L300 445 L287 406 Z'
    },
    thigh: {
        slot: [855, 252], bounds: [245, 264, 102, 122], pivot: [267, 291],
        mask: 'M258 268 L270 269 Q293 310 321 329 L339 350 L342 379 Q326 389 294 375 L258 316 Z'
    },
    coat: {
        slot: [514, 252], bounds: [126, 217, 207, 237], pivot: [245, 250],
        mask: 'M199 224 L286 224 L288 235 L289 224 L324 228 L324 250 L287 267 L262 259 '
            + 'Q256 307 234 371 Q225 409 223 452 L191 441 L186 429 Q165 423 149 409 L131 394 '
            + 'L156 328 L166 308 L167 282 L171 271 L180 266 L184 249 L178 230 L197 222 Z'
    },
    farCoat: {
        slot: [724, 252], bounds: [256, 244, 125, 195], pivot: [268, 250],
        mask: 'M261 248 L329 252 L379 410 L362 435 Q351 371 320 336 Q278 294 261 248 Z'
    },
    lining: {
        slot: [870, 0], bounds: [210, 246, 154, 180], pivot: [268, 250],
        // Continue the dark inside of the coat behind the newly exposed knee and hems.
        mask: 'M213 301 L245 249 L274 250 L335 344 Q349 362 361 412 L299 405 Q275 420 255 420 L249 388 '
            + 'L242 420 L212 415 Z',
        fill: '#030306'
    },
    chest: {
        slot: [514, 0], bounds: [130, 102, 194, 146], pivot: [245, 236],
        mask: 'M139 219 L131 162 L169 113 L209 106 Q237 106 273 120 L303 117 L323 164 '
            + 'Q307 183 292 192 L288 222 L287 236 Q249 245 201 235 L191 208 L184 200 L160 224 Z'
    },
    head: {
        slot: [710, 0], bounds: [178, 19, 158, 130], pivot: [249, 119],
        mask: 'M180 20 H335 V130 L289 123 L280 127 L260 145 Q238 128 210 116 L180 108 Z'
    },
    near: {
        slot: [855, 390], bounds: [117, 200, 74, 112], pivot: [159, 211],
        mask: 'M118 216 Q156 191 182 218 L178 236 L187 246 L181 260 L180 271 L167 281 Q167 304 145 304 H118 Z'
    },
    sleeve: {
        slot: [514, 151], bounds: [276, 149, 67, 83], pivot: [292, 168],
        mask: 'M279 162 L311 154 L339 187 L341 229 L301 226 L292 204 L283 195 Z'
    },
    forearm: {
        slot: [585, 151], bounds: [312, 163, 63, 69], pivot: [325, 204],
        mask: 'M323 180 L356 164 L367 170 L362 188 L357 204 L357 226 L324 230 Q310 204 323 180 Z'
    },
    hand: {
        slot: [654, 151], bounds: [351, 137, 58, 93], pivot: [369, 170],
        mask: 'M358 175 L361 140 H406 V228 H354 L355 195 L360 187 Z'
    }
};

// One shared texture for all battles. Only transforms change per frame, never the source art.
function prepareAtlas(textures, source) {
    if (textures.exists(ATLAS)) return;
    const atlas = textures.createCanvas(ATLAS, 1024, 512);
    const ctx = atlas.getContext();
    for (const [name, { slot: [u, v], bounds: [x, y, w, h], mask, fill }] of Object.entries(parts)) {
        ctx.save();
        ctx.translate(u - x, v - y);
        ctx.clip(new Path2D(mask));
        if (fill) {
            ctx.fillStyle = fill;
            ctx.fillRect(x, y, w, h);
        } else {
            ctx.drawImage(source, x, y, w, h, x, y, w, h);
        }
        ctx.restore();
        atlas.add(name, 0, u, v, w, h);
    }
    atlas.refresh();
}

function smooth(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
}

const [hipX, hipY] = parts.thigh.pivot;
const [ankleX, ankleY] = parts.shin.pivot;
const kneeX = 318;
const kneeY = 370;
const thighLength = Math.hypot(kneeX - hipX, kneeY - hipY);
const shinLength = Math.hypot(ankleX - kneeX, ankleY - kneeY);
const thighAngle = Math.atan2(kneeY - hipY, kneeX - hipX);
const shinAngle = Math.atan2(kneeY - ankleY, kneeX - ankleX);

export class DoctorMotion {
    constructor(scene, sprite) {
        this.sprite = sprite;
        this.time = 0;
        this.gesture = 0;
        prepareAtlas(scene.textures, sprite.texture.getSourceImage());
        const { originX, originY } = sprite;
        sprite.setTexture(ATLAS, 'feet').setOrigin(originX, originY);
        this.root = scene.add.container(0, 0).setDepth(sprite.depth);
        this.images = [];

        const joint = (name, parent, parentName) => {
            const { bounds: [x, y], pivot: [px, py] } = parts[name];
            const [ox, oy] = parts[parentName]?.pivot ?? [0, 0];
            const bone = scene.add.container(px - ox, py - oy);
            const image = scene.add.image(x - px, y - py, ATLAS, name).setOrigin(0);
            parent.add(bone);
            bone.add(image);
            this.images.push(image);
            return bone;
        };

        this.rearBoot = joint('rearBoot', this.root);
        this.pelvis = scene.add.container(0, 0);
        this.root.add(this.pelvis);
        this.lining = joint('lining', this.pelvis);
        this.thigh = joint('thigh', this.pelvis);
        this.shin = joint('shin', this.root);
        this.farCoat = joint('farCoat', this.pelvis);
        this.coat = joint('coat', this.pelvis);
        this.chest = joint('chest', this.pelvis);
        this.sleeve = joint('sleeve', this.chest, 'chest');
        this.forearm = joint('forearm', this.sleeve, 'sleeve');
        this.hand = joint('hand', this.forearm, 'forearm');
        this.chest.sendToBack(this.sleeve);
        this.near = joint('near', this.chest, 'chest');
        this.head = joint('head', this.chest, 'chest');
        this.bubbles = scene.add.graphics();
        this.hand.add(this.bubbles);
        this.lens = scene.add.graphics();
        this.head.add(this.lens);
        this.update(0);
    }

    cast() {
        this.gesture = 0.78;
    }

    vialPosition() {
        // The lunge tween reaches its apex just before the scene's next update.
        this.update(0);
        return this.hand.getWorldTransformMatrix().transformPoint(10, 32);
    }

    update(delta) {
        const s = this.sprite;
        if (!s.active) return;
        // Retain the existing combat tween target for lunges, hits and defensive pulses.
        this.root.setPosition(s.x - s.displayOriginX * s.scaleX, s.y - s.displayOriginY * s.scaleY);
        this.root.setScale(s.scaleX, s.scaleY).setVisible(s.visible).setAlpha(s.alpha);
        if (this.tint !== s.tintTopLeft) {
            this.tint = s.tintTopLeft;
            for (const layer of this.images) layer.setTint(this.tint);
        }

        this.time += delta / 1000;
        this.gesture = Math.max(0, this.gesture - delta / 1000);
        const t = this.time;
        const cycle = t % 8.6;
        const breath = Math.sin(t * 2.15 + 0.18 * Math.sin(t * 1.07));
        const inspect = smooth((cycle - 1.7) / 0.85) * smooth((4.25 - cycle) / 1.05);
        const glance = smooth((cycle - 1.9) / 0.8) * smooth((4.05 - cycle) / 0.8);
        const cast = smooth((0.78 - this.gesture) / 0.2) * smooth(this.gesture / 0.52);
        const lift = inspect * (1 - cast) + cast;
        this.updateStance(t, breath, inspect, cast);
        this.chest.y = parts.chest.pivot[1] - 2.4 * breath;
        this.chest.rotation = -0.02 * breath + 0.045 * glance;
        this.head.rotation = 0.035 * Math.sin(t * 2.15 - 0.6) + 0.145 * glance - 0.07 * cast;
        this.near.rotation = 0.052 + 0.051 * Math.sin(t * 2.15 - 0.8) + 0.075 * cast;
        this.sleeve.rotation = -0.045 * breath - 0.19 * lift - 0.28 * cast;
        this.forearm.rotation = -0.074 * Math.sin(t * 2.15 - 0.4) - 0.47 * lift + 0.37 * cast;
        this.hand.rotation = -this.forearm.rotation - this.sleeve.rotation + 0.04 * Math.sin(t * 2.15 - 1)
            + 0.18 * cast;
        this.drawDetails(t, lift, cast);
    }

    updateStance(t, breath, inspect, cast) {
        const sway = t * (4 * Math.PI / 8.6);
        const shift = -4.5 * Math.sin(sway) + 2 * inspect + 6 * cast;
        const drop = -1.6 * breath + 1.5 * inspect + 3 * cast;
        this.pelvis.setPosition(shift, drop);
        this.rearBoot.rotation = shift / 156;

        // Solve the bent leg from hip to fixed ankle, keeping both painted segments rigid.
        const dx = ankleX - hipX - shift;
        const dy = ankleY - hipY - drop;
        const reach = Math.hypot(dx, dy);
        const cosine = (reach ** 2 + thighLength ** 2 - shinLength ** 2) / (2 * reach * thighLength);
        const angle = Math.atan2(dy, dx) - Math.acos(Math.min(1, cosine));
        this.thigh.rotation = angle - thighAngle;
        const kneeDX = thighLength * Math.cos(angle) - dx;
        const kneeDY = thighLength * Math.sin(angle) - dy;
        this.shin.rotation = Math.atan2(kneeDY, kneeDX) - shinAngle;

        // The lower hems lag behind the belt and fan apart during the throw.
        this.coat.rotation = -0.022 * Math.cos(sway - 0.4) + 0.042 * cast;
        this.farCoat.rotation = -0.022 * Math.cos(sway - 0.8) - 0.04 * cast;
        this.lining.rotation = this.farCoat.rotation;
    }

    drawDetails(t, lift, cast) {
        const g = this.bubbles.clear();
        const charged = this.brew === 2;
        const glow = charged ? 0xffae33 : 0x8cff3e;
        // Cork at (379, 141) in source coordinates. Keep the particles relative to the grip.
        for (let i = 0; i < 4; i++) {
            const age = (t * 0.74 + i / 4) % 1;
            const x = 10 + Math.sin(t * 3 + i * 4) * (3 + 9 * age);
            const y = -31 - age * (32 + 18 * lift);
            const alpha = Math.sin(age * Math.PI);
            g.fillStyle(charged ? glow : 0x67ff4a, alpha * 0.2).fillCircle(x, y, 7);
            g.fillStyle(charged ? 0xffef99 : 0xa4ff75, alpha * 0.94).fillCircle(x, y, 3.7 - 1.8 * age);
        }
        const light = (this.brew ? 0.24 : 0.04) + 0.03 * Math.sin(t * 4) + 0.06 * lift + 0.1 * cast;
        for (let radius = 36; radius >= 12; radius -= 6) {
            g.fillStyle(glow, light * (1 - radius / 40)).fillCircle(10, 32, radius);
        }
        const eye = this.lens.clear();
        eye.fillStyle(0xff521f, 0.12 + lift * 0.34).fillCircle(13, -35, 8);
        eye.fillStyle(0xffecba, 0.4 + lift * 0.55).fillCircle(10 + lift * 6, -38, 2.4);
    }

    destroy() {
        this.root.destroy();
    }
}
