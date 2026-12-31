// The outer walls and fight platforms stay at 1:1. Only the distant scenery behind the
// board and the water below the stonework expand to fill the 1920 × 1080 stage.
export const TOP = 50;
export const WALL = 590;
export const WATER = 834;
export const LIGHT = 'stage_light';

export function paintBackdrop(scene, key) {
    const { width, height } = scene.scale;
    const source = scene.textures.get(key).getSourceImage();
    const columns = [
        [0, WALL, 0, WALL],
        [WALL, source.width - 2 * WALL, WALL, width - 2 * WALL],
        [source.width - WALL, WALL, width - WALL, WALL]
    ];
    // The top strip is transparent in every scene. Keep platforms at their combat coordinates.
    const rows = [
        [0, 60, 0, TOP + 60],
        [60, WATER - 60, TOP + 60, WATER - 60],
        [WATER, source.height - WATER, TOP + WATER, height - TOP - WATER]
    ];
    for (const [sx, sw, x, w] of columns) {
        for (const [sy, sh, y, h] of rows) {
            const scaleX = w / sw;
            const scaleY = h / sh;
            scene.add.image(x - sx * scaleX, y - sy * scaleY, key).setOrigin(0)
                .setCrop(sx, sy, sw, sh).setScale(scaleX, scaleY).setDepth(-10);
        }
    }
}

export function createLight(scene) {
    if (scene.textures.exists(LIGHT)) return;
    const texture = scene.textures.createCanvas(LIGHT, 256, 256);
    const ctx = texture.getContext();
    const light = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    light.addColorStop(0, 'white');
    light.addColorStop(0.45, 'rgba(255,255,255,0.36)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 256, 256);
    texture.refresh();
}
