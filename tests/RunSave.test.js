import { runManager as run } from '../src/core/RunManager.js';
import { saveRun, readRun, restoreRun, clearRun } from '../src/core/RunSave.js';
import { POTION_DATA } from '../src/core/Constants.js';
import { masteryManager } from '../src/logic/MasteryManager.js';
import { heroLabel } from '../src/data/heroes.js';

describe('Map checkpoints', () => {
    let raw;
    beforeEach(() => {
        raw = null;
        vi.stubGlobal('localStorage', {
            getItem: () => raw,
            setItem: (_, value) => { raw = value; },
            removeItem: () => { raw = null; }
        });
        run.startNewRun('huntress');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        run.resetRun();
    });

    it.each([null, 'newer'])('guards a failed replacement if another tab leaves %s', value => {
        expect(saveRun(run)).toBe(true);
        const confirmed = raw;
        run.startNewRun('warrior');
        run.expectedCheckpoint = confirmed;
        vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota'); });
        expect(saveRun(run)).toBe(false);
        raw = value;
        expect(saveRun(run)).toBe(false);
        clearRun(run);
        expect(raw).toBe(value);
        raw = confirmed;
        expect(saveRun(run)).toBe(true);
        expect(readRun().selectedHeroId).toBe('warrior');
    });

    it('remembers an empty slot across a failed first write', () => {
        vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota'); });
        expect(saveRun(run)).toBe(false);
        raw = 'another tab';
        expect(saveRun(run)).toBe(false);
        expect(raw).toBe('another tab');
    });

    it('loads legacy rewards and keeps retired relics active without offering them again', () => {
        for (const id of ['golden_idol', 'cracked_shield', 'greed_pact', 'crimson_hourglass']) run.addRelic(id);
        expect(saveRun(run)).toBe(true);
        const legacy = readRun();
        delete legacy.relicStats;
        expect(restoreRun(run, legacy)).toBe(true);
        expect(run.getRelics()).toEqual(legacy.player.relics);
        run.removeRelic('golden_idol');
        expect(run.getAvailableRelicIds()).not.toContain('golden_idol');
    });

    it('restores Falconer without changing the original Huntress or random loot', () => {
        run.startNewRun('huntress', 'falconer');
        expect(saveRun(run)).toBe(true);
        const saved = readRun();
        run.startNewRun('huntress');
        expect(run.getAvailableRelicIds()).not.toContain('marked_prey');
        expect(run.player.deck).toEqual(['LONGSHOT', 'DOUBLE_DRAW']);
        expect(run.getRelics()).toEqual(['quiver_of_plenty']);
        expect(restoreRun(run, saved)).toBe(true);
        expect(run.specialization).toBe('falconer');
        expect(run.getRelics()).toEqual(['marked_prey']);
        expect(run.player.deck).toEqual(['HUNT', 'TALON_STRIKE']);
    });

    it('restores Alchemist skills and keeps Experimental Formula out of general loot', () => {
        run.startNewRun('plague_doctor', 'alchemist');
        expect(saveRun(run)).toBe(true);
        const saved = readRun();
        run.startNewRun('plague_doctor');
        expect(run.getAvailableRelicIds()).not.toContain('experimental_formula');
        expect(run.player.deck).toEqual(['EXTRACTION', 'OUTBREAK']);
        expect(restoreRun(run, saved)).toBe(true);
        expect(run.specialization).toBe('alchemist');
        expect(run.getRelics()).toEqual(['experimental_formula']);
        expect(run.player.deck).toEqual(['DISTILL', 'OVERCHARGE']);
    });

    it('keeps the bag and camp choice, validates counts and loads pre-bag checkpoints', () => {
        run.gemBag.COIN++;
        run.gemBag.MANA--;
        run.enchanted.COIN = 3;
        run.campBagUsed = true;
        expect(saveRun(run)).toBe(true);
        const saved = readRun();
        run.startNewRun();
        expect(run.enchanted.COIN).toBe(0);
        expect(run.campBagUsed).toBe(false);
        expect(restoreRun(run, saved)).toBe(true);
        expect(run.gemBag).toMatchObject({ COIN: 7, MANA: 5 });
        expect(run.campBagUsed).toBe(true);
        expect(run.enchanted.COIN).toBe(3);
        for (const COIN of [8, -1, 0.1]) {
            expect(restoreRun(run, { ...saved, enchanted: { ...saved.enchanted, COIN } })).toBe(false);
        }
        delete saved.enchanted;
        expect(restoreRun(run, saved)).toBe(true);
        expect(run.enchanted.COIN).toBe(0);
        for (const change of [{ COIN: 8 }, { COIN: 9, MANA: 3 }, { COIN: 6.5, MANA: 5.5 }]) {
            expect(restoreRun(run, { ...saved, gemBag: { ...saved.gemBag, ...change } })).toBe(false);
        }
        delete saved.gemBag;
        delete saved.campBagUsed;
        expect(restoreRun(run, saved)).toBe(true);
        expect(Object.values(run.gemBag)).toEqual([6, 6, 6, 6, 6, 6]);
        expect(run.campBagUsed).toBe(false);
    });

    it('resumes at the saved map with the same route, inventory and ranks, without re-equipping relics', () => {
        const trait = 'sword_uncommon_sharpening_stone';
        run.enterNode(run.map[0][0]);
        run.completeLevel();
        run.unlockMastery(trait);
        masteryManager.upgrade(trait);
        run.previousDraft = [trait];
        run.addRelic('travelers_backpack');
        run.addPotion(POTION_DATA.HEAL);
        run.player.currentHP = 47;
        run.addGold(53);
        const map = structuredClone(run.map);
        expect(saveRun(run)).toBe(true);
        run.startNewRun('warrior');
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.map).toEqual(map);
        expect(run.currentNode).toBe(run.map[0][0]);
        expect(run.currentTier).toBe(1);
        expect(run.regularWins).toBe(1);
        expect(run.previousDraft).toEqual([trait]);
        expect(run.player).toMatchObject({
            maxHP: 95, currentHP: 47, gold: 63, deck: ['LONGSHOT', 'DOUBLE_DRAW'], potions: [POTION_DATA.HEAL]
        });
        expect(run.hasRelic('travelers_backpack')).toBe(true);
        expect(run.hasMastery(trait)).toBe(true);
        expect(masteryManager.getTrait(trait).rank).toBe(2);
    });

    it('defaults to Knight and restores Knight or Guardian with the matching loadout', () => {
        for (const [style, skill, relic] of [
            [undefined, 'REFORGE', 'always_prepared'],
            ['guardian', 'SHIELD_SLAM', 'enduring_guard']
        ]) {
            run.startNewRun('warrior', style);
            expect(saveRun(run)).toBe(true);
            const checkpoint = readRun();
            expect(heroLabel('warrior', checkpoint.specialization)).toBe(
                style ? 'Warrior · Guardian' : 'Warrior · Knight'
            );
            run.startNewRun('huntress');
            expect(run.getAvailableRelicIds()).not.toContain(relic);
            expect(restoreRun(run, checkpoint)).toBe(true);
            expect(run.specialization).toBe(style ?? 'knight');
            expect(run.player.deck).toEqual([skill]);
            expect(run.getRelics()).toEqual([relic]);
        }
    });

    it('restores a Berserker with the same Vault and loads a legacy Warrior as Guardian', () => {
        run.startNewRun('warrior', 'berserker');
        Object.assign(run.map[0][0], { type: 'VAULT', vaultId: 2 });
        expect(saveRun(run)).toBe(true);
        run.startNewRun('huntress');
        expect(run.specialization).toBeUndefined();
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.specialization).toBe('berserker');
        expect(run.player.deck).toEqual(['BLOOD_LEAP', 'ENRAGE']);
        expect(run.player.relics).toEqual(['blood_oath']);
        expect(run.map[0][0].vaultId).toBe(2);

        run.startNewRun('warrior', 'guardian');
        expect(saveRun(run)).toBe(true);
        const legacy = readRun();
        delete legacy.specialization;
        expect(heroLabel('warrior', legacy.specialization)).toBe('Warrior · Guardian');
        raw = JSON.stringify(legacy);
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.specialization).toBe('guardian');
        expect(run.player.deck).toEqual(['SHIELD_SLAM']);
        expect(run.player.relics).toEqual(['enduring_guard']);
        expect(saveRun(run)).toBe(true);
        expect(restoreRun(run, { ...legacy, specialization: 'unknown' })).toBe(false);
    });

    it('keeps the previous checkpoint through an unfinished battle and clears it on run end', () => {
        run.startNextAct();
        expect(saveRun(run)).toBe(true);
        run.enterNode(run.map[0][0]);
        run.player.currentHP = 1;
        run.resetRun();
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.currentActIndex).toBe(1);
        expect(run.currentTier).toBe(0);
        expect(run.currentNode).toBeNull();
        expect(run.player.currentHP).toBe(70);
        clearRun(run);
        expect(readRun()).toBeNull();
    });

    it('does not replace, delete or resurrect a checkpoint changed by another tab', () => {
        expect(saveRun(run)).toBe(true);
        const newer = readRun();
        newer.player.gold += 100;
        raw = JSON.stringify(newer);
        expect(saveRun(run)).toBe(false);
        clearRun(run);
        expect(readRun().player.gold).toBe(110);
        raw = null;
        expect(saveRun(run)).toBe(false);
        expect(readRun()).toBeNull();
    });

    it('rejects invalid data without resetting the active run or overwriting the checkpoint', () => {
        expect(saveRun(run)).toBe(true);
        const data = readRun();
        data.map[0][0].next = [999];
        expect(restoreRun(run, data)).toBe(false);
        expect(run.selectedHeroId).toBe('huntress');
        const original = raw;
        run.player.currentHP = 0;
        expect(saveRun(run)).toBe(false);
        expect(raw).toBe(original);
        raw = '{broken';
        expect(readRun()).toBeNull();
    });

    it('keeps the game playable when storage is disabled', () => {
        vi.stubGlobal('localStorage', undefined);
        expect(saveRun(run)).toBe(false);
        expect(readRun()).toBeNull();
    });
});
