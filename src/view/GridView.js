/**
 * @file GridView.js
 * @description Manages the visual representation (Sprites) of the grid and user input.
 * @dependencies Phaser, EventBus, GridData
 */

import { primaryPress } from './PointerInput.js';
import { EventBus } from '../core/EventBus.js';
import { EVENTS, ENTITIES, GAME_SETTINGS, GEM_DROP, GRID_SETTLE_MS } from '../core/Constants.js';
import { MatchPreviewView } from './MatchPreviewView.js';
import { animateSpecials, gemTexture } from './SpecialGemArt.js';
import { createBoardArt } from './BoardArt.js';
import { hasLongArrival, ordinaryTriples, playTripleSparks, tripleEase } from './TripleMatchArt.js';
import { startFormation } from './GemFormation.js';

const DEBUG = false;

export class GridView {
    /**
     * @param {Phaser.Scene} scene 
     * @param {number} x - Center X position of the grid
     * @param {number} y - Center Y position of the grid
     */
    constructor(scene, x, y) {
        this.scene = scene;
        this.gridCenterX = x;
        this.gridCenterY = y;
        this.tileSize = 55 * GAME_SETTINGS.GRID_SCALE; // Scaled Size
        this.sprites = {}; // Map: id -> Phaser.GameObjects.Sprite
        this.overlays = {}; // Map: id -> Phaser.GameObjects.Text/Sprite (Overlays like Locks)

        this.isInputLocked = false;
        this.isAnimating = false;
        this.selectedTile = null; // {r, c, sprite}
        this.matchPreview = new MatchPreviewView(this);
        this.animatingIds = new Set(); // Track sprites being animated (e.g. matches) to prevent Sync destruction

        // DEBUG: Unique Instance ID
        this.instanceId = Math.floor(Math.random() * 10000);
        // console.log(`[GridView] Created Instance ID: ${this.instanceId}`);

        // Create Container for Sprites
        this.tokenContainer = this.scene.add.container(0, 0);
        this.tokenContainer.setDepth(1); // Ensure it's above background but below UI? UI is depth 100.

        // Create Mask
        // Grid Dimensions: cols * tileSize, rows * tileSize
        // Position: Top-Left of grid is (gridCenterX - width/2, gridCenterY - height/2)
        // Note: Using hardcoded logic from createGridVisuals is risky if params change. 
        // Better to create mask in createGridVisuals.

        this.bindEvents();
        scene.input.on('pointerup', this.releaseGem, this);
        scene.input.on('pointerupoutside', this.cancelDrag, this);
        // DOM controls (Run stats) stop mouseup before Phaser receives pointerupoutside.
        this.outsideRelease = event => {
            if (this.drag && !this.drag.pointer.wasTouch && event.target !== scene.game.canvas) this.clearSelection();
        };
        scene.game.canvas.ownerDocument.addEventListener('mouseup', this.outsideRelease, true);
        this.endSelection = () => this.clearSelection();
        scene.game.events.on('blur', this.endSelection);
        EventBus.on(EVENTS.TURN_END, this.endSelection);
    }

    bindEvents() {
        this.createGridVisualsBind = this.createGridVisuals.bind(this);
        this.animateSwapBind = this.animateSwap.bind(this);
        this.animateSwapRevertBind = this.animateSwapRevert.bind(this);
        this.animateMatchesBind = this.animateMatches.bind(this);
        this.animateGravityBind = this.animateGravity.bind(this);
        this.animateRefillBind = this.animateRefill.bind(this);
        this.handleItemUpdateBind = this.handleItemUpdate.bind(this);

        EventBus.on(EVENTS.GRID_CREATED, this.createGridVisualsBind);
        EventBus.on(EVENTS.ITEM_SWAPPED, this.animateSwapBind);
        EventBus.on(EVENTS.ITEM_SWAP_REVERTED, this.animateSwapRevertBind);
        EventBus.on(EVENTS.BLOODSTONE_MOVED, this.animateSwapBind);
        EventBus.on(EVENTS.MATCHES_FOUND, this.animateMatchesBind);
        EventBus.on(EVENTS.GRID_GRAVITY, this.animateGravityBind);
        EventBus.on(EVENTS.GRID_REFILLED, this.animateRefillBind);
        EventBus.on(EVENTS.GRID_ITEM_UPDATED, this.handleItemUpdateBind);
        console.log('[GridView] BindEvents complete. Subscribed to GRID_ITEM_UPDATED.');
    }

