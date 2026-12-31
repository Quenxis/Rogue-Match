import { EventBus } from '../core/EventBus.js';
import { Player } from './entities/Player.js';
import { Enemy } from './entities/Enemy.js';
import { ITEM_TYPES } from '../logic/GridDetails.js';
import {
    EVENTS, ENTITIES, GAME_SETTINGS, MOVESET_TYPES, STATUS_TYPES, POTION_DATA, QUIVER
} from '../core/Constants.js';
import { runManager } from '../core/RunManager.js';
import { getEncounter } from '../data/enemies.js';
import { RELICS } from '../data/relics.js';
import { logManager } from '../core/LogManager.js';
import { masteryManager, TRIGGERS } from '../logic/MasteryManager.js';
import { settingsManager } from '../core/SettingsManager.js';


import { canBank } from './Sharpshooter.js';
import { SkillSystem } from './skills/SkillSystem.js';
import { brewStep, resolveBrew } from './Alchemy.js';
import { markPrey, catchPrey } from './Falconer.js';
import { prepareTechnique, previewTechnique, recordTechniqueMatches } from './EnemyTechniques.js';
import { OPPORTUNITIES, resolveOpportunity, startOpportunity, tickOpportunity } from './Opportunities.js';

export class CombatManager {
    constructor(scene, data = {}) {
        // Scene no longer stored! Logic only.
        // Wait, some logic like 'delayedCall' used scene.time. 
        // We will need a Time Manager or pass scene context for Timers ONLY?
        // Or better: Use standard setTimeout/setInterval wrapped? 
        // Phaser's delayedCall is tied to game loop (pauses when game pauses). 
        // For now, I will keep 'scene' ONLY for timer/tweens if absolutely necessary, 
        // BUT ideally we should inject a 'timerProvider'.
        // User said: "Headless" -> "No Phaser Imports". 
        // But the scene argument is Phaser Scene. 
        // Let's store logicScene for timers, but NOT for rendering.
        this.scene = scene; // Kept strictly for .time (Timers)

        const enemyId = data.enemyId || 'slime';
        this.enemyId = enemyId;
        if (data.nodeType === 'BATTLE') {
            this.scheduled = runManager.debugOpportunity
                ?? runManager.opportunities.find(slot => slot.fight === runManager.regularWins);
            runManager.debugOpportunity = null;
        }
        this.events = EventBus;
        this.logger = logManager;
        this.rollCritical = () => Math.random() < 0.5;


        // Load Player State from Global RunManager
        const savedPlayer = runManager.player;
        // console.log(`[CombatManager] Init: Loading Player from RunManager. Global Gold: ${savedPlayer.gold}`);
        this.player = new Player(savedPlayer.maxHP);
        this.player.currentHP = savedPlayer.currentHP;
        this.player.gold = savedPlayer.gold;
        this.player.mana = 0; // Reset Mana per battle
        this.player.skills = savedPlayer.deck ? [...savedPlayer.deck] : [];
        // Brew strength belongs to the battle, so ending a turn keeps it.
        this.brew = 0;
        // console.log(`[CombatManager] Player Skills Loaded: ${this.player.skills.join(', ')}`);

        // Load Enemy Data
        const enemyData = getEncounter(enemyId, runManager.currentActIndex, runManager.currentTier);
        this.enemy = new Enemy(enemyData.name, enemyData.maxHP);
        this.enemy.moveset = enemyData.moveset;
        this.cycleMoves = enemyData.cycle;
        this.attackAfterSupport = enemyData.attackAfterSupport;
        this.enemy.strengthMagnitude = enemyData.strengthMagnitude || 5;
        this.enemy.manaDevourConfig = enemyData.manaDevourConfig || {};

        // Store reward info
        this.goldReward = enemyData.goldReward || 10;

        this.turn = ENTITIES.PLAYER;

        this.bonusMoves = 0;
        this.maxMoves = GAME_SETTINGS.MAX_MOVES;
        this.currentMoves = GAME_SETTINGS.MAX_MOVES;

        // NO UI OBJECTS HERE

        // Store bound handlers for cleanup
        this.onMatchesFound = this.handleMatches.bind(this);
        this.onSwap = this.handleSwap.bind(this);
        this.onSwapRevert = this.handleSwapRevert.bind(this);
        this.onPotionUse = this.handlePotionUse.bind(this);
        this.onUIAnimComplete = this.emitState.bind(this);
        this.onEntityDied = this.handleEntityDied.bind(this);

        if (this.player.skills.includes('LONGSHOT')) {
            this.arrows = QUIVER.initial;
            this.useDiscount = true;
        }
        if (this.player.skills.includes('REFORGE')) this.reserve = ITEM_TYPES.SWORD;
        this.skillSystem = new SkillSystem(this);
        this.isDestroyed = false;
        this.bindEvents();
    }

    init() {
        if (this.scene?.gridLogic) {
            this.scene.gridLogic.canSpendMove = () => this.turn === ENTITIES.PLAYER && this.currentMoves > 0
                && !this.skillSystem.diving && !this.skillSystem.targetSkill && !this.player.enraged;
            if (this.player.skills.includes('ENRAGE') || this.arrows !== undefined || this.reserve) {
                this.scene.gridLogic.onSettled = () => {
                    if (this.turn !== ENTITIES.PLAYER) return;
                    this.skillSystem.finishPath();
                    this.emitState();
                };
            }
        }
        // Reset Turn State for first turn
        this.turnState = {
            goldCollected: false
        };
        this.hasDefended = false; // For Cracked Shield relic

        this.generateEnemyIntent();
        this.checkOpportunity(1);
        this.startHunt();
        EventBus.emit(EVENTS.TURN_START, { combat: this, firstTurn: true });
        this.emitState(); // Initial State (now includes Relic effects)
    }

    startHunt() {
        if (runManager.hasRelic('marked_prey')) {
            this.prey = markPrey(this.scene.gridLogic, this.enemy.currentIntent, this.opportunity, this.prey);
        }
    }

    checkOpportunity(round) {
        if (this.scheduled?.round !== round) return;
        const { kind, debug } = this.scheduled;
        this.scheduled = null;
        this.opportunity = startOpportunity(kind, this.scene.gridLogic, this.enemy.currentIntent.seedId);
        if (this.opportunity) {
            this.opportunity.debug = !!debug;
            this.logger.log(`${OPPORTUNITIES[this.opportunity.kind].name} appeared!`, 'positive');
        }
    }

    collectPotion(potion) {
        return runManager.addPotion(potion);
    }

