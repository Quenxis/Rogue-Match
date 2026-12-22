// A small, self-contained illustration. All display objects and tweens belong to the rest scene.
export function createCampfire(scene, x, y) {
    const group = scene.add.container(x, y);
    const firelight = scene.add.graphics();
    for (let r = 190; r > 0; r -= 8) {
        firelight.fillStyle(0xfa6112, 0.025).fillCircle(0, -70, r);
    }
    group.add(firelight);
    scene.tweens.add({ targets: firelight, alpha: 0.65, duration: 770, yoyo: true, repeat: -1 });

    const hearth = scene.add.graphics();
    hearth.fillStyle(0x09070a, 0.85).fillEllipse(0, 7, 330, 77);
    hearth.fillStyle(0xb64519).fillEllipse(0, 0, 215, 44);
    group.add(hearth);
    for (const sign of [-1, 1]) {
        const log = scene.add.graphics().setRotation(sign * 0.25).setPosition(0, -19);
        log.fillStyle(0x2d1616).fillRoundedRect(-117, -18, 234, 36, 10);
        log.fillStyle(0x934626).fillRoundedRect(-115, -17, 230, 9, 4);
        log.fillStyle(0xe98d42).fillEllipse(sign * 112, 0, 19, 34);
        log.lineStyle(3, 0x7d361c).strokeEllipse(sign * 112, 0, 11, 23);
        group.add(log);
    }

    for (let i = 0; i < 9; i++) {
        const angle = i * Math.PI / 8;
        const rock = scene.add.graphics().setPosition(Math.cos(angle) * 144, Math.sin(angle) * 37 + 4);
        const width = 32 + 13 * Math.sin(angle);
        rock.fillStyle(0x211c24).fillEllipse(0, 0, width + 5, 28);
        rock.fillStyle(0x554047).fillEllipse(0, -4, width, 16);
        rock.fillStyle(0xcb7650).fillEllipse(0, -9, width * 0.7, 5);
        group.add(rock);
    }

    const flame = (offset, height, width, color, lean) => {
        const shape = scene.add.graphics().setPosition(offset, -37);
        const path = [[-0.8, 0], [-1, 0.26], [-0.84, 0.5], [-0.54, 0.37], [-0.48, 0.66],
            [lean, 1], [lean * 0.65 + 0.1, 0.71], [0.55, 0.4], [0.8, 0.56], [1, 0.22], [0.7, 0]];
        shape.fillStyle(color).fillPoints(path.map(([u, v]) => ({ x: u * width, y: -v * height })), true);
        group.add(shape);
        scene.tweens.add({
            targets: shape, scaleY: 0.84, scaleX: 1.08, angle: lean * 7,
            duration: 130 + height, ease: 'Sine.easeInOut', yoyo: true, repeat: -1
        });
    };
    flame(-24, 148, 65, 0xe44518, -0.75);
    flame(31, 169, 58, 0xf55c17, 0.62);
    flame(0, 211, 64, 0xff9324, 0.36);
    flame(0, 131, 49, 0xffda49, -0.42);
    flame(0, 86, 29, 0xfff4b2, 0.4);
    for (let i = 0; i < 12; i++) {
        const spark = scene.add.circle(Math.sin(5 * i) * 75, -55, 2 + i % 3, 0xffbd53);
        group.add(spark);
        scene.tweens.add({
            targets: spark, y: -220 - i * 6, x: spark.x + Math.cos(i) * 60, alpha: 0,
            delay: i * 120, duration: 1250 + (i % 5) * 160, repeat: -1
        });
    }
    const targets = group.list.slice();
    group.once('destroy', () => scene.tweens.killTweensOf(targets));
    return group;
}
