import { vi } from 'vitest';
import { CombatAnimations } from '../src/view/CombatAnimations.js';
import { DoctorMotion } from '../src/view/DoctorMotion.js';
import { FIGHTER_POSES } from '../src/view/FighterPoses.js';
import { FighterMotion, layoutFrames } from '../src/view/FighterMotion.js';
import { effectPoint, ForestEffects } from '../src/view/ForestEffects.js';
import { ENEMIES } from '../src/data/enemies.js';
import { HEROES } from '../src/data/heroes.js';

function createMockScene() {
    const mockObj = () => ({
        setDepth: function () { return this; },
        setAlpha: function () { return this; },
        setDisplaySize: function () { return this; },
        setOrigin: function () { return this; },
        destroy: vi.fn(),
        scale: 1,
        scaleX: 1,
        scaleY: 1
    });
    return {
        scale: { width: 1920, height: 1080 },
        gridView: { offsetX: 100, offsetY: 100, tileSize: 64, sprites: {} },
        textures: { exists: () => true },
        add: {
            circle: () => mockObj(),
            image: () => mockObj(),
            text: () => mockObj()
        },
        tweens: {
            add: (cfg) => {
                if (cfg.onComplete) cfg.onComplete();
            }
        }
    };
}

describe('Plague Doctor motion', () => {
    function setup() {
        const scene = createMockScene();
        const layer = (x, y) => ({
            x, y,
            add: vi.fn(), sendToBack: vi.fn(), destroy: vi.fn(), setTint: vi.fn(),
            setOrigin: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis(),
            setPosition: vi.fn(function (x, y) { return Object.assign(this, { x, y }); }),
            setScale: vi.fn().mockReturnThis(),
            setVisible: vi.fn().mockReturnThis(), setAlpha: vi.fn().mockReturnThis(),
            clear: vi.fn().mockReturnThis(), fillStyle: vi.fn().mockReturnThis(), fillCircle: vi.fn().mockReturnThis()
        });
        scene.add = { container: layer, image: layer, graphics: layer };
        const sprite = {
            ...layer(), texture: { getSourceImage: vi.fn() }, setTexture: vi.fn().mockReturnThis(),
            active: true, x: 320, y: 680, displayOriginX: 256, displayOriginY: 500, scaleX: 0.6, scaleY: 0.6
        };
        return new DoctorMotion(scene, sprite);
    }

    it('inspects the vial without moving the feet or tipping the flask', () => {
        const motion = setup();
        const firstAngle = motion.head.rotation;
        motion.update(2800);
        expect(motion.head.rotation).toBeGreaterThan(firstAngle + 0.1);
        expect(motion.forearm.rotation).toBeLessThan(-0.3);
        const arm = motion.chest.rotation + motion.sleeve.rotation + motion.forearm.rotation;
        expect(Math.abs(arm + motion.hand.rotation)).toBeLessThan(0.12);
        expect([motion.sprite.x, motion.sprite.y]).toEqual([320, 680]);
    });

    it('shifts weight while the knee stays connected and both boots keep their anchors', () => {
        const motion = setup();
        const { thigh, shin, pelvis, rearBoot, coat, farCoat } = motion;
        const rotate = (angle, x, y) => [
            x * Math.cos(angle) - y * Math.sin(angle),
            x * Math.sin(angle) + y * Math.cos(angle)
        ];
        const shifts = [];
        for (let frame = 0; frame < 86; frame++) {
            if (frame === 28) motion.cast();
            motion.update(100);
            shifts.push(pelvis.x);
            const [tx, ty] = rotate(thigh.rotation, 51, 79);
            const [sx, sy] = rotate(shin.rotation, 3, -71);
            expect(pelvis.x + thigh.x + tx).toBeCloseTo(shin.x + sx);
            expect(pelvis.y + thigh.y + ty).toBeCloseTo(shin.y + sy);
            expect([shin.x, shin.y, rearBoot.x, rearBoot.y]).toEqual([315, 441, 162, 458]);
            expect(farCoat.rotation).toBe(motion.lining.rotation);
        }
        expect(Math.min(...shifts)).toBeLessThan(-4);
        expect(Math.max(...shifts)).toBeGreaterThan(10);
        expect(coat.rotation).not.toBe(farCoat.rotation);
    });

    it('follows combat displacement and tint, then settles the cast and releases the layers', () => {
        const motion = setup();
        motion.cast();
        motion.sprite.x += 50;
        motion.sprite.tintTopLeft = 0xff3333;
        motion.update(200);
        expect(motion.sleeve.rotation).toBeLessThan(-0.4);
        expect(motion.root.setPosition).toHaveBeenLastCalledWith(370 - 256 * 0.6, 380);
        for (const image of motion.images) expect(image.setTint).toHaveBeenCalledWith(0xff3333);
        motion.update(600);
        expect(Math.abs(motion.sleeve.rotation)).toBeLessThan(0.05);
        motion.destroy();
        expect(motion.root.destroy).toHaveBeenCalledOnce();
    });
});

