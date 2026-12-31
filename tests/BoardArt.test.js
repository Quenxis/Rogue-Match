import { readFileSync } from 'node:fs';
import { gemTexture } from '../src/view/SpecialGemArt.js';
import { GridView } from '../src/view/GridView.js';
import { SPECIALS } from '../src/logic/SpecialGems.js';
import { SHAPES } from '../src/logic/ShapeGems.js';
import { createBoardArt } from '../src/view/BoardArt.js';

describe('combat board', () => {
    it('uses the entire cached texture in combat even when it contains a settings sample', () => {
        const image = vi.fn();
        const container = { setScale: vi.fn().mockReturnThis(), setDepth: vi.fn().mockReturnThis() };
        const scene = {
            boardBackdropKey: 'bg_grove',
            textures: { exists: () => true },
            add: { image, container: () => container }
        };
        createBoardArt({ scene, gridCenterX: 960, gridCenterY: 486, tileSize: 90.75, cols: 8, rows: 8 });
        expect(image).toHaveBeenCalledWith(0, 0, 'board_steel', '__BASE');
        expect(image).toHaveBeenCalledWith(0, 0, 'board_frame_grove');
        expect(container.setScale).toHaveBeenCalledWith(1, 1);
    });

    it.each(['gaol', 'grove', 'plain'])('preserves the native %s frame bounds and alpha', name => {
        const png = readFileSync(`assets/ui/frame-${name}.png`);
        expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([918, 918, 6]);
    });
});

describe('shared gem art', () => {
    it.each(Object.keys(SPECIALS))('preserves the native tile and icon dimensions for %s', type => {
        for (const [folder, size] of [['items', 128], ['icons', 64]]) {
            const png = readFileSync(`assets/${folder}/${type.toLowerCase()}.png`);
            expect(png.toString('ascii', 1, 4)).toBe('PNG');
            expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
            expect(png[25]).toBe(6); // RGBA, including transparent padding around the silhouette.
        }
    });

    it.each(Object.keys(SPECIALS))('uses distinct shared keys for every %s variant', type => {
        expect(gemTexture({ type })).toBe(type);
        for (const special of Object.keys(SHAPES)) {
            expect(gemTexture({ type, special })).toBe(`shape_${special}_${type}`);
        }
    });

    it('respects trash and leaves other sword states alone', () => {
        expect(gemTexture({ type: 'SWORD', special: 'row', isTrash: true })).toBe('trash');
        expect(gemTexture({ type: 'SWORD', infected: true })).toBe('infected_SWORD');
        expect(gemTexture({ type: 'SWORD', special: true })).toBe('enchanted_SWORD');
        expect(gemTexture({ type: 'BLOODSTONE' })).toBe('BLOODSTONE');
    });

    it.each([true, false])('uses shared art after a refill (skip mode %s)', skipMode => {
        const view = Object.create(GridView.prototype);
        const sprite = vi.fn(() => ({ setDisplaySize() {} }));
        Object.assign(view, {
            skipMode, offsetX: 0, offsetY: 0, tileSize: 90, sprites: {},
            scene: { sys: {}, add: { sprite }, time: { delayedCall() {} }, tweens: { add() {} } },
            tokenContainer: { add() {} }, bindGemInput() {}
        });
        const items = Object.keys(SPECIALS).flatMap(type =>
            [false, ...Object.keys(SHAPES)].map(special => ({ type, special, id: type + special })));
        view.animateRefill({ newItems: items.map((item, col) => ({ row: 0, col, item })) });
        items.forEach((item, col) => {
            expect(sprite).toHaveBeenCalledWith(col * 90, skipMode ? 0 : -90, gemTexture(item));
        });
    });
});