    bindEvents() {
        EventBus.on(EVENTS.MATCHES_FOUND, this.onMatchesFound);
        EventBus.on(EVENTS.ITEM_SWAPPED, this.onSwap);
        EventBus.on(EVENTS.ITEM_SWAP_REVERTED, this.onSwapRevert);
        EventBus.on(EVENTS.POTION_USE_REQUESTED, this.onPotionUse);
        EventBus.on(EVENTS.UI_ANIMATION_COMPLETE, this.onUIAnimComplete);
        EventBus.on(EVENTS.ENTITY_DIED, this.onEntityDied);
        EventBus.on(EVENTS.GRID_REFILLED, this.onUIAnimComplete); // Reuse emitState binding

        window.combat = this;
    }

    /**
     * Called when ANY entity dies (from status effects, thorns, direct damage, etc.)
     * This ensures win/lose conditions are always checked.
     */
    handleEntityDied(data) {
        // A lethal match still pays for its whole blast before the victory report is captured.
        // Player deaths (including Phoenix Feather) must resolve immediately.
        if (this.resolvingSpecials && !this.player.isDead) return;
        // Delegate all victory/defeat logic to checkWinCondition to ensure proper scene transitions
        this.checkWinCondition();
    }

    handlePotionUse(index) {
        if (this.skillSystem.diving) return;
        if (this.turn !== ENTITIES.PLAYER) return;

        const potion = runManager.player.potions[index];
        if (!potion || potion.type !== 'POTION') return;

        console.log(`CombatManager: Using potion ${potion.id}`);

        let used = false;
        if (potion.id === 'potion_heal') {
            if (this.player.enraged) {
                this.logger.log('Exit Enrage to heal.', 'warning');
                return;
            }
            if (this.player.currentHP < this.player.maxHP) {
                this.player.heal(POTION_DATA.HEAL.value, 'Belt potion');
                used = true;
            } else {
                logManager.log("Health is already full!", 'warning');
            }
        } else if (potion.id === 'potion_mana') {
            if (this.player.mana >= GAME_SETTINGS.MAX_MANA) return;
            this.player.addMana(POTION_DATA.MANA.value);
            used = true;
        } else if (potion.id === 'potion_strength') {
            this.player.statusManager.applyStack(STATUS_TYPES.STRENGTH, POTION_DATA.STRENGTH.value);
            used = true;
        }

        if (used) {
            runManager.removePotion(index);
            // EventBus.emit(EVENTS.UI_REFRESH_TOPBAR); -> Handled by View/RunManager
            this.emitState();
            logManager.log(`Used ${potion.name}!`, 'info');
        }
    }



    getTechnique() {
        const grid = this.scene?.gridLogic ?? window.grid;
        return previewTechnique(this.enemy, grid, this.currentMoves, this.player.gold);
    }

    emitState() {
        if (this.isDestroyed) return;
        // Sync to global
        runManager.player.currentHP = this.player.currentHP;
        runManager.player.gold = this.player.gold;

        EventBus.emit(EVENTS.UI_UPDATE, {
            player: this.player,
            enemy: this.enemy,
            technique: this.getTechnique(),
            turn: this.turn,
            currentMoves: this.currentMoves,
            maxMoves: this.maxMoves
        });

        // Auto End Turn Check
        this.checkAutoEndTurn();
    }

    cancelAutoEndTurn() {
        this.autoturnTimer?.remove(false);
        this.autoturnTimer = null;
        this.autoTurnRetryTimer?.remove(false);
        this.autoTurnRetryTimer = null;
    }

    checkAutoEndTurn(delayElapsed = false) {
        this.cancelAutoEndTurn();
        if (this.isDestroyed || !this.scene?.time || !settingsManager.get('autoEndTurn', false)) return;
        if (this.turn !== ENTITIES.PLAYER || this.endingAfterCascade || this.currentMoves > 0) return;
        if (this.player.isDead || this.enemy.isDead) return;

        // A cascade can refund moves or unlock a skill. Wait for both its result and its presentation.
        const { gridView, combatView, falconView } = this.scene;
        const grid = this.scene.gridLogic ?? window.grid;
        if (grid?.pendingResolution || grid?.isAnimating || gridView?.isAnimating || combatView?.isAnimating
            || falconView?.isResolvingAction || this.skillSystem.isTransmuting || this.skillSystem.diving) {
            // Some actions (e.g. Hunt) finish outside the combat animation queue.
            this.autoTurnRetryTimer = this.scene.time.delayedCall(100, () => {
                this.autoTurnRetryTimer = null;
                this.checkAutoEndTurn();
            });
            return;
        }

        if (this.canUseAnySkill()) return;
        if (delayElapsed) {
            this.endTurn({ automatic: true });
            return;
        }

        // Recheck every condition after the grace period, even if no state event was emitted.
        this.autoturnTimer = this.scene.time.delayedCall(300, () => {
            this.autoturnTimer = null;
            this.checkAutoEndTurn(true);
        });
    }

    canUseAnySkill() {
        return this.skillSystem.canUseAnySkill();
    }

    tryUseSkill(skillName) {
        if (!this.canInteract()) {
            logManager.log('Cannot use skill while busy!', 'warning');
            return;
        }

        this.skillSystem.execute(skillName);
    }

    canGainBonusMove() {
        return this.turn === ENTITIES.PLAYER && this.bonusMoves < GAME_SETTINGS.MAX_BONUS_MOVES;
    }

    // Keep directly applied relic effects visible to previews and the HUD without risking board refill.
    notifyRelic(relicId, gem) {
        this.battleStats?.recordRelic(relicId, relicId === 'phantom_gloves' ? 'swap' : this.waveSource);
        try {
            this.events.emit(EVENTS.RELIC_TRIGGERED, { relicId });
        } catch (error) {
            console.error(`[CombatManager] ${relicId} notification failed for ${gem}`, error);
        }
    }

    grantBonusMove(source) {
        if (!this.canGainBonusMove()) {
            if (this.battleStats && this.turn === ENTITIES.PLAYER) this.battleStats.cappedMoves++;
            return false;
        }
        this.bonusMoves++;
        this.currentMoves++;
        this.logger.log(`${source}: +1 Move`, 'skill');
        return true;
    }

    handleSwap(data) {
        if (this.turn === ENTITIES.PLAYER) {
            if (data?.free) this.notifyRelic('phantom_gloves');
            else this.currentMoves--;
            this.emitState();
        }
    }

    handleSwapRevert() {
        if (this.turn === ENTITIES.PLAYER) {
            this.currentMoves++;
            this.emitState();
        }
    }