    destroy() {
        this.destroyed = true;
        this.drag = null;
        this.scene?.input?.off('pointerup', this.releaseGem, this);
        this.scene?.input?.off('pointerupoutside', this.cancelDrag, this);
        if (this.endSelection) {
            this.scene.game.canvas.ownerDocument.removeEventListener('mouseup', this.outsideRelease, true);
            this.scene.game.events.off('blur', this.endSelection);
            EventBus.off(EVENTS.TURN_END, this.endSelection);
        }
        this.matchPreview?.clear(true);
        this.selectedTile = null;
        EventBus.off(EVENTS.GRID_CREATED, this.createGridVisualsBind);
        EventBus.off(EVENTS.ITEM_SWAPPED, this.animateSwapBind);
        EventBus.off(EVENTS.ITEM_SWAP_REVERTED, this.animateSwapRevertBind);
        EventBus.off(EVENTS.BLOODSTONE_MOVED, this.animateSwapBind);
        EventBus.off(EVENTS.MATCHES_FOUND, this.animateMatchesBind);
        EventBus.off(EVENTS.GRID_GRAVITY, this.animateGravityBind);
        EventBus.off(EVENTS.GRID_REFILLED, this.animateRefillBind);
        EventBus.off(EVENTS.GRID_ITEM_UPDATED, this.handleItemUpdateBind);

        this.tripleSparks?.stop();
        this.formation?.stop();
        this.blastWave?.stop();
        if (this.tokenContainer) {
            this.tokenContainer.destroy();
        }
        if (this.gridBackground) this.gridBackground.destroy();

        if (this.refillTimer) {
            this.refillTimer.remove(false);
            this.refillTimer = null;
        }
        if (this.unlockTimer) {
            this.unlockTimer.remove(false);
            this.unlockTimer = null;
        }
    }

    createGridVisuals({ grid, rows, cols }) {
        this.clearSelection();
        this.rows = rows;
        this.cols = cols;

        // Calculate top-left offset to center the grid
        this.offsetX = this.gridCenterX - (cols * this.tileSize) / 2 + this.tileSize / 2;
        this.offsetY = this.gridCenterY - (rows * this.tileSize) / 2 + this.tileSize / 2;

        const oldSprites = Object.values(this.sprites);
        this.sprites = {};
        const oldOverlays = Object.values(this.overlays);
        this.overlays = {};

        // --- Shuffle Animation Sequence ---

        // 1. Implode Old (if any)
        const duration = oldSprites.length > 0 ? 250 : 0;

        if (duration > 0) {
            this.scene.tweens.add({
                targets: oldSprites,
                scale: 0,
                duration: duration,
                ease: 'Back.in',
                onComplete: () => {
                    oldSprites.forEach(s => s.destroy());
                    // Also destroy overlays for cleanup?
                    // createGrid will overwrite this.overlays usually or we should clear them.
                    // Let's ensure old overlays are destroyed.
                    // Currently destroyOrphanOverlays or similar logic exists?
                    // Best to explicitly destroy old overlays if we are replacing everything.
                    // But overlays are tied to IDs. IDs persist? 
                    // Reshuffle keeps IDs mostly?
                    // No, reshuffle reassigns IDs in logic? No, id = info.id.
                    // So overlays might persist if IDs persist.
                    // But sprite instances change.
                    // Let's just create new sprites.
                    this.createTokensAndExplode(grid);
                }
            });

            // Also tween overlays if possible? 
            // Overlays are just text objects in `this.overlays`.
            if (oldOverlays.length > 0) {
                this.scene.tweens.add({
                    targets: oldOverlays,
                    scale: 0,
                    duration: duration,
                    ease: 'Back.in',
                    onComplete: () => {
                        // We don't destroy overlays here because logic keeps them?
                        // Actually, if we rebuild grid, we should rebuild overlays too.
                        // But GridView usually manages overlays via `addOverlay`.
                        // If we destroy tokens, overlays might be orphaned visually.
                        // Let's just hide/destroy them.
                        oldOverlays.forEach(o => o.destroy());
                    }
                });
            }

        } else {
            this.createTokensAndExplode(grid);
        }
    }

    refreshBoardArt() {
        if (this.destroyed || !this.cols) return;
        this.gridBackground?.destroy();
        this.gridBackground = createBoardArt(this);
    }

