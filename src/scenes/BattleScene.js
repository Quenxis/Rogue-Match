/**
 * @file BattleScene.js
 * @description Main gameplay scene. Manages the visual representation of the battle.
 * @dependencies Phaser, EventBus, GridData, AssetFactory, GridView
 */

import { EventBus } from '../core/EventBus.js';
import { runManager } from '../core/RunManager.js';
import { finishBattle } from '../core/RunSave.js';
import { showRunResult } from '../view/RunSummary.js';
import { BattleStats } from '../core/RunStats.js';
import { EVENTS, ASSETS } from '../core/Constants.js';
import { GridData } from '../logic/GridData.js';
import { rewardService } from '../logic/RewardService.js';
import { AssetFactory } from '../view/AssetFactory.js';
import { GridView } from '../view/GridView.js';
import { CombatManager } from '../combat/CombatManager.js';
import { CombatView } from '../view/CombatView.js';
import { CombatHud } from '../view/CombatHud.js';
import { OpportunityView } from '../view/OpportunityView.js';
import { FalconView } from '../view/FalconView.js';
import { preloadFalcon } from '../view/TalonStrikePreview.js';
import { SCOUT } from '../view/FalconScout.js';
import { GaolView } from '../view/GaolView.js';
import { GroveView } from '../view/GroveView.js';
import { CombatLogView } from '../view/CombatLogView.js';
import { RelicSystem } from '../combat/RelicSystem.js';
import { TopBar } from '../view/TopBar.js';
import { audioManager } from '../core/AudioManager.js';

export class BattleScene extends Phaser.Scene {
    constructor() {
        super({ key: 'BattleScene' });
        this.gridLogic = null;
        this.gridView = null;
    }

    preload() {
        if (runManager.specialization === 'falconer') {
            preloadFalcon(this);
            if (!this.textures.exists(SCOUT)) this.load.image(SCOUT, 'assets/entities/falcon_scout.png');
        }
    }

    create(data) {
        console.log('Battle Scene Ready', data);

        // Play/Sync BGM
        audioManager.playBGM('bgm_main', this);

        const act = runManager.currentAct;
        this.combatHud = CombatHud.create(this);
        const bgKey = act?.background ?? 'bg_gaol';
        this.boardBackdropKey = bgKey;
        if (bgKey === 'bg_gaol') {
            this.backdrop = new GaolView(this, bgKey);
        } else if (bgKey === 'bg_grove' && this.textures.exists(bgKey)) {
            this.backdrop = new GroveView(this, bgKey);
        } else {
            this.add.image(this.scale.width / 2, this.scale.height / 2, act?.background ?? bgKey)
                .setDisplaySize(this.scale.width, this.scale.height);
        }

        // 1. Generate Assets
        const assetFactory = new AssetFactory(this);
        assetFactory.generateAssets();

        // 2. Initialize Logic
        this.gridLogic = new GridData(8, 8); // 8x8 Grid

        // Expose to global window for testing via console
        window.grid = this.gridLogic;
        if (runManager.shapeRun) {
            this.input.keyboard.on('keydown-C', this.toggleShapeCascades, this);
        }

        // 3. Initialize View
        // Initialize View (Visuals)
        const centerX = this.scale.width * 0.5;
        const centerY = this.scale.height * 0.45; // Slightly higher than center to leave room for UI
        this.gridView = new GridView(this, centerX, centerY);

        // 3b. Initialize Combat Log View (Top Right Side)
        const logWidth = 350; // Wider log
        const logX = this.scale.width - logWidth - 20;
        const logY = 50; // Shared saved position across hero kits.
        this.logView = new CombatLogView(this, logX, logY, logWidth, 400);

        // 3c. Initialize Top Bar
        this.topBar = new TopBar(this);

        // 4. Start grid (will trigger events that View listens to)
        const stone = runManager.player.deck.includes('ENRAGE') ? { r: 3, c: 3 } : null;
        this.gridLogic.initialize(stone);

        // 5. Initialize Combat System
        // Logic (Manager)
        this.combatManager = new CombatManager(this, data);
        this.combatManager.battleStats = new BattleStats(this.combatManager, runManager);

        // Visuals (View)
        this.combatView = new CombatView(this, this.combatManager);
        this.opportunityView = new OpportunityView(this);

        // Systems (Relics)
        this.relicSystem = new RelicSystem(this.combatManager);

        // Notify other systems that the scene is ready
        EventBus.emit(EVENTS.SCENE_READY, { scene: 'BattleScene' });

        // Start Combat Logic (Emits initial state to View)
        this.combatManager.init();
        this.falconView = this.combatManager.prey ? new FalconView(this) : null;

        // Listen for Victory
        this.onVictoryBound = this.handleVictory.bind(this);
        EventBus.on(EVENTS.VICTORY, this.onVictoryBound);

        // Listen for Defeat
        this.onDefeatBound = this.handleDefeat.bind(this);
        EventBus.on(EVENTS.GAME_OVER, this.onDefeatBound);

        // Cleanup on shutdown
        this.events.once('shutdown', this.shutdown, this);
    }