    canInteract() {
        if (this.endingAfterCascade) return false;
        if ((this.player.skills.includes('ENRAGE') || this.arrows !== undefined || this.reserve)
            && this.scene?.gridLogic?.pendingResolution) return false;
        if (this.skillSystem.isTransmuting || this.skillSystem.diving) return false;
        // Prevent interaction if Grid is animating (cascading/swapping/matching)
        let isGridBusy = false;

        // Check Scene GridView first (Visual State)
        let visualBusy = false;
        if (this.scene && this.scene.gridView && this.scene.gridView.isAnimating) {
            visualBusy = true;
            isGridBusy = true;
        }
        // Fallback to window.grid if scene unavailable (though CombatManager expects scene)
        else if (window.grid && window.grid.isAnimating) {
            // Logic busy?
            isGridBusy = true;
        }

        // Return true if Player Turn and Grid is Idle (regardless of moves)
        // Skills can be used with 0 moves if Mana allows.
        return this.turn === ENTITIES.PLAYER && !isGridBusy;
    }

    handleMatches(data) {
        if (this.turn === ENTITIES.ENDED || this.enemy.isDead || this.player.isDead) {
            this.checkWinCondition();
            return;
        }

        const { matches } = data;
        const playerWave = this.turn === ENTITIES.PLAYER;
        if (playerWave && data.swapWave) this.battleStats?.recordSwapWave(data.swapWave, matches);
        if (playerWave) recordTechniqueMatches(this.enemy.currentIntent, matches);

        // 1. Group by Type
        const byType = {};
        matches.forEach(m => {
            let type = m.type;
            if (!type && window.grid) {
                type = window.grid.grid[m.r][m.c].type;
            }
            if (!byType[type]) byType[type] = [];
            byType[type].push(m);
        });

        this.resolvingSpecials = !!(data.special?.triggers.length || data.special?.toxin || this.prey);
        this.waveSource = data.directSwap ? 'swap' : data.swapWave > 1 ? 'cascade' : 'other';
        try {
            this.resolveGroups(byType, playerWave, data);
            if (playerWave && data.directSwap && data.swap?.shot?.perfect && !this.player.isDead && !this.enemy.isDead) {
                this.turnState.perfectShot = true;
                this.logger.log(`Perfect Shot · ${QUIVER.perfectDamage} piercing damage`, 'skill');
                this.enemy.takeDamage(QUIVER.perfectDamage, this.player, { isPiercing: true, type: 'PERFECT_SHOT' });
            }
            if (playerWave && data.directSwap && runManager.hasRelic('experimental_formula')) {
                this.brewResult = brewStep(this, matches, data.swap);
                resolveBrew(this, this.brewResult);
            }
            if (data.special) this.resolveSpecials(data.special, playerWave && data.directSwap);
            if (playerWave) catchPrey(this, data);
        } finally {
            this.resolvingSpecials = false;
            this.waveSource = undefined;
        }
        if (playerWave) resolveOpportunity(this, matches, data.special?.blasts, data.removed);
        this.emitState();
        this.checkWinCondition();
    }

    resolveGroups(byType, playerWave, data) {
        Object.entries(byType).forEach(([type, tiles]) => {
            // A bent path scores once per attack type, including separated blades or bows.
            const groups = data.path ? [tiles] : this.findConnectedGroups(tiles);
            groups.forEach(group => {
                const intent = this.enemy.currentIntent;
                if (playerWave && data.directSwap && intent?.technique === 'THORNFALL'
                    && type !== 'TRASH' && group.length >= intent.matchSize) {
                    intent.broken = true;
                }
                this.resolveMatchGroup(type, group.length, group, data.beforeGravity, data.directSwap, data.path);
            });
        });

    }

    resolveSpecials({ blasts, triggers, toxin }, directSwap = false) {
        if (!triggers.length && !toxin) return;
        const p = this.player;
        const e = this.enemy;
        if (p.isDead) return;
        this.battleStats?.recordSpecials(triggers, blasts);
        // Collateral is not a match. Aggregate hits per damage type so Thorns cannot fire per tile.
        const counts = {};
        for (const { type } of blasts) counts[type] = (counts[type] ?? 0) + 1;
        if (counts.COIN) p.addGold(counts.COIN);
        if (counts.MANA) p.addMana(counts.MANA);
        if (counts.SHIELD) p.addBlock(counts.SHIELD);
        if (directSwap && triggers.some(t => t.axis)) this.notifyRelic('twisted_compass');
        if (directSwap && counts.SHIELD >= 2 && !this.turnState.bucklerUsed
            && runManager.hasRelic('blast_buckler')) {
            this.turnState.bucklerUsed = true;
            p.addBlock(RELICS.blast_buckler.block);
            this.notifyRelic('blast_buckler');
        }
        if (counts.POTION) {
            if (runManager.hasRelic('corrupted_flask')) toxin += counts.POTION;
            else if (!runManager.hasRelic('experimental_formula')) p.heal(counts.POTION, 'Blast');
        }
        if (toxin && !e.isDead) {
            e.statusManager.applyStack(STATUS_TYPES.TOXIN, toxin);
            this.events.emit(EVENTS.TOXIN_APPLIED);
            this.checkToxinOverdose(true);
        }
        if (counts.SWORD && !e.isDead && !p.isDead) e.takeDamage(counts.SWORD * 2, p);
        if (counts.BOW && !e.isDead && !p.isDead) e.takeDamage(counts.BOW, p, { isPiercing: true });
        if (triggers.length) {
            this.logger.log(`Special gems: ${triggers.length} triggered, ${blasts.length} extra tiles cleared.`, 'info');
        }
    }

    findConnectedGroups(tiles) {
        const groups = [];
        const visited = new Set();

        // Map for fast lookups: "r,c" -> {r,c}
        const tileMap = new Set(tiles.map(t => `${t.r},${t.c}`));

        tiles.forEach(tile => {
            const key = `${tile.r},${tile.c}`;
            if (visited.has(key)) return;

            // Start BFS
            const group = [];
            const queue = [tile];
            visited.add(key);

            while (queue.length > 0) {
                const current = queue.shift();
                group.push(current);

                const neighbors = [
                    { r: current.r - 1, c: current.c },
                    { r: current.r + 1, c: current.c },
                    { r: current.r, c: current.c - 1 },
                    { r: current.r, c: current.c + 1 }
                ];

                neighbors.forEach(n => {
                    const nKey = `${n.r},${n.c}`;
                    if (tileMap.has(nKey) && !visited.has(nKey)) {
                        visited.add(nKey);
                        queue.push(n);
                    }
                });
            }
            groups.push(group);
        });

        return groups;
    }