    createTokensAndExplode(grid) {
        this.refreshBoardArt();

        // Create Items
        grid.forEach((row, r) => {
            row.forEach((item, c) => {
                const sprite = this.createToken(r, c, item);
                if (sprite) {
                    sprite.setScale(0);
                    this.scene.tweens.add({
                        targets: sprite,
                        scale: 1, // displaySize logic usually handles setScale(1) to match 50x50?
                        // Wait, createToken sets displaySize(50,50).
                        // setScale(0) overrides.
                        // Tween to scale 1 might reset displaySize if not careful?
                        // Phaser: setDisplaySize sets scale.
                        // So tweening scale from 0 to 'targetScale' is better.
                        // displaySize 50 / textureSize = targetScale.
                        // Let's use displayWidth/height tween? Or just scale.
                        // Easier: setDisplaySize(0,0) -> tween to 50,50.
                        displayWidth: 50 * GAME_SETTINGS.GRID_SCALE,
                        displayHeight: 50 * GAME_SETTINGS.GRID_SCALE,
                        duration: 300,
                        ease: 'Back.out',
                        delay: Math.random() * 100 // Stagger
                    });
                }
            });
        });

        // Setup Mask
        const width = this.cols * this.tileSize;
        const height = this.rows * this.tileSize;

        // Correct Top-Left calculation (border, not center of first tile)
        const startX = this.gridCenterX - (width / 2);
        const startY = this.gridCenterY - (height / 2);

        const shape = this.scene.make.graphics();
        shape.fillStyle(0xffffff);
        shape.fillRect(startX, startY, width, height);

        const mask = shape.createGeometryMask();
        this.tokenContainer.setMask(mask);
    }

    bindGemInput(sprite, row, col, id) {
        sprite.setInteractive();
        sprite.setData('row', row);
        sprite.setData('col', col);
        sprite.setData('id', id);
        sprite.on('pointerdown', pointer => {
            if (this.drag && this.drag.pointer !== pointer) return;
            this.handleInput(sprite, pointer);
        });
        sprite.on('pointerover', () => {
            if (this.scene.combatView?.reservePanel?.active) return;
            const panel = this.scene.combatView?.shotPanel;
            if (panel?.active) panel.hover(sprite);
            else this.matchPreview.show(sprite);
        });
        sprite.on('pointerout', () => {
            if (this.scene.combatView?.reservePanel?.active) return;
            const panel = this.scene.combatView?.shotPanel;
            if (panel?.active) panel.hover(null);
            else if (!this.scene.combatView?.ragePanel?.targeting) this.matchPreview.clear();
        });
    }

    createToken(r, c, item, silent = false) {
        // FIX: Handle EMPTY items by destroying existing sprite and returning null
        if (item.type === 'EMPTY') {
            if (this.sprites[item.id]) {
                this.sprites[item.id].destroy();
                delete this.sprites[item.id];
            }
            return null;
        }

        const x = this.getX(c);
        const y = this.getY(r);

        // --- DETERMINE TEXTURE ---
        // Masquerade Logic: If silent & Trash, show Original Type.
        let textureKey = gemTexture(item);
        if ((item.isTrash || item.type === 'TRASH') && item.originalType && silent) {
            textureKey = item.originalType;
        }

        const sprite = this.scene.add.sprite(x, y, textureKey);
        this.tokenContainer.add(sprite);

        // DEFAULT SCALING (Applies to Gems and Masquerade)
        const maxDim = 50 * GAME_SETTINGS.GRID_SCALE;
        const scale = Math.min(maxDim / sprite.width, maxDim / sprite.height);
        sprite.setScale(scale);

        // Helper for Trash Scaling (used later)
        const applyTrashTexture = (s) => {
            s.setTexture('trash');
            const maxDimT = 50 * GAME_SETTINGS.GRID_SCALE;
            const scaleT = Math.min(maxDimT / s.width, maxDimT / s.height);
            s.setScale(scaleT);
            s.clearTint();
        };

        // --- VISUAL MODS (Immediate or Delayed) ---
        if (item.isTrash || item.type === 'TRASH') {
            if (!silent) {
                // Immediate Reveal (Load Game or Re-render)
                applyTrashTexture(sprite);
            } else {
                // Silent Mode: Keep Masquerade (already scaled above), set timer
                this.scene.time.delayedCall(600, () => {
                    if (sprite && sprite.scene && (item.isTrash || item.type === 'TRASH')) {
                        // console.log(`[GridView] Self-Revealing Trash for ${item.id}`);
                        applyTrashTexture(sprite);
                        // Optional: Small bounce effect
                        this.scene.tweens.add({
                            targets: sprite,
                            scaleX: sprite.scaleX * 1.2,
                            scaleY: sprite.scaleY * 1.2,
                            duration: 100,
                            yoyo: true
                        });
                    }
                });
            }
        }

        this.bindGemInput(sprite, r, c, item.id);

        if (this.sprites[item.id]) {
            this.sprites[item.id].destroy();
        }

        this.sprites[item.id] = sprite;

        // 2. LOCKED: Add Overlay
        if (item.isLocked) {
            // Updated to use 'lock' texture via addOverlay helper
            const overlay = this.addOverlay(item.id, x, y, 'lock');
            if (silent && overlay) {
                overlay.setAlpha(0);
            }
        } else {
            this.removeOverlay(item.id);
        }

        // DEBUG: Draw Hitbox
        if (DEBUG) {
            if (!this.debugRects) this.debugRects = {};
            const debugGraphics = this.scene.add.graphics();
            debugGraphics.lineStyle(2, 0xff0000);
            debugGraphics.strokeRect(x - 25, y - 25, 50, 50); // Assumes 50x50 display size
            this.tokenContainer.add(debugGraphics);
            this.debugRects[item.id] = debugGraphics;
        }
    }

