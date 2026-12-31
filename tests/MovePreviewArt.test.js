import { previewGroups, drawGroups } from '../src/view/MovePreviewArt.js';
import { blastColor } from '../src/view/BlastArt.js';
import { MatchPreviewView } from '../src/view/MatchPreviewView.js';
import { GridView } from '../src/view/GridView.js';
import { planSpecials } from '../src/logic/SpecialGems.js';

const view = { tileSize: 90, getX: c => 90 * c, getY: r => 90 * r };
const swap = { r1: 3, c1: 3, r2: 3, c2: 4 };

function board() {
    return Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => ({
        type: 'COIN', id: 8 * r + c
    })));
}

function graphics() {
    const fx = {};
    for (const method of ['beginPath', 'moveTo', 'lineTo', 'closePath', 'fillPath', 'strokePath',
        'lineStyle', 'fillStyle']) fx[method] = vi.fn().mockReturnThis();
    return fx;
}

describe('Gem-colored move preview', () => {
    it('keeps the source colors of both parts of a Nova combo at shared cells', () => {
        const grid = board();
        Object.assign(grid[3][3], { type: 'SWORD', special: 'nova' });
        Object.assign(grid[3][4], { type: 'MANA', special: 'bomb' });
        grid[4][3].type = 'SWORD';
        grid[7][7].type = 'SWORD';
        const groups = previewGroups([], planSpecials(grid, [], null, { swap }));
        const nova = groups.find(g => g.shape === 'nova');
        const bomb = groups.find(g => g.shape === 'bomb');
        expect(nova.color).toBe(blastColor('SWORD'));
        expect(bomb.color).toBe(blastColor('MANA'));
        for (const group of [nova, bomb]) expect(group.cells).toContainEqual({ r: 4, c: 3 });
        expect(nova.cells).toHaveLength(3);
        expect(bomb.cells).toHaveLength(9);
    });

    it('uses the combined area once and keeps chained beams, unlocks and Bloodstone separate', () => {
        const grid = board();
        for (const c of [3, 4]) grid[3][c].special = 'bomb';
        Object.assign(grid[2][3], { type: 'POTION', special: 'column' });
        grid[3][2].isLocked = true;
        grid[4][3].type = 'BLOODSTONE';
        const result = planSpecials(grid, [], null, { swap });
        const groups = previewGroups([], result);
        expect(groups.map(g => g.shape)).toEqual(['bomb', 'column', 'single']);
        expect(groups[0].cells).toContainEqual({ r: 3, c: 1 });
        expect(groups[0].cells).not.toContainEqual({ r: 3, c: 2 });
        expect(groups[1].color).toBe(blastColor('POTION'));
        expect(groups[2].cells).toEqual(result.unlocks);
        expect(groups.flatMap(g => g.cells)).not.toContainEqual({ r: 4, c: 3 });
    });

    it('outlines a triple without drawing dividers across its interior', () => {
        const cells = [1, 2, 3].map(c => ({ r: 2, c, type: 'SHIELD' }));
        const groups = previewGroups(cells, { blasts: [], triggers: [], unlocks: [] });
        const fx = graphics();
        drawGroups(fx, view, groups);
        expect(groups[0].color).toBe(blastColor('SHIELD'));
        expect(fx.fillPath).toHaveBeenCalledTimes(3);
        // The translucent cell fills have their own bevels. Only the outline should be continuous.
        const start = fx.lineStyle.mock.invocationCallOrder[0];
        const ends = [fx.moveTo, fx.lineTo].flatMap(method =>
            method.mock.calls.filter((_, i) => method.mock.invocationCallOrder[i] > start));
        expect(ends).toContainEqual([135, 138.5]);
        for (const [x, y] of ends) {
            if (x > 90 && x < 270) expect(Math.abs(y - 180)).toBeGreaterThan(40);
        }
    });

    it.each(['selected', 'projected'])('drops the %s art before a conversion without a cascade', mode => {
        const sprite = { getData: () => 1 };
        const grid = Object.assign(Object.create(GridView.prototype), {
            sprites: { a: sprite }, selectedTile: { sprite: mode === 'selected' ? sprite : {} },
            scene: {}, drag: {}, createToken: vi.fn()
        });
        const preview = new MatchPreviewView(grid);
        grid.matchPreview = preview;
        const layer = { destroy: vi.fn() };
        preview.selection = layer;
        if (mode === 'projected') preview.projection = { destroy: vi.fn() };
        grid.handleItemUpdate({ item: { id: 'a', type: 'POTION' }, silent: true });
        expect(layer.destroy).toHaveBeenCalledBefore(grid.createToken);
        expect(preview.projection).toBeNull();
        expect(grid.selectedTile).toBeNull();
        expect(grid.drag).toBeNull();
    });

    it('restores a projected swap on exit and the lifted gem on deselection', () => {
        const sprite = key => ({
            texture: { key }, alpha: 1, active: true, setAlpha(value) { this.alpha = value; }
        });
        const sprites = [sprite('SWORD'), sprite('MANA')];
        const projection = { add: vi.fn(), destroy: vi.fn() };
        const scene = { add: {
            container: () => projection,
            image: (x, y, key) => ({ x, y, key, width: 90, height: 90, setScale() { return this; } })
        } };
        const grid = Object.assign(Object.create(GridView.prototype), {
            ...view, scene, sprites, selectedTile: { sprite: sprites[0] }, tokenContainer: { add: vi.fn() }
        });
        const preview = new MatchPreviewView(grid);
        grid.matchPreview = preview;
        preview.selection = { active: true, setVisible: vi.fn(), destroy: vi.fn() };
        preview.conceal(sprites[0]);
        preview.drawSwap(graphics(), {
            matches: [], special: { triggers: [], blasts: [], unlocks: [] },
            projectedSwap: [{ r: 1, c: 0, id: 1 }, { r: 1, c: 1, id: 0 }]
        });
        expect(projection.add.mock.calls[1][0]).toMatchObject({ x: 90, y: 90, key: 'SWORD' });
        expect(grid.displayedGem(0)).toMatchObject({ x: 90, y: 90, key: 'SWORD' });
        expect(grid.displayedGem(1)).toMatchObject({ x: 0, y: 90, key: 'MANA' });
        expect(sprites.every(s => s.alpha > 0 && s.alpha < 0.01)).toBe(true);
        preview.clear();
        expect(grid.displayedGem(0)).toBe(sprites[0]);
        expect(grid.displayedGem(1)).toBe(sprites[1]);
        expect(projection.destroy).toHaveBeenCalledOnce();
        expect(sprites[1].alpha).toBe(1);
        expect(preview.selection.setVisible).toHaveBeenLastCalledWith(true);
        preview.clear(true);
        expect(preview.hidden.size).toBe(0);
        expect(sprites[0].alpha).toBe(1);
        expect(preview.selection).toBeNull();
    });
});
