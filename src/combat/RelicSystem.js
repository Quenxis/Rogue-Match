/**
 * @file RelicSystem.js
 * @description Manages passive relic effects using the Observer pattern.
 */

import { EventBus } from '../core/EventBus.js';
import { EVENTS } from '../core/Constants.js';
import { runManager } from '../core/RunManager.js';
import { RELICS } from '../data/relics.js';
import { logManager } from '../core/LogManager.js';

export class RelicSystem {
    constructor(combatManager) {
        this.combatManager = combatManager;
        this.events = combatManager.events ?? EventBus;
        this.logger = combatManager.logger ?? logManager;

        // Bind methods to ensure correct 'this' context when called by EventBus
        this.onMatchesFound = this.onMatchesFound.bind(this);
        this.onMatchGroupResolved = this.onMatchGroupResolved.bind(this);
        this.onVictory = this.onVictory.bind(this);
        this.onDefend = this.onDefend.bind(this);
        this.onTurnStart = this.onTurnStart.bind(this);
        this.onSwap = this.onSwap.bind(this);
        this.onSwapReverted = this.onSwapReverted.bind(this);
        this.onTurnEnd = this.onTurnEnd.bind(this);

        this.bindEvents();
    }

    bindEvents() {
        this.events.on(EVENTS.MATCHES_FOUND, this.onMatchesFound, this);
        this.events.on(EVENTS.MATCH_GROUP_RESOLVED, this.onMatchGroupResolved);
        this.events.on(EVENTS.VICTORY, this.onVictory, this);
        this.events.on(EVENTS.ENTITY_DAMAGED, this.onDefend, this);
        this.events.on(EVENTS.TURN_START, this.onTurnStart, this);
        this.events.on(EVENTS.ITEM_SWAPPED, this.onSwap, this);
        this.events.on(EVENTS.ITEM_SWAP_REVERTED, this.onSwapReverted, this);
        this.events.on(EVENTS.TURN_END, this.onTurnEnd, this);
    }
    destroy() {
        this.events.off(EVENTS.MATCHES_FOUND, this.onMatchesFound, this);
        this.events.off(EVENTS.MATCH_GROUP_RESOLVED, this.onMatchGroupResolved);
        this.events.off(EVENTS.VICTORY, this.onVictory, this);
        this.events.off(EVENTS.ENTITY_DAMAGED, this.onDefend, this);
        this.events.off(EVENTS.TURN_START, this.onTurnStart, this);
        this.events.off(EVENTS.ITEM_SWAPPED, this.onSwap, this);
        this.events.off(EVENTS.ITEM_SWAP_REVERTED, this.onSwapReverted, this);
        this.events.off(EVENTS.TURN_END, this.onTurnEnd, this);
    }

    get combatContext() {
        // Create a compatibility layer for existing hooks
        // Hooks expect: { player, enemy, log(), ... }

        // Capture 'this.combatManager' via closure to ensure access inside getters
        const cm = this.combatManager;
        return {
            player: cm.player,
            enemy: cm.enemy,
            log: (msg) => this.logger.log(msg, 'relic'),
            emitState: () => cm.emitState(),
            get maxMoves() { return cm.maxMoves; },
            set maxMoves(v) { cm.maxMoves = v; },
            get currentMoves() { return cm.currentMoves; },
            set currentMoves(v) { cm.currentMoves = v; },
            get manager() { return cm; },
            emitEvent: (event, data) => this.events.emit(event, data)
        };
    }

    triggerHook(hookName, ...args) {
        const relicIds = runManager.getRelics();
        const context = this.combatContext;
        let anyTriggered = false;

        relicIds.forEach(id => {
            const relic = RELICS[id];
            if (relic && relic.hooks && relic.hooks[hookName]) {
                try {
                    const triggered = relic.hooks[hookName](context, ...args);
                    if (triggered) {
                        anyTriggered = true;
                        if (!['onTurnStart', 'onSwap', 'onSwapReverted', 'onMatch'].includes(hookName)) {
                            this.combatManager.battleStats?.recordRelic(id, this.combatManager.waveSource);
                        }
                        this.events.emit(EVENTS.RELIC_TRIGGERED, { relicId: id });
                    }
                } catch (e) {
                    console.error(`Error in relic hook ${id}.${hookName}: `, e);
                }
            }
        });

        if (anyTriggered) {
            this.combatManager.emitState(); // Refresh UI if anything changed
        }
    }

    onMatchesFound(data) {
        const { matches } = data;
        const matchCounts = {};
        matches.forEach(m => {
            let type = m.type;
            if (!type) {
                return;
            }
            matchCounts[type] = (matchCounts[type] || 0) + 1;
        });

        // Loop counts and trigger
        Object.entries(matchCounts).forEach(([type, count]) => {
            const source = data.directSwap ? 'swap' : data.swapWave > 1 ? 'cascade' : 'other';
            this.triggerHook('onMatch', count, type, source);
        });
    }

    // See this group's Masteries before the next group in the same wave can change the target.
    onMatchGroupResolved({ combat, type, manaOverflow, goldAmount }) {
        if (combat !== this.combatManager) return;
        this.triggerHook('onMatchGroup', type, manaOverflow);
        // Golden Armor protects against reflected damage regardless of acquisition order.
        if (goldAmount > 0) this.triggerHook('onCoinMatch', goldAmount);
    }

    onVictory() {
        this.triggerHook('onVictory');
    }

    onDefend(data) {
        if (!data || data.entity !== this.combatManager.player) {
            return;
        }
        if (data.source !== this.combatManager.enemy) {
            return;
        }
        if (data.entity.isDead) {
            return;
        }
        this.triggerHook('onDefend', data.rawAmount || 0, data.hadBlock);
    }

    onTurnStart({ firstTurn = false } = {}) {
        if (firstTurn) this.triggerHook('onCombatStart');
        this.triggerHook('onTurnStart');
    }

    onSwap(data) {
        if (!data?.free) this.triggerHook('onSwap', data);
    }

    onSwapReverted() {
        this.triggerHook('onSwapReverted');
    }

    onTurnEnd() {
        this.triggerHook('onTurnEnd');
        // Resolve Block payoffs after gains and penalties, regardless of inventory order.
        const { player, enemy } = this.combatManager;
        if (!player.isDead && !enemy.isDead) this.triggerHook('onTurnPenalty');
        if (!player.isDead && !enemy.isDead) this.triggerHook('afterTurnEnd');
    }
}