    getX(col) {
        return this.offsetX + col * this.tileSize;
    }

    getY(row) {
        return this.offsetY + row * this.tileSize;
    }

    // ID-based marks follow a preview. Input and combat keep using the real sprites.
    displayedGem(id) {
        return this.matchPreview.projected.get(id) ?? this.sprites[id];
    }

    cancelDrag(pointer) {
        if (this.drag?.pointer === pointer) this.clearSelection();
    }

    releaseGem(pointer, over = []) {
        if (!this.drag || this.drag.pointer !== pointer) return;
        const { tile } = this.drag;
        this.drag = null;
        if (this.selectedTile !== tile) return;
        const { gridLogic: grid, combatView: hud, combatManager: combat } = this.scene;
        const target = over[0];
        if (!primaryPress(pointer) || pointer.event?.type === 'touchcancel' || this.isInputLocked
            || grid.pendingResolution || !combat.canInteract() || combat.skillSystem.targetSkill
            || hud?.shotPanel?.active || hud?.reservePanel?.active || hud?.ragePanel?.targeting
            || !tile.sprite.active || grid.getItemAt(tile.r, tile.c)?.id !== tile.sprite.getData('id')) {
            return this.clearSelection();
        }
        if (target === tile.sprite) return; // A tap keeps the selection for a second click.
        if (!target?.active || !Object.values(this.sprites).includes(target)) return this.clearSelection();
        const r = target.getData('row');
        const c = target.getData('col');
        if (grid.getItemAt(r, c)?.id !== target.getData('id') || !grid.canExchange(tile.r, tile.c, r, c)) {
            return this.clearSelection();
        }
        this.handleInput(target, pointer);
    }

    clearSelection() {
        this.drag = null;
        this.matchPreview.clear(true);
        this.selectedTile = null;
    }

    handleInput(sprite, pointer) {
        if (!primaryPress(pointer) || this.scene.combatView?.shotPanel?.ready) return;
        if (this.scene.combatView?.reservePanel?.active) return;
        this.matchPreview.clear();
        if (this.isInputLocked || this.scene.gridLogic.pendingResolution) {
            console.log('Input ignored: Locked');
            return;
        }
        if (window.combat && !window.combat.canInteract()) {
            console.log('Input ignored: Grid Busy or Not Player Turn');
            return;
        }

        const panel = this.scene.combatView?.shotPanel;
        if (panel?.active) {
            panel.press(sprite);
            return;
        }
        if (this.scene.combatView?.ragePanel?.press(sprite, pointer)) return;
        const skills = this.scene.combatManager?.skillSystem;
        if (skills?.targetSkill) {
            skills.execute(skills.targetSkill, {
                r: sprite.getData('row'), c: sprite.getData('col'), id: sprite.getData('id')
            });
            return;
        }

        // MOVES CHECK: Swapping requires moves
        if (window.combat && window.combat.turn === ENTITIES.PLAYER && window.combat.currentMoves <= 0) {
            console.log('Input ignored: No Moves');

            // Visual Feedback for No Moves
            const text = this.scene.add.text(sprite.x, sprite.y - 40, "NO MOVES!", {
                font: 'bold 24px Verdana',
                fill: '#ff0000',
                stroke: '#000000',
                strokeThickness: 3
            }).setOrigin(0.5).setDepth(200).setResolution(2);

            this.scene.tweens.add({
                targets: text,
                y: sprite.y - 80,
                alpha: 0,
                duration: 1000,
                ease: 'Power2',
                onComplete: () => text.destroy()
            });

            // Shake button hint
            if (window.combat.endTurnBtn) {
                this.scene.tweens.killTweensOf(window.combat.endTurnBtn);
                window.combat.endTurnBtn.setScale(1);

                this.scene.tweens.add({
                    targets: window.combat.endTurnBtn,
                    scale: 1.2,
                    yoyo: true,
                    duration: 100,
                    repeat: 1,
                    onComplete: () => {
                        window.combat.endTurnBtn.setScale(1);
                    }
                });
            }
            return; // Stop processing if no moves
        }

        const r = sprite.getData('row');
        const c = sprite.getData('col');
        const first = this.selectedTile;
        if (first) this.clearSelection();
        if (first?.sprite === sprite) return;
        if (!first || first.sprite.active === false || Math.abs(first.r - r) + Math.abs(first.c - c) !== 1) {
            this.selectedTile = { r, c, sprite };
            this.drag = { pointer, tile: this.selectedTile };
            this.matchPreview.select(this.selectedTile);
            return;
        }

        this.setInteractionLock(true);
        const grid = this.scene.gridLogic;
        grid.swapItems(first.r, first.c, r, c).then(() => {
            // A lethal swap may settle after shutdown or during the next battle.
            if (this.destroyed || grid.isDestroyed || this.scene.gridLogic !== grid) return;
            this.setInteractionLock(false);
        });
    }

