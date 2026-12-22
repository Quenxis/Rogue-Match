import { LIGHT } from './BattleStage.js';

// Shared by the treasure room and the Vault. The lid pivots independently of the lock plate.
export function treasureChest(scene, x, y, forest, scale = 1) {
    const tint = forest ? 0x54fbd2 : 0xffb637;
    const ink = 0x1d1016;
    const root = scene.add.container(x, y).setScale(scale);
    const halo = scene.add.image(0, -20, LIGHT).setTint(tint).setAlpha(0.38).setDisplaySize(820, 600);
    const base = scene.add.graphics();
    const interior = scene.add.graphics().setScale(1, 0);
    interior.fillStyle(ink).fillRect(-201, -82, 402, 84);
    interior.fillStyle(0x85542b).fillRect(-197, -82, 394, 78);
    interior.fillStyle(0x271829).fillRect(-189, -82, 378, 72);
    const lid = scene.add.graphics();
    const burst = scene.add.image(0, 0, LIGHT).setTint(tint).setDisplaySize(580, 280).setAlpha(0);
    const seal = scene.add.graphics();
    root.add([halo, base, interior, lid, burst, seal]);
    const wood = forest ? [0x193437, 0x295759, 0x48776b] : [0x4c2018, 0x913d20, 0xc36a31];
    function plate(g, left, top, w, h, r = 5) {
        g.fillStyle(ink).fillRoundedRect(left - 3, top - 3, w + 6, h + 6, r);
        g.fillStyle(0x794126).fillRoundedRect(left, top, w, h, r);
        g.fillStyle(0xe4a24e).fillRoundedRect(left, top, w, h - 5, r);
        g.fillStyle(0xffdf8b).fillRect(left + 4, top + 1, w - 8, 3);
    }
    function rivet(g, px, py) {
        g.fillStyle(ink).fillCircle(px, py, 7);
        g.fillStyle(0xb9682b).fillCircle(px, py, 5);
        g.fillStyle(0xffdf9a).fillCircle(px - 1, py - 2, 3);
    }

    base.fillStyle(0x030916, 0.65).fillEllipse(0, 137, 535, 60);
    base.fillStyle(ink).fillRoundedRect(-204, -15, 408, 150, 12);
    lid.fillStyle(ink).fillRoundedRect(-210, -124, 420, 136, 34);
    for (let i = 0; i < 3; i++) {
        const top = 7 + 37 * i;
        base.fillStyle(wood[1]).fillRect(-192, top, 384, 35);
        base.fillStyle(wood[2]).fillRect(-192, top, 384, 4);
        base.fillStyle(wood[0]).fillRect(-192, top + 27, 384, 8);
        const w = 366 + i * 14;
        lid.fillStyle(wood[2 - i]).fillRoundedRect(-w / 2, -116 + i * 35, w, 33, 6);
        for (const dir of [-1, 1]) {
            const start = dir * (44 + i * 12);
            base.fillStyle(wood[0]).fillTriangle(start, top + 15, dir * 130, top + 10, start, top + 19);
        }
    }
    for (const cx of [-170, 170]) {
        plate(base, cx - 23, 6, 46, 135);
        plate(lid, cx - 23, -119, 46, 116, 10);
        for (const cy of [-96, -40, 35, 91]) rivet(cy < 0 ? lid : base, cx, cy);
    }
    plate(base, -209, 113, 418, 20);
    plate(base, -210, 0, 420, 16);
    plate(lid, -216, -19, 432, 20);
    lid.fillStyle(tint).fillRect(-202, -4, 404, 4);
    for (const cx of [-122, -83, 83, 122]) rivet(lid, cx, -10);
    for (const [radius, color] of [[74, ink], [69, 0xffdd85], [59, 0x95502b], [49, ink], [41, tint]]) {
        seal.fillStyle(color).fillPoints([
            { x: 0, y: -radius }, { x: radius, y: 0 }, { x: 0, y: radius }, { x: -radius, y: 0 }
        ], true);
    }
    seal.fillStyle(0xffffff, 0.55).fillTriangle(-41, 0, 0, -41, 0, 0);
    seal.fillStyle(ink).fillCircle(0, -7, 11).fillTriangle(0, -13, -9, 20, 9, 20);
    scene.tweens.add({ targets: halo, alpha: 0.62, duration: 1250, yoyo: true, repeat: -1 });

    return () => {
        scene.tweens.add({ targets: seal, y: 72, alpha: 0, duration: 230 });
        scene.tweens.add({ targets: interior, scaleY: 1, delay: 120, duration: 330, ease: 'Back.out' });
        scene.tweens.add({ targets: lid, y: -80, scaleY: 0.5, delay: 120, duration: 330, ease: 'Back.out' });
        scene.tweens.add({ targets: burst, alpha: 1, y: -62, delay: 140, duration: 230 });
        for (let i = 0; i < 30; i++) {
            const mote = scene.add.star((i % 7 - 3) * 42, -24, 4, 2, 8, 0xffefac);
            root.add(mote);
            scene.tweens.add({
                targets: mote, y: -150 - (i * 43 % 190), x: mote.x * 2, alpha: 0,
                duration: 510, delay: 160 + i * 7, ease: 'Quad.out'
            });
        }
    };
}