    resolveMatchGroup(type, size, tiles = [], beforeGravity, directSwap = false, path = null) {
        const p = this.player;
        const e = this.enemy;
        const sm = p.statusManager;

        // Context for Traits
        const context = {
            player: p,
            enemy: e,
            combatManager: this,
            matchSize: size,
            matchTiles: tiles,
            directSwap,
            logger: this.logger,
            onTrait: this.onPreviewTrait,
            beforeGravity,
            hasCorruptedFlask: runManager.hasRelic('corrupted_flask')
        };
        const traits = runManager.matchMasteries;
        const triggerMatch = () => masteryManager.triggerBestMatch(type, traits, context);
        let manaOverflow = 0;
        let goldAmount = 0;

        switch (type) {
            case ITEM_TYPES.SWORD:
                // Base Dmg
                if (this.turnState) this.turnState.damageDealt = true;

                // Execute Traits: Passive Dmg Mod?
                // For now, hardcoded base formula + traits
                let dmg = size * (2 + p.strength + sm.getStack(STATUS_TYPES.STRENGTH));
                let lifestealPct = 0;

                // UNCOMMON TRAIT: Sharpening Stone (+1 Base) logic finding? 
                // Getting passive stats from traits is inefficient to do every match.
                // Should be cached in Player stats. But for now, let's iterate.
                const passiveSwordTraits = masteryManager.triggerTraits(TRIGGERS.PASSIVE, type, traits, context);
                passiveSwordTraits.forEach(res => {
                    if (res.damageMod) dmg += res.damageMod;
                });

                // Consume Strength (One-Use)
                sm.consumeStacks(STATUS_TYPES.STRENGTH);

                // Critical Check
                const critStacks = sm.getStack(STATUS_TYPES.CRITICAL);
                let isCrit = false;
                if (critStacks === 1) isCrit = this.rollCritical();
                if (critStacks >= 2) isCrit = true;

                if (isCrit) {
                    dmg = Math.floor(dmg * 1.5);
                    this.logger.log("CRITICAL HIT!", 'damage');
                    sm.consumeStacks(STATUS_TYPES.CRITICAL);
                }

                for (const result of triggerMatch()) {
                    if (result.damageMult) dmg = Math.floor(dmg * result.damageMult);
                    if (result.damageFlat) dmg += result.damageFlat;
                    if (result.lifesteal) lifestealPct = Math.max(lifestealPct, result.lifesteal);
                }

                const hpBefore = e.currentHP;
                e.takeDamage(path ? Math.floor(dmg * path.percent / 100) : dmg, p);

                // Lifesteal (Vampiric Blade)
                if (lifestealPct > 0 && !p.enraged) {
                    const hpLost = hpBefore - e.currentHP;
                    const healAmount = Math.min(p.maxHP - p.currentHP, Math.floor(hpLost * lifestealPct));
                    if (healAmount > 0) {
                        p.heal(healAmount, 'Lifesteal');
                        this.logger.log(`Vampiric Blade healed ${healAmount} HP`, 'positive');
                    }
                }
                break;

            case ITEM_TYPES.SHIELD:
                let block = size * 2;

                // Passives
                const passiveShieldTraits = masteryManager.triggerTraits(TRIGGERS.PASSIVE, type, traits, context);
                passiveShieldTraits.forEach(res => {
                    if (res.blockMod) block += res.blockMod;
                });

                for (const result of triggerMatch()) {
                    if (result.blockMult) block = Math.floor(block * result.blockMult);
                }

                // Cracked Shield Relic
                if (runManager.hasRelic('cracked_shield') && !this.hasDefended) {
                    this.hasDefended = true;
                    if (!p.enraged) {
                        block = Math.floor(block * 1.5);
                        this.notifyRelic('cracked_shield', type);
                        this.logger.log('Cracked Shield: +50% Block!', 'relic');
                    }
                }

                p.addBlock(block);
                break;

            case ITEM_TYPES.POTION:
                if (context.hasCorruptedFlask) {
                    // CORRUPTED FLASK LOGIC (Base Toxin)
                    let toxinStacks = size >= 5 ? 8 : size === 4 ? 5 : 3;

                    // Healing Herb Synergy
                    if (runManager.hasRelic('healing_herb') && size >= 3) {
                        // Herb Dmg
                        this.notifyRelic('healing_herb', type);
                        e.takeDamage(2, p);
                    }

                    for (const result of masteryManager.triggerTraits(TRIGGERS.PASSIVE, type, traits, context)) {
                        toxinStacks += result.healMod ?? 0;
                    }
                    triggerMatch();
                    this.notifyRelic('corrupted_flask', type);
                    e.statusManager.applyStack(STATUS_TYPES.TOXIN, toxinStacks);
                    this.logger.log(`Corrupted Flask: Applied ${toxinStacks} Toxin!`, 'relic');

                    this.events.emit(EVENTS.PLAYER_ATTACK, { damage: 0, type: 'VISUAL_ONLY' });
                    this.events.emit(EVENTS.TOXIN_APPLIED);
                    this.emitState();
                    this.checkToxinOverdose();
                } else {
                    // STANDARD LOGIC
                    const baseHeal = size === 3 ? 2 : size;
                    let heal = runManager.hasRelic('experimental_formula') ? 0 : baseHeal;

                    // Passives
                    const passivePotionTraits = masteryManager.triggerTraits(TRIGGERS.PASSIVE, type, traits, context);
                    passivePotionTraits.forEach(res => {
                        if (res.healMod) heal += res.healMod;
                    });

                    // Healing Herb Relic
                    if (!p.enraged && runManager.hasRelic('healing_herb') && size >= 3) {
                        this.notifyRelic('healing_herb', type);
                        heal += 2;
                    }

                    triggerMatch();
                    if (heal > 0) p.heal(heal, 'Potion matches');
                }
                break;

            case ITEM_TYPES.MANA:
                let mana = size;
                // Passives
                const passiveManaTraits = masteryManager.triggerTraits(TRIGGERS.PASSIVE, type, traits, context);
                passiveManaTraits.forEach(res => {
                    if (res.manaMod) mana += res.manaMod;
                });
                manaOverflow = Math.max(0, p.mana + mana - GAME_SETTINGS.MAX_MANA);
                p.addMana(mana);
                triggerMatch();
                break;

            case ITEM_TYPES.COIN:
                goldAmount = size;

                // Passives
                const passiveCoinTraits = masteryManager.triggerTraits(TRIGGERS.PASSIVE, type, traits, context);
                passiveCoinTraits.forEach(res => {
                    if (res.goldMod) goldAmount += res.goldMod;
                });

                // Greed Pact: 3x Gold
                if (runManager.hasRelic('greed_pact')) {
                    goldAmount *= 3;
                    this.notifyRelic('greed_pact', type);
                }

                p.addGold(goldAmount);
                this.logger.log(`Collected ${goldAmount} Gold!`, 'gold');

                // Track for Turn End Punishment
                if (this.turnState) this.turnState.goldCollected = true;

                triggerMatch();
                break;

            case ITEM_TYPES.BOW:
                const bowEffects = masteryManager.triggerTraits(TRIGGERS.PASSIVE, type, traits, context);
                bowEffects.push(...triggerMatch());
                let pierceDmg = bowEffects.reduce((dmg, effect) => dmg + (effect.damageMod ?? 0), Math.min(size, 5));
                // Modify the original shot so Thorns reacts only once.
                if (this.turn === ENTITIES.PLAYER && this.turnState?.castSkill
                    && !this.turnState.spellstringUsed && runManager.hasRelic('spellstring')) {
                    this.turnState.spellstringUsed = true;
                    pierceDmg += RELICS.spellstring.damage;
                    this.notifyRelic('spellstring', type);
                    this.logger.log(`Spellstring adds ${RELICS.spellstring.damage} piercing DMG.`, 'relic');
                }
                this.logger.log('Piercing Shot!', 'damage');
                if (path) pierceDmg = Math.floor(pierceDmg * path.percent / 100);
                e.takeDamage(pierceDmg, p, { isPiercing: true });
                for (const effect of bowEffects) {
                    if (effect.status && !e.isDead) e.statusManager.applyStack(effect.status, effect.stacks);
                }
                break;
        }

        if (!p.isDead && !e.isDead) {
            // The grid already cleared these tiles. Never replay the hit or interrupt gravity and refill.
            try {
                this.events.emit(EVENTS.MATCH_GROUP_RESOLVED, { combat: this, type, manaOverflow, goldAmount });
            } catch (error) {
                console.error(`[CombatManager] Match group notification failed for ${type} (${size})`, error);
            }
        }
        this.emitState(); // Refresh UI after match resolution (traits/statuses)
    }

