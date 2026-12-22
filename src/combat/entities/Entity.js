import { logManager } from '../../core/LogManager.js';
import { StatusEffectManager } from '../StatusEffectManager.js';
import { EventBus } from '../../core/EventBus.js';
import { EVENTS, STATUS_TYPES, GAME_SETTINGS } from '../../core/Constants.js';

export class Entity {
    constructor(name, maxHP) {
        this.name = name;
        this.events = EventBus;
        this.logger = logManager;
        this.maxHP = maxHP;
        this.currentHP = maxHP;
        this.hpLost = 0;
        this.block = 0;
        this.isDead = false;
        this.statusManager = new StatusEffectManager(this);
    }

    damageAfterVulnerability(amount) {
        return this.statusManager.getStack(STATUS_TYPES.VULNERABLE) > 0
            ? Math.ceil(amount * GAME_SETTINGS.VULNERABLE_MULTIPLIER)
            : amount;
    }

    takeDamage(amount, source = null, options = {}) {
        if (this.isDead) return 0;

        let actualDamage = amount;

        // -1. Invulnerable Check
        if (this.statusManager.getStack(STATUS_TYPES.INVULNERABLE) > 0) {
            this.logger.log(`${this.name} is INVULNERABLE! Damage negated.`, 'block');
            // Consume 1 stack? Usually Fortress says "for 1 hit".
            this.statusManager.removeStack(STATUS_TYPES.INVULNERABLE, 1);
            this.events.emit(EVENTS.ENTITY_DEFENDED, { entity: this, amount: 0, type: 'INVULNERABLE' });
            return 0;
        }

        // 0. Source Weakness Check (Reduces incoming damage)
        if (source && source.statusManager && source.statusManager.getStack(STATUS_TYPES.WEAKNESS) > 0) {
            actualDamage = Math.floor(actualDamage * 0.75); // 25% reduction
            // this.logger.log(`Attack reduced by Weakness!`, 'info');
        }

        // 1. Vulnerable Check
        actualDamage = this.damageAfterVulnerability(actualDamage);

        // 2. Block mitigation (Skipped if Piercing)
        const blockBefore = this.block;
        if (this.block > 0 && !options.isPiercing) {
            if (this.block >= actualDamage) {
                this.block -= actualDamage;
                actualDamage = 0;
                this.logger.log(`${this.name} blocked ${amount} damage!`, 'block');
            } else {
                actualDamage -= this.block;
                this.logger.log(`${this.name} blocked ${this.block} damage, took ${actualDamage}!`, 'damage');
                this.block = 0;
            }
        } else {
            if (actualDamage > 0) {
                this.logger.log(`${this.name} took ${actualDamage} damage!`, 'damage');
            }
        }

        const hpLoss = Math.min(this.currentHP, actualDamage);
        this.hpLost += hpLoss;
        this.currentHP = Math.max(0, this.currentHP - actualDamage);
        this.battleStats?.recordHit(this.currentHP, blockBefore - this.block);
        const died = this.currentHP <= 0;
        if (died) {
            this.currentHP = 0;
            this.isDead = true;
        }

        // Emit Generic Event for Animations (regardless of damage taken, we might want "Hit" effect or "Block" effect)
        // If fully blocked, we might want a different effect?
        // Current CombatView logic: damage > 0 -> Red tint, damage == 0 -> Block tint (if blocked).
        // Let's pass the raw attempt + actual taken so View can decide.
        this.events.emit(EVENTS.ENTITY_DAMAGED, {
            entity: this,
            amount: actualDamage, // Damage after mitigation, including overkill
            hpLoss,
            rawAmount: amount, // Input damage
            hadBlock: blockBefore > 0,
            source: source,
            type: options.type || 'NORMAL',
            isPiercing: options.isPiercing || false,
            skipAnimation: options.skipAnimation || false
        });

        if (died) {
            this.die();
        } else {
            // Status Effects Reaction (Thorns, etc.) runs AFTER damage state and event
            this.statusManager.onHit(source);
        }

        return actualDamage; // Return damage taken (for UI logs)
    }

    heal(amount, source = 'Other') {
        if (this.isDead) return;
        const before = this.currentHP;
        this.currentHP = Math.min(this.maxHP, this.currentHP + amount);
        this.battleStats?.recordHealing(source, this.currentHP - before);
        this.logger.log(`${this.name} healed for ${amount} HP.`, 'heal');

        this.events.emit(EVENTS.ENTITY_HEALED, {
            entity: this,
            amount: amount
        });
    }

    addBlock(amount) {
        if (this.isDead) return;
        this.block += amount;
        this.logger.log(`${this.name} gained ${amount} block.`, 'block');

        if (amount > 0) {
            this.events.emit(EVENTS.ENTITY_DEFENDED, {
                entity: this,
                amount: amount
            });
        }
    }

    resetBlock() {
        if (this.block > 0) {
            // this.logger.log(`${this.name} block expired.`, 'info'); // Optional spam
            this.block = 0;
        }
    }

    die() {
        this.isDead = true;
        this.logger.log(`${this.name} has died!`, 'turn');
        // Emit event so CombatManager can check win/lose conditions
        this.events.emit(EVENTS.ENTITY_DIED, { entity: this });
    }
}
