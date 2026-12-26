/**
 * @file CombatView.js
 * @description Manages all UI/Visuals for combat (Observer Pattern). Decoupled from logic.
 */

import { isShot } from '../combat/Sharpshooter.js';
import { ShotPanel } from './ShotPanel.js';
import { ReservePanel } from './ReservePanel.js';
import { animatePerfectShot } from './ShotArt.js';
import { RagePanel } from './RagePanel.js';
import { BrewPanel } from './BrewPanel.js';
import { EventBus } from '../core/EventBus.js';
import { EVENTS, ASSETS, SKILLS, SKILL_DATA, ENTITIES, STATUS_TYPES, GAME_SETTINGS, QUIVER } from '../core/Constants.js';
import { runManager } from '../core/RunManager.js';
import { ENEMIES } from '../data/enemies.js';
import { HEROES } from '../data/heroes.js';
import { RELICS } from '../data/relics.js';
import { STATUS_GUIDE } from '../data/statusGuide.js';
import { RichTextHelper } from './RichTextHelper.js';

import { TechniqueBadge } from './TechniqueBadge.js';
import { ForestEffects, effectPoint } from './ForestEffects.js';
import { FighterMotion } from './FighterMotion.js';
import { DoctorMotion } from './DoctorMotion.js';
import { CombatAnimations } from './CombatAnimations.js';

// Measured in fractions of the uncropped texture. Shared sprites keep the same
// contact point at any scale.
const FOOTPRINTS = {
    hero_sprite: { footY: 0.91, width: 0.40, centerX: -0.07 },
    huntress: { footY: 0.934, width: 0.54, centerX: 0 },
    hero_doctor: { footY: 0.977, width: 0.44, centerX: -0.01 },
    tex_skeleton: { footY: 0.898, width: 0.41, centerX: 0.03 },
    tex_rat: { footY: 0.871, width: 0.41, centerX: 0 },
    tex_slime: { footY: 0.84, width: 0.76, centerX: 0.02 },
    tex_orc: { footY: 0.914, width: 0.47, centerX: 0.12 },
    tex_dragon: { footY: 0.871, width: 0.41, centerX: -0.03 },
    tex_crystal_burrower: { footY: 0.859, width: 0.47, centerX: 0.05 },
    tex_giant_spider: { footY: 0.919, width: 0.90, centerX: 0 },
    tex_dire_wolf: { footY: 0.872, width: 0.88, centerX: -0.01 },
    tex_rotten_ent: { footY: 0.986, width: 0.73, centerX: 0.08 },
    tex_thorn_guardian: { footY: 0.962, width: 0.79, centerX: 0.02 },
    tex_corrupted_treant: { footY: 0.978, width: 0.95, centerX: 0 },
    tex_enemy_placeholder: { footY: 0.836, width: 0.78, centerX: 0 }
};

export class CombatView {
    constructor(scene, combatManager) {
        this.scene = scene;
        this.combatManager = combatManager; // Command Pattern: Only for invoking actions!

        this.centerText = null;
        this.skillButtons = {};
        this.endTurnBtn = null;
        this.heroSprite = null;
        this.enemySprite = null;
        this.shadows = [];
        this.playerHPBar = null;
        this.enemyHPBar = null;
        this.actionBar = null;
        this.tooltipContainer = null;
        this.intentContainer = null;

        // Visual State
        this.currentTurn = ENTITIES.PLAYER;

        // Animation Queue Logic
        this.animationQueue = [];
        this.isAnimating = false;

        this.animations = new CombatAnimations(this.scene);

        this.createUI();
        this.bindEvents();
    }

    /**
     * Queues an animation function to be played sequentially.
     * @param {Function} animationTask - Function that accepts a 'done' callback.
     */
    queueAnimation(animationTask) {
        this.animationQueue.push(animationTask);
        this.processQueue();
    }

    processQueue() {
        if (this.isAnimating) return;

        if (this.animationQueue.length === 0) {
            // Signal that all animations are done
            EventBus.emit(EVENTS.UI_ANIMATION_COMPLETE);
            return;
        }

        this.isAnimating = true;
        const nextTask = this.animationQueue.shift();

        // Execute task, passing a callback to signal completion
        nextTask(() => {
            this.isAnimating = false;
            // Small delay between animations for clarity?
            // this.scene.time.delayedCall(50, () => this.processQueue());
            this.processQueue();
        });
    }