    endTurn({ automatic = false } = {}) {
        if (this.skillSystem.isTransmuting || this.skillSystem.diving) return;
        if (this.turn !== ENTITIES.PLAYER) return;
        if (this.player.isDead || this.enemy.isDead) return;
        if (this.endingAfterCascade) return;
        this.cancelAutoEndTurn();
        const grid = this.scene?.gridLogic ?? window.grid;
        if (grid?.pendingResolution) {
            // Count the last swap's cascades even if End Turn is pressed during the fall.
            this.endingAfterCascade = true;
            grid.setFastForward(true);
            grid.pendingResolution.then(() => {
                this.endingAfterCascade = false;
                if (!this.isDestroyed) this.endTurn();
            }, () => {
                this.endingAfterCascade = false;
                if (!this.isDestroyed) grid.setFastForward(false);
            });
            return;
        }

        if (!automatic && canBank(this)) {
            this.arrows++;
            this.logger.log("Hunter's Patience · +1 arrow", 'skill');
        }
        this.skillSystem.exitEnrage();
        // --- PLAGUE DOCTOR: OVERDOSE MECHANIC ---
        this.checkToxinOverdose();
        if (this.turn === ENTITIES.ENDED || this.player.isDead || this.enemy.isDead) {
            return;
        }

        // Trigger Turn End Events (Relics etc)
        // This allows relics like Greed Pact to trigger punishment before turn swap
        EventBus.emit(EVENTS.TURN_END, { combat: this });
        if (this.turn === ENTITIES.ENDED || this.player.isDead || this.enemy.isDead) {
            return;
        }

        if (!automatic) {
            this.scene?.gridView?.skipAnimations();
            grid?.setFastForward(true);
        }

        tickOpportunity(this.opportunity);
        this.turn = ENTITIES.ENEMY;

        // Player Turn End - Decay Statuses
        this.player.statusManager.onTurnEnd({ retainStrength: true });

        // Status Effects (Turn Start for Enemy: Bleed/Regen)
        this.enemy.statusManager.onTurnStart();
        if (this.turn === ENTITIES.ENDED) return;

        this.emitState();
        logManager.log("-- ENEMY TURN --", 'turn');

        if (this.turnTimer) this.turnTimer.remove(false);
        this.turnTimer = this.scene.time.delayedCall(800, () => {
            if (this.turn === ENTITIES.ENDED) return;
            this.enemy.resetBlock();

            const intent = this.enemy.currentIntent;

            // DEPRECATED MANUAL EMISSIONS:
            // ENEMY_DEFEND -> Handled by Enemy.addBlock -> ENTITY_DEFENDED
            // ENEMY_ATTACK -> Handled by Player.takeDamage -> ENTITY_DAMAGED
            // ENEMY_HEAL -> Handled by Enemy.heal -> ENTITY_HEALED

            // Buffs might be special if they don't call heal/block? 
            // e.g. Strength Up. Enemy.addStatus calls? No generic event for status add yet.
            // But intent 'BUFF' usually does something.

            if (intent && intent.type === 'BUFF') {
                if (intent.effect === 'HEAL') {
                    // Handled by heal() called in execute
                } else {
                    // Strength etc. - View might want to know? 
                    // For now, let's keep specific event or rely on status update UI?
                    // View listens to UI_UPDATE.
                    // But we want "Animation" for Buff.
                    // Let's leave BUFF manual emission if it's NOT just heal.
                }
            }

            // NOTE: ENEMY_ATTACK is NOT emitted here anymore. 
            // It is handled GENERICALLY by Entity.takeDamage() -> EVENTS.ENTITY_DAMAGED inside executeEnemyIntent()
            // except for DEBUFFS which might need special handling if they don't deal damage?
            // If DEBUFF deals 0 damage, Entity.takeDamage emits ENTITY_DAMAGED with 0 value.
            // But we might want specific animations for Debuffs.
            // Current Logic: DEBUFF triggers special effects via intent.effect check in CombatView (which listens to what?)
            // CombatView listens to specific events like ENEMY_LOCK.
            // If it's a generic debuff (weakness etc), we might miss it if we don't emit something?
            // But the double animation issue was specifically for ATTACK.

            this.executeEnemyIntent();
            if (this.turn === ENTITIES.ENDED) return;

            if (this.player.isDead) {
                this.checkWinCondition();
                return;
            }

            // Decay Enemy Statuses
            this.enemy.statusManager.onTurnEnd();
            this.enemy.heartOpen = !!intent?.exposeHeart && !this.enemy.isDead;
            if (this.enemy.heartOpen) {
                if (!this.enemy.statusManager.getStack(STATUS_TYPES.VULNERABLE)) {
                    this.enemy.statusManager.applyStack(STATUS_TYPES.VULNERABLE, 1);
                }
                logManager.log('Heart exposed for one turn!', 'positive');
            }

            // Wait for animations (e.g. Attacks) to finish before giving control back
            this.waitForEnemyTurnComplete();
        });
    }