    setInteractionLock(isLocked) {
        if (isLocked) {
            this.clearSelection();
            // Immediate Lock
            if (this.unlockTimer) {
                this.unlockTimer.remove(false);
                this.unlockTimer = null;
            }
            this.isInputLocked = true;
            this.isAnimating = true; // Sync
            // console.trace(`[GridView ${ this.instanceId }] Interaction LOCKED(Source trace)`);
            if (window.combat) window.combat.emitState();
        } else {
            // Delayed Unlock (Debounce) to bridge gaps between animations (e.g. Match -> Gravity)
            if (this.unlockTimer) this.unlockTimer.remove(false);
            this.unlockTimer = this.scene.time.delayedCall(200, () => {
                const wasAnimating = this.isAnimating;
                this.isInputLocked = false;
                this.isAnimating = false; // Sync
                // console.log(`[GridView ${this.instanceId}] Unlock Timer Fired.IsAnimating: ${wasAnimating} -> false.Emitting State...`);
                if (window.combat) window.combat.emitState();
                this.unlockTimer = null;
            });
        }
    }

    animateSwap({ r1, c1, r2, c2, second, shot, exchange }) {
        if (exchange) {
            const sprite = this.sprites[exchange.id];
            if (sprite) {
                sprite.setTexture(exchange.type);
                sprite.setScale(50 * GAME_SETTINGS.GRID_SCALE / Math.max(sprite.width, sprite.height));
            }
            if (!this.skipMode) this.scene.combatView?.reservePanel?.receive(exchange);
            return;
        }
        if (second) this.animateSwap({ ...second, shot });
        const duration = shot ? 155 : 300;
        const item1 = window.grid.getItemAt(r2, c2); // Note: Logic already swapped, so check NEW positions
        const item2 = window.grid.getItemAt(r1, c1);

        // We need to find sprites by ID to be robust, or map from coords?
        // Let's rely on Logic data being updated.
        const gridItem1 = window.grid.grid[r1][c1];
        const gridItem2 = window.grid.grid[r2][c2];

        const sprite1 = this.sprites[gridItem1.id];
        const sprite2 = this.sprites[gridItem2.id];

        // Update internal data
        sprite1.setData('row', r1);
        sprite1.setData('col', c1);
        sprite2.setData('row', r2);
        sprite2.setData('col', c2);

        // Debug Rects
        const rect1 = (DEBUG && this.debugRects) ? this.debugRects[gridItem1.id] : null;
        const rect2 = (DEBUG && this.debugRects) ? this.debugRects[gridItem2.id] : null;

        // Tween
        this.scene.tweens.add({
            targets: sprite1,
            x: this.getX(c1),
            y: this.getY(r1),
            duration,
            ease: 'Power2'
        });

        if (rect1) {
            // Graphics clears? No, graphics is absolute. Need to clear and redraw or move?
            // Graphics object position is 0,0 usually. We drew at X,Y.
            // Moving graphics object is easier if we drew at 0,0 and moved object.
            // But we drew at X,Y relative to 0,0 graphics object.
            // Actually, created new graphics for each token.
            // Let's destroy and redraw? Or just assume static for now?
            // Better: Move graphics object? 
            // In createToken: debugGraphics is at 0,0. Drawn at x,y.
            // We should have cleared and drawn at 0,0 and set x,y of graphics.
            // Let's fix createToken logic in next step or ignore movement for debug?
            // If debug doesn't move, it's confusing.

            // Tweens can't easily animate drawn shapes inside graphics unless we redraw in update.
            // Hack: Just hide them during animation or redraw at end?
            rect1.clear();
            rect1.lineStyle(2, 0xff0000);
            rect1.strokeRect(this.getX(c1) - 25, this.getY(r1) - 25, 50, 50);

            // This won't animate. It will jump. That's fine for debug.
        }
        if (rect2) {
            rect2.clear();
            rect2.lineStyle(2, 0xff0000);
            rect2.strokeRect(this.getX(c2) - 25, this.getY(r2) - 25, 50, 50);
        }

        this.scene.tweens.add({
            targets: sprite2,
            x: this.getX(c2),
            y: this.getY(r2),
            duration,
            ease: 'Power2'
        });
    }

