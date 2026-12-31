import { settingsManager } from '../core/SettingsManager.js';
import { BOARD_STYLES, DEFAULT_BOARD_STYLE, boardFrame } from '../data/boardStyles.js';
import { TOP, WALL } from './BattleStage.js';

// Native dimensions of the opening in the three transparent frame illustrations.
const FACE = 726;
const PAD = 6;
const SIZE = FACE + 2 * PAD;
const TILE = FACE / 8;

function bevel(size, cut) {
    const end = size - cut;
    return new Path2D(`M${cut} 0 H${end} L${size} ${cut} V${end}
        L${end} ${size} H${cut} L0 ${end} V${cut} Z`);
}

function stroke(ctx, path, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
}

function drawTiles(ctx, style) {
    const well = bevel(TILE - 3.2, 9);
    const lip = new Path2D('M3 79L12 88H79L88 79');
    const shadow = new Path2D('M3 13L12 4H79L88 13');
    const metal = ctx.createLinearGradient(0, 0, 0, TILE);
    metal.addColorStop(0, '#050608dc');
    metal.addColorStop(0.5, '#130f1190');
    metal.addColorStop(1, '#110e101a');
    const cross = new Path2D('M-7 0H7M0 -7V7');
    const diamond = new Path2D('M-2.6 0L0 -2.6L2.6 0L0 2.6Z');
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            ctx.save();
            ctx.translate(col * TILE, row * TILE);
            if (style === 'steel') {
                ctx.fillStyle = metal;
                ctx.translate(1.6, 1.6);
                ctx.fill(well);
                stroke(ctx, well, '#0d0908e8', 2);
                ctx.translate(-1.6, -1.6);
                stroke(ctx, lip, '#c8a47a94', 1.3);
                stroke(ctx, shadow, '#000000ce', 3);
            } else if (style === 'slate') {
                ctx.fillStyle = (col + row) % 2 ? '#00081258' : '#a8c9d821';
                ctx.fillRect(0, 0, TILE, TILE);
            } else if (row && col) {
                if (style === 'glass') {
                    stroke(ctx, cross, '#aacdd9b3', 1.55);
                } else {
                    ctx.fillStyle = '#e4c097aa';
                    ctx.fill(diamond);
                }
            }
            ctx.restore();
        }
    }
    if (style === 'velvet') {
        for (let i = 1; i < 8; i++) {
            const pos = i * TILE;
            stroke(ctx, new Path2D(`M0 ${pos}h${FACE}M${pos} 0v${FACE}`), '#d9b48c65', 1.3);
        }
    }
}

// Freeze just the distant scenery. Moving stage lights and particles stay outside the play surface.
function drawSurface(scene, ctx, style, background) {
    const { tone, opacity, blur, contrast } = BOARD_STYLES[style];
    ctx.save();
    ctx.clip(bevel(SIZE, 17));
    if (blur && scene.textures.exists(background)) {
        const image = scene.textures.get(background).getSourceImage();
        const width = scene.scale.width - 2 * WALL;
        const top = scene.scale.height * 0.45 - SIZE / 2;
        ctx.filter = 'blur(' + blur + 'px)';
        ctx.drawImage(image, WALL, 0, image.width - 2 * WALL, image.height,
            (SIZE - width) / 2, TOP - top, width, image.height);
        ctx.filter = 'none';
    }
    ctx.globalAlpha = opacity;
    ctx.fillStyle = tone;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.translate(PAD, PAD);
    ctx.globalAlpha = 1;
    const shade = ctx.createRadialGradient(340, 267, 30, 363, 363, 515);
    shade.addColorStop(0, '#ccd9ff08');
    shade.addColorStop(0.68, '#04080f0a');
    shade.addColorStop(1, '#01050a57');
    ctx.fillStyle = shade;
    ctx.fillRect(-PAD, -PAD, SIZE, SIZE);
    ctx.globalAlpha = contrast;
    drawTiles(ctx, style);
    ctx.restore();
}

export function boardTexture(scene, style, background) {
    const key = BOARD_STYLES[style].blur ? 'board_' + style + '_' + background : 'board_' + style;
    if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, SIZE, SIZE);
        drawSurface(scene, texture.getContext(), style, background);
        texture.refresh();
        // Reuse three full cells in the settings picker.
        texture.add('sample', 0, Math.round(PAD + 2 * TILE), Math.round(PAD + 3 * TILE), 273, 91);
    }
    return key;
}

export function createBoardArt({ scene, gridCenterX, gridCenterY, tileSize, cols, rows }) {
    const style = settingsManager.get('boardStyle', DEFAULT_BOARD_STYLE);
    const background = scene.boardBackdropKey;
    const frame = boardFrame(background, settingsManager.get('locationFrame', true));
    return scene.add.container(gridCenterX, gridCenterY, [
        scene.add.image(0, 0, boardTexture(scene, style, background), '__BASE'),
        scene.add.image(0, 0, 'board_frame_' + frame)
    ]).setScale(cols * tileSize / FACE, rows * tileSize / FACE).setDepth(0);
}