    bindEvents() {
        this.updateUIBind = this.updateUI.bind(this);
        this.showNotificationBind = (data) => this.showNotification(data.text, data.color);

        // Store references for cleanup
        this.onPlayerAttack = (data) => {
            if (data && data.skipAnimation) return; // Skip lunge if requested
            this.queueAnimation(done => this.animations.animateAttack(this.heroSprite, this.enemySprite, 50, 0xff0000, done));
        };
        this.onEnemyAttack = (data) => {
            const damage = data ? (data.damage || 0) : 0;
            const tint = damage > 0 ? 0xff0000 : 0x888888; // Red if dmg, Gray if blocked
            this.queueAnimation(done => this.animations.animateAttack(this.enemySprite, this.heroSprite, -50, tint, done));
        };
        this.onPlayerDefend = () => {
            this.queueAnimation(done => this.animations.animateDefend(this.heroSprite, done));
        };
        this.onPlayerHeal = (data) => {
            if (data && data.skipAnimation) return;
            this.queueAnimation(done => this.animations.animateHeal(this.heroSprite, done));
        };
        this.onEnemyDefend = () => {
            this.queueAnimation(done => this.animations.animateDefend(this.enemySprite, done));
        };
        this.onEnemyHeal = () => {
            this.queueAnimation(done => this.animations.animateHeal(this.enemySprite, done));
        };

        this.onTurnStart = data => this.animations.showTurnBanner(!!(data?.firstTurn && data.combat?.prey));
        EventBus.on(EVENTS.UI_UPDATE, this.updateUIBind);
        EventBus.on(EVENTS.SHOW_NOTIFICATION, this.showNotificationBind);
        EventBus.on(EVENTS.TURN_START, this.onTurnStart); // Visual turn start notification
        this.onEnemyLock = (data) => {
            // data contains { value, targets }
            this.queueAnimation(done => this.animations.animateGridLock(this.enemySprite, data.targets, done));
        };
        this.onEnemyTrash = () => {
            this.queueAnimation(done => this.animations.animateGridShake(this.enemySprite, done));
        };
        this.onToxinApplied = () => {
            this.queueAnimation(done => this.animations.animateToxicApply(this.enemySprite, done));
        };
        this.onOutbreakCast = (data) => {
            this.queueAnimation(done => {
                this.doctorMotion?.cast();
                this.animations.animateOutbreak(this.heroSprite, data, done, () => this.doctorMotion?.vialPosition());
            });
        };
        this.onExtractionCast = (data) => {
            this.queueAnimation(done => {
                this.doctorMotion?.cast();
                this.animations.animateExtraction(this.enemySprite, this.heroSprite, data, done);
            });
        };
        this.onPrismaticResonance = (data) => {
            this.queueAnimation(done => this.animations.animatePrismaticResonance(this.enemySprite, data, done));
        };
        EventBus.on('enemy:prismatic_resonance', this.onPrismaticResonance);

        this.onVisualShake = (data) => {
            if (this.scene && this.scene.cameras && this.scene.cameras.main) {
                this.scene.cameras.main.shake(data.duration || 300, data.intensity || 0.01);
            }
        };
        EventBus.on('visual:shake', this.onVisualShake);

        this.onManaDevour = (data) => {
            this.queueAnimation(done => this.animations.animateManaDevour(this.enemySprite, data, done));
        };
        EventBus.on('enemy:mana_devour', this.onManaDevour);


        EventBus.on(EVENTS.PLAYER_ATTACK, this.onPlayerAttack);
        EventBus.on(EVENTS.ENEMY_ATTACK, this.onEnemyAttack);
        // EventBus.on(EVENTS.PLAYER_DEFEND, this.onPlayerDefend); // Replaced by Generic
        // EventBus.on(EVENTS.PLAYER_HEAL, this.onPlayerHeal);     // Replaced by Generic
        // EventBus.on(EVENTS.ENEMY_DEFEND, this.onEnemyDefend);   // Replaced by Generic
        // EventBus.on(EVENTS.ENEMY_HEAL, this.onEnemyHeal);       // Replaced by Generic
        EventBus.on(EVENTS.ENEMY_LOCK, this.onEnemyLock);
        EventBus.on(EVENTS.ENEMY_TRASH, this.onEnemyTrash);
        EventBus.on(EVENTS.TOXIN_APPLIED, this.onToxinApplied);
        EventBus.on(EVENTS.OUTBREAK_CAST, this.onOutbreakCast);
        EventBus.on(EVENTS.EXTRACTION_CAST, this.onExtractionCast);
        this.onMidasTouchCast = (data) => {
            this.queueAnimation(done => this.animations.animateMidasTouch(data.sourceTiles, data, done));
        };
        EventBus.on(EVENTS.MIDAS_TOUCH_CAST, this.onMidasTouchCast);

        // --- GENERIC ANIMATION HANDLERS ---
        this.onEntityDamaged = (data) => {
            if (data.skipAnimation) return;
            // Identify Sprite
            let targetSprite, attackerSprite;
            // We assume runManager.player is the SINGLETON player object reference usually?
            // Or compare ID/Name.
            // data.entity is the actual Entity instance from CombatManager.
            // runManager.player is the DATA source, but CombatManager creates a NEW Player instance.
            // We need to check if data.entity === combatManager.player

            const isPlayer = (data.entity === this.combatManager.player);
            targetSprite = isPlayer ? this.heroSprite : this.enemySprite;

            // Source logic (for lunge)
            // If source is provided and it is an entity
            if (data.source && data.source === this.combatManager.player) {
                attackerSprite = this.heroSprite;
            } else if (data.source && data.source === this.combatManager.enemy) {
                attackerSprite = this.enemySprite;
            }

            // Animate HIT immediately on target
            // But if we want Lunge, we need an Attacker.
            // If skipAnimation was NOT set, we assume standard "Attack -> Hit" flow?
            // OR just "Hit" effect?
            // "Entity Damaged" usually implies the result. "Entity Attacked" implies the action.
            // BUT our goal is to catch-all.
            // If there is a Source, we should Lunge the Source.

            const dmg = data.amount;
            const tint = dmg > 0 ? 0xff0000 : 0x888888; // Red or Gray (Block)

            if (data.type === 'PERFECT_SHOT') {
                this.queueAnimation(done => animatePerfectShot(this, tint, done));
                return;
            }
            if (data.type === 'PREY_CONTACT' && this.scene.falconView) {
                this.animations.animateHit(targetSprite, tint, false);
                return;
            }
            if (data.type === 'PREY_BONUS' && this.scene.falconView?.attack(tint)) return;
            if (attackerSprite) {
                // Full Attack Animation (Lunge + Hit)
                const offset = (attackerSprite === this.heroSprite) ? 50 : -50;
                this.queueAnimation(done => this.animations.animateAttack(attackerSprite, targetSprite, offset, tint, done));
            } else {
                // Just Hit Effect (No lunge source, e.g. Thorns, DOT, Trap)
                this.queueAnimation(done => {
                    this.animations.animateHit(targetSprite, tint);
                    if (done) done(); // Immediate done (or add small delay?)
                });
            }
        };

        this.onEntityHealed = (data) => {
            if (data.skipAnimation) return;
            if (data.entity === this.combatManager.enemy && data.entity.currentIntent?.technique === 'SAP_RISE') {
                this.queueAnimation(done => this.forestEffects.animateSap(done));
                return;
            }
            const isPlayer = (data.entity === this.combatManager.player);
            const targetSprite = isPlayer ? this.heroSprite : this.enemySprite;
            this.queueAnimation(done => this.animations.animateHeal(targetSprite, done));
        };

        this.onEntityDefended = (data) => {
            if (data.skipAnimation) return;
            const isPlayer = (data.entity === this.combatManager.player);
            const targetSprite = isPlayer ? this.heroSprite : this.enemySprite;
            this.queueAnimation(done => this.animations.animateDefend(targetSprite, done));
        };

        EventBus.on(EVENTS.ENTITY_DAMAGED, this.onEntityDamaged);
        EventBus.on(EVENTS.ENTITY_HEALED, this.onEntityHealed);
        EventBus.on(EVENTS.ENTITY_DEFENDED, this.onEntityDefended);
    }

    destroy() {
        this.brewPanel?.root.destroy();
        this.ragePanel?.destroy();
        this.shotPanel?.destroy();
        this.reservePanel?.destroy();
        // 1. Unbind Events
        EventBus.off(EVENTS.UI_UPDATE, this.updateUIBind);
        EventBus.off(EVENTS.SHOW_NOTIFICATION, this.showNotificationBind);
        EventBus.off(EVENTS.TURN_START, this.onTurnStart);
        EventBus.off(EVENTS.PLAYER_ATTACK, this.onPlayerAttack);
        EventBus.off(EVENTS.ENEMY_ATTACK, this.onEnemyAttack);
        // EventBus.off(EVENTS.PLAYER_DEFEND, this.onPlayerDefend);
        // EventBus.off(EVENTS.PLAYER_HEAL, this.onPlayerHeal);
        // EventBus.off(EVENTS.ENEMY_DEFEND, this.onEnemyDefend);
        // EventBus.off(EVENTS.ENEMY_HEAL, this.onEnemyHeal);
        EventBus.off(EVENTS.ENEMY_LOCK, this.onEnemyLock);
        EventBus.off(EVENTS.ENEMY_TRASH, this.onEnemyTrash);
        EventBus.off(EVENTS.TOXIN_APPLIED, this.onToxinApplied);
        EventBus.off(EVENTS.OUTBREAK_CAST, this.onOutbreakCast);
        EventBus.off(EVENTS.EXTRACTION_CAST, this.onExtractionCast);
        EventBus.off('enemy:prismatic_resonance', this.onPrismaticResonance);
        EventBus.off('visual:shake', this.onVisualShake);
        EventBus.off('enemy:mana_devour', this.onManaDevour);
        EventBus.off(EVENTS.MIDAS_TOUCH_CAST, this.onMidasTouchCast);

        EventBus.off(EVENTS.ENTITY_DAMAGED, this.onEntityDamaged);
        EventBus.off(EVENTS.ENTITY_HEALED, this.onEntityHealed);
        EventBus.off(EVENTS.ENTITY_DEFENDED, this.onEntityDefended);

        // Stop repeated tweens before destroying their targets.
        Object.values(this.skillButtons || {}).forEach(button => {
            button.pulseTween?.stop();
            button.bonusTween?.stop();
        });
        if (this.centerText) this.centerText.destroy();
        if (this.endTurnBtn) this.endTurnBtn.destroy();
        this.doctorMotion?.destroy();
        this.heroMotion?.destroy();
        this.enemyMotion?.destroy();
        if (this.heroSprite) this.heroSprite.destroy();
        if (this.enemySprite) this.enemySprite.destroy();
        for (const { shadow } of this.shadows ?? []) shadow.destroy();
        if (this.actionBar) this.actionBar.destroy();
        if (this.tooltipContainer) this.tooltipContainer.destroy();
        this.techniqueBadge?.stopPulse();
        if (this.intentContainer) this.intentContainer.destroy();
        this.seedMarker?.destroy();
        this.forestEffects?.destroy();
        this.heartPulse?.stop();
        this.heartGlow?.destroy();
        if (this.movesText) this.movesText.destroy();
        this.bonusMovesText?.destroy();
        this.luckyGem?.destroy();

        // HP Bars (Complex objects)
        if (this.playerHPBar) this.playerHPBar.container.destroy();
        if (this.enemyHPBar) this.enemyHPBar.container.destroy();
        if (this.bloodTimer) {
            this.bloodTimer.remove(false);
            this.bloodTimer = null;
        }
        if (this.movesPulse) {
            this.movesPulse.stop();
            this.movesPulse = null;
        }
        if (this.mistSprite) {
            this.mistSprite.destroy();
            this.mistSprite = null;
        }

        this.skillButtons = {};
    }

