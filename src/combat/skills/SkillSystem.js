/**
 * @file SkillSystem.js
 * @description Manages Active Skills logic, execution, and cost verification.
 */

import { SKILL_DATA, STATUS_TYPES, EVENTS, GEM_TYPES } from '../../core/Constants.js';
import { logManager } from '../../core/LogManager.js';
import { EventBus } from '../../core/EventBus.js';
import { runManager } from '../../core/RunManager.js';
import { RELICS } from '../../data/relics.js';
import { canTarget } from '../Falconer.js';

export function reckoningDamage(player) {
    const bonus = runManager.hasRelic('blood_oath') ? RELICS.blood_oath.bonusDamage(player) : 0;
    return SKILL_DATA.RECKONING.damage + bonus;
}

export class SkillSystem {
    constructor(combatManager) {
        this.combatManager = combatManager;
        this.isDestroyed = false;
        this.isTransmuting = false;
        this.targetSkill = null;
        this.diving = false;
    }

    destroy() {
        this.isDestroyed = true;
    }

    /**
     * Attempts to execute a skill by ID.
     * @param {string} skillId 
     * @returns {boolean} True if skill was executed
     */
    execute(skillId, target = null) {
        if (!this.combatManager.canInteract()) {
            logManager.log('Cannot use skill while busy!', 'warning');
            return false;
        }

        const data = SKILL_DATA[skillId];
        if (!data) {
            console.error(`UNKNOWN SKILL: ${skillId}`);
            return false;
        }

        const context = this.getSkillContext();

        // 1. Verify Cost & Conditions
        if (!this.canUseSkill(skillId, true)) {
            // Logs handled inside verification if 'verbose' is true
            return false;
        }

        const combat = this.combatManager;
        if (skillId === 'HUNT' || skillId === 'TALON_STRIKE') {
            if (!target) {
                this.targetSkill = this.targetSkill === skillId ? null : skillId;
                combat.emitState();
                return true;
            }
            const tile = combat.scene.gridLogic.getItemAt(target.r, target.c);
            if (skillId !== this.targetSkill || !tile || tile.id !== target.id
                || !canTarget(combat.prey, skillId, tile)) return false;
        }
        this.targetSkill = null;
        const cost = this.calculateCost(skillId);

        // 2. Pay Logic (Mana + Focus)
        context.player.mana -= cost;
        if (context.player.statusManager.getStack(STATUS_TYPES.FOCUS) > 0) {
            context.player.statusManager.consumeStacks(STATUS_TYPES.FOCUS);
            logManager.log('Focus consumed for skill!', 'info');
        }

        // 3. Specific Skill Logic
        if (this.combatManager.turnState) this.combatManager.turnState.castSkill = true;
        if (skillId === 'HUNT') {
            combat.prey.ids.add(target.id);
            logManager.log('Hunt · extra prey marked', 'skill');
            this.onHunt?.(target);
        } else if (skillId === 'TALON_STRIKE') {
            this.pendingStrike = this.strike(target);
        } else {
            this._runSkillEffect(skillId, data, context);
        }

        // 4. Post-Execution Updates
        this.combatManager.emitState();
        this.combatManager.checkWinCondition();

        return true;
    }

    async strike(target) {
        const combat = this.combatManager;
        const grid = combat.scene.gridLogic;
        this.diving = true;
        try {
            try {
                await this.onDive?.(target);
            } catch (error) {
                console.warn('Skipping unavailable falcon animation', error);
            }
            if (!this.isDestroyed && !combat.enemy.isDead && !combat.player.isDead) {
                await grid.removeGem(target);
            }
        } finally {
            this.diving = false;
            this.pendingStrike = null;
            if (!this.isDestroyed) combat.emitState();
        }
    }

