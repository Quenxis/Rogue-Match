/**
 * @file GridData.js
 * @description Core Logic for the Match-3 Grid. Handles state, swapping, and matching.
 * @dependencies EventBus, GridDetails
 */

import { EventBus } from '../core/EventBus.js';
import { BLOODSTONE, EVENTS, GAME_SETTINGS, GRID_SETTLE_MS } from '../core/Constants.js';
import { ITEM_TYPES, GridItem } from './GridDetails.js';
import { runManager } from '../core/RunManager.js';
import { shotSwap } from '../combat/Sharpshooter.js';
import { gemPool } from './GemBag.js';
import { planSpecials, transformSurvivors } from './SpecialGems.js';
import { movesSpecial } from './ShapeGems.js';

export class GridData {
    constructor(rows, cols, bag = runManager.gemBag, enchanted = runManager.enchanted) {
        this.gemPool = gemPool(bag);
        this.specialOdds = Object.fromEntries(Object.keys(bag).map(type => [type, enchanted[type] / bag[type]]));
        this.rows = rows;
        this.cols = cols;
        this.grid = []; // 2D Array: grid[row][col]
        this.matches = []; // array of matched groups
        this.isFastForward = false;
        this.isDestroyed = false;
        this.freeSetupUsed = false;
        this.shapeRun = !!runManager.shapeRun;
        this.shapeSequence = 0;

        // Expose to global scope for CombatManager logic
        window.grid = this;
        console.log('[GridData] Initialized and attached to window.grid');
    }

    destroy() {
        this.isDestroyed = true;
        this.canSpendMove = null;
        this.onSettled = null;
        if (window.grid === this) {
            delete window.grid;
        }
    }

    // --- MANIPULATION API FOR ENEMIES ---

    setFastForward(value) {
        this.isFastForward = value;
    }

    // --- MANIPULATION API FOR ENEMIES ---

    lockRandomGems(count, silent = false) {
        let available = [];
        this.grid.forEach((row, r) => {
            row.forEach((item, c) => {
                if (!item.isLocked && item.type !== BLOODSTONE.type && item.type !== ITEM_TYPES.EMPTY) {
                    available.push({ item, r, c });
                }
            });
        });

        let lockedItems = [];
        for (let i = 0; i < count && available.length > 0; i++) {
            const index = Math.floor(Math.random() * available.length);
            const entry = available.splice(index, 1)[0]; // {item, r, c}

            entry.item.isLocked = true;
            lockedItems.push({ r: entry.r, c: entry.c, id: entry.item.id }); // Store coord & ID

            EventBus.emit(EVENTS.GRID_ITEM_UPDATED, { item: entry.item, silent: silent });
        }
        return lockedItems;
    }

    trashRandomGems(count, silent = false) {
        let available = [];
        this.grid.forEach((row, r) => {
            row.forEach((item, c) => {
                if (!item.isTrash && !item.isLocked && item.type !== BLOODSTONE.type && item.type !== ITEM_TYPES.EMPTY) {
                    available.push({ item, r, c });
                }
            });
        });

        let trashedItems = [];
        for (let i = 0; i < count && available.length > 0; i++) {
            const index = Math.floor(Math.random() * available.length);
            const entry = available.splice(index, 1)[0];
            const item = entry.item;

            item.isTrash = true;
            item.special = false;
            item.infected = false;
            item.originalType = item.type; // Optional: if we want to revert? But usually permanent.
            item.type = 'TRASH'; // Or keep type but treat as trash?
            // Spec: "Mění typ drahokamu na bezbarvý/neutrální... Netvoří trojice."

            // Push to result list
            trashedItems.push({ r: entry.r, c: entry.c, id: item.id });

            EventBus.emit(EVENTS.GRID_ITEM_UPDATED, { item: item, silent: silent });
        }
        return trashedItems;
    }

    bloodstone() {
        for (let r = 0; r < this.grid.length; r++) {
            const c = this.grid[r].findIndex(t => t.type === BLOODSTONE.type);
            if (c >= 0) return { r, c, id: this.grid[r][c].id };
        }
        return null;
    }