    createUI() {
        // Layout Constants (Dynamic 1080p)
        const w = this.scene.scale.width;
        const h = this.scene.scale.height;
        const centerX = w * 0.5;
        const centerY = h * 0.5;

        // --- ACT OFFSETS ---
        // Get offsets from current act (default to 0)
        const currentAct = runManager.currentAct || { combatOffsets: { x: 0, y: 0 } };
        const actOffX = (currentAct.combatOffsets && currentAct.combatOffsets.x) || 0;
        const actOffY = (currentAct.combatOffsets && currentAct.combatOffsets.y) || 0;

        // The painted floor and the HUD can move independently.
        this.groundY = h * (currentAct.floorY ?? 0.68);
        this.healthBarY = h * 0.72 + actOffY + 30;

        // Entity Positions
        this.leftX = (w * 0.18) + actOffX;  // Player
        this.rightX = (w * 0.82) + actOffX; // Enemy (Symmetrical to 0.19)

        // 1. Entities & HUD (HP, Shield, Status)
        this.createEntityDisplay(true);  // Player
        this.createEntityDisplay(false); // Enemy

        // 2. Action Bar (Mana + Skills) - Bottom Center
        this.createActionBar(centerX, h * 0.85);
        if (this.combatManager.reserve) this.reservePanel = new ReservePanel(this);
        if (this.combatManager.arrows !== undefined) this.shotPanel = new ShotPanel(this);
        if (this.combatManager.player.skills.includes(SKILLS.ENRAGE)) this.ragePanel = new RagePanel(this.scene);
        if (this.combatManager.player.skills.includes(SKILLS.DISTILL)) this.brewPanel = new BrewPanel(this.scene);

        // 3. Turn Controls (Moves + End Turn) - Bottom Right
        this.createTurnControls(w * 0.9, h * 0.85);

        // Center Notification
        this.centerText = this.scene.add.text(centerX, centerY, '', {
            font: 'bold 60px Arial', // Larger font for 1080p
            fill: '#ffd700',
            stroke: '#000000',
            strokeThickness: 6,
            align: 'center'
        }).setOrigin(0.5).setDepth(200).setVisible(false).setResolution(2);

        // --- TOOLTIP ---
        this.createTooltip();
    }

    createTooltip() {
        this.tooltipContainer = this.scene.add.container(0, 0).setDepth(2000).setVisible(false);
        this.tooltipBg = this.scene.add.rectangle(0, 0, 200, 100, 0x000000, 0.9).setOrigin(0, 0);
        this.tooltipContainer.add(this.tooltipBg);
    }

    showTooltip(x, y, text, aboveIntent = false) {
        this.tooltipSkill = null;
        // Clear previous content (except BG)
        this.tooltipContainer.each(child => {
            if (child !== this.tooltipBg) child.destroy();
        });

        // Use Helper with Defaults but enforce wrapping
        const { width, height } = RichTextHelper.renderRichText(
            this.scene,
            this.tooltipContainer,
            text,
            { maxWidth: aboveIntent ? 390 : 320 }
        );

        this.tooltipBg.setSize(width, height);

        // --- SMART POSITIONING ---
        const screenW = this.scene.scale.width;
        const screenH = this.scene.scale.height;

        let finalX = aboveIntent ? x - width / 2 : x;
        let finalY = aboveIntent ? Math.max(50, y - height - 46) : y;

        // 1. Horizontal Clamp
        if (finalX + width > screenW) {
            finalX = screenW - width - 10; // Align with right edge
        }
        if (finalX < 10) {
            finalX = 10; // Align with left edge
        }

        // 2. Vertical Clamp (Flip if bottom overflow)
        if (finalY + height > screenH) {
            // Try flipping up instead of just clamping
            // Assuming 'y' was top-left, we might want to put it ABOVE the cursor/target
            // But we don't know the target height here easily unless passed.
            // Check if we can move it UP by height.
            finalY = y - height - 20;

            // If still out of bounds (top), just clamp to bottom
            if (finalY < 0) {
                finalY = screenH - height - 10;
            }
        }

        this.tooltipContainer.setPosition(finalX, finalY);
        this.tooltipContainer.setVisible(true);
    }

    hideTooltip() {
        this.tooltipSkill = null;
        if (this.tooltipContainer) {
            this.tooltipContainer.setVisible(false);
        }
    }

    placeOnFloor(sprite, config) {
        const footprint = FOOTPRINTS[sprite.texture.key] ?? { footY: 1, width: 0.5, centerX: 0 };
        sprite.setOrigin(0.5, footprint.footY);
        sprite.x += config.xOffset ?? 0;
        sprite.y = this.groundY + (config.yOffset ?? 0);

        const width = sprite.displayWidth * footprint.width;
        const centerX = sprite.displayWidth * footprint.centerX;
        const shadow = this.scene.add.graphics().setPosition(sprite.x, this.groundY).setDepth(99);
        // Draw once, with a soft edge and a denser core under the feet.
        for (let i = 0; i < 8; i++) {
            shadow.fillStyle(0x070817, 0.09);
            shadow.fillEllipse(centerX, -5, width * (1.24 - i * 0.07), 34 - i * 3);
        }
        this.shadows.push({ sprite, shadow });
    }

    updateShadows() {
        for (const { sprite, shadow } of this.shadows) shadow.x = sprite.x;
        if (this.heartGlow?.visible) {
            // Crystal center in the original Treant artwork, relative to its top left.
            const point = effectPoint(this.enemySprite, this.enemyMotion, 'body', 0.456, 0.494);
            this.heartGlow.setPosition(point.x, point.y);
        }
    }

    showOpenHeart(open) {
        if (!open) {
            this.heartPulse?.stop();
            this.heartPulse = null;
            this.heartGlow?.setVisible(false);
            return;
        }
        if (this.heartPulse) return;
        if (!this.heartGlow) {
            const glow = this.scene.add.graphics().setDepth(101).setBlendMode(Phaser.BlendModes.ADD);
            for (let radius = 68; radius > 0; radius -= 6) {
                glow.fillStyle(0xff77ef, 0.075).fillCircle(0, 0, radius);
            }
            this.heartGlow = glow;
        }
        this.heartGlow.setVisible(true);
        this.updateShadows();
        this.heartPulse = this.scene.tweens.add({
            targets: this.heartGlow, alpha: { from: 0.35, to: 1 }, duration: 540,
            yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
        });
    }

    bindIntentTooltip(target) {
        target.on('pointerover', () => {
            this.hoveredIntent = target;
            this.refreshIntentTooltip();
        });
        target.on('pointerout', () => {
            if (this.hoveredIntent !== target) return;
            this.hoveredIntent = null;
            this.hideTooltip();
        });
    }

    refreshIntentTooltip() {
        if (!this.hoveredIntent) return;
        const text = this.hoveredIntent === this.techniqueBadge?.root
            ? this.currentTechniqueTooltip : this.currentIntentTooltip;
        if (!this.hoveredIntent.visible || !this.hoveredIntent.parentContainer?.visible || !text) {
            this.hoveredIntent = null;
            this.hideTooltip();
            return;
        }
        this.showTooltip(this.intentContainer.x, this.intentContainer.y, text, true);
    }

    showTechnique(key, technique) {
        if (technique && !this.techniqueBadge) {
            this.techniqueBadge = new TechniqueBadge(this.scene, this.intentContainer, icon => this.bindIntentTooltip(icon));
        }
        this.techniqueBadge?.update(key, technique);
        if (technique && !this.forestEffects) {
            this.forestEffects = new ForestEffects(this.scene, this.enemySprite, this.enemyMotion);
        }
        const spikes = this.combatManager?.enemyId === 'thorn_guardian'
            ? this.combatManager.enemy.statusManager.getStack(STATUS_TYPES.THORNS) : 0;
        this.forestEffects?.sync(key, technique, spikes);
        this.showOpenHeart(technique?.heartOpen);
        this.intentContainer.y = this.intentBaseY - (technique ? 12 : 0);
        if (technique) {
            this.intentIcon.x = 11;
            this.intentText.x = 39;
        }
        this.markedId = technique?.seedId;
        if (this.markedId && !this.seedMarker) {
            const ring = this.scene.add.graphics().setDepth(10);
            const radius = this.scene.gridView.tileSize * 0.43;
            const acid = key === 'ACID_POOL';
            ring.lineStyle(9, acid ? 0x10230b : 0x26062e).strokeCircle(0, 0, radius);
            ring.lineStyle(4, acid ? 0xc3ff55 : 0xff84ff).strokeCircle(0, 0, radius);
            ring.fillStyle(acid ? 0x93ea30 : 0xfa61ff);
            for (const sign of [-1, 1]) {
                const y = sign * radius;
                ring.fillTriangle(-10, y, 10, y, 0, y - sign * 12);
            }
            this.seedMarker = ring;
        }
        this.updateSeedMarker();
    }