    checkToxinOverdose(fromSpecial = false) {
        if (!this.enemy || this.enemy.isDead) return;

        if (fromSpecial || runManager.hasRelic('corrupted_flask')) {
            let stacks = this.enemy.statusManager.getStack(STATUS_TYPES.TOXIN);
            while (stacks >= 12 && !this.player.isDead && !this.enemy.isDead) {
                this.logger.log(`OVERDOSE! Exploded for 25 True Damage!`, 'relic');
                const damage = 25;

                // Visuals for Explosion
                this.events.emit(EVENTS.PLAYER_ATTACK, { damage: damage, type: 'CRIT' }); // Reuse crit visual for generic impact

                this.enemy.takeDamage(damage, this.player, { isPiercing: true });

                // Reduce stacks by 12 (preserving overflow)
                stacks -= 12;
                this.enemy.statusManager.stacks[STATUS_TYPES.TOXIN] = stacks;

                this.emitState(); // UI Update per explosion

                // Safety break for infinite loops (unlikely but good practice)
                if (stacks < 0) { stacks = 0; break; }
            }
        }
    }

    executeEnemyIntent() {
        if (!this.enemy.currentIntent) return;

        const intent = this.enemy.currentIntent;
        const technique = this.getTechnique();
        const value = technique?.value ?? intent.value;
        this.battleStats?.recordIntent(intent, technique);
        logManager.log(`Enemy executes: ${technique?.name ?? intent.text ?? intent.type}`, 'combat');

        switch (intent.type) {
            case MOVESET_TYPES.ATTACK:
                if (technique?.cancelled) {
                    logManager.log('Acid cleared! Attack cancelled.', 'positive');
                    break;
                }
                if (technique?.steal) {
                    this.player.addGold(-technique.steal);
                    logManager.log(`Rat stole ${technique.steal} Gold!`, 'warning');
                }
                // Handle Special Attack Effects first (e.g., Shuffle from Earthquake)
                if (intent.effect === 'SHUFFLE') {
                    if (window.grid) {
                        EventBus.emit('visual:shake', { duration: 400, intensity: 0.005 }); // Earthquake
                        window.grid.reshuffle(true);
                        logManager.log('Earthquake! Board Shuffled.', 'warning');
                    }
                } else if (intent.effect === 'MANA_CONVERT') {
                    // Prismatic Resonance: Deal Damage + Convert Gems
                    // Damage is handled below by standard flow (since it's ATTACK now)
                    if (window.grid) {
                        const count = intent.count || 3;
                        window.grid.transmuteRandomGems(count, ITEM_TYPES.MANA, {
                            preModificationCallback: async (targets) => {
                                await new Promise(resolve => {
                                    let settled = false;
                                    let timeoutId = null;
                                    const done = () => {
                                        if (settled) return;
                                        settled = true;
                                        if (timeoutId !== null) clearTimeout(timeoutId);
                                        resolve();
                                    };
                                    EventBus.emit('enemy:prismatic_resonance', {
                                        targets,
                                        onComplete: done
                                    });
                                    // Safety fallback
                                    timeoutId = setTimeout(done, 3000);
                                });
                            }
                        }).then(c => {
                            if (this.isDestroyed) return;
                            logManager.log(`Prismatic Resonance: ${c.length} gems became MANA!`, 'warning');
                        });
                    }
                }

                // Standard Damage Application
                const totalDmg = value + this.enemy.getStrength();
                if (technique?.charge) this.enemy.rootCharge = technique.charge;
                this.player.takeDamage(totalDmg, this.enemy);
                if (technique?.locks && !this.player.isDead && !this.enemy.isDead) {
                    this.lockGems(technique.locks);
                }
                logManager.log(`Enemy attacks for ${totalDmg} (Base ${value} + Str ${this.enemy.getStrength()})`, 'combat');

                break;
            case MOVESET_TYPES.DEFEND:
                if (value > 0) this.enemy.addBlock(value);
                if (technique?.thorns) this.enemy.statusManager.applyStack(STATUS_TYPES.THORNS, technique.thorns);
                if (technique?.heal) this.enemy.heal(technique.heal);
                if (technique?.recoil) this.enemy.takeDamage(intent.recoil, null, { isPiercing: true });
                break;
            case MOVESET_TYPES.BUFF:
                if (intent.effect === 'STRENGTH') {
                    // Compensation for Turn-End Decay: Add +1 Silent Stack
                    this.enemy.statusManager.applyStack(STATUS_TYPES.STRENGTH, 1, true);
                    this.enemy.statusManager.applyStack(STATUS_TYPES.STRENGTH, intent.value);
                    logManager.log(`Enemy gains ${intent.value} Strength!`, 'warning');

                    // SCRIPTED AI: Force 2 Attacks after Buff
                    const attackMove = this.enemy.moveset.find(m => m.type === MOVESET_TYPES.ATTACK);
                    if (attackMove) {
                        this.enemy.forcedIntents.push(attackMove);
                        this.enemy.forcedIntents.push(attackMove);
                    }
                } else if (intent.effect === 'HEAL') {
                    this.enemy.heal(intent.value);
                }
                break;
            case MOVESET_TYPES.DEBUFF:
                if (intent.effect === 'LOCK') {
                    this.lockGems(intent.value);
                } else if (intent.effect === 'TRASH') {
                    if (window.grid) {
                        const targets = window.grid.trashRandomGems(intent.value, true);
                        logManager.log(`Enemy Trashed ${targets.length} Gems!`, 'warning');
                        EventBus.emit(EVENTS.ENEMY_TRASH, { value: intent.value, targets: targets });
                    }
                } else if (intent.effect === 'MANA_DEVOUR') {
                    // Mana Devour Logic
                    if (window.grid) {
                        const { manaTargets: targets, count: manaCount } = technique;

                        logManager.log(`Mana Devour: Consumed ${manaCount} Mana Gems!`, 'warning');

                        // trigger Visuals FIRST - Pass outcome data AND config
                        // We must wait for animation "Pop Up" phase before clearing grid
                        (async () => {
                            await new Promise(resolve => {
                                let settled = false;
                                let timeoutId = null;
                                const done = () => {
                                    if (settled) return;
                                    settled = true;
                                    if (timeoutId !== null) clearTimeout(timeoutId);
                                    resolve();
                                };
                                EventBus.emit('enemy:mana_devour', {
                                    targets: targets,
                                    manaCount: manaCount,
                                    config: this.enemy.manaDevourConfig || {},
                                    onComplete: done
                                });
                                // Safety fallback
                                timeoutId = setTimeout(done, 3000);
                            });

                            if (this.isDestroyed || !this.enemy || !window.grid || window.grid.isDestroyed) {
                                return;
                            }

                            // Delayed Removal (After Pop Up)
                            targets.forEach(wrapper => {
                                wrapper.item.type = ITEM_TYPES.EMPTY;
                                EventBus.emit(EVENTS.GRID_ITEM_UPDATED, { item: wrapper.item, silent: true });
                            });

                            window.grid.applyGravity();
                            window.grid.refill();

                            // Re-enable Cascades (Propady)
                            const matches = window.grid.findMatches();
                            if (matches.length > 0) {
                                window.grid.handleMatchResolution(matches);
                            }

                            const devConfig = this.enemy.manaDevourConfig || {};
                            if (technique.countered) {
                                logManager.log('Mana Devour: Low Mana! Boss takes damage + Vulnerable!', 'positive');

                                // 1. Take Damage
                                const selfDmg = technique.selfDamage;
                                if (selfDmg > 0) {
                                    this.enemy.takeDamage(selfDmg, null, { isPiercing: true });
                                }

                                // 2. Apply Vulnerable
                                const vulnStacks = devConfig.vulnerableStacks || 3;
                                this.enemy.statusManager.applyStack(STATUS_TYPES.VULNERABLE, vulnStacks);
                            } else {
                                logManager.log('Mana Devour: High Mana! Boss Heals + Strength!', 'negative');

                                // 1. Heal
                                this.enemy.heal(technique.heal);

                                // 2. Apply Strength
                                const strStacks = devConfig.strengthStacks || 3;
                                // The animation resumes after this turn's Strength decay.
                                this.enemy.statusManager.applyStack(STATUS_TYPES.STRENGTH, strStacks);
                            }
                        })();
                    }
                }
                break;
        }
    }