    drawnGem(type, id) {
        const item = new GridItem(type, id);
        if (!this.shapeRun && this.specialOdds[type] && Math.random() < this.specialOdds[type]) item.special = true;
        return item;
    }

    initialize(stone = this.bloodstone()) {
        let attempts = 0;
        let valid = false;

        while (!valid && attempts < 100) {
            attempts++;
            this.grid = [];
            let idCounter = 0;
            const types = this.gemPool;

            for (let r = 0; r < this.rows; r++) {
                const row = [];
                for (let c = 0; c < this.cols; c++) {
                    let randomType;
                    do {
                        randomType = types[Math.floor(Math.random() * types.length)];
                    } while (this.wouldCauseMatch(r, c, randomType, row)); // Prevent pre-matches

                    row.push(this.drawnGem(randomType, `item_${idCounter++}`));
                }
                this.grid.push(row);
            }

            if (stone) this.grid[stone.r][stone.c] = new GridItem(BLOODSTONE.type, 'bloodstone');
            // Double check for any accidental matches
            if (this.getAllMatches().length === 0) {
                valid = true;
            } else {
                console.warn('Grid generation failed (matches found). Retrying...');
            }
        }

        // console.log('Grid Logic Initialized');
        // Debug print
        this.debugPrint();

        EventBus.emit(EVENTS.GRID_CREATED, {
            grid: this.getGridSnapshot(),
            rows: this.rows,
            cols: this.cols
        });
    }

    /**
     * Check if placing a type at (r, c) would cause a match of 3.
     */
    wouldCauseMatch(r, c, type, currentRow) {
        // NOTE: currentRow arg is mainly for initial generation where "grid" is incomplete.
        // During Refill/Game, currentRow IS this.grid[r], so we can check neighbors safely (if they exist).

        const itemAt = (rr, cc) => {
            if (this.isValidCoord(rr, cc)) {
                // If checking current row (rr === r) and this.grid[r] is undefined (Init phase),
                // use 'currentRow' array.
                if (rr === r && (!this.grid[rr] || !this.grid[rr][cc])) {
                    // Check if 'currentRow' has this index (it's being built)
                    // We only build left-to-right, so cc MUST be < current 'c'
                    if (currentRow && cc < currentRow.length) {
                        return currentRow[cc];
                    }
                    return null;
                }

                // Normal access
                if (this.grid[rr]) {
                    return this.grid[rr][cc];
                }
            }
            return null;
        };

        // Horizontal (Left)
        if (c >= 2) {
            const left1 = itemAt(r, c - 1);
            const left2 = itemAt(r, c - 2);
            if (left1 && left2 && left1.type === type && left2.type === type) return true;
        }
        // Horizontal (Right) - needed for Refill holes
        if (c < this.cols - 2) {
            const right1 = itemAt(r, c + 1);
            const right2 = itemAt(r, c + 2);
            if (right1 && right2 && right1.type === type && right2.type === type) return true;
        }
        // Horizontal (Middle) - Left & Right
        if (c >= 1 && c < this.cols - 1) {
            const left = itemAt(r, c - 1);
            const right = itemAt(r, c + 1);
            if (left && right && left.type === type && right.type === type) return true;
        }

        // Vertical (Up)
        if (r >= 2) {
            const up1 = itemAt(r - 1, c);
            const up2 = itemAt(r - 2, c);
            if (up1 && up2 && up1.type === type && up2.type === type) return true;
        }
        // Vertical (Down)
        if (r < this.rows - 2) {
            const down1 = itemAt(r + 1, c);
            const down2 = itemAt(r + 2, c);
            if (down1 && down2 && down1.type === type && down2.type === type) return true;
        }
        // Vertical (Middle)
        if (r >= 1 && r < this.rows - 1) {
            const up = itemAt(r - 1, c);
            const down = itemAt(r + 1, c);
            if (up && down && up.type === type && down.type === type) return true;
        }

        return false;
    }

    getGridSnapshot() {
        // Return simple copy for UI
        return this.grid.map(row => row.map(item => ({
            type: item.type,
            id: item.id,
            special: item.special,
            infected: item.infected,
            isLocked: item.isLocked,
            isTrash: item.isTrash
        })));
    }

