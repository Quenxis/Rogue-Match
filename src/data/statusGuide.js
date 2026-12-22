import { GAME_SETTINGS, STATUS_TYPES } from '../core/Constants.js';

const vulnerableBonus = Math.round((GAME_SETTINGS.VULNERABLE_MULTIPLIER - 1) * 100);

// Shared by the guide and the status icons under each health bar.
export const STATUS_GUIDE = [
    {
        type: STATUS_TYPES.BLEED, name: 'Bleed', icon: '🩸', color: '#ff6666',
        desc: 'Take damage equal to the stack count at turn start. Lose one stack at turn end.'
    },
    {
        type: STATUS_TYPES.REGEN, name: 'Regen', icon: '💚', color: '#44ff44',
        desc: 'Heal HP equal to the stack count at turn start. Lose one stack at turn end.'
    },
    {
        type: STATUS_TYPES.THORNS, name: 'Thorns', icon: '🌵', color: '#88cc44',
        desc: 'Each stack reflects 1 damage on surviving a hit, even if blocked. Lose 1 at turn start.'
    },
    {
        type: STATUS_TYPES.FOCUS, name: 'Focus', icon: '🔮', color: '#c4aaff',
        desc: 'Your next skill consumes all Focus. One stack halves its Mana cost. Two make it free.'
    },
    {
        type: STATUS_TYPES.CRITICAL, name: 'Critical', icon: '🎯', color: '#ffaa44',
        desc: 'Swords have a 50% chance to deal 1.5× damage. Two stacks guarantee a critical hit.'
    },
    {
        type: STATUS_TYPES.VULNERABLE, name: 'Vulnerable', icon: '☠️', color: '#ffffff',
        desc: `Take ${vulnerableBonus}% more damage.`
    },
    {
        type: STATUS_TYPES.WEAKNESS, name: 'Weakness', icon: '📉', color: '#c4aaff',
        desc: 'Deal 25% less damage.'
    },
    {
        type: STATUS_TYPES.STRENGTH, name: 'Strength', icon: '💪', color: '#ffaa44',
        desc: 'Add damage per tile on your next Sword match. Enemy Strength lasts for several turns.'
    },
    {
        type: STATUS_TYPES.BARRICADE, name: 'Barricade', icon: '🏰', color: '#66ccff',
        desc: 'Keep all remaining Block at the start of your next turn.'
    },
    {
        type: STATUS_TYPES.INVULNERABLE, name: 'Banefire', icon: '🔰', color: '#ffff00',
        desc: 'Negate the next hit. This effect cannot stack.'
    },
    {
        type: STATUS_TYPES.GREED_CURSE, name: 'Greed Curse', icon: '💀', color: '#ffd700',
        desc: 'Take 5 damage if you end your turn without matching Coins.'
    },
    {
        type: STATUS_TYPES.TOXIN, name: 'Toxin', icon: '☣️', color: '#76ff03',
        desc: 'Every 12 stacks deal 25 piercing damage. Excess stacks remain.'
    }
];
