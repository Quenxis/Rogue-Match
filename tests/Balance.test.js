import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CombatManager } from '../src/combat/CombatManager.js';
import { RelicSystem } from '../src/combat/RelicSystem.js';
import { EventBus } from '../src/core/EventBus.js';
import { runManager as run } from '../src/core/RunManager.js';
import { EVENTS, GAME_SETTINGS, POTION_DATA } from '../src/core/Constants.js';
import { getEncounter, ENEMIES } from '../src/data/enemies.js';
import { ACTS } from '../src/data/acts.js';
import { masteryManager } from '../src/logic/MasteryManager.js';
import { rewardService } from '../src/logic/RewardService.js';

describe('Sprint 1 combat rules', () => {
    let cm;

    beforeEach(() => {
        run.startNewRun('huntress');
        cm = new CombatManager({}, { enemyId: 'crystal_burrower' });
        cm.init();
    });

    afterEach(() => {
        cm.destroy();
        run.resetRun();
        vi.restoreAllMocks();
    });

    it('caps mana from matches and potions without wasting a potion at full mana', () => {
        cm.player.addMana(GAME_SETTINGS.MAX_MANA - 1);
        cm.resolveMatchGroup('MANA', 5);
        expect(cm.player.mana).toBe(15);
        run.addPotion(POTION_DATA.MANA);
        cm.handlePotionUse(0);
        expect(run.player.potions).toHaveLength(1);
        cm.player.spendMana(3);
        cm.handlePotionUse(0);
        expect(run.player.potions).toHaveLength(0);
        expect(cm.player.mana).toBe(15);
    });

    it('shares two bonus moves across Blade Waltz and Outbreak, excluding invalid swaps', () => {
        run.unlockMastery('sword_rare_blade_waltz');
        cm.handleSwap();
        cm.handleSwapRevert();
        cm.resolveMatchGroup('BOW', 4);
        expect(cm.currentMoves).toBe(3);
        cm.resolveMatchGroup('SWORD', 4);
        cm.resolveMatchGroup('SWORD', 4);
        expect(cm.currentMoves).toBe(5);
        cm.enemy.statusManager.applyStack('TOXIN', 6);
        cm.player.addMana(8);
        expect(cm.skillSystem.execute('OUTBREAK')).toBe(true);
        expect(cm.currentMoves).toBe(5);
        cm.handleSwap();
        cm.resolveMatchGroup('BOW', 5);
        expect(cm.currentMoves).toBe(4);
        cm.startPlayerTurn();
        expect(cm.currentMoves).toBe(3);
        cm.player.addMana(8);
        cm.skillSystem.execute('OUTBREAK');
        expect(cm.currentMoves).toBe(4);
    });

    it('keeps passives and all same-tier effects, falling back only when the higher tier is absent', () => {
        run.unlockMastery('sword_uncommon_sharpening_stone');
        run.unlockMastery('sword_uncommon_lightweight_hilt');
        run.unlockMastery('sword_rare_parry');
        run.unlockMastery('sword_rare_serrated_edge');
        cm.resolveMatchGroup('SWORD', 3);
        expect(cm.enemy.currentHP).toBe(193);
        expect(cm.player.gold).toBe(11);
        cm.resolveMatchGroup('SWORD', 5);
        expect(cm.enemy.currentHP).toBe(180);
        expect(cm.player.currentHP).toBe(69);
        expect(cm.enemy.statusManager.getStack('BLEED')).toBe(2);
        expect(cm.player.gold).toBe(11);
        run.unlockMastery('sword_epic_vampiric_blade');
        cm.resolveMatchGroup('SWORD', 6);
        expect(cm.enemy.currentHP).toBe(167);
        expect(cm.enemy.statusManager.getStack('BLEED')).toBe(2);
        expect(cm.player.currentHP).toBe(70);
    });

    it('resolves Mana Surge with newly earned capped mana and skips Deep Focus on a five', () => {
        run.unlockMastery('mana_rare_focus');
        run.unlockMastery('mana_epic_surge');
        cm.player.addMana(12);
        cm.resolveMatchGroup('MANA', 5);
        expect(cm.enemy.currentHP).toBe(170);
        expect(cm.player.statusManager.getStack('FOCUS')).toBe(0);
    });

    it('preserves potion Strength until a Sword match while enemy Strength decays', () => {
        run.addPotion(POTION_DATA.STRENGTH);
        cm.handlePotionUse(0);
        cm.enemy.statusManager.applyStack('STRENGTH', 2);
        cm.scene.time = { delayedCall: () => ({ remove() {} }) };
        cm.endTurn();
        cm.enemy.statusManager.onTurnEnd();
        expect(cm.enemy.statusManager.getStack('STRENGTH')).toBe(1);
        cm.startPlayerTurn();
        cm.resolveMatchGroup('SWORD', 3);
        cm.resolveMatchGroup('SWORD', 3);
        expect(cm.enemy.currentHP).toBe(182);
    });

    it('blocks skills, swaps and the end of the turn while Outbreak changes the board', async () => {
        const { promise, resolve } = Promise.withResolvers();
        window.grid = { transmuteRandomGems: vi.fn(() => promise) };
        try {
            cm.player.addMana(15);
            cm.player.statusManager.applyStack('FOCUS', 2);
            expect(cm.skillSystem.execute('OUTBREAK')).toBe(true);
            expect(cm.canInteract()).toBe(false);
            expect(cm.skillSystem.execute('OUTBREAK')).toBe(false);
            cm.endTurn();
            expect(cm.turn).toBe('PLAYER');
            expect(window.grid.transmuteRandomGems).toHaveBeenCalledOnce();
            resolve([]);
            await new Promise(done => setImmediate(done));
            expect(cm.canInteract()).toBe(true);
        } finally {
            delete window.grid;
        }
    });

    it('undoes only Bleed added by the reverted swap, including after bonus moves', () => {
        run.addRelic('crimson_hourglass');
        const relics = new RelicSystem(cm);
        try {
            cm.startPlayerTurn();
            const status = cm.player.statusManager;
            status.applyStack('BLEED', 97);
            for (let i = 0; i < 4; i++) EventBus.emit(EVENTS.ITEM_SWAPPED);
            expect(status.getStack('BLEED')).toBe(99);
            EventBus.emit(EVENTS.ITEM_SWAP_REVERTED);
            expect(status.getStack('BLEED')).toBe(97);
            EventBus.emit(EVENTS.ITEM_SWAPPED);
            cm.resolveMatchGroup('BOW', 4);
            EventBus.emit(EVENTS.ITEM_SWAPPED);
            EventBus.emit(EVENTS.ITEM_SWAP_REVERTED);
            expect(status.getStack('BLEED')).toBe(99);
            expect(cm.turnState.crimsonTriggered).toBe(true);
        } finally {
            relics.destroy();
        }
    });

    it('uses 3/5/8 Toxin, retaining excess after an explosion', () => {
        run.addRelic('corrupted_flask');
        for (const [size, remaining] of [[3, 3], [4, 8], [5, 4], [6, 0]]) {
            cm.resolveMatchGroup('POTION', size);
            expect(cm.enemy.statusManager.getStack('TOXIN')).toBe(remaining);
        }
        expect(cm.enemy.currentHP).toBe(150);
    });

    it('keeps Act 2 elites distinct and never compounds scaling or scales bosses', () => {
        const [elite] = ACTS[1].elites;
        expect(ACTS[1].enemies).not.toContain(elite);
        expect(getEncounter(elite, 1, 6).isElite).toBe(true);
        const first = getEncounter('wolf', 1, 0);
        const late = getEncounter('wolf', 1, 8);
        expect(late.maxHP).toBeGreaterThan(first.maxHP);
        expect(late.moveset[0].value).toBeGreaterThan(first.moveset[0].value);
        expect(late.moveset[0].text).toContain(String(late.moveset[0].value));
        expect(getEncounter('wolf', 1, 0)).toEqual(first);
        expect(ENEMIES.wolf.maxHP).toBe(75);
        expect(getEncounter('corrupted_treant', 1, 11)).toEqual(ENEMIES.corrupted_treant);
    });

    it('delays Epic offers until tier 5 and keeps them available after the act transition', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0);
        const roll = tier => rewardService.generateRewards(tier)[2].rarity;
        expect(roll(0)).toBe('RARE');
        expect(roll(4)).toBe('RARE');
        expect(roll(5)).toBe('EPIC');
        run.currentActIndex = 1;
        expect(roll(0)).toBe('EPIC');
    });

    it('can offer two distinct Uncommons early and falls back without giving duplicate traits', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.99);
        const [, a, b] = rewardService.generateRewards(0);
        expect([a.rarity, b.rarity]).toEqual(['UNCOMMON', 'UNCOMMON']);
        expect(a.id).not.toBe(b.id);
        for (const trait of masteryManager.traits.values()) run.unlockMastery(trait.id);
        const [, c, d] = rewardService.generateRewards(0);
        expect([c.type, d.type]).toEqual(['GOLD', 'GOLD']);
    });
});