    _runSkillEffect(skillId, data, context) {
        const { player, enemy } = context;

        switch (skillId) {
            case 'DISTILL':
            case 'OVERCHARGE':
                this.combatManager.brew = skillId === 'DISTILL' ? 1 : 2;
                logManager.log(skillId === 'DISTILL' ? 'Brew ready' : 'Brew doubled', 'skill');
                break;
            case 'FIREBALL':
                enemy.takeDamage(data.damage, player, { type: 'SKILL', skill: 'FIREBALL' });
                break;

            case 'HEAL':
                player.heal(data.heal, 'Heal');
                break;

            case 'RECKONING': {
                const hit = reckoningDamage(player);
                enemy.takeDamage(hit, player, { type: 'SKILL', skill: skillId });
                logManager.log(`Reckoning! ${hit} base damage.`, 'info');
                break;
            }

            case 'SHIELD_SLAM':
                const shieldCost = data.shieldCost || 0;
                player.addBlock(-shieldCost); // Consume Block
                enemy.takeDamage(data.damage, player, { type: 'SKILL', skill: 'SHIELD_SLAM' });
                logManager.log(`Shield Slam! -${shieldCost} Block`, 'info');
                break;

            case 'AIMED_SHOT':
                // Damage
                enemy.takeDamage(data.damage, player, { isPiercing: true, type: 'SKILL', skill: 'AIMED_SHOT' });
                // Vulnerable Status
                if (data.vulnerable > 0) {
                    enemy.statusManager.applyStack(STATUS_TYPES.VULNERABLE, data.vulnerable);
                }
                logManager.log(`Aimed Shot! ${data.damage} Piercing DMG.`, 'info');
                break;

            case 'EXTRACTION':
                const currentStacks = enemy.statusManager.getStack(STATUS_TYPES.TOXIN);
                // Consume
                enemy.statusManager.stacks[STATUS_TYPES.TOXIN] = 0;
                EventBus.emit(EVENTS.EXTRACTION_CAST, { stacks: currentStacks });

                // Dmg & Heal
                const hpBefore = enemy.currentHP;
                enemy.takeDamage(currentStacks * data.damagePerStack, player, {
                    type: 'SKILL', skill: 'EXTRACTION', skipAnimation: true
                });
                const dmg = hpBefore - enemy.currentHP;
                const heal = Math.min(player.maxHP - player.currentHP, Math.floor(dmg * data.healRatio));
                if (heal > 0) player.heal(heal, 'Extraction');

                logManager.log(`Extraction: ${currentStacks} Toxin, ${dmg} DMG, ${heal} HP healed.`, 'info');
                break;

            case 'OUTBREAK':
                // Capture Toxin Stacks BEFORE effect starts (though it's usually static during turn)
                const currentToxin = enemy.statusManager.getStack(STATUS_TYPES.TOXIN);

                // +1 Move Conditional
                if (currentToxin >= data.threshold) {
                    this.combatManager.grantBonusMove('Outbreak');
                } else {
                    logManager.log(`Outbreak: Threshold not met (${currentToxin}/${data.threshold})`, 'info');
                }

                // Transmute Logic
                if (window.grid && window.grid.transmuteRandomGems) {
                    this.isTransmuting = true;
                    window.grid.transmuteRandomGems(data.transmuteCount, GEM_TYPES.POTION, {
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
                                EventBus.emit(EVENTS.OUTBREAK_CAST, {
                                    targets,
                                    onComplete: done
                                });
                                timeoutId = setTimeout(done, 3000); // Safety
                            });
                        }
                    }).then(selected => {
                        if (this.isDestroyed) return;
                        logManager.log(`Outbreak: Transmuted ${selected.length} gems to Potions.`, 'info');
                    }).catch(error => {
                        if (!this.isDestroyed) console.error('Outbreak failed', error);
                    }).finally(() => {
                        this.isTransmuting = false;
                        if (!this.isDestroyed) this.combatManager.emitState();
                    });
                }
                break;

            default:
                console.warn(`SkillSystem: No logic implemented for ${skillId}`);
                break;
        }
    }

    /**
     * Checks if a skill CAN be used (Cost + Conditions).
     * @param {string} skillId 
     * @param {boolean} verbose - If true, logs why it failed.
     */
    canUseSkill(skillId, verbose = false) {
        const data = SKILL_DATA[skillId];
        if (!data) return false;

        const context = this.getSkillContext();
        const cost = this.calculateCost(skillId);

        // 1. Mana Check
        if (context.player.mana < cost) {
            if (verbose) logManager.log(`Not enough Mana! (${context.player.mana}/${cost})`, 'warning');
            return false;
        }

        // 2. Specific Conditions
        switch (skillId) {
            case 'HUNT':
            case 'TALON_STRIKE': {
                const { scene, prey } = this.combatManager;
                const grid = scene?.gridLogic;
                const followUp = skillId === 'HUNT' && this.huntFollowUp();
                if (followUp && !followUp.affordable) {
                    if (verbose) logManager.log(`Hunt and Talon Strike need ${followUp.total} Mana.`, 'warning');
                    return false;
                }
                return !!prey && !this.diving && context.player.skills.includes(skillId)
                    && !!grid && !grid.pendingResolution
                    && grid.grid.some(row => row.some(tile => canTarget(prey, skillId, tile)));
            }
            case 'DISTILL':
            case 'OVERCHARGE':
                return context.player.skills.includes(skillId) && runManager.hasRelic('experimental_formula')
                    && this.combatManager.brew === (skillId === 'DISTILL' ? 0 : 1);
            case 'RECKONING':
                return context.player.skills.includes(skillId);

            case 'SHIELD_SLAM':
                if (context.player.block < (data.shieldCost || 0)) {
                    if (verbose) logManager.log(`Need at least ${data.shieldCost} Block!`, 'warning');
                    return false;
                }
                break;

            case 'AIMED_SHOT':
                const maxSwords = data.maxSwords || 9;
                const swordCount = this.getSwordCount();
                if (swordCount > maxSwords) {
                    if (verbose) logManager.log(`Too many swords for Aimed Shot! (${swordCount}/${maxSwords})`, 'warning');
                    return false;
                }
                break;

            case 'EXTRACTION':
                const toxin = context.enemy.statusManager.getStack(STATUS_TYPES.TOXIN);
                if (toxin <= 0) {
                    if (verbose) logManager.log('Extraction requires Toxin on enemy.', 'warning');
                    return false;
                }
                break;
        }

        return true;
    }

    /**
     * Checks if ANY skill is usable (for Auto End Turn logic).
     */
    canUseAnySkill() {
        if (!this.combatManager.player) return false;

        const skills = this.combatManager.player.skills || [];
        for (const skillId of skills) {
            // We don't want verbose logs for auto-check
            if (this.canUseSkill(skillId, false)) return true;
        }
        return false;
    }

    huntFollowUp() {
        const { player, currentMoves } = this.combatManager;
        if (currentMoves > 0) return null;
        // Hunt consumes all Focus. The newly marked gem is a valid target even if none exist yet.
        const total = this.calculateCost('HUNT') + SKILL_DATA.TALON_STRIKE.cost;
        return { total, affordable: player.mana >= total };
    }

    calculateCost(skillId) {
        const data = SKILL_DATA[skillId];
        if (!data) return 999;

        const player = this.combatManager.player;
        const focus = player.statusManager.getStack(STATUS_TYPES.FOCUS);

        let multiplier = 1.0;
        if (focus === 1) multiplier = 0.5;
        if (focus >= 2) multiplier = 0.0;

        return Math.floor(data.cost * multiplier);
    }

    getSkillContext() {
        return {
            player: this.combatManager.player,
            enemy: this.combatManager.enemy
        };
    }

    getSwordCount() {
        return this._countGridItems(GEM_TYPES.SWORD);
    }

    _countGridItems(type) {
        let count = 0;
        if (window.grid && window.grid.grid) {
            window.grid.grid.forEach(row => {
                row.forEach(item => {
                    if (item && item.type === type && !item.isTrash) {
                        count++;
                    }
                });
            });
        }
        return count;
    }
}
