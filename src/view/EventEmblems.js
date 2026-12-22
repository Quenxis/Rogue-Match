// Small animated medallions. All graphics and tweens belong to the event scene.
function motes(scene, x, y, forge) {
    for (let i = 0; i < 17; i++) {
        const angle = i * 2.4;
        const radius = 30 + (i * 43) % 70;
        const px = x + Math.cos(angle) * radius;
        const py = y + (forge ? 8 + i * 2 : Math.sin(angle) * radius);
        const color = forge ? 0xffc362 : 0x8bffda;
        const dot = scene.add.circle(px, py, 1 + i % 3, color, 0.95).setAlpha(0);
        scene.tweens.add({
            targets: dot, x: px + Math.cos(angle) * 14, y: py - (forge ? 87 : 18),
            alpha: { from: 0, to: 1 }, ease: 'Sine.easeInOut',
            duration: (forge ? 670 : 1550) + i * 41, delay: i * 99, yoyo: true, repeat: -1
        });
    }
}

function forgeSeal(g) {
    for (let i = 0; i < 9; i++) g.fillStyle(0xf04e18, 0.075).fillCircle(0, 0, 115 - i * 10);
    // Forge opening and coals
    g.fillStyle(0x392136).fillRoundedRect(-80, -70, 160, 144, 54);
    g.fillStyle(0x1d1525).fillRoundedRect(-69, -57, 138, 126, 48);
    for (let i = -4; i <= 4; i++) {
        const x = i * 13;
        const height = 68 + 21 * Math.cos(i * 2.2);
        g.fillStyle(0xe3542c).fillTriangle(x - 16, 29, x + 12, 29, x + 10, 29 - height);
        g.fillStyle(0xffb538).fillTriangle(x - 13, 30, x + 15, 30, x - 5, 40 - height * 0.73);
    }
    g.fillStyle(0xffe6a3).fillEllipse(0, 15, 121, 60);
    // Flared iron foot, steel face and horn
    g.fillStyle(0x101b2c).fillTriangle(-59, 71, 65, 71, 5, 6);
    g.fillRoundedRect(-60, 68, 128, 12, 4);
    g.fillStyle(0x455369).fillTriangle(-36, 64, 15, 64, 1, 21);
    g.fillStyle(0x122139).fillRect(-46, 9, 107, 30).fillTriangle(-96, 7, -42, 35, -42, 7);
    g.fillStyle(0x778698).fillRect(-50, 9, 116, 10).fillTriangle(-96, 7, -49, 18, -49, 7);
    g.fillStyle(0xffce81).fillRect(-50, 6, 116, 4);
    g.fillStyle(0xff863b).fillRect(-35, -3, 80, 9);
    g.fillStyle(0xfff0ac).fillRect(-32, -3, 72, 4);
    g.fillStyle(0xeab675).fillTriangle(-7, 24, 7, 24, 0, 35);
}

function willowSeal(g) {
    for (let i = 0; i < 8; i++) g.fillStyle(0x33928a, 0.08).fillCircle(0, 0, 116 - i * 11);
    g.fillStyle(0xbaffdf).fillCircle(41, -48, 38);
    g.fillStyle(0x236368).fillCircle(29, -59, 35);
    for (let i = 0; i < 4; i++) {
        g.lineStyle(2, 0x76e3ca, 0.65 - i * 0.13).strokeEllipse(0, 69, 84 + 26 * i, 12 + i * 8);
    }
    const bark = 0x151f32;
    // Curved trunk and hanging, layered fronds
    for (let i = 0; i < 110; i++) {
        const x = 10 * Math.sin(i / 17) - 6;
        g.fillStyle(bark).fillCircle(x, 54 - i, 11 + 7 * Math.exp(-i / 12));
        g.fillStyle(0x82716c).fillCircle(x + 10, 54 - i, 2);
    }
    for (const sign of [-1, 1]) {
        g.fillStyle(bark).fillTriangle(0, 39, 48 * sign, 72, 0, 70);
        for (let i = 1; i <= 7; i++) {
            const x = i * 13 * sign;
            const y = -82 + i * i * 0.97;
            g.lineStyle(6, bark).lineBetween(-10, -25, x, y);
            g.fillStyle(0x104451).fillEllipse(x, y, 42, 26);
            g.fillStyle(0x29847d).fillEllipse(x - 3, y - 6, 35, 18);
            const length = 6 + (5 * i + sign) % 7;
            for (let j = 0; j < length; j++) {
                const px = x + 4 * Math.sin(j * 0.8 + i);
                const py = y + j * 7;
                g.fillStyle(j === length - 1 ? 0x99fbd1 : 0x46b899).fillEllipse(px, py, 6, 11);
            }
        }
    }
}

export function drawEventEmblem(scene, event, x, y) {
    const forge = event.id === 'ember_forge';
    if (forge || event.id === 'whispering_willow') {
        const graphics = scene.add.graphics().setPosition(x, y);
        if (forge) forgeSeal(graphics);
        else willowSeal(graphics);
        motes(scene, x, y, forge);
    } else {
        const image = scene.add.image(x, y, event.emblem);
        image.setScale((event.emblem.startsWith('tex_') ? 234 : 177) / Math.max(image.width, image.height));
    }
}