    animateSwapRevert({ r1, c1, r2, c2 }) {
        const gridItem1 = window.grid.grid[r1][c1];
        const gridItem2 = window.grid.grid[r2][c2];

        const sprite1 = this.sprites[gridItem1.id];
        const sprite2 = this.sprites[gridItem2.id];

        // Update internal data (Restore original positions)
        sprite1.setData('row', r1);
        sprite1.setData('col', c1);
        sprite2.setData('row', r2);
        sprite2.setData('col', c2);

        // Tween back
        this.scene.tweens.add({
            targets: sprite1,
            x: this.getX(c1),
            y: this.getY(r1),
            duration: 300,
            ease: 'Power2'
        });

        this.scene.tweens.add({
            targets: sprite2,
            x: this.getX(c2),
            y: this.getY(r2),
            duration: 300,
            ease: 'Power2',
            onComplete: () => {
                this.setInteractionLock(false); // Unlock input
                this.syncVisuals(); // Safety sync
            }
        });
    }

    setSkipMode(enabled) {
        this.skipMode = enabled;
        if (enabled) {
            this.skipAnimations();
        }
    }

    animateMatches({ matches, removed, special, path, swap }) {
        if (!this.scene || !this.scene.sys) return;
        if (path) {
            const sprite = this.sprites[path.start.id];
            const end = path.tiles.at(-1);
            if (sprite) {
                sprite.setData('row', end.r);
                sprite.setData('col', end.c);
                if (this.skipMode) sprite.setPosition(this.getX(end.c), this.getY(end.r));
                else {
                    this.scene.tweens.chain({
                        targets: sprite,
                        tweens: path.tiles.map(t => ({
                            x: this.getX(t.c), y: this.getY(t.r), duration: 240 / path.tiles.length
                        }))
                    });
                }
            }
        }
        // The last consumed gem now shares its coordinates with the landing stone.
        const clearedItem = coord => path && coord.id != null ? coord : window.grid.grid[coord.r][coord.c];
        const triples = !this.skipMode && !removed && !path ? ordinaryTriples(matches, special?.triggers) : null;
        this.formation?.stop();
        let leapMatches;
        if (!this.skipMode && !this.scene.gridLogic?.isFastForward && special?.creations?.length) {
            // A Bloodstone leap is emitted separately from a normal swap. Let the incoming gem land first.
            if (!swap && hasLongArrival(this, matches)) {
                leapMatches = new Set(matches.filter(tile => tile.type !== 'TRASH' && !triples?.has(tile)));
            }
            this.formation = startFormation(this, matches, special.creations, swap?.shot || leapMatches?.size);
        }
        if (removed) matches = [removed];
        this.blastWave?.stop();
        let impacts;
        if (special) {
            matches = matches.concat(special.blasts);
            if (!this.skipMode) {
                const late = swap?.shot || (!swap && hasLongArrival(this, special.triggers));
                impacts = animateSpecials(this, special.triggers, special.combo, matches, late);
            }
        }
        // If skipping, destroy instantly
        if (this.skipMode) {
            matches.forEach(coord => {
                const currentItem = clearedItem(coord);
                if (currentItem && this.sprites[currentItem.id]) {
                    this.sprites[currentItem.id].destroy();
                    delete this.sprites[currentItem.id];
                }
            });
            return;
        }

        this.setInteractionLock(true); // Lock

        // A simultaneous match of the Nova's type must stay visible until the shared flash.
        if (triples && impacts) {
            for (const tile of triples) {
                if (impacts.get(tile.r * this.cols + tile.c)?.link) triples.delete(tile);
            }
        }
        const lateArrival = triples?.size && (swap?.shot || hasLongArrival(this, triples));
        if (triples?.size) {
            this.tripleSparks?.stop();
            this.tripleSparks = playTripleSparks(this, triples, lateArrival);
        }

        matches.forEach(coord => {
            const currentItem = clearedItem(coord);

            if (currentItem && this.sprites[currentItem.id]) {
                const sprite = this.sprites[currentItem.id];
                const id = currentItem.id;
                this.animatingIds.add(id);

                // FIX: Immediately remove overlay/lock on match start
                this.removeOverlay(id);

                // FIX: Immediately clear Trash tint on match start
                sprite.clearTint();

                const triple = triples?.has(coord);
                const lateClear = swap?.shot || (triple && lateArrival) || leapMatches?.has(coord);
                // Keep collateral visible until the front reaches it, within the original 300 ms clear window.
                const hit = !triple && impacts?.get(coord.r * this.cols + coord.c);
                const delay = hit ? hit.delay : lateClear ? 155 : 0;
                this.scene.tweens.add({
                    targets: sprite,
                    scaleX: 0,
                    scaleY: 0,
                    alpha: 0,
                    ease: triple ? tripleEase : 'Linear',
                    delay,
                    duration: hit ? 85 : lateClear ? 120 : 200,
                    onComplete: () => {
                        this.animatingIds.delete(id);
                        if (this.sprites[id]) {
                            this.sprites[id].destroy();
                            delete this.sprites[id];
                        }
                    }
                });
            }
        });
    }