    updateSeedMarker() {
        if (!this.seedMarker) return;
        const sprite = this.markedId && this.scene.gridView?.sprites[this.markedId];
        this.seedMarker.setVisible(!!sprite?.visible);
        if (sprite) this.seedMarker.setPosition(sprite.x, sprite.y);
    }

    createEntityDisplay(isPlayer) {
        const x = isPlayer ? this.leftX : this.rightX;
        // fetch selected hero ID or default to warrior
        const heroId = runManager.selectedHeroId || 'warrior';
        const config = isPlayer
            ? HEROES[heroId] || HEROES.warrior
            : ENEMIES[this.combatManager.enemyId] || ENEMIES.slime;

        // 1. Sprite
        let sprite;
        const maxDim = 410; // Increased sprite size (was 300/350)

        if (isPlayer) {
            const textureKey = config.texture || ASSETS.HERO;
            if (this.scene.textures.exists(textureKey)) {
                sprite = this.scene.add.image(x, this.groundY, textureKey);
                this.fitSprite(sprite, maxDim, maxDim, config.scale || 1);
                this.placeOnFloor(sprite, config);
            } else {
                sprite = this.scene.add.rectangle(x, this.groundY - 50, 100, 100, 0x6666ff);
            }
            this.heroSprite = sprite;
        } else {
            const texture = this.scene.textures.exists(config.texture) ? config.texture : ASSETS.ENEMY_PLACEHOLDER;
            sprite = this.scene.add.sprite(x, this.groundY, texture);
            this.fitSprite(sprite, 350, 280, config.scale || 1);
            this.placeOnFloor(sprite, config);
            this.enemySprite = sprite;

            const intentY = sprite.getTopCenter().y - 32;

            this.intentBaseY = intentY;
            this.intentContainer = this.scene.add.container(x, intentY);
            this.intentContainer.setDepth(150);

            // Icon (Larger)
            this.intentIcon = this.scene.add.image(0, 0, ASSETS.ICON_SWORD).setDisplaySize(48, 48).setOrigin(0.5);
            this.intentIcon.setInteractive({ useHandCursor: true });

            this.bindIntentTooltip(this.intentIcon);

            // Value Text (next to icon)
            this.intentText = this.scene.add.text(28, 0, '', {
                font: 'bold 24px Arial', fill: '#ffffff', stroke: '#000000', strokeThickness: 4
            }).setOrigin(0, 0.5).setResolution(2);

            this.intentContainer.add([this.intentIcon, this.intentText]);
        }
        sprite.setDepth(100);
        if (isPlayer && sprite.texture?.key === 'hero_doctor') {
            this.doctorMotion = new DoctorMotion(this.scene, sprite);
        } else if (isPlayer) {
            this.heroMotion = FighterMotion.create(this.scene, sprite);
        } else {
            this.enemyMotion = FighterMotion.create(this.scene, sprite);
        }

        const barObj = this.createHealthBar(x, this.healthBarY, 250, 30, 0xff4444, isPlayer);

        if (isPlayer) this.playerHPBar = barObj;
        else this.enemyHPBar = barObj;
    }

    createActionBar(x, y) {
        // Position: Align Left with Grid
        // Grid is approx 600px wide centered at screen width/2 (960). 
        // Left edge ~= 960 - 300 = 660.
        // We want the Mana Crystal (which is at -40 relative) to start roughly there.
        // So Container X = 660 + 50 = 710.

        const gridLeftX = this.scene.scale.width / 2 - 320; // Approx left edge of grid frame
        const bottomY = this.scene.scale.height - 140; // Lowered (was -150)

        this.actionBar = this.scene.add.container(gridLeftX, bottomY);
        this.actionBar.setDepth(100);

        // Mana
        // Mana (Text centered ON the crystal)
        if (this.scene.textures.exists(ASSETS.ICON_MANA)) {
            this.manaIcon = this.scene.add.image(-40, 0, ASSETS.ICON_MANA).setDisplaySize(80, 80).setOrigin(0.5);
        } else {
            this.manaIcon = this.scene.add.text(-40, 0, '💎', { fontSize: '64px' }).setOrigin(0.5);
        }

        this.manaText = this.scene.add.text(-40, 0, '0', {
            font: 'bold 24px Arial', fill: '#ffffff', stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);
        this.actionBar.add([this.manaIcon, this.manaText]);

        // --- SPELL ICONS ---
        this.combatManager.player.skills.forEach((skillId, index) => {
            if (skillId === SKILLS.REFORGE) return;
            const xPos = 80 + (index * 170); // Dynamic Spacing (80, 250, 420...)
            this.createSpellIcon(skillId, xPos, 0);
        });
    }







    updateLuckyGem(turn) {
        const { turnState } = this.combatManager;
        const gem = turnState?.luckyGem;
        const show = turn === ENTITIES.PLAYER && gem && !turnState.dieUsed
            && this.combatManager.canGainBonusMove() && runManager.hasRelic('gamblers_die');
        this.luckyGem?.setVisible(!!show);
        this.luckyGem?.setY(this.shotPanel?.active ? 1038 : 918);
        if (!show) return;

        if (!this.luckyGem) {
            const add = this.scene.add;
            this.luckyTarget = add.image(0, 0, gem);
            this.luckyGem = add.container(this.reservePanel ? 1370 : 1170, 918, [
                add.rectangle(0, 0, 218, 48, 0x091323, 0.88).setStrokeStyle(1, 0xb8915a),
                add.text(-82, 0, RELICS.gamblers_die.icon, { font: '26px Arial' }).setOrigin(0.5),
                this.luckyTarget.setPosition(-35, 0),
                add.text(44, 0, '+1 Move', { font: 'bold 22px Arial', color: '#ffe3a7' }).setOrigin(0.5)
            ]).setDepth(100);
        }
        this.luckyTarget.setTexture(gem).setDisplaySize(42, 42);
    }

    createTurnControls(x, y) {


        // Moves Counter
        this.movesText = this.scene.add.text(x - 140, y, '', {
            font: '24px Arial', fill: '#ffffff' // Larger Font
        }).setOrigin(1, 0.5).setDepth(100).setResolution(2);
        this.bonusMovesText = this.scene.add.text(x - 140, y + 38, '', {
            font: '18px Arial', fill: '#ffcf80'
        }).setOrigin(1, 0.5).setDepth(100).setResolution(2);

        // End Turn Button
        this.endTurnBtn = this.scene.add.text(x, y, 'END TURN', {
            font: 'bold 24px Arial', // Larger Font
            fill: '#ffffff',
            backgroundColor: '#cc0000',
            padding: { x: 30, y: 16 } // Larger Padding
        })
            .setOrigin(0.5)
            .setResolution(2)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', pointer => {
                const aiming = this.ragePanel?.targeting || this.shotPanel?.active || this.reservePanel?.active;
                if (pointer?.button === 2 && aiming) return;
                this.reservePanel?.cancel();
                this.combatManager.endTurn();
            })
            .setDepth(100);