    lockGems(count) {
        const grid = this.scene?.gridLogic ?? window.grid;
        if (!grid) return;
        const targets = grid.lockRandomGems(count, true);
        logManager.log(`Enemy Locked ${targets.length} Gems!`, 'warning');
        if (targets.length) EventBus.emit(EVENTS.ENEMY_LOCK, { value: targets.length, targets });
    }

    waitForEnemyTurnComplete(retryCount = 0) {
        if (this.turn === ENTITIES.ENDED) return;

        // 1. Check if View is animating
        const isAnimating = (this.scene && this.scene.combatView && this.scene.combatView.isAnimating);

        if (!isAnimating) {
            // Done! Start Player Turn
            this.startPlayerTurn();
        } else {
            // Still animating, wait for event or timeout

            // Failsafe: If we are stuck waiting for too long (e.g. 5 seconds), force proceed
            if (retryCount > 50) { // 50 * 100ms = 5s
                console.warn('[CombatManager] Enemy Turn Wait Timed Out! Forcing Turn Start.');
                this.startPlayerTurn();
                return;
            }

            // Ideally we wait for EVENT, but a polling fallback is robust against missed events
            if (this.scene && this.scene.time) {
                if (this.enemyTurnPollTimer) {
                    this.enemyTurnPollTimer.remove(false);
                }
                this.enemyTurnPollTimer = this.scene.time.delayedCall(100, () => {
                    this.enemyTurnPollTimer = null;
                    this.waitForEnemyTurnComplete(retryCount + 1);
                });
            }
        }
    }

    startPlayerTurn() {
        if (this.turn === ENTITIES.ENDED) return;
        if (this.battleStats) this.battleStats.rounds++;
        this.turn = ENTITIES.PLAYER;

        // Reset Turn State
        this.turnState = {
            goldCollected: false
        };

        // Status Effects (Turn Start)
        this.player.statusManager.onTurnStart();
        if (this.turn === ENTITIES.ENDED) return;

        if (window.grid) window.grid.setFastForward(false);

        // Check for Deadlock (if enemy locked everything)
        if (this.scene && this.scene.gridLogic) {
            this.scene.gridLogic.checkDeadlock();
        }

        this.bonusMoves = 0;
        this.currentMoves = this.maxMoves;
        if (this.player.statusManager.getStack(STATUS_TYPES.BARRICADE) > 0) {
            // Barricade: Retain FULL Block (takes priority over Enduring Guard)
            const retained = this.player.block;
            logManager.log(`Barricade held ${retained} Block!`, 'buff');
            this.player.statusManager.consumeStacks(STATUS_TYPES.BARRICADE);
        } else if (runManager.hasRelic('enduring_guard')) {
            const retained = Math.floor(this.player.block / 2);
            this.player.block = retained;
            if (retained > 0) logManager.log(`Enduring Guard retained ${retained} Block!`, 'relic');
        } else {
            this.player.resetBlock();
        }

        // Generate Next Intent
        this.generateEnemyIntent();

        this.checkOpportunity(2);
        this.startHunt();
        EventBus.emit(EVENTS.TURN_START, { combat: this });

        // Emit State immediately to clear any potential 'disabled' UI from animation locks
        this.emitState();

        logManager.log("-- PLAYER TURN --", 'turn');
    }

    generateEnemyIntent() {
        this.selectEnemyIntent();
        const intent = this.enemy.currentIntent;
        if (intent.technique) prepareTechnique(intent, this.scene?.gridLogic ?? window.grid, this.enemy.rootCharge);
        if (intent.technique === 'BERSERK') intent.alreadyEnraged = this.enemy.currentHP <= this.enemy.maxHP / 2;
        if (intent.technique === 'HEART_PULSE') this.enemy.rootCharge = null;
    }