    handleVictory(data) {
        if (data.combat !== this.combatManager || data.combat.isDestroyed) return;
        if (!this.combatManager.skillSystem.diving) this.falconView?.victory();
        const node = runManager.currentNode;
        const plan = rewardService.victoryPlan(
            node?.type, runManager.regularWins, runManager.currentActIndex, runManager.regularWinsInAct
        );
        finishBattle(runManager, data.combat, plan.victory ? 'Victory' : null);
        // Wait a moment for animations
        this.time.delayedCall(1000, () => {
            if (data.combat !== this.combatManager || data.combat.isDestroyed) return;
            console.log(`[BattleScene] Victory! Node: ${node ? node.id : 'null'} Type: ${node ? node.type : 'N/A'}`);


            let totalGold = data.combat.goldReward;

            // Apply Interest (from Traits like Investment)
            if (data.combat.interest && data.combat.interest > 0) {
                const interestBonus = Math.floor(totalGold * data.combat.interest);
                totalGold += interestBonus;
                console.log(`[BattleScene] Applied Interest: +${interestBonus} Gold (${data.combat.interest * 100}%)`);
            }

            if (plan.victory || plan.goldOnly) {
                runManager.addGold(totalGold);
                runManager.completeLevel();
                this.scene.start('MapScene');
                return;
            }
            this.scene.start('RewardScene', {
                tier: runManager.currentTier,
                rewards: {
                    gold: totalGold,
                    choices: plan.relic ? runManager.generateEliteRewards() : [],
                    mastery: plan.mastery,
                    gemBag: plan.gemBag,
                    enchant: plan.enchant
                }
            });
        });
    }

    handleDefeat(data) {
        if (data.combat !== this.combatManager || data.combat.isDestroyed) return;
        finishBattle(runManager, data.combat, 'Defeat');
        // Wait a moment for death animation
        this.time.delayedCall(1500, () => {
            if (data.combat === this.combatManager && !data.combat.isDestroyed) showRunResult(this, runManager);
        });
    }

    toggleShapeCascades(event) {
        if (!event.shiftKey || event.repeat || !runManager.shapeRun || this.gridLogic?.pendingResolution) return;
        runManager.shapeCascades = !runManager.shapeCascades;
        this.topBar.refreshMasteryDeck();
        const mode = runManager.shapeCascades ? 'ON' : 'OFF';
        EventBus.emit(EVENTS.SHOW_NOTIFICATION, { text: 'Cascade creation · ' + mode, color: 0xffdc77 });
    }

    shutdown() {
        this.input.keyboard?.off('keydown-C', this.toggleShapeCascades, this);
        this.backdrop = null; // Phaser owns the scene display list.
        try {
            EventBus.off(EVENTS.VICTORY, this.onVictoryBound);
            EventBus.off(EVENTS.GAME_OVER, this.onDefeatBound);
            this.opportunityView?.destroy();
            this.opportunityView = null;
            this.falconView = null;
            if (this.combatManager) {
                this.combatManager.destroy();
                this.combatManager = null;
            }
            if (this.combatView) {
                this.combatView.destroy();
                this.combatView = null;
            }
            if (this.relicSystem) {
                this.relicSystem.destroy();
                this.relicSystem = null;
            }
            if (this.gridView) {
                this.gridView.destroy();
                this.gridView = null;
            }
            if (this.gridLogic && this.gridLogic.destroy) {
                this.gridLogic.destroy();
                this.gridLogic = null;
            }
            if (this.logView && this.logView.destroy) {
                this.logView.destroy();
                this.logView = null;
            }
            // TopBar usually cleans itself up via 'shutdown' event, but manual is safer?
            // TopBar listens to 'shutdown'.
        } catch (e) {
            console.error('[BattleScene] Error during shutdown:', e);
        }
    }

    update(time, delta) {
        this.backdrop?.update(delta);
        this.opportunityView?.update(delta);
        this.falconView?.update(delta);
        this.combatView?.doctorMotion?.update(delta);
        this.combatView?.heroMotion?.update(delta);
        this.combatView?.enemyMotion?.update(delta);
        this.combatView?.updateShadows();
        this.combatView?.updateSeedMarker();
        this.combatView?.forestEffects?.update(delta);
    }
}