        this.endTurnBtn.on('pointerover', () => this.endTurnBtn.setTint(0xffcccc));
        this.endTurnBtn.on('pointerout', () => this.endTurnBtn.clearTint());
    }

    createHealthBar(x, y, width, height, color, isPlayer = false) {
        const container = this.scene.add.container(x, y);
        container.setDepth(100);

        // Background
        const bg = this.scene.add.rectangle(0, 0, width, height, 0x000000).setOrigin(0.5);
        bg.setStrokeStyle(2, 0xffffff);

        // Fill
        const fill = this.scene.add.rectangle(-width / 2 + 2, 0, width - 4, height - 4, color).setOrigin(0, 0.5);

        // --- SHIELD OVERLAY ---
        // Blue outline around bar + icon
        const shieldRect = this.scene.add.rectangle(0, 0, width + 4, height + 4, 0x000000, 0).setOrigin(0.5);
        shieldRect.setStrokeStyle(3, 0x33ccff); // Blue Glow
        shieldRect.setVisible(false);

        // Position shield icon: RIGHT for player, LEFT for enemy
        const shieldX = isPlayer ? (width / 2 + 25) : (-width / 2 - 25);
        const shieldIcon = this.scene.add.image(shieldX, 0, ASSETS.ICON_SHIELD).setDisplaySize(48, 48).setOrigin(0.5);
        shieldIcon.setVisible(false);

        const shieldText = this.scene.add.text(shieldX, 0, '0', {
            font: 'bold 20px Arial', fill: '#ffffff', stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5).setResolution(2).setVisible(false);

        // --- STATUS LINE ---
        // Below the bar
        const statusContainer = this.scene.add.container(0, height + 10);

        // Text
        // Text
        const text = this.scene.add.text(0, 0, '', {
            font: 'bold 20px Arial', // Larger Font for HP
            fill: '#ffffff',
            stroke: '#000000', strokeThickness: 3
        }).setOrigin(0.5).setResolution(2);

        container.add([bg, fill, text, shieldRect, shieldIcon, shieldText, statusContainer]);

        return {
            container, fill, text, maxWidth: width - 4, currentVal: -1,
            shieldRect, shieldIcon, shieldText, statusContainer
        };
    }

    updateHealthBar(bar, current, max, block = 0, statusManager = null) {
        if (!bar) return;

        // Text
        bar.text.setText(`${current}/${max}`);

        // Animation
        if (bar.currentVal !== current) {
            bar.currentVal = current;
            const percent = Math.max(0, Math.min(1, current / max));
            const newWidth = bar.maxWidth * percent;

            this.scene.tweens.add({
                targets: bar.fill,
                width: newWidth,
                duration: 300,
                ease: 'Power2'
            });
        }

        // --- SHIELD OVERLAY ---
        if (block > 0) {
            bar.shieldRect.setVisible(true);
            bar.shieldIcon.setVisible(true);
            bar.shieldText.setVisible(true).setText(`${block}`);
        } else {
            bar.shieldRect.setVisible(false);
            bar.shieldIcon.setVisible(false);
            bar.shieldText.setVisible(false);
        }

        // --- STATUS ICONS ---
        if (bar.statusContainer && statusManager) {
            bar.statusContainer.removeAll(true);

            // Get simplified items { icon, text } from helper
            // We need to adapt getStatusItems to return data, not just text strings if we want custom rendering
            // For now, let's parse the Emoji text or update getStatusItems. 
            // Better: update getStatusItems below to return objects.

            const items = this.getStatusItemsData(statusManager);
            // console.log(`[CombatView] updating status for ${bar === this.playerHPBar ? 'Player' : 'Enemy'}. Items:`, items);

            let xPos = -130; // Left align relative to center (width increased)
            const yPos = 5;
            const spacing = 50; // Increased Status Spacing

            if (items.length > 0) {
                // console.log(`[CombatView] Rendering ${items.length} status icons.`);
            }

            items.forEach(item => {
                // Icon (Emoji or Sprite)
                const icon = this.scene.add.text(xPos, yPos, item.icon, { font: '28px Verdana' }).setOrigin(0, 0.5);

                if (item.color) {
                    // setColor is often ignored for Emojis. setTint forces a color multiplication.
                    // We parse the hex string to a number for setTint
                    const colorNum = parseInt(item.color.replace('#', '0x'));
                    icon.setTint(colorNum);
                }

                icon.setInteractive({ useHandCursor: true });

                // Tooltip on hover
                icon.on('pointerover', (pointer) => {
                    this.showTooltip(pointer.x, pointer.y, item.tooltip || item.icon);
                });
                icon.on('pointerout', () => this.hideTooltip());
                icon.on('pointermove', (pointer) => {
                    if (this.tooltipContainer && this.tooltipContainer.visible) {
                        this.tooltipContainer.setPosition(pointer.x, pointer.y - 25);
                    }
                });

                bar.statusContainer.add(icon);

                // Counter -- Only add if count is present
                if (item.count !== '' && item.count !== undefined && item.count !== null) {
                    const counter = this.scene.add.text(xPos + 18, yPos + 8, `${item.count}`, {
                        font: 'bold 16px Verdana', fill: '#ffffff', stroke: '#000000', strokeThickness: 3
                    }).setOrigin(0.5);
                    bar.statusContainer.add(counter);
                }

                xPos += spacing;
            });
        }
    }

    animateButton(btn) {
        this.animations.animateButton(btn);
    }

    /**
     * @param {Object} state - { player, enemy, turn, currentMoves, maxMoves }
     */
    updateUI(state) {
        if (!state) return;
        const { player, enemy, turn, currentMoves, maxMoves } = state;
        this.currentTurn = turn;

        // Update TopBar
        EventBus.emit(EVENTS.UI_REFRESH_TOPBAR);

        // --- PLAYER HUD ---
        if (this.playerHPBar) {
            this.updateHealthBar(this.playerHPBar, player.currentHP, player.maxHP, player.block, player.statusManager);
        }

        // --- ENEMY HUD ---
        if (this.enemyHPBar) {
            this.updateHealthBar(this.enemyHPBar, enemy.currentHP, enemy.maxHP, enemy.block, enemy.statusManager);
        }

        // --- ENEMY INTENT ---
        if (this.intentContainer && enemy) {
            const intent = enemy.currentIntent;
            if (intent) {
                this.intentContainer.setVisible(true);

                // Update Icon based on type
                let iconKey = ASSETS.ICON_SWORD; // Default: Attack
                let tintColor = 0xff4444; // Red for attack
                let tooltipText = intent.text || 'Attack'; // Dynamic from Data

                // Ensure Intent Emoji exists
                if (!this.intentEmoji) {
                    this.intentEmoji = this.scene.add.text(0, -5, '', { fontSize: '48px' }).setOrigin(0.5);
                    this.intentContainer.add(this.intentEmoji);
                    this.intentEmoji.setInteractive({ useHandCursor: true });
                    this.bindIntentTooltip(this.intentEmoji);
                }

                if (intent.type === 'DEFEND' || intent.type === 'BLOCK') {
                    // Reset Layout
                    this.intentText.x = 28;
                    this.intentIcon.x = 0;

                    iconKey = ASSETS.ICON_SHIELD;
                    tintColor = 0x44aaff; // Blue
                    tooltipText = intent.text || 'Defend';
                    this._showIntentIcon(iconKey, tintColor);
                } else if (intent.type === 'BUFF') {
                    // Reset Layout
                    this.intentText.x = 28;
                    this.intentIcon.x = 0;

                    if (intent.effect === 'STRENGTH') {
                        this.intentIcon.setVisible(false);
                        this.intentEmoji.setVisible(true).setText('💪');
                        tooltipText = intent.text || `Increase Strength`;
                    } else {
                        iconKey = ASSETS.ICON_SWORD;
                        tintColor = 0xffaa44; // Orange
                        tooltipText = intent.text || intent.effect || 'Buff';
                        this._showIntentIcon(iconKey, tintColor);
                    }
                } else if (intent.type === 'DEBUFF') {
                    // Reset Layout Defaults
                    this.intentText.x = 28;
                    this.intentIcon.x = 0;

                    this._showIntentIcon(iconKey, tintColor); // Reset defaults
                    // Specific icons for Lock and Trash - no tint, use icon as-is
                    if (intent.effect === 'LOCK') {
                        iconKey = ASSETS.ICON_LOCK;
                        tintColor = null; // No tint - use original icon colors
                        tooltipText = intent.text || 'Lock';
                        this._showIntentIcon(iconKey, tintColor);
                    } else if (intent.effect === 'TRASH') {
                        iconKey = ASSETS.ICON_TRASH;
                        tintColor = null; // No tint - use original icon colors
                        tooltipText = intent.text || 'Trash';
                        this._showIntentIcon(iconKey, tintColor);
                    } else if (intent.effect === 'MANA_DEVOUR') {
                        this._showIntentIcon(ASSETS.ICON_MANA, null);
                    } else {
                        iconKey = ASSETS.ICON_MANA;
                        tintColor = 0xaa44ff;
                        tooltipText = intent.text || intent.effect || 'Debuff';
                        this._showIntentIcon(iconKey, tintColor);
                    }
                } else {
                    // Attack
                    if (intent.effect === 'SHUFFLE') {
                        // T1 Earthquake specific visual
                        this.intentIcon.setVisible(false);
                        this.intentEmoji.setVisible(true).setText('🌋');
                        this.intentEmoji.x = 0; // Reset
                        this.intentText.x = 35; // Slight adjust for emoji width
                        tooltipText = intent.text || 'Earthquake';

                    } else {
                        // Reset Position & Visibility for Standard Attacks
                        this.intentIcon.x = 0;
                        this.intentText.x = 28;
                        this._showIntentIcon(ASSETS.ICON_SWORD, 0xff4444);
                    }
                }

                const technique = state.technique;
                this.showTechnique(intent.technique, technique);
                const value = technique?.value ?? intent.value;
                if (technique?.cancelled) {
                    this._showIntentIcon(ASSETS.ICON_SWORD, 0x999999);
                    tooltipText = 'Attack cancelled';
                    this.intentText.setText('0');
                } else if (intent.effect === 'MANA_DEVOUR' && technique) {
                    tooltipText = `Mana gems on the board · ${technique.count}\n${technique.hint}`;
                    this.intentText.setText(String(technique.count));
                } else if (intent.type === 'ATTACK') {
                    const attack = value + enemy.getStrength();
                    const weak = enemy.statusManager.getStack(STATUS_TYPES.WEAKNESS) > 0;
                    const damage = weak ? Math.floor(attack * 0.75) : attack;
                    tooltipText = technique || !intent.text ? `Attack (${attack})` : intent.text;
                    if (weak) tooltipText += `\nWeakness reduces damage to ${damage}.`;
                    this.intentText.setText(String(damage));
                } else if (technique?.recoil) {
                    this._showIntentIcon(ASSETS.ICON_SWORD, 0x80f8cd);
                    tooltipText = `Recoil · Enemy loses ${technique.recoil} HP`;
                    this.intentText.setText(`−${technique.recoil} HP`);
                } else if (value > 0) {
                    if (technique) tooltipText = `Block (${value})`;
                    this.intentText.setText(`${value}`);
                } else {
                    if (technique) tooltipText = 'No Block';
                    this.intentText.setText('');
                }

                const description = technique
                    ? `[c:#efadff]${technique.name}[/c]\n${technique.description}\n[c:#99e7ff]${technique.hint}[/c]`
                    : null;
                if (description !== this.currentTechniqueTooltip || tooltipText !== this.currentIntentTooltip) {
                    this.currentTechniqueTooltip = description;
                    this.currentIntentTooltip = tooltipText;
                    this.refreshIntentTooltip();
                }
            } else {
                this.currentIntentTooltip = null;
                this.currentTechniqueTooltip = null;
                this.showTechnique(null, null);
                this.refreshIntentTooltip();
                this.intentContainer.setVisible(false);
            }
        }

        // --- ACTION BAR ---
        this.ragePanel?.update();
        this.shotPanel?.update();
        this.reservePanel?.update();
        if (this.brewPanel && this.brewPanel.strength !== this.combatManager.brew) {
            this.brewPanel.update(this.combatManager.brew);
            this.doctorMotion.brew = this.combatManager.brew;
            if (this.combatManager.brew) this.doctorMotion.cast();
        }
        if (this.actionBar) {
            const focus = player.statusManager.getStack(STATUS_TYPES.FOCUS);
            this.manaText.setText(`${player.mana}/${GAME_SETTINGS.MAX_MANA}`);
            this.manaIcon.setAlpha(player.mana ? 1 : 0.5);
            this.manaText.setAlpha(player.mana ? 1 : 0.5);
            if (focus > 0) this.manaIcon.setTint(0xcc99ff);
            else this.manaIcon.clearTint();

            const canAct = this.combatManager.canInteract();
            const skills = this.combatManager.skillSystem;
            player.skills.forEach(skillId => {
                const data = SKILL_DATA[skillId];
                if (!data) return;
                const isEnabled = canAct && skills.canUseSkill(skillId);
                const bonusConditionMet = skillId === SKILLS.OUTBREAK &&
                    enemy.statusManager.getStack(STATUS_TYPES.TOXIN) >= data.threshold &&
                    this.combatManager.canGainBonusMove();
                this.updateSkillButton(skillId, isEnabled, focus, { bonusConditionMet });
            });
            if (this.tooltipSkill === SKILLS.HUNT) this.showSkillTooltip(SKILLS.HUNT);
        }

        // --- TURN CONTROLS ---
        if (this.movesText) {
            this.updateLuckyGem(turn);
            const bonus = this.combatManager.bonusMoves;
            this.movesText.setText(`Moves: ${currentMoves}/${maxMoves + bonus}`);
            this.bonusMovesText.setText(bonus ? `Bonus earned ${bonus}/${GAME_SETTINGS.MAX_BONUS_MOVES}` : '');

            // RELIC VISUAL: Crimson Hourglass Warning
            // If moves == 1 and relic active, Pulse Red.
            const crimsonTriggered = this.combatManager.turnState ? this.combatManager.turnState.crimsonTriggered : false;

            if (currentMoves === 1 && runManager.hasRelic('crimson_hourglass') && !crimsonTriggered) {
                // Trigger Warning State (Once)
                if (!this.movesPulse) {
                    this.movesText.setColor('#d80909ff'); // White Core
                    this.movesText.setFont('bold 32px Arial'); // Make it huge and bold
                    this.movesText.setShadow(0, 0, '#000000', 0, false, false); // NO Shadow

                    this.movesPulse = this.scene.tweens.add({
                        targets: this.movesText,
                        scale: { from: 1, to: 1.25 },
                        alpha: { from: 1, to: 0.8 },
                        duration: 1200,
                        yoyo: true,
                        repeat: -1
                    });
                }

                // Active Blood & Mist
                this.manageBloodEffect(true);
                this.manageMistEffect(true);
            } else {
                // Reset State (Once)
                this.manageBloodEffect(false);
                this.manageMistEffect(false); // Stop Mist

                this.movesText.setColor('#ffffff');
                this.movesText.setShadow(0, 0, '#000000', 0, false, false);

                if (this.movesPulse) {
                    this.movesPulse.stop();
                    this.movesPulse = null;

                    this.movesText.setScale(1);
                    this.movesText.setAlpha(1);
                    this.movesText.setFont('24px Arial');
                } else {
                    if (this.movesText.style.fontSize !== '24px') {
                        this.movesText.setFont('24px Arial');
                    }
                }
            }
        }
        if (this.endTurnBtn) {
            const canEnd = this.combatManager.canInteract();
            this.updateEndTurnButton(canEnd);
        }
    }




    /**
     * Updates spell icon visual state based on mana availability.
     * @param {string} id - Skill ID
     * @param {boolean} isEnabled - Whether player can cast this spell
     * @param {number} focusStacks - Current Focus buff stacks (for glow effect)
     * @param {object} metadata - Extra validation data
     */
    updateSkillButton(id, isEnabled, focusStacks = 0, metadata = {}) {
        const btn = this.skillButtons[id];
        if (!btn) return;

        const exit = id === SKILLS.ENRAGE && this.combatManager.player.enraged;
        if (id === SKILLS.ENRAGE || id === SKILLS.BLOOD_LEAP) {
            const cancel = this.combatManager.skillSystem.targetSkill === id;
            btn.label?.setText(exit ? 'Exit Enrage' : cancel ? 'Cancel' : SKILL_DATA[id].name);
            btn.badge.setVisible(id === SKILLS.BLOOD_LEAP);
            btn.badgeText.setVisible(id === SKILLS.BLOOD_LEAP);
        }

        if (isShot(id)) {
            const active = this.combatManager.skillSystem.targetSkill === id;
            const used = this.combatManager.turnState?.fired;
            btn.label?.setText(used ? 'Used' : active ? 'Cancel' : SKILL_DATA[id].name);
        }
        const finalCost = this.combatManager.skillSystem.calculateCost(id);
        const isDiscounted = !exit && finalCost < SKILL_DATA[id].cost;
        if (btn.pulseTween && !(isEnabled && isDiscounted)) {
            btn.pulseTween.stop();
            btn.pulseTween = null;
            btn.badgeText.setScale(1);
        }

        btn.container.setData('enabled', isEnabled);

        if (isEnabled) {
            // ACTIVE STATE: Full color, interactive
            btn.container.setAlpha(1);
            btn.container.setScale(1);
            btn.bg.setInteractive({ useHandCursor: true });

            // Restore Original Look
            btn.icon.setTint(0xffffff); // Clear tint
            btn.disabledOverlay.setAlpha(0);

            if (isDiscounted && !btn.pulseTween) {
                btn.pulseTween = this.scene.tweens.add({
                    targets: btn.badgeText,
                    scale: { from: 1, to: 1.2 },
                    duration: 600,
                    yoyo: true,
                    repeat: -1
                });
            }

            // BONUS CONDITION VISUAL (Gold Aura)
            if (metadata.bonusConditionMet) {
                // Ensure Texture Exists
                this.createGoldGlowTexture();

                if (!btn.bonusGlow) {
                    // Create Sprite behind the icon (index 0 usually, or specifically behind btn.icon)
                    // Container children: [bg, icon, badge...]
                    // We want it behind the icon but above bg? Or just behind everything?
                    // bg is at 0. Let's put it at 1 (above bg).
                    btn.bonusGlow = this.scene.add.image(0, 0, 'gold_glow');
                    btn.bonusGlow.setBlendMode(Phaser.BlendModes.ADD);
                    btn.bonusGlow.setScale(1.2);
                    btn.bonusGlow.setAlpha(0.6);

                    // Specific position manipulation inside container
                    // But 'addAt' is safer if we knew index. Simple 'add' puts it on top.
                    // Let's use sendToBack then moveUp
                    btn.container.add(btn.bonusGlow);
                    btn.container.sendToBack(btn.bonusGlow);
                    // If bg is also at back, we might want to check z-order, but usually fine.

                    btn.bonusTween = this.scene.tweens.add({
                        targets: btn.bonusGlow,
                        scale: { from: 1.2, to: 1.5 },
                        alpha: { from: 1.0, to: 0.5 }, // Stronger Pulse
                        duration: 1000,
                        yoyo: true,
                        repeat: -1,
                        ease: 'Sine.easeInOut'
                    });
                }
            } else {
                // Cleanup if condition lost
                if (btn.bonusGlow) {
                    if (btn.bonusTween) btn.bonusTween.stop();
                    btn.bonusTween = null;
                    btn.bonusGlow.destroy();
                    btn.bonusGlow = null;
                }
            }
        } else {
            // DISABLED STATE: Grayscale/Darkened, BUT INTERACTIVE for Tooltip
            btn.container.setAlpha(1);
            btn.container.setScale(1);

            // Cleanup Bonus Glow if it exists (e.g. became disabled while glowing)
            if (btn.bonusGlow) {
                if (btn.bonusTween) btn.bonusTween.stop();
                btn.bonusTween = null;
                btn.bonusGlow.destroy();
                btn.bonusGlow = null;
            }

            // Dim and Grayscale Effect
            btn.icon.setTint(0x555555);
            btn.disabledOverlay.setAlpha(0); // Overlay not needed if we tint icon directly
        }
        // Update Badge Text
        btn.badgeText.setText(`${finalCost}`);

        // Update Text Color based on discount status (even if disabled, show "price")
        if (isDiscounted) {
            btn.badgeText.setColor('#00ff00');
        } else {
            btn.badgeText.setColor('#ffffff');
        }
    }

    updateEndTurnButton(isEnabled) {
        if (!this.endTurnBtn) return;
        if (isEnabled) {
            this.endTurnBtn.setAlpha(1).setInteractive();
        } else {
            this.endTurnBtn.setAlpha(0.5).disableInteractive();
        }
    }

    showNotification(text, color) {
        this.centerText.setText(text);
        this.centerText.setColor('#' + color.toString(16));
        this.centerText.setVisible(true);
        this.centerText.setScale(0);
        this.centerText.setAlpha(1);

        this.scene.tweens.add({
            targets: this.centerText,
            scale: 1.5,
            duration: 500,
            ease: 'Back.out',
            onComplete: () => {
                this.scene.tweens.add({
                    targets: this.centerText,
                    alpha: 0,
                    scale: 2.0,
                    duration: 300,
                    delay: 500, // Hold for 500ms
                    onComplete: () => {
                        this.centerText.setVisible(false);
                    }
                });
            }
        });
    }



    // Helper: Scales sprite to fit within maxW/maxH while preserving Aspect Ratio
    fitSprite(sprite, maxW, maxH, customScale = 1) {
        if (!sprite || !sprite.width || !sprite.height) return;

        // Reset scale to 1 first to get true dimensions
        sprite.setScale(1);

        const scaleX = maxW / sprite.width;
        const scaleY = maxH / sprite.height;

        // Scale Down Only: If image is smaller than box, keep it 1:1. Only shrink if too big.
        let finalScale = Math.min(scaleX, scaleY, 1);

        // Apply Manual Override (allows intentionally breaking the safety limits)
        finalScale *= customScale;

        sprite.setScale(finalScale);
    }

    showSkillTooltip(skillId) {
        const skills = this.combatManager.skillSystem;
        const data = SKILL_DATA[skillId];
        const cost = skills.calculateCost(skillId);
        let text = RichTextHelper.getSkillTooltipText({ ...data, cost });
        if (isShot(skillId)) {
            text += `\nPerfect Shot · Two groups or a ${QUIVER.perfectSize}+ add ${QUIVER.perfectDamage} piercing damage.`;
            if (!this.combatManager.turnState?.fired && this.combatManager.player.mana >= cost
                && this.combatManager.currentMoves && this.combatManager.canInteract() && !skills.canUseSkill(skillId)) {
                text += '\nNo valid shot on this board.';
            }
        }
        if (skillId === SKILLS.ENRAGE && this.combatManager.player.enraged) {
            text = 'Exit Enrage · Free\nEnd your chain. You can Enrage again next turn.';
        }
        if (skillId === SKILLS.HUNT && this.combatManager.prey) {
            const followUp = skills.huntFollowUp();
            if (followUp) {
                const color = followUp.affordable ? '#99e7ff' : '#ffae87';
                text += `\n[c:${color}]No moves left. Hunt + Talon Strike need ${followUp.total} Mana in total.[/c]`;
            }
        }
        const { tx, ty } = this.skillButtons[skillId].container.getWorldTransformMatrix();
        this.showTooltip(tx, ty - 80, text, isShot(skillId) || skillId === SKILLS.ENRAGE || skillId === SKILLS.HUNT);
        this.tooltipSkill = skillId;
    }

    createSpellIcon(skillId, x, y) {
        const data = SKILL_DATA[skillId];
        if (!data) return;

        const size = 130; // Increased size (Requested "trochu zvětšit")
        const container = this.scene.add.container(x, y);

        // Background (Transparent - NO BORDER)
        const bg = this.scene.add.rectangle(0, 0, size, size, 0x000000, 0.01);
        bg.setInteractive({ useHandCursor: true });

        // Icon
        let icon;
        let label;
        const berserker = skillId === SKILLS.BLOOD_LEAP || skillId === SKILLS.ENRAGE;
        if (this.scene.textures.exists(data.icon)) {
            const falcon = skillId === SKILLS.HUNT || skillId === SKILLS.TALON_STRIKE;
            const labeled = berserker || falcon || isShot(skillId)
                || skillId === SKILLS.DISTILL || skillId === SKILLS.OVERCHARGE;
            const inset = labeled ? 15 : 0;
            const iconSize = falcon ? 112 : 120 - 2 * inset;
            icon = this.scene.add.image(-inset, labeled ? 0 : inset, data.icon, data.frame)
                .setDisplaySize(iconSize, iconSize);
            if (labeled) {
                label = this.scene.add.text(-inset, 60, data.name, {
                    font: 'bold 19px Arial', color: '#ffe6ad', stroke: '#09151e', strokeThickness: 3
                }).setOrigin(0.5);
                container.add(label);
            }
        } else {
            icon = this.scene.add.text(0, 0, data.icon || '?', { fontSize: '72px' }).setOrigin(0.5);
        }

        const disabledOverlay = this.scene.add.rectangle(0, 0, size, size, 0x000000, 0.6);
        disabledOverlay.setAlpha(0);
        container.add([bg, icon, disabledOverlay]);

        // --- MANA COST (Top-Right Crystal) ---
        const badgeX = size / 2 - 15;
        const badgeY = -size / 2 + 15;

        // --- SHIELD COST (Left of Mana Crystal) ---
        let nextBadgeX = badgeX - 45; // Shift left

        if (data.shieldCost > 0) {
            const shieldX = nextBadgeX;
            const shieldBadge = this.scene.add.image(shieldX, badgeY, ASSETS.ICON_SHIELD)
                .setDisplaySize(36, 36).setOrigin(0.5);

            const shieldText = this.scene.add.text(shieldX, badgeY, `${data.shieldCost}`, {
                font: 'bold 22px Arial', fill: '#ffffff', stroke: '#000000', strokeThickness: 4
            }).setOrigin(0.5);

            container.add([shieldBadge, shieldText]);
            nextBadgeX -= 45; // Shift further left for next item
        }

        // Crystal Icon
        const badge = this.scene.add.image(badgeX, badgeY, ASSETS.ICON_MANA)
            .setDisplaySize(40, 40).setOrigin(0.5); // Larger badge

        // Cost Number
        const badgeText = this.scene.add.text(badgeX, badgeY, `${data.cost}`, {
            font: 'bold 22px Arial', fill: '#ffffff', stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5);

        container.add([badge, badgeText]);

        if (this.actionBar) {
            this.actionBar.add(container);
        }

        // Tooltip
        bg.on('pointerover', () => {
            this.scene.tweens.add({ targets: container, scale: 1.1, duration: 100 });
            if (berserker) this.ragePanel?.preview(skillId);
            this.showSkillTooltip(skillId);
        });

        // FIX: Hover Out Animation
        bg.on('pointerout', () => {
            this.scene.tweens.add({ targets: container, scale: 1, duration: 100 });
            if (berserker) this.ragePanel?.preview(null);
            this.hideTooltip();
        });

        // Click
        bg.on('pointerdown', pointer => {
            if ((berserker || isShot(skillId)) && pointer?.button === 2) return;
            if (!container.getData('enabled')) return; // Ignore clicks if disabled

            this.scene.tweens.add({ targets: container, scale: 0.9, duration: 50, yoyo: true });
            if (berserker) this.ragePanel?.preview(null);
            if (berserker || isShot(skillId) || skillId === SKILLS.HUNT || skillId === SKILLS.TALON_STRIKE) {
                this.scene.gridView.clearSelection();
            }
            this.combatManager.tryUseSkill(skillId);
            this.hideTooltip();
        });

        container.setData('skillId', skillId);
        container.setData('originalColor', data.color);
        const button = { container, bg, disabledOverlay, icon, badge, badgeText, label };
        this.skillButtons[skillId] = button;
    }

    getStatusItemsData(statusManager) {
        if (!statusManager) return [];
        const items = [];

        for (const effect of STATUS_GUIDE) {
            const stacks = statusManager.getStack(effect.type);
            if (!stacks) continue;

            let desc = effect.desc;
            if (effect.type === STATUS_TYPES.THORNS) {
                desc = `Return ${stacks} DMG on each hit survived, even if blocked. Lose 1 at turn start.`;
            }
            if (effect.type === STATUS_TYPES.STRENGTH) {
                const bonus = statusManager.entity?.getStrength?.();
                desc = bonus
                    ? `Attacks deal ${bonus} extra damage for ${stacks} more ${stacks === 1 ? 'turn' : 'turns'}.`
                    : `Add ${stacks} damage per tile on your next Sword match.`;
            }

            items.push({
                icon: effect.icon,
                count: effect.type === STATUS_TYPES.GREED_CURSE ? '' : stacks,
                tooltip: `${effect.name}\n${desc}`
            });
        }

        return items;
    }

    _showIntentIcon(key, tint) {
        if (this.intentEmoji) this.intentEmoji.setVisible(false);
        this.intentIcon.setVisible(true).setTexture(key);
        if (tint !== null) this.intentIcon.setTint(tint);
        else this.intentIcon.clearTint();
    }

    // --- BLOOD EFFECT (Crimson Hourglass) ---
    manageBloodEffect(active) {
        if (active) {
            if (!this.bloodTimer) {
                // Spawn a drop every 100-300ms
                this.bloodTimer = this.scene.time.addEvent({
                    delay: 150,
                    callback: this.spawnBloodDrop,
                    callbackScope: this,
                    loop: true
                });
                // Initial burst
                for (let i = 0; i < 3; i++) this.spawnBloodDrop();
            }
        } else {
            if (this.bloodTimer) {
                this.bloodTimer.remove();
                this.bloodTimer = null;
            }
        }
    }

    spawnBloodDrop() {
        if (!this.movesText || !this.movesText.visible) return;

        // Get bounds of the text
        const bounds = this.movesText.getBounds();

        // Random layout within text width
        const x = bounds.x + Math.random() * bounds.width;
        const y = bounds.y + bounds.height * 0.6; // Start slightly near bottom of text

        const drop = this.scene.add.circle(x, y, 4, 0xaa0000); // Dark Red
        drop.setDepth(150);

        // Physics-ish animation
        this.scene.tweens.add({
            targets: drop,
            y: y + 40 + Math.random() * 40, // Fall down 40-80px
            scaleX: { from: 1, to: 0.5 }, // Thin out
            scaleY: { from: 1, to: 1.5 }, // Stretch
            alpha: { from: 1, to: 0 },
            duration: 800 + Math.random() * 400,
            onComplete: () => drop.destroy()
        });
    }

    // --- MIST BACKDROP (Replacing Shadow) ---
    createMistTexture() {
        if (this.scene.textures.exists('red_mist_glow')) return;

        const graphics = this.scene.make.graphics({ x: 0, y: 0, add: false });
        // Draw a soft radial gradient using concentric circles
        // Center 64,64, Radius 64
        for (let r = 64; r > 0; r -= 2) {
            const alpha = 0.05 * (1 - (r / 64)); // Very low alpha stacking up
            graphics.fillStyle(0xff0000, alpha);
            graphics.fillCircle(64, 64, r);
        }
        graphics.generateTexture('red_mist_glow', 128, 128);
    }

    createGoldGlowTexture() {
        if (this.scene.textures.exists('gold_glow')) return;

        const graphics = this.scene.make.graphics({ x: 0, y: 0, add: false });
        // Soft Gold Halo
        for (let r = 64; r > 0; r -= 2) {
            const alpha = 0.15 * (1 - (r / 64)); // Increased from 0.08 to 0.15 for stronger glow
            graphics.fillStyle(0xffd700, alpha); // Gold
            graphics.fillCircle(64, 64, r);
        }
        graphics.generateTexture('gold_glow', 128, 128);
    }

    manageMistEffect(active) {
        if (active) {
            this.createMistTexture(); // Ensure texture exists

            if (!this.mistSprite) {
                // Create the sprite behind the text
                // movesText origin is (1, 0.5), so 'x' is the right edge.
                // Center X = x - width / 2
                // Center Y = y
                const x = this.movesText.x - this.movesText.width / 2;
                const y = this.movesText.y;

                this.mistSprite = this.scene.add.image(x, y, 'red_mist_glow');
                this.mistSprite.setDepth(this.movesText.depth - 1); // Behind text
                this.mistSprite.setAlpha(0);
                this.mistSprite.setBlendMode(Phaser.BlendModes.ADD); // Glowy look

                // Breathe Animation
                this.scene.tweens.add({
                    targets: this.mistSprite,
                    scale: { from: 2.0, to: 2.5 },
                    alpha: { from: 0.4, to: 0.7 },
                    duration: 1200,
                    yoyo: true,
                    repeat: -1
                });
            } else {
                // Ensure position updates if text moves (unlikely but safe)
                this.mistSprite.x = this.movesText.x - this.movesText.width / 2;
                this.mistSprite.y = this.movesText.y;
                this.mistSprite.setVisible(true);
            }
        } else {
            if (this.mistSprite) {
                this.mistSprite.destroy();
                this.mistSprite = null;
            }
        }
    }
}