    selectEnemyIntent() {
        // 1. Check Forced/Scripted Intents
        if (this.enemy.forcedIntents && this.enemy.forcedIntents.length > 0) {
            const next = this.enemy.forcedIntents.shift(); // Pop first
            this.enemy.currentIntent = { ...next };

            // Dynamic Update for Strength
            // Dynamic Update for Strength
            if (this.enemy.currentIntent.type === 'ATTACK') {
                const currentStr = this.enemy.getStrength();
                if (currentStr > 0) {
                    const totalDmg = this.enemy.currentIntent.value + currentStr;
                    if (this.enemy.currentIntent.effect === 'MANA_CONVERT') {
                        this.enemy.currentIntent.text = `Prismatic Resonance (${totalDmg} Dmg + Spawn Mana)`;
                    } else if (this.enemy.currentIntent.effect === 'SHUFFLE') {
                        this.enemy.currentIntent.text = `Earthquake (${totalDmg} Dmg + Shuffle)`;
                    } else {
                        this.enemy.currentIntent.text = `Attack (${totalDmg})`;
                    }
                }
            }
            console.log(`Enemy Intent (Forced): ${this.enemy.currentIntent.text}`);
            return;
        }

        const moveset = this.enemy.moveset;
        if (!moveset || moveset.length === 0) {
            // Fallback
            this.enemy.currentIntent = { type: 'ATTACK', value: 5, text: 'Attack (5)' };
            return;
        }

        if (this.cycleMoves) {
            if (typeof this.enemy.patternIndex === 'undefined') {
                this.enemy.patternIndex = 0;
            }

            const moveIndex = this.enemy.patternIndex % moveset.length;
            const selectedMove = moveset[moveIndex];

            this.enemy.currentIntent = { ...selectedMove };

            // Advance pattern for NEXT turn
            this.enemy.patternIndex++;

        } else if (this.attackAfterSupport && this.enemy.currentIntent
            && this.enemy.currentIntent.type !== MOVESET_TYPES.ATTACK) {
            this.enemy.currentIntent = { ...moveset.find(move => move.type === MOVESET_TYPES.ATTACK) };
        } else {
            // Standard Weighted Random Selection
            const totalWeight = moveset.reduce((sum, move) => sum + (move.weight || 1), 0);
            let random = Math.random() * totalWeight;

            let selectedMove = moveset[0];
            for (const move of moveset) {
                random -= (move.weight || 1);
                if (random <= 0) {
                    selectedMove = move;
                    break;
                }
            }
            this.enemy.currentIntent = { ...selectedMove };
        }

        // Update Text for ATTACK to show Strength
        // Update Text for ATTACK to show Strength
        if (this.enemy.currentIntent.type === 'ATTACK') {
            const currentStr = this.enemy.getStrength();
            if (currentStr > 0) {
                const totalDmg = this.enemy.currentIntent.value + currentStr;
                // Special naming for known moves
                if (this.enemy.currentIntent.effect === 'MANA_CONVERT') {
                    this.enemy.currentIntent.text = `Prismatic Resonance (${totalDmg} Dmg + Spawn Mana)`;
                } else if (this.enemy.currentIntent.effect === 'SHUFFLE') {
                    this.enemy.currentIntent.text = `Earthquake (${totalDmg} Dmg + Shuffle)`;
                } else {
                    this.enemy.currentIntent.text = `Attack (${totalDmg})`;
                }
            }
        }

    }


    checkWinCondition() {
        if (this.turn === ENTITIES.ENDED) return;

        // 1. Check Player Death
        if (this.player.isDead) {
            // Phoenix Feather Relic Check
            if (runManager.hasRelic('phoenix_feather')) {
                logManager.log('Phoenix Feather activates!', 'relic');

                // Revive
                const reviveHP = Math.floor(this.player.maxHP * 0.5);
                this.player.currentHP = reviveHP;
                this.player.battleStats?.recordHealing('Phoenix Feather', reviveHP);
                this.battleStats?.recordRelic('phoenix_feather');
                this.player.isDead = false; // CRITICAL FIX: Clear death flag

                // Update Global State immediately to prevent sync issues
                runManager.updatePlayerState(this.player.currentHP, this.player.gold);

                // Remove Relic
                runManager.removeRelic('phoenix_feather');

                this.emitState(); // Update UI

                // Optional: Emit specific resurrection event for specialized UI
                // EventBus.emit(EVENTS.PLAYER_RESURRECTED); 

                return; // Prevent Game Over
            }

            this.turn = ENTITIES.ENDED;
            logManager.log('DEFEAT! Player has died.', 'turn');
            EventBus.emit(EVENTS.GAME_OVER, { combat: this });
            return;
        }


        if (this.enemy.isDead) {
            this.turn = ENTITIES.ENDED;
            logManager.log('VICTORY! Enemy defeated!', 'turn');
            EventBus.emit(EVENTS.VICTORY, { combat: this });

            // RewardScene handles Gold Reward application now!
            const currentGold = this.player.gold;

            // SYNCHRONIZE LOCAL STATE
            runManager.updatePlayerState(this.player.currentHP, currentGold);

            // Navigation is handled by BattleScene (handleVictory) via EVENTS.VICTORY
            return;
        }
    }

    log(message, type = 'info') {
        logManager.log(message, type);
    }

    destroy() {
        this.isDestroyed = true;
        this.turn = ENTITIES.ENDED;
        if (this.scene?.gridLogic && (this.player.skills.includes('ENRAGE')
            || this.arrows !== undefined || this.reserve)) {
            this.scene.gridLogic.onSettled = null;
        }

        EventBus.off(EVENTS.MATCHES_FOUND, this.onMatchesFound);
        EventBus.off(EVENTS.ITEM_SWAPPED, this.onSwap);
        EventBus.off(EVENTS.ITEM_SWAP_REVERTED, this.onSwapRevert);
        EventBus.off(EVENTS.POTION_USE_REQUESTED, this.onPotionUse);
        EventBus.off(EVENTS.UI_ANIMATION_COMPLETE, this.onUIAnimComplete);
        EventBus.off(EVENTS.ENTITY_DIED, this.onEntityDied);
        EventBus.off(EVENTS.GRID_REFILLED, this.onUIAnimComplete);

        if (this.turnTimer) {
            this.turnTimer.remove(false);
            this.turnTimer = null;
        }
        this.cancelAutoEndTurn();
        if (this.enemyTurnPollTimer) {
            this.enemyTurnPollTimer.remove(false);
            this.enemyTurnPollTimer = null;
        }

        // Also destroy subsystems if they have cleanup
        if (this.skillSystem && this.skillSystem.destroy) {
            this.skillSystem.destroy();
        }

        if (window.combat === this) {
            delete window.combat;
        }

        // Clear references
        this.player = null;
        this.enemy = null;
        this.scene = null;
    }
}