    getItemAt(row, col) {
        if (this.isValidCoord(row, col)) {
            return this.grid[row][col];
        }
        return null;
    }

    isValidCoord(row, col) {
        return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
    }

    canExchange(r1, c1, r2, c2) {
        if (!this.isValidCoord(r1, c1) || !this.isValidCoord(r2, c2)
            || Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
        const movable = tile => tile && !tile.isLocked && !tile.isTrash && tile.type !== BLOODSTONE.type
            && tile.type !== 'TRASH' && tile.type !== ITEM_TYPES.EMPTY;
        return movable(this.grid[r1][c1]) && movable(this.grid[r2][c2]);
    }

    // Only for valid, non-scoring swaps. Both the preview and live swap use this price.
    setupCost(a, b) {
        if (!runManager.hasRelic('phantom_gloves')) return null;
        return !this.freeSetupUsed && !!a.special !== !!b.special ? 0 : 1;
    }

    async swapItems(r1, c1, r2, c2) {
        if (this.isDestroyed || this.canSpendMove?.() === false) return false;
        if (this.pendingResolution || !this.canExchange(r1, c1, r2, c2)) return false;
        const a = this.grid[r1][c1];
        const b = this.grid[r2][c2];
        this.grid[r1][c1] = b;
        this.grid[r2][c2] = a;
        const matches = this.findMatches();
        const scoring = matches.length > 0 || (this.shapeRun && movesSpecial(a, b));
        const cost = scoring ? 1 : this.setupCost(a, b);
        const swap = { r1, c1, r2, c2 };
        if (cost === 0) this.freeSetupUsed = true;
        EventBus.emit(EVENTS.ITEM_SWAPPED, { ...swap, free: cost === 0, accepted: cost !== null });

        if (scoring) {
            await this.handleMatchResolution(matches, true, swap);
            return true;
        }
        if (cost !== null) {
            await this.waitForResolution(this.finishSetup());
            return !this.isDestroyed;
        }
        this.grid[r1][c1] = a;
        this.grid[r2][c2] = b;
        EventBus.emit(EVENTS.ITEM_SWAP_REVERTED, swap);
        return false;
    }

    async finishSetup() {
        await new Promise(resolve => setTimeout(resolve, 300));
        if (!this.isDestroyed && !this.hasPossibleMoves()) await this.reshuffle();
    }

    handleMatchResolution(matches, directSwap = false, swap = null, options = {}) {
        const wave = this.resolveCascade(matches, directSwap, directSwap ? 1 : 0, swap, options);
        return this.waitForResolution(wave);
    }

    async waitForResolution(pending) {
        this.pendingResolution = pending;
        try {
            await pending;
        } finally {
            if (this.pendingResolution === pending) {
                this.pendingResolution = null;
                if (!this.isDestroyed) this.onSettled?.();
            }
        }
    }

    // A step or leap may score, but never spends a normal swap or triggers swap-only effects.
    moveBloodstone(start, end) {
        const { r: r1, c: c1 } = start;
        const { r: r2, c: c2 } = end;
        const stone = this.grid[r1][c1];
        this.grid[r1][c1] = this.grid[r2][c2];
        this.grid[r2][c2] = stone;
        EventBus.emit(EVENTS.BLOODSTONE_MOVED, { r1, c1, r2, c2 });
        const hits = this.findMatches();
        if (!hits.length) return this.waitForResolution(this.finishSetup());
        return this.handleMatchResolution(hits, false, null, { playerAction: true, placement: start });
    }

    // A confirmed Double Draw is one paid swap event and one wave, with no intermediate resolution.
    shoot(shot) {
        for (const [a, b] of shot.pairs) {
            const item = this.grid[a.r][a.c];
            this.grid[a.r][a.c] = this.grid[b.r][b.c];
            this.grid[b.r][b.c] = item;
        }
        const swap = shotSwap(shot);
        EventBus.emit(EVENTS.ITEM_SWAPPED, swap);
        return this.handleMatchResolution(shot.matches, true, swap);
    }

    exchangeReserve({ exchange, matches }) {
        const { r, c, type } = exchange;
        this.grid[r][c].type = type;
        const swap = { exchange, accepted: true };
        EventBus.emit(EVENTS.ITEM_SWAPPED, swap);
        return this.handleMatchResolution(matches, true, swap);
    }

    bloodPath(path) {
        return this.waitForResolution(this.resolveCascade(path.tiles, false, 0, null, { path, playerAction: true }));
    }

    // A targeted removal can trigger special gems and gravity, but is neither a swap nor a match.
    async removeGem({ r, c, id }) {
        const tile = this.getItemAt(r, c);
        if (this.isDestroyed || this.pendingResolution || !tile || tile.id !== id || tile.isLocked
            || tile.isTrash || tile.type === BLOODSTONE.type || tile.type === ITEM_TYPES.EMPTY) return false;
        const removed = { r, c, id, type: tile.type };
        await this.waitForResolution(this.resolveCascade([], false, 0, null, { removed, playerAction: true }));
        return true;
    }

    async resolveCascade(matches, directSwap = false, swapWave = directSwap ? 1 : 0,
        swap = null, { removed = null, path = null, placement, playerAction = swapWave > 0 } = {}) {
        matches = matches.concat(this.checkAdjacentTrash(matches));
        const cleared = removed ? [removed] : matches;
        const compass = directSwap && runManager.hasRelic('twisted_compass');
        // Skills can cause real matches without spending a swap or earning swap-only bonuses.
        const create = directSwap || !!placement || runManager.shapeCascades;
        const shapes = this.shapeRun && playerAction && !removed && !path ? { swap, placement, create } : null;
        const special = planSpecials(this.grid, cleared, compass ? swap : null, shapes);
        for (const { r, c } of special.unlocks) {
            const item = this.grid[r][c];
            item.isLocked = false;
            EventBus.emit(EVENTS.GRID_ITEM_UPDATED, { item });
        }

        // 1. Clear Matched Items
        cleared.concat(special.blasts).forEach(({ r, c }) => {
            if (this.grid[r][c].type !== ITEM_TYPES.EMPTY) {
                // Clear state
                this.grid[r][c].special = false;
                this.grid[r][c].infected = false;
                this.grid[r][c].isLocked = false;
                this.grid[r][c].isTrash = false;
                this.grid[r][c].type = ITEM_TYPES.EMPTY;
            }
        });

        // Reserve the landing cell before transformations and gravity.
        if (path) {
            const { start, tiles } = path;
            const end = tiles.at(-1);
            this.grid[end.r][end.c] = this.grid[start.r][start.c];
            this.grid[start.r][start.c] = new GridItem(ITEM_TYPES.EMPTY, 'vacated');
        }

        // 2. Emit Event AFTER clearing grid so listeners don't re-find the same gems
        // CRITICAL: Tell View about ALL matches (core + adjacent trash)
        const conversions = [];
        EventBus.emit(EVENTS.MATCHES_FOUND, {
            matches, removed, special, directSwap, swapWave, swap, path, beforeGravity: task => conversions.push(task)
        });

        // Keep targets stationary until the sparks land. Separate groups pick from the updated board.
        const animation = new Promise(resolve => setTimeout(resolve, this.isFastForward ? 1 : 300));
        for (const convert of conversions) {
            if (this.isDestroyed) return;
            await convert(this);
        }
        await animation;
        if (this.isDestroyed) return;
        const update = item => EventBus.emit(EVENTS.GRID_ITEM_UPDATED, { item });
        transformSurvivors(this.grid, special.triggers, update, directSwap);

        // The entire match has already scored. Give its reward a fresh identity so
        // the clearing animation, marked targets and old locks can't follow it.
        for (const { r, c, type, special: shape } of special.creations ?? []) {
            const item = new GridItem(type, 'shape_' + ++this.shapeSequence);
            item.special = shape;
            this.grid[r][c] = item;
            EventBus.emit(EVENTS.GRID_ITEM_UPDATED, { item, createdAt: { r, c } });
        }
        await this.settleGrid(special.blasts, swapWave, playerAction);
    }

    async settleGrid(blasts, swapWave, playerAction) {
        // Existing and incoming gems fall as one stack in each column.
        this.applyGravity();
        this.refill(blasts);
        await new Promise(resolve => setTimeout(resolve, this.isFastForward ? 1 : GRID_SETTLE_MS));
        if (this.isDestroyed) return;

        // 4. Check for Cascading Matches
        const newMatches = this.findMatches();
        if (newMatches.length > 0) {
            // console.log('Cascade Match Found! Resolving...');

            // CRITICAL: Tell the View to animate these matches!
            // EventBus.emit(EVENTS.MATCHES_FOUND, { matches: newMatches }); // MOVED to handleMatchResolution logic

            await this.resolveCascade(newMatches, false, swapWave ? swapWave + 1 : 0, null, { playerAction });
        } else {
            // MATCHING SETTLED - CHECK FOR DEADLOCK
            if (!this.hasPossibleMoves()) {
                console.log('No moves possible! Reshuffling...');
                await new Promise(resolve => setTimeout(resolve, 500)); // Delay for clarity
                if (this.isDestroyed) return;
                await this.reshuffle();
            }
        }
    }

    checkAdjacentTrash(matches) {
        const trashToDestroy = [];
        const checked = new Set(); // Prevent duplicates

        matches.forEach(({ r, c }) => {
            const neighbors = [
                { r: r - 1, c: c },
                { r: r + 1, c: c },
                { r: r, c: c - 1 },
                { r: r, c: c + 1 }
            ];

            neighbors.forEach(n => {
                if (this.isValidCoord(n.r, n.c)) {
                    const id = `${n.r},${n.c}`;
                    if (!checked.has(id)) {
                        checked.add(id);
                        const item = this.grid[n.r][n.c];
                        if (item.isTrash && item.type !== ITEM_TYPES.EMPTY) {
                            trashToDestroy.push({ r: n.r, c: n.c, type: 'TRASH' });
                        }
                    }
                }
            });
        });
        return trashToDestroy;
    }

    // Collect only movable gems that take part in an actual match after a legal adjacent swap.
    getMatchableIds() {
        const ids = new Set();
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                if (c + 1 < this.cols) this.canSwapSimulate(r, c, r, c + 1, ids);
                if (r + 1 < this.rows) this.canSwapSimulate(r, c, r + 1, c, ids);
            }
        }
        return [...ids];
    }

    hasPossibleMoves() {
        // Horizontal Swaps
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols - 1; c++) {
                if (this.canSwapSimulate(r, c, r, c + 1)) return true;
            }
        }
        // Vertical Swaps
        for (let c = 0; c < this.cols; c++) {
            for (let r = 0; r < this.rows - 1; r++) {
                if (this.canSwapSimulate(r, c, r + 1, c)) return true;
            }
        }
        return false;
    }

    canSwapSimulate(r1, c1, r2, c2, matchableIds = null) {
        if (this.shapeRun && !matchableIds && this.canExchange(r1, c1, r2, c2)
            && movesSpecial(this.grid[r1][c1], this.grid[r2][c2])) return true;
        const matches = this.matchesAfterSwap(r1, c1, r2, c2);
        if (matchableIds) {
            for (const match of matches) {
                if (!this.grid[match.r][match.c].isLocked) matchableIds.add(match.id);
            }
        }
        return matches.length > 0;
    }

    matchesAfterSwap(r1, c1, r2, c2) {
        if (!this.canExchange(r1, c1, r2, c2)) return [];
        const item1 = this.grid[r1][c1];
        const item2 = this.grid[r2][c2];

        if (item1.type === item2.type) return [];

        // Simulate
        this.grid[r1][c1] = item2;
        this.grid[r2][c2] = item1;

        try {
            return this.findMatches();
        } finally {
            this.grid[r1][c1] = item1;
            this.grid[r2][c2] = item2;
        }
    }

    async reshuffle(silent = false, depth = 0) {
        // console.log('Reshuffling Grid...');
        if (!silent) {
            EventBus.emit(EVENTS.SHOW_NOTIFICATION, { text: 'NO MOVES! SHUFFLING...', color: 0xff0000 });
        }

        let valid = false;
        let attempts = 0;
        const flatItems = [];

        // Extract content
        this.grid.forEach(row => row.forEach(item => {
            if (item.type === BLOODSTONE.type) return;
            flatItems.push({
                type: item.type,
                special: item.special,
                infected: item.infected,
                isLocked: item.isLocked,
                isTrash: item.isTrash,
                id: item.id
            });
        }));

        while (!valid && attempts < 100) {
            attempts++;
            // Shuffle flatItems
            for (let i = flatItems.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [flatItems[i], flatItems[j]] = [flatItems[j], flatItems[i]];
            }

            // Apply to grid temporarily
            let idx = 0;
            for (let r = 0; r < this.rows; r++) {
                for (let c = 0; c < this.cols; c++) {
                    if (this.grid[r][c].type === BLOODSTONE.type) continue;
                    const info = flatItems[idx++];
                    this.grid[r][c].type = info.type;
                    this.grid[r][c].special = info.special;
                    this.grid[r][c].infected = info.infected;
                    // CRITICAL: Must update Lock/Trash state for simulation to be valid!
                    this.grid[r][c].isLocked = info.isLocked;
                    this.grid[r][c].isTrash = info.isTrash;
                }
            }

            // Check matches and moves
            if (this.findMatches().length === 0) {
                if (this.hasPossibleMoves()) {
                    valid = true;
                }
            }
        }

        if (valid) {
            let idx = 0;
            for (let r = 0; r < this.rows; r++) {
                for (let c = 0; c < this.cols; c++) {
                    const item = this.grid[r][c];
                    if (item.type === BLOODSTONE.type) continue;
                    const info = flatItems[idx++];
                    item.type = info.type;
                    item.special = info.special;
                    item.infected = info.infected;
                    item.isLocked = info.isLocked;
                    item.isTrash = info.isTrash;
                    item.id = info.id;
                }
            }

            // Emit Update
            EventBus.emit(EVENTS.GRID_CREATED, {
                grid: this.getGridSnapshot(),
                rows: this.rows,
                cols: this.cols
            });
        } else if (depth < 1) {
            console.warn('Reshuffle failed to find valid config. Deadlock Protocol Initiated.');
            this.deadlockPurge(depth);
        } else {
            console.warn('Reshuffle failed after purge. Rebuilding grid safely.');
            for (let rebuildAttempt = 0; rebuildAttempt < 5; rebuildAttempt++) {
                this.initialize();
                if (this.findMatches().length === 0 && this.hasPossibleMoves()) {
                    break;
                }
            }
        }
    }

    deadlockPurge(depth = 0) {
        console.log('DEADLOCK PROTOCOL: Purging Grid...');
        EventBus.emit(EVENTS.SHOW_NOTIFICATION, { text: "GRID BLOCKED! PURGING...", color: 0xff0000 });

        // Purge all debuffs
        this.grid.forEach(row => {
            row.forEach(item => {
                if (item.type !== ITEM_TYPES.EMPTY) {
                    item.isLocked = false;
                    item.isTrash = false;
                    if (item.type === 'TRASH') {
                        // Restore to random valid gem? Or just reroll in next shuffle?
                        // If we leave it as TRASH type but !isTrash, it might act weird if not handled.
                        // Safest: Reroll type now or let reshuffle handle it if we change type here.
                        // Let's randomize it to a valid base type.
                        const types = this.gemPool;
                        item.type = types[Math.floor(Math.random() * types.length)];
                    }
                }
            });
        });

        // Trigger updates so View sees the purge?
        // Actually, immediately reshuffle. View will see the FINAL Result.
        // We might want a small delay? But logic is sync.
        // Let's just reshuffle immediately.

        this.applyGravity(); // Ensure gaps are at top (standardize)
        this.refill();       // FILL EMPTY TILES (Crucial fix for Empty Grid deadlock)
        this.reshuffle(true, depth + 1); // Silent Reshuffle with bounded depth to prevent infinite recursion
    }


    applyGravity() {
        const moves = []; // { id, fromRow, fromCol, toRow, toCol }

        // Process each column
        for (let c = 0; c < this.cols; c++) {
            let writeRow = this.rows - 1;

            // From bottom to top
            for (let r = this.rows - 1; r >= 0; r--) {
                const item = this.grid[r][c];

                if (item.type !== ITEM_TYPES.EMPTY && item.type !== BLOODSTONE.type) {
                    if (this.grid[writeRow][c].type === BLOODSTONE.type) writeRow--;
                    // If we have a gap below, move this item down
                    if (writeRow !== r) {
                        // Move item in grid
                        this.grid[writeRow][c] = item;
                        this.grid[r][c] = new GridItem(ITEM_TYPES.EMPTY, 'temp_empty');

                        moves.push({
                            id: item.id,
                            fromRow: r,
                            fromCol: c,
                            toRow: writeRow,
                            toCol: c
                        });
                    }
                    writeRow--;
                }
            }
        }

        if (moves.length > 0) {
            // console.log('Gravity applied', moves);
            EventBus.emit(EVENTS.GRID_GRAVITY, { moves });
            return moves.length;
        }
        return 0;
    }

    refill(blasts = []) {
        // A blast can set off any existing special, but its own replacements are ordinary.
        const plain = Array(this.cols).fill(0);
        for (const tile of blasts) plain[tile.c]++;
        const newItems = [];
        let idCounter = Date.now();

        const types = this.gemPool;

        for (let c = 0; c < this.cols; c++) {
            for (let r = 0; r < this.rows; r++) {
                if (this.grid[r][c].type === ITEM_TYPES.EMPTY) {
                    let randomType;
                    let valid = false;
                    let attempts = 0;

                    // Try to pick a type that doesn't match
                    do {
                        attempts++;
                        randomType = types[Math.floor(Math.random() * types.length)];

                        // Check if this type would cause a match
                        const causesMatch = this.wouldCauseMatch(r, c, randomType, this.grid[r]); // Note: wouldCauseMatch logic adjusted below

                        if (!causesMatch) {
                            valid = true; // No match, safe to place
                        } else {
                            // Causes match! 
                            // 50% chance to ACCEPT it anyway (Risk/Reward) -> Now Configurable
                            // 50% chance to REJECT and try again
                            if (Math.random() < GAME_SETTINGS.REFILL_MATCH_CHANCE) {
                                valid = true; // Accepted the risk
                            }
                            // Else valid=false, loop again to find another type
                        }
                    } while (!valid && attempts < 10);

                    const id = `item_${idCounter++}_${r}_${c}`;
                    const newItem = plain[c] > 0
                        ? new GridItem(randomType, id) : this.drawnGem(randomType, id);
                    // Shift+D sets at most one override per column in the current fight.
                    const forced = this.shapeRun && this.debugDrops?.get(c);
                    if (forced) {
                        newItem.type = forced.type || randomType;
                        newItem.special = forced.special;
                        this.debugDrops.delete(c);
                    }
                    if (plain[c] > 0) plain[c]--;
                    this.grid[r][c] = newItem;

                    newItems.push({
                        item: newItem,
                        row: r,
                        col: c
                    });
                }
            }
        }

        if (newItems.length > 0) {
            // console.log('Grid Refilled', newItems);
            EventBus.emit(EVENTS.GRID_REFILLED, { newItems });
        }
    }



    getAllMatches(cells = this.grid) {
        const matches = [];
        const uniqueSet = new Set();

        const addMatch = (r, c) => {
            const key = `${r},${c}`;
            if (!uniqueSet.has(key)) {
                uniqueSet.add(key);
                matches.push({ r, c });
            }
        };

        // Vertical matches
        for (let c = 0; c < this.cols; c++) {
            for (let r = 0; r < this.rows - 2; r++) {
                const item = cells[r][c];
                const type = item.type;
                if (type === ITEM_TYPES.EMPTY || item.isTrash || type === ITEM_TYPES.TRASH) continue;

                let matchLen = 1;
                while (r + matchLen < this.rows && cells[r + matchLen][c].type === type && !cells[r + matchLen][c].isTrash) {
                    matchLen++;
                }

                // Debug specific to Potion visual issues
                if (type === 'POTION' && matchLen >= 2) {
                    // console.log(`[DEBUG] Potential Vertical Potion Match at ${r},${c}. Len: ${matchLen}`);
                }

                if (matchLen >= 3) {
                    for (let i = 0; i < matchLen; i++) {
                        addMatch(r + i, c);
                    }
                    r += matchLen - 1; // Skip checked
                }
            }
        }

        // Horizontal matches
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols - 2; c++) {
                const item = cells[r][c];
                const type = item.type;
                if (type === ITEM_TYPES.EMPTY || item.isTrash || type === ITEM_TYPES.TRASH) continue;

                let matchLen = 1;
                while (c + matchLen < this.cols && cells[r][c + matchLen].type === type && !cells[r][c + matchLen].isTrash) {
                    matchLen++;
                }

                if (matchLen >= 3) {
                    for (let i = 0; i < matchLen; i++) {
                        addMatch(r, c + i);
                    }
                    c += matchLen - 1;
                }
            }
        }

        return matches;
    }

    findMatches() {
        // Return match coordinates WITH TYPES
        const coords = this.getAllMatches();
        return coords.map(c => ({
            r: c.r,
            c: c.c,
            id: this.grid[c.r][c.c].id,
            type: this.grid[c.r][c.c].type
        }));
    }

    debugPrint() {
        console.group('Grid State');
        const iconMap = {
            [ITEM_TYPES.SWORD]: '⚔️',
            [ITEM_TYPES.SHIELD]: '🛡️',
            [ITEM_TYPES.POTION]: '❤️',
            [ITEM_TYPES.COIN]: '💰',
            [ITEM_TYPES.MANA]: '💧',
            [ITEM_TYPES.EMPTY]: '⬛'
        };

        let output = '';
        for (let r = 0; r < this.rows; r++) {
            let rowStr = `${r} | `;
            for (let c = 0; c < this.cols; c++) {
                rowStr += (iconMap[this.grid[r][c].type] || '?') + ' ';
            }
            output += rowStr + '\n';
        }
        console.log(output);
        console.groupEnd();
    }

    checkDeadlock() {
        if (!this.hasPossibleMoves()) {
            console.log('Deadlock detected by external check (Start Turn). Reshuffling...');
            this.reshuffle();
            return true;
        }
        return false;
    }

    /**
     * Converts random non-trash/locked gems to a target type.
     * @param {number} count - Number of gems to convert
     * @param {string} targetType - Type to convert to (e.g. ITEM_TYPES.POTION)
     * @returns {number} - Number of gems actually converted
     */
    async transmuteRandomGems(count, targetType, options = {}) {
        if (!targetType) {
            // console.error('[DEBUG] TargetType is null!');
            return 0;
        }

        // 1. Find Candidates (Not Trash, Not Locked, Not already Target Type)
        const candidates = [];
        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const item = this.grid[r][c];
                // console.log(`[DEBUG] Check ${r},${c}: Locked=${item.isLocked}, Trash=${item.isTrash}, Type=${item.type}`);
                if (!item.isLocked && !item.isTrash && !item.special && !item.infected
                    && item.type !== BLOODSTONE.type && item.type !== ITEM_TYPES.EMPTY && item.type !== targetType) {
                    candidates.push({ r, c, id: item.id });
                }
            }
        }



        // 2. Shuffle Candidates
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }

        // 3. Select Top N
        const selected = candidates.slice(0, count);


        // OPTIONAL: Pre-modification animation callback (Async)
        if (options && options.preModificationCallback) {
            await options.preModificationCallback(selected);
        }

        if (this.isDestroyed) return [];

        // 4. Convert
        selected.forEach(({ r, c }, index) => {
            const item = this.grid[r][c];
            item.type = targetType;
            if (index === 0 && options.enchantFirst) item.special = true;
            // Trigger visual update for this specific item
            EventBus.emit(EVENTS.GRID_ITEM_UPDATED, { item: item });
        });

        // An in-match conversion is checked by the current cascade after gravity and refill.
        if (selected.length > 0 && !options?.duringMatch) {
            const matches = this.findMatches();
            if (matches.length > 0) {
                await this.handleMatchResolution(matches, false, null, { playerAction: !!options.playerAction });
            }
        }

        return selected;
    }
}