    animateGravity({ moves }) {
        if (!this.scene || !this.scene.sys) return;
        if (this.skipMode) {
            moves.forEach(move => {
                const sprite = this.sprites[move.id];
                if (sprite) {
                    sprite.setData('row', move.toRow);
                    sprite.setData('col', move.toCol);
                    sprite.y = this.getY(move.toRow); // Snap
                }
            });
            return;
        }

        // moves: [{ id, fromRow, fromCol, toRow, toCol }]
        moves.forEach(move => {
            const sprite = this.sprites[move.id];
            if (sprite) {
                // Update internal data
                sprite.setData('row', move.toRow);
                sprite.setData('col', move.toCol);

                const overlay = this.overlays[move.id];
                const tweenTargets = [sprite];
                if (overlay) {
                    tweenTargets.push(overlay);
                }

                this.scene.tweens.add({
                    targets: tweenTargets,
                    y: this.getY(move.toRow),
                    ...GEM_DROP
                });
            }
        });
    }

    animateRefill({ newItems }) {
        if (!this.scene || !this.scene.sys) return;
        if (this.skipMode) {
            newItems.forEach(entry => {
                const { item, row, col } = entry;
                const targetY = this.getY(row);
                const x = this.getX(col);

                const sprite = this.scene.add.sprite(x, targetY, gemTexture(item));
                this.tokenContainer.add(sprite);
                sprite.setDisplaySize(50 * GAME_SETTINGS.GRID_SCALE, 50 * GAME_SETTINGS.GRID_SCALE);
                this.bindGemInput(sprite, row, col, item.id);

                if (this.sprites[item.id]) this.sprites[item.id].destroy();
                this.sprites[item.id] = sprite;
            });
            return;
        }

        // Gravity leaves a contiguous gap at the top. Move each column as one stack so
        // lower gems never pass through those above them, even on a full-column refill.
        const heights = new Map();
        for (const { col, row } of newItems) {
            heights.set(col, Math.max(heights.get(col) ?? 0, row + 1));
        }
        newItems.forEach(entry => {
            const { item, row, col } = entry;

            const startY = this.getY(row - heights.get(col));
            const targetY = this.getY(row);
            const x = this.getX(col);

            const sprite = this.scene.add.sprite(x, startY, gemTexture(item));
            this.tokenContainer.add(sprite);
            sprite.setDisplaySize(50 * GAME_SETTINGS.GRID_SCALE, 50 * GAME_SETTINGS.GRID_SCALE);
            this.bindGemInput(sprite, row, col, item.id);

            if (this.sprites[item.id]) {
                this.sprites[item.id].destroy();
            }
            this.sprites[item.id] = sprite;

            this.scene.tweens.add({ targets: sprite, y: targetY, ...GEM_DROP });
        });

        // Unlock input after everything settles
        if (this.refillTimer) this.refillTimer.remove();
        this.refillTimer = this.scene.time.delayedCall(GRID_SETTLE_MS, () => {
            // Perform a self-healing sync to ensure no ghosts exist
            this.syncVisuals();
            this.setInteractionLock(false);
            this.refillTimer = null;
        });
    }



    /**
     * Instantly finish all grid animations and sync state.
     */
    skipAnimations() {
        if (!this.scene || !this.scene.sys) return;
        console.log('Skipping/Fast-forwarding animations...');
        this.tripleSparks?.stop();
        this.formation?.stop();
        this.blastWave?.stop();

        // Kill all tweens on sprites
        Object.values(this.sprites).forEach(sprite => {
            this.scene.tweens.killTweensOf(sprite);
        });

        // CRITICAL FIX: Clear animatingIds so syncVisuals doesn't protect "dead" animations
        this.animatingIds.clear();

        // Kill refill timer
        if (this.refillTimer) {
            this.refillTimer.remove(false);
            this.refillTimer = null;
        }

        // Force Sync immediately
        this.syncVisuals();
        this.setInteractionLock(false);
    }