// Sample the original ink, excluding the flat backing used to hide a joint during movement.
function inkAt(pose, x, y) {
    const paths = { base: { path: pose.base }, ...pose.parts };
    const layers = Object.keys(paths).filter(name => {
        let inside = false;
        for (const polygon of paths[name].path.split('Z').filter(Boolean)) {
            const points = [...polygon.matchAll(/(\d+) (\d+)/g)].map(([, u, v]) => [+u, +v]);
            let [a, b] = points.at(-1);
            for (const [c, d] of points) {
                if ((b > y) !== (d > y) && x < a + (c - a) * (y - b) / (d - b)) inside = !inside;
                a = c;
                b = d;
            }
        }
        return inside;
    });
    return layers.filter(name => !pose.coveredBy?.[name]?.some(front => layers.includes(front)));
}

describe('Articulated fighters', () => {
    function createMotion(pose) {
        const joints = Object.fromEntries(Object.entries(pose.parts).map(([name, part]) =>
            [name, part.knee ? { x: part.x, y: part.y } : {}]
        ));
        const sprite = {
            active: true, x: 320, y: 680, originX: 0.5, originY: 0.9, displayWidth: 300, displayHeight: 300
        };
        const root = {
            setPosition: vi.fn(), setScale: vi.fn().mockReturnThis(),
            setAlpha: vi.fn().mockReturnThis(), setVisible: vi.fn()
        };
        return Object.assign(Object.create(FighterMotion.prototype), {
            pose, joints, root, sprite, time: 0, restX: sprite.x
        });
    }

    function kneePosition({ pose, joints }, [kx, ky]) {
        const { body } = joints;
        const angle = body.angle * Math.PI / 180;
        const dx = kx - pose.parts.body.x;
        const dy = ky - pose.parts.body.y;
        return [
            body.x + dx * Math.cos(angle) - dy * Math.sin(angle),
            body.y + dx * Math.sin(angle) + dy * Math.cos(angle)
        ];
    }

    it('covers the active roster except the Doctor and keeps sampled frames inside the atlas', () => {
        const roster = [...Object.values(HEROES), ...Object.values(ENEMIES)];
        const keys = roster.map(actor => actor.texture).filter(key => key !== 'hero_doctor');
        expect(Object.keys(FIGHTER_POSES).sort()).toEqual(keys.sort());
        for (const pose of Object.values(FIGHTER_POSES)) {
            const { frames, height } = layoutFrames(pose);
            const parents = new Set();
            for (const [name, part] of Object.entries(pose.parts)) {
                if (part.parent) expect(parents.has(part.parent)).toBe(true);
                parents.add(name);
            }
            frames.forEach((f, index) => {
                expect(f.path).toMatch(/^(?:[ML]\d+ \d+ |Z ?)+$/);
                expect(f.w > 0 && f.h > 0 && f.u + f.w <= 1024 && f.v + f.h <= height).toBe(true);
                for (const other of frames.slice(0, index)) {
                    expect(f.u >= other.u + other.w || f.v >= other.v + other.h).toBe(true);
                }
            });
        }
    });

    it('keeps shield and crystal highlights exclusively on their moving layers', () => {
        expect(FIGHTER_POSES.hero_sprite.coveredBy.body).toContain('shield');
        expect(FIGHTER_POSES.tex_crystal_burrower.coveredBy.body).toEqual(
            expect.arrayContaining(['head', 'claw', 'farClaw'])
        );
        for (const pose of Object.values(FIGHTER_POSES)) {
            for (const [layer, covers] of Object.entries(pose.coveredBy ?? {})) {
                expect(pose.backing).toMatch(/^#[a-f0-9]{6}$/i);
                const order = Object.keys(pose.parts);
                expect(order).toContain(layer);
                for (const cover of covers) expect(order.indexOf(cover)).toBeGreaterThan(order.indexOf(layer));
            }
        }
    });

    it('keeps the Orc knees behind their moving cuffs and the soles on the ground', () => {
        const orc = FIGHTER_POSES.tex_orc;
        expect(inkAt(orc, 144, 217)).toEqual(['body']);
        expect(inkAt(orc, 144, 221)).toEqual(['leadBoot']);
        expect(inkAt(orc, 224, 223)).toEqual(['body']);
        expect(inkAt(orc, 224, 227)).toEqual(['backBoot']);
        expect(inkAt(orc, 138, 262)).toEqual(['base']);
        expect(inkAt(orc, 242, 271)).toEqual(['base']);
        expect(inkAt(orc, 180, 167)).toEqual(['chest']);
        expect(inkAt(orc, 183, 197)).toEqual(['body']);
    });

    it('keeps both Orc knees at the boot rims through breathing, wind-up and strike', () => {
        const motion = createMotion(FIGHTER_POSES.tex_orc);
        const { parts } = motion.pose;
        const { chest } = motion.joints;
        const breaths = [];
        for (const advance of [0, -0.5, 1]) {
            motion.sprite.x = motion.restX + motion.pose.direction * advance * 50;
            for (let frame = 0; frame < 130; frame++) {
                motion.update(100);
                if (!advance) breaths.push(chest.y);
                for (const boot of [parts.leadBoot, parts.backBoot]) {
                    const [kx, ky] = boot.knee;
                    const [x, y] = kneePosition(motion, boot.knee);
                    const length = Math.hypot(kx - boot.x, ky - boot.y);
                    expect(Math.abs(Math.hypot(x - boot.x, y - boot.y) - length)).toBeLessThan(0.25);
                }
            }
        }
        expect(Math.max(...breaths) - Math.min(...breaths)).toBeGreaterThan(2);
    });

    it('prints each joint detail on a single layer, including the ends of the moving claws', () => {
        const { hero_sprite: warrior, huntress, tex_dragon: dragon, tex_crystal_burrower: burrower,
            tex_giant_spider: spider, tex_corrupted_treant: treant } = FIGHTER_POSES;
        expect(inkAt(warrior, 173, 196)).toEqual(['frontBoot']);
        expect(inkAt(huntress, 178, 204)).toEqual(['frontBoot']);
        expect(inkAt(huntress, 201, 151)).toEqual(['bow']);
        expect(inkAt(huntress, 202, 192)).toEqual(['bow']);
        // Sample the same fold on opposite sides of the arrow, then the hem behind the thigh.
        expect(inkAt(huntress, 190, 185)).toEqual(['cape']);
        expect(inkAt(huntress, 207, 180)).toEqual(['cape']);
        expect(inkAt(huntress, 135, 220)).toEqual(['hem']);
        expect(inkAt(huntress, 180, 181)).toEqual(['thigh']);
        expect(inkAt(dragon, 149, 106)).toEqual(['head']);
        expect(inkAt(dragon, 134, 132)).toEqual(['body']);
        expect(inkAt(dragon, 168, 108)).toEqual(['wing']);
        expect(inkAt(burrower, 108, 204)).toEqual(['farLeg']);
        expect(inkAt(burrower, 205, 206)).toEqual(['nearLeg']);
        expect(inkAt(burrower, 128, 239)).toEqual(['base']);
        expect(inkAt(burrower, 215, 249)).toEqual(['base']);
        expect(inkAt(spider, 45, 146)).toEqual(['body']);
        expect(inkAt(spider, 43, 181)).toEqual(['fore']);
        expect(inkAt(spider, 20, 224)).toEqual(['fore']);
        expect(inkAt(spider, 25, 257)).toEqual(['fore']);
        expect(inkAt(spider, 55, 193)).toEqual(['body']);
        expect(inkAt(spider, 55, 215)).toEqual(['farFang']);
        expect(inkAt(spider, 66, 216)).toEqual(['farFang']);
        expect(inkAt(spider, 75, 232)).toEqual(['head']);
        expect(inkAt(spider, 90, 233)).toEqual(['head']);
        expect(inkAt(spider, 104, 226)).toEqual(['fang']);
        expect(inkAt(spider, 112, 222)).toEqual(['fang']);
        expect(inkAt(spider, 206, 265)).toEqual(['far']);
        expect(inkAt(spider, 277, 256)).toEqual(['rear']);
        expect(inkAt(treant, 190, 196)).toEqual(['right']);
        expect(inkAt(treant, 231, 229)).toEqual(['right']);
    });

    it('alternates the Spider’s two hind legs from the hip without splitting their tips', () => {
        const pose = FIGHTER_POSES.tex_giant_spider;
        const joints = Object.fromEntries(Object.keys(pose.parts).map(name => [name, {}]));
        for (const name of ['far', 'rear']) expect(pose.parts[name].parent).toBe('body');
        pose.move(joints, 0, 0, 0, 0, 0.6 + Math.PI / 2);
        const farY = joints.far.y;
        const rearY = joints.rear.y;
        pose.move(joints, 0, 0, 0, 0, 0.6 + 3 * Math.PI / 2);
        expect(joints.far.y).toBeGreaterThan(farY);
        expect(joints.rear.y).toBeLessThan(rearY);
    });

    it('keeps the Skeleton jaw on the skull and the clavicle and vertebrae on the torso', () => {
        const skeleton = FIGHTER_POSES.tex_skeleton;
        expect(inkAt(skeleton, 134, 94)).toEqual(['head']);
        expect(inkAt(skeleton, 134, 97)).toEqual(['body']);
        expect(inkAt(skeleton, 151, 87)).toEqual(['head']);
        expect(inkAt(skeleton, 125, 96)).toEqual(['body']);
        expect(inkAt(skeleton, 131, 97)).toEqual(['body']);
        expect(inkAt(skeleton, 150, 92)).toEqual(['body']);
        expect(inkAt(skeleton, 156, 84)).toEqual(['body']);
    });

    it('keeps moving equipment, paws and horns separate from the ink behind them', () => {
        const poses = FIGHTER_POSES;
        expect(inkAt(poses.hero_sprite, 157, 98)).toEqual(['sword']);
        expect(inkAt(poses.tex_skeleton, 157, 165)).toEqual(['base']);
        expect(inkAt(poses.tex_skeleton, 112, 144)).toEqual(['sword']);
        expect(inkAt(poses.tex_orc, 124, 151)).toEqual(['axe']);
        expect(inkAt(poses.tex_orc, 212, 90)).toEqual(['fist']);
        expect(inkAt(poses.tex_rat, 117, 79)).toEqual(['head']);
        expect(inkAt(poses.tex_rat, 113, 119)).toEqual(['head']);
        expect(inkAt(poses.tex_rat, 128, 103)).toEqual(['body']);
        expect(inkAt(poses.tex_rat, 107, 144)).toEqual(['body']);
        expect(inkAt(poses.tex_rat, 127, 142)).toEqual(['body']);
        expect(inkAt(poses.tex_rat, 136, 188)).toEqual(['paw']);
        expect(inkAt(poses.tex_rat, 155, 152)).toEqual(['paw']);
        expect(inkAt(poses.tex_rat, 125, 180)).toEqual(['paw']);
        expect(inkAt(poses.tex_rat, 155, 170)).toEqual(['body']);
        expect(inkAt(poses.tex_rat, 116, 161)).toEqual(['farPaw']);
        expect(inkAt(poses.tex_rat, 105, 153)).toEqual(['farPaw']);
        expect(inkAt(poses.tex_rat, 119, 154)).toEqual(['body']);
        // The leg pivots above the grounded foot without carrying a second copy of the instep.
        expect(inkAt(poses.tex_rat, 122, 207)).toEqual(['leadLeg']);
        expect(inkAt(poses.tex_rat, 134, 224)).toEqual(['leadLeg']);
        expect(inkAt(poses.tex_rat, 130, 230)).toEqual(['base']);
        expect(inkAt(poses.tex_rat, 143, 231)).toEqual(['base']);
        expect(inkAt(poses.tex_rat, 111, 240)).toEqual(['base']);
        expect(inkAt(poses.tex_rat, 199, 244)).toEqual(['base']);
        expect(poses.tex_rat.parts.leadLeg.parent).toBeUndefined();
        expect(inkAt(poses.tex_dragon, 137, 251)).toEqual(['base']);
        const wolf = poses.tex_dire_wolf;
        expect(inkAt(wolf, 53, 206)).toEqual(['head']);
        expect(inkAt(wolf, 233, 135)).toEqual(['tail']);
        expect(inkAt(wolf, 49.5, 158.4)).toEqual(['head']); // Blood Hunt eye
        expect(inkAt(wolf, 85, 126)).toEqual(['head']);
        expect(inkAt(wolf, 87, 94)).toEqual(['body']); // Mane above the ear
        expect(inkAt(wolf, 138, 138)).toEqual(['body']);
        const paws = [['front', 55, 36], ['near', 129, 118], ['far', 183, 171], ['hock', 261, 255]];
        for (const [leg, shinX, pawX] of paws) {
            expect(inkAt(wolf, shinX, 231)).toEqual([leg]);
            expect(inkAt(wolf, pawX, 250)).toEqual([leg]);
        }
        expect(inkAt(poses.tex_rotten_ent, 109, 66)).toEqual(['head']);
        expect(inkAt(poses.tex_rotten_ent, 188, 77)).toEqual(['growth']);
        expect(inkAt(poses.tex_thorn_guardian, 215, 37)).toEqual(['head']);
        expect(inkAt(poses.tex_corrupted_treant, 122, 80)).toEqual(['head']);
        expect(inkAt(poses.tex_corrupted_treant, 189, 78)).toEqual(['body']);
    });

    it('compresses the entire slime at the contact line while keeping its volume', () => {
        const pose = FIGHTER_POSES.tex_slime;
        const parts = { body: {}, left: {}, right: {}, top: {} };
        expect(pose.parts.body.y).toBe(252);
        pose.move(parts, 1, 0, 0, 1, 0);
        expect(parts.body.scaleY).toBeLessThan(1);
        expect(parts.body.scaleX).toBeGreaterThan(1);
        expect(parts.body.scaleY * parts.body.scaleX ** 2).toBeCloseTo(1);
    });

    it('changes each stance and strike without displacing the combat sprite', () => {
        for (const pose of Object.values(FIGHTER_POSES)) {
            const motion = createMotion(pose);
            const { sprite, joints } = motion;
            motion.update(0);
            const start = joints.body.angle;
            motion.update(850);
            expect(joints.body.angle).not.toBe(start);
            expect([sprite.x, sprite.y]).toEqual([320, 680]);
            const idle = joints.body.angle;
            const legs = Object.entries(pose.parts).filter(([, part]) => part.knee);
            const idleAngles = legs.map(([name]) => joints[name].angle);
            sprite.x += pose.direction * 50;
            motion.update(0);
            expect(joints.body.angle).not.toBe(idle);
            if (pose.stance) expect(legs.length).toBeGreaterThanOrEqual(2);
            legs.forEach(([name, part], i) => {
                expect(part.parent).toBeUndefined();
                expect(joints[name].angle).not.toBeCloseTo(idleAngles[i]);
                expect([joints[name].x, joints[name].y]).toEqual([part.x, part.y]);
                const [kx, ky] = part.knee;
                const [targetX, targetY] = kneePosition(motion, part.knee);
                const direction = Math.atan2(ky - part.y, kx - part.x) + joints[name].angle * Math.PI / 180;
                expect(direction).toBeCloseTo(Math.atan2(targetY - part.y, targetX - part.x));
            });
            for (const part of Object.values(joints)) {
                expect(Object.values(part).length).toBeGreaterThan(0);
                expect(Object.values(part).every(Number.isFinite)).toBe(true);
            }
        }
    });
});

describe('Forest effects', () => {
    function setup() {
        const scene = createMockScene();
        const graphics = {
            setDepth: vi.fn().mockReturnThis(),
            setPosition: vi.fn().mockReturnThis(),
            fillStyle: vi.fn().mockReturnThis(),
            fillCircle: vi.fn().mockReturnThis(),
            fillEllipse: vi.fn().mockReturnThis(),
            fillTriangle: vi.fn().mockReturnThis(),
            lineStyle: vi.fn().mockReturnThis(),
            lineBetween: vi.fn().mockReturnThis(),
            clear: vi.fn().mockReturnThis(),
            destroy: vi.fn()
        };
        scene.add.graphics = vi.fn(() => graphics);
        const sprite = {
            x: 500, y: 600, displayWidth: 200, displayHeight: 200, originX: 0.5, originY: 0.9, depth: 100
        };
        return { scene, sprite, graphics, effects: new ForestEffects(scene, sprite) };
    }

    it('attaches the eye, bloom, separate spike sets and heart to their painted joints', () => {
        const { effects, sprite, graphics } = setup();
        const point = vi.fn(() => ({ x: 301, y: 417 }));
        effects.motion = { joints: { head: {}, body: {}, left: {}, right: {} }, point };
        effects.sync('BLOOD_HUNT', { countered: false });
        effects.update(16);
        expect(point).toHaveBeenLastCalledWith('head', 0.165, 0.528);
        expect(graphics.setPosition).toHaveBeenLastCalledWith(301, 417);
        effects.sync('CURSED_SEED', { seedId: 'target' });
        effects.update(16);
        expect(point).toHaveBeenLastCalledWith('body', 0.508, 0.449);
        effects.sync('CURSED_SEED', {}, 2);
        point.mockClear();
        effects.update(50);
        expect(point.mock.calls.map(args => args[0])).toEqual(['left', 'left', 'left', 'right', 'right', 'right']);
        expect(graphics.setPosition).toHaveBeenLastCalledWith(0, 0);
        expect(effectPoint(sprite, effects.motion, 'body', 0.456, 0.494)).toEqual({ x: 301, y: 417 });
    });

    it('follows the wolf lunge and clears the eye when a bonus move cancels Blood Hunt', () => {
        const { effects, sprite, graphics } = setup();
        effects.sync('BLOOD_HUNT', { countered: false });
        effects.update(16);
        const x = graphics.setPosition.mock.calls[0][0];
        sprite.x -= 50;
        effects.update(16);
        expect(graphics.setPosition.mock.lastCall[0]).toBeCloseTo(x - 50);
        effects.sync('BLOOD_HUNT', { countered: true });
        expect(graphics.clear.mock.invocationCallOrder.at(-1)).toBeGreaterThan(
            graphics.fillTriangle.mock.invocationCallOrder.at(-1)
        );
        effects.update(16);
        expect(graphics.setPosition).toHaveBeenCalledTimes(2);
    });

    it('never restarts the shattered bloom on subsequent UI updates or a missing seed', () => {
        const { effects, graphics } = setup();
        effects.sync('CURSED_SEED', { seedId: 'target' });
        effects.sync('CURSED_SEED', { recoil: 8 });
        effects.update(100);
        expect(graphics.fillTriangle).toHaveBeenCalled();
        graphics.fillTriangle.mockClear();
        effects.sync('CURSED_SEED', { recoil: 10 });
        effects.update(410);
        effects.sync('CURSED_SEED', { seedId: null, recoil: 0 });
        effects.update(16);
        expect(graphics.fillTriangle).not.toHaveBeenCalled();
    });

    const lockTextures = ['lock', 'board_chain_BOW', 'board_chain_COIN_badge'];
    it.each(lockTextures)('puts silk below gems and drops removed or unrevealed locks (%s)', key => {
        const { effects, graphics, scene } = setup();
        scene.gridView.tokenContainer = { addAt: vi.fn() };
        const lock = { texture: { key }, x: 50, y: 50, visible: true, alpha: 1 };
        scene.gridView.overlays = { a: lock, b: { ...lock, x: 200 } };
        effects.sync('WEB_BITE', { countered: false });
        effects.update(16);
        expect(scene.gridView.tokenContainer.addAt).toHaveBeenCalledWith(graphics, 0);
        expect(graphics.lineBetween).toHaveBeenCalledWith(50, 50, 200, 50);
        graphics.lineBetween.mockClear();
        scene.gridView.overlays = { b: { ...lock, x: 200, alpha: 0 } };
        effects.update(16);
        expect(graphics.lineBetween).not.toHaveBeenCalled();
    });

    it('releases the heal queue on completion and stops an unfinished flow on shutdown', () => {
        const { effects, graphics, scene } = setup();
        const stop = vi.fn();
        const done = vi.fn();
        scene.tweens.addCounter = vi.fn(() => ({ stop }));
        effects.animateSap(done);
        const [config] = scene.tweens.addCounter.mock.calls[0];
        expect(config.duration).toBe(600);
        config.onComplete();
        effects.animateSap(done);
        effects.destroy();
        expect(stop).toHaveBeenCalledOnce();
        expect(graphics.destroy).toHaveBeenCalledOnce();
        expect(done).toHaveBeenCalledOnce();
    });
});

describe('CombatAnimations callback safety (B10)', () => {
    beforeEach(() => {
        window.grid = {};
    });

    afterEach(() => {
        delete window.grid;
    });

    it('clamps Briar Cage on the board at the lunge apex without a projectile from the enemy PNG', () => {
        const scene = createMockScene();
        scene.gridView.scene = scene;
        scene.gridView.tokenContainer = { add: vi.fn() };
        scene.gridView.overlays = { 7: { active: true, x: 164, y: 100 } };
        const sparks = { setBlendMode: vi.fn().mockReturnThis() };
        scene.add.graphics = () => sparks;
        scene.tweens.addCounter = vi.fn();
        const image = vi.spyOn(scene.add, 'image');
        scene.time = { delayedCall: vi.fn() };
        const lunge = vi.spyOn(scene.tweens, 'add').mockImplementationOnce(() => {});
        const enemy = { x: 1500, y: 751, height: 1254, getCenter: () => ({ x: 1500, y: 615 }) };
        new CombatAnimations(scene).animateGridLock(enemy, [{ r: 0, c: 1, id: 7 }]);
        const [move] = lunge.mock.calls[0];
        expect(move).toMatchObject({ targets: enemy, x: 1450, duration: 200, yoyo: true });
        expect(scene.tweens.addCounter).not.toHaveBeenCalled();
        move.onYoyo();
        expect(image).not.toHaveBeenCalled();
        expect(scene.gridView.tokenContainer.add).toHaveBeenCalledWith(sparks);
        expect(scene.tweens.addCounter).toHaveBeenCalledOnce();
        expect(scene.time.delayedCall).toHaveBeenCalledWith(1200, expect.any(Function));
    });

    it('flashes each Midas target once even when the last gem is hit first', () => {
        const scene = createMockScene();
        const anim = new CombatAnimations(scene);
        const flashes = [];
        const projectiles = [];
        scene.tweens.add = config => {
            if (config.onComplete) projectiles.push(config.onComplete);
            else flashes.push(config.targets.id);
        };
        const targets = [0, 1, 2].map(c => ({ r: 1, c, id: 'target' + c }));
        for (const { id } of targets) scene.gridView.sprites[id] = { id, scaleX: 1, scaleY: 1 };
        anim.createGoldSplash = vi.fn();
        const done = vi.fn();
        anim.animateMidasTouch([{ r: 0, c: 0 }, { r: 0, c: 1 }], { targets }, done);
        for (const arrive of projectiles.reverse()) arrive();
        expect(flashes).toEqual(['target2', 'target1', 'target0']);
        expect(anim.createGoldSplash).toHaveBeenCalledTimes(3);
        expect(done).toHaveBeenCalledOnce();
    });

    it('animateMidasTouch calls both callbacks immediately when targets is empty', () => {
        const anim = new CombatAnimations(createMockScene());
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animateMidasTouch([{ r: 0, c: 0 }], { targets: [], onComplete: dataDone }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it('samples the vial for Outbreak at the apex of the lunge', () => {
        const scene = createMockScene();
        const image = vi.spyOn(scene.add, 'image');
        const tween = vi.spyOn(scene.tweens, 'add').mockImplementationOnce(() => {});
        const hero = { x: 300, getCenter: () => ({ y: 600 }) };
        const origin = vi.fn(() => ({ x: hero.x + 80, y: 465 }));
        new CombatAnimations(scene).animateOutbreak(hero, { targets: [{ r: 0, c: 1 }] }, null, origin);
        expect(origin).not.toHaveBeenCalled();
        hero.x += 50;
        tween.mock.calls[0][0].onYoyo();
        expect(image).toHaveBeenCalledWith(430, 465, expect.any(String));
    });

    it('settles Outbreak without a lunge or projectiles when there are no targets', () => {
        const scene = createMockScene();
        const tween = vi.spyOn(scene.tweens, 'add');
        const anim = new CombatAnimations(scene);
        const dataDone = vi.fn();
        const queueDone = vi.fn();
        anim.animateOutbreak({ x: 50, y: 30, height: 10 }, { targets: [], onComplete: dataDone }, queueDone);
        expect(tween).not.toHaveBeenCalled();
        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it.each(['gridView', 'grid'])('settles both Prismatic Resonance callbacks without %s', (missing) => {
        const scene = createMockScene();
        if (missing === 'gridView') scene.gridView = null;
        else delete window.grid;
        const anim = new CombatAnimations(scene);
        const dataDone = vi.fn();
        const queueDone = vi.fn();
        anim.animatePrismaticResonance(null, { targets: [{ r: 0, c: 1 }], onComplete: dataDone }, queueDone);
        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it('animateOutbreak calls data.onComplete and onComplete strictly once with multiple targets', () => {
        const anim = new CombatAnimations(createMockScene());
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animateOutbreak(null, {
            targets: [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }],
            onComplete: dataDone
        }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it('animatePrismaticResonance calls data.onComplete and onComplete strictly once with multiple targets', () => {
        const anim = new CombatAnimations(createMockScene());
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animatePrismaticResonance(null, {
            targets: [{ r: 0, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 2 }],
            onComplete: dataDone
        }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);
    });

    it('invokes callbacks when this.scene is null to avoid stalling animationQueue', () => {
        const anim = new CombatAnimations(null);
        const dataDone = vi.fn();
        const queueDone = vi.fn();

        anim.animateMidasTouch([], { targets: [], onComplete: dataDone }, queueDone);
        expect(dataDone).toHaveBeenCalledTimes(1);
        expect(queueDone).toHaveBeenCalledTimes(1);

        anim.animateOutbreak(null, { targets: [], onComplete: dataDone }, queueDone);
        anim.animateExtraction(null, null, { onComplete: dataDone }, queueDone);
        anim.animatePrismaticResonance(null, { targets: [], onComplete: dataDone }, queueDone);
        anim.animateManaDevour(null, { targets: [], onComplete: dataDone }, queueDone);

        expect(dataDone).toHaveBeenCalledTimes(5);
        expect(queueDone).toHaveBeenCalledTimes(5);
    });
});
