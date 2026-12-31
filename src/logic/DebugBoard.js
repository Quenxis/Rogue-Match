import { bagTypes } from './GemBag.js';
import { SHAPES } from './ShapeGems.js';

// Shift+D only. A null row edits the next refill in a column, never the run's Gem Bag.
export function paintDebugGem(grid, r, c, type, special) {
    if (!grid.shapeRun || grid.isDestroyed || grid.pendingResolution) return 'Wait for an idle experiment board.';
    if (!Number.isInteger(c) || c < 0 || c >= grid.cols || (type && !bagTypes.includes(type))
        || (special && !Object.hasOwn(SHAPES, special))) return 'Invalid gem.';
    if (r === null) {
        grid.debugDrops ??= new Map();
        if (!type && !special) grid.debugDrops.delete(c);
        else grid.debugDrops.set(c, { type, special });
        return null;
    }

    const tile = grid.getItemAt(r, c);
    if (!tile || tile.isTrash || tile.isLocked || !bagTypes.includes(tile.type)) return 'Choose a movable gem.';
    const next = type || tile.type;
    if (next !== tile.type && grid.wouldCauseMatch(r, c, next, grid.grid[r])) {
        return 'Already a match. Try another type or keep the gem.';
    }
    const before = { type: tile.type, special: tile.special };
    tile.type = next;
    tile.special = special;
    if (!grid.hasPossibleMoves()) {
        Object.assign(tile, before);
        return 'Keep at least one legal move.';
    }
    return null;
}