    syncVisuals() {
        if (!this.scene || !this.scene.sys) return;
        const logicGrid = window.grid.grid;
        const validIds = new Set();
        const occupiedCells = {}; // "r,c" -> itemId

        // 1. Validate Logic
        logicGrid.forEach((row, r) => {
            row.forEach((item, c) => {
                if (item.type !== 'EMPTY') {
                    validIds.add(item.id);
                    occupiedCells[`${r},${c} `] = item.id;

                    // Ensure sprite exists
                    if (!this.sprites[item.id]) {
                        console.log(`Sync: Creating missing sprite ${item.id} at ${r},${c} `);
                        this.createToken(r, c, item);
                    }

                    const sprite = this.sprites[item.id];
                    sprite.setAlpha(1); // Ensure visible
                    sprite.setDisplaySize(50 * GAME_SETTINGS.GRID_SCALE, 50 * GAME_SETTINGS.GRID_SCALE); // Reset size correctly

                    // Fix Data (Logic is truth)
                    sprite.setData('row', r);
                    sprite.setData('col', c);

                    // Fix Position
                    const expectedX = this.getX(c);
                    const expectedY = this.getY(r);

                    if (Math.abs(sprite.x - expectedX) > 2 || Math.abs(sprite.y - expectedY) > 2) {
                        // console.log(`Sync: Correcting sprite pos ${ item.id }.`);
                        sprite.x = expectedX;
                        sprite.y = expectedY;
                    }
                }
            });
        });

        // 2. Destroy Orphans and Ghosts
        Object.keys(this.sprites).forEach(id => {
            // Check validity (Loose equality for string/number safety)
            let isValid = false;
            // Iterate Set to check (safer than cast sometimes)
            if (validIds.has(id) || validIds.has(Number(id)) || validIds.has(String(id))) {
                isValid = true;
            }

            if (!isValid) {
                // Protect animating sprites (e.g. dying matches)
                if (this.animatingIds.has(id)) {
                    // console.log(`Sync: Skipping destruction of animating sprite ${ id } `);
                    return;
                }

                // console.log(`Sync: Destroying Orphan Sprite ${id} `);
                this.sprites[id].destroy();
                if (this.debugRects && this.debugRects[id]) this.debugRects[id].destroy();
                delete this.sprites[id];
            }
        });

        // 3. Destroy Orphan Overlays
        // Overlays are indexed by ID same as sprites
        Object.keys(this.overlays).forEach(id => {
            let isValid = false;
            if (validIds.has(id) || validIds.has(Number(id)) || validIds.has(String(id))) {
                isValid = true;
            }

            if (!isValid) {
                this.overlays[id].destroy();
                delete this.overlays[id];
            }
        });
    }
    handleItemUpdate({ item, silent = false, createdAt }) {
        if (!item) return;
        // Outbreak can replace a selected token without starting a cascade.
        if (this.selectedTile && (this.selectedTile.sprite === this.sprites[item.id] || this.matchPreview.projection)) {
            this.clearSelection();
        }
        if (createdAt) {
            this.createToken(createdAt.r, createdAt.c, item);
            const gem = this.sprites[item.id];
            if (this.skipMode || this.scene.gridLogic?.isFastForward) this.formation?.stop();
            else this.formation?.reveal();
            if (!this.skipMode) {
                const scale = gem.scaleX;
                this.scene.tweens.add({
                    targets: gem, scale: { from: scale * 0.5, to: scale }, ease: 'Back.out', duration: 230
                });
            }
            return;
        }

        // console.log(`[GridView] handleItemUpdate (Legacy) for Item ${item.id} (${item.type})`);

        // Re-create token to reflect new state (Lock/Trash)
        // Wait, item has ID. We have sprites[id].
        const sprite = this.sprites[item.id];
        if (sprite) {
            const r = sprite.getData('row');
            const c = sprite.getData('col');
            this.createToken(r, c, item, silent);
            const newSprite = this.sprites[item.id];

            // Pop Animation
            if (!silent && newSprite) {
                this.scene.tweens.add({
                    targets: newSprite,
                    scale: { from: newSprite.scaleX * 0.6, to: newSprite.scaleX },
                    duration: 200,
                    ease: 'Back.out'
                });
            }
        }
    }

    addOverlay(id, x, y, content) {
        if (this.overlays[id]) this.overlays[id].destroy();

        let overlay;
        if (content === 'lock') {
            overlay = this.scene.add.image(x, y, 'lock').setDepth(2);
            overlay.setDisplaySize(40 * GAME_SETTINGS.GRID_SCALE, 40 * GAME_SETTINGS.GRID_SCALE); // Slightly smaller than tile
        } else {
            overlay = this.scene.add.text(x, y, content, { fontSize: '24px' }).setOrigin(0.5).setDepth(2);
        }

        this.tokenContainer.add(overlay);
        this.overlays[id] = overlay;
    }

    removeOverlay(id) {
        if (this.overlays[id]) {
            this.overlays[id].destroy();
            delete this.overlays[id];
        } else if (this.overlays[String(id)]) { // Robust Lock
            this.overlays[String(id)].destroy();
            delete this.overlays[String(id)];
        }
    }
}
