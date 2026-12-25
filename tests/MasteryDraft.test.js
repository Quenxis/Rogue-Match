import { afterEach, describe, expect, it, vi } from 'vitest';
import { CombatManager } from '../src/combat/CombatManager.js';
import { runManager as run } from '../src/core/RunManager.js';
import { logManager } from '../src/core/LogManager.js';
import { masteryManager } from '../src/logic/MasteryManager.js';
import { rewardService } from '../src/logic/RewardService.js';

let combat;

function start(hero, ...ids) {
    run.startNewRun(hero);
    ids.forEach(id => run.unlockMastery(id));
    combat = new CombatManager({}, { enemyId: 'crystal_burrower' });
    combat.init();
    return combat;
}

afterEach(() => {
    combat?.destroy();
    combat = undefined;
    vi.restoreAllMocks();
    run.resetRun();
});

describe('Bow and hero Masteries', () => {
    it('pierces Block and applies both Match-4 effects after damage, suppressing Match-3', () => {
        const { player, enemy } = start('warrior', 'bow_recover_arrows', 'bow_barbed_tips',
            'bow_rupture', 'bow_pinning_shot');
        enemy.addBlock(8);
        combat.resolveMatchGroup('BOW', 4);
        expect(enemy.currentHP).toBe(enemy.maxHP - 6);
        expect(enemy.block).toBe(8);
        expect(enemy.statusManager.getStack('VULNERABLE')).toBe(1);
        expect(enemy.statusManager.getStack('WEAKNESS')).toBe(1);
        expect(player.mana).toBe(0);
    });

    it('falls back to Match-3, caps Mana and switches to Broadhead on Match-5+', () => {
        const { player, enemy } = start('warrior', 'bow_recover_arrows');
        player.mana = 14;
        combat.resolveMatchGroup('BOW', 4);
        expect(player.mana).toBe(15);
        combat.resolveMatchGroup('BOW', 3);
        expect(player.mana).toBe(15);
        run.unlockMastery('bow_broadhead');
        run.unlockMastery('bow_rupture');
        combat.resolveMatchGroup('BOW', 6);
        expect(enemy.currentHP).toBe(enemy.maxHP - 17);
        expect(enemy.statusManager.getStack('BLEED')).toBe(2);
        expect(enemy.statusManager.getStack('VULNERABLE')).toBe(0);
    });

    it('checks Warrior intent and Block, ignoring an off-hero Mastery', () => {
        const { player, enemy } = start('warrior', 'warrior_brace', 'warrior_countercut', 'huntress_draw');
        const log = vi.spyOn(logManager, 'log');
        enemy.currentIntent = { type: 'DEFEND' };
        combat.resolveMatchGroup('SHIELD', 3);
        expect(player.block).toBe(6);
        expect(log).not.toHaveBeenCalledWith('Trait Triggered: Brace', 'mastery');
        player.resetBlock();
        enemy.currentIntent = { type: 'ATTACK' };
        combat.resolveMatchGroup('SHIELD', 3);
        expect(player.block).toBe(8);
        expect(log).toHaveBeenCalledWith('Trait Triggered: Brace', 'mastery');
        combat.resolveMatchGroup('SWORD', 3);
        expect(enemy.currentHP).toBe(enemy.maxHP - 8);
        expect(player.mana).toBe(0);
    });

    it('links Huntress bow damage to the Clear Sight threshold and Swords to Mana', () => {
        const { player, enemy } = start('huntress', 'huntress_clear_sight', 'huntress_draw');
        vi.spyOn(combat.skillSystem, 'getSwordCount').mockReturnValueOnce(10).mockReturnValueOnce(9);
        combat.resolveMatchGroup('BOW', 3);
        expect(enemy.currentHP).toBe(enemy.maxHP - 3);
        combat.resolveMatchGroup('BOW', 3);
        expect(enemy.currentHP).toBe(enemy.maxHP - 8);
        combat.resolveMatchGroup('SWORD', 3);
        expect(player.mana).toBe(1);
    });

    it('checks existing Toxin before the Doctor applies the next dose', () => {
        const { player, enemy } = start('plague_doctor', 'doctor_antidote', 'doctor_scalpel');
        combat.resolveMatchGroup('POTION', 3);
        expect(player.block).toBe(0);
        combat.resolveMatchGroup('POTION', 3);
        expect(player.block).toBe(2);
        expect(enemy.statusManager.getStack('TOXIN')).toBe(6);
        combat.resolveMatchGroup('SWORD', 3);
        expect(enemy.currentHP).toBe(enemy.maxHP - 8);
    });
});

describe('Mastery drafts', () => {
    it.each(['warrior', 'huntress', 'plague_doctor'])('opens with a relevant Uncommon for %s', hero => {
        run.startNewRun(hero);
        vi.spyOn(Math, 'random').mockReturnValue(0.99);
        const [, first, second] = rewardService.generateRewards(0);
        expect(first.heroId).toBe(hero);
        expect(second.gemType).not.toBe(first.gemType);
        const next = rewardService.generateRewards(1).slice(1);
        for (const card of next) {
            expect([first.id, second.id]).not.toContain(card.id);
            expect([undefined, hero]).toContain(card.heroId);
        }
        expect(run.previousDraft).toEqual(next.map(card => card.id));
        run.resetRun();
        expect(run.previousDraft).toEqual([]);
    });

    it('reuses the last eligible card before gold and never offers another hero’s cards', () => {
        run.startNewRun('warrior');
        for (const trait of masteryManager.traits.values()) {
            if (masteryManager.isAvailableToHero(trait) && trait.id !== 'bow_barbed_tips') {
                run.unlockMastery(trait.id);
            }
        }
        run.previousDraft = ['bow_barbed_tips'];
        const [, card, fallback] = rewardService.generateRewards(1);
        expect(card.id).toBe('bow_barbed_tips');
        expect(fallback.type).toBe('GOLD');
    });
});
