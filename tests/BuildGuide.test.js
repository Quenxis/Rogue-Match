import { runManager as run } from '../src/core/RunManager.js';
import { buildEntries, getRewardNote } from '../src/logic/BuildGuide.js';
import { masteryManager } from '../src/logic/MasteryManager.js';
import { rewardService } from '../src/logic/RewardService.js';

describe('Build book and reward comparisons', () => {
    const ids = (filter, size) => buildEntries(filter, size).map(entry => entry.id);
    const offer = id => getRewardNote({ type: 'TRAIT', id });

    beforeEach(() => run.startNewRun('huntress'));
    afterEach(() => {
        vi.restoreAllMocks();
        run.resetRun();
    });

    it('shows a build-specific tip for an enchanted bag even without a paired Mastery', () => {
        const note = () => getRewardNote({ type: 'RELIC', id: 'merchants_blade' });
        expect(note().label).toBe('After equipping');
        run.enchanted.COIN = 2;
        expect(note().label).toBe('With Midas Coin');
    });

    it('uses the combat fallback and keeps same-tier effects, passives and eligible relics', () => {
        const passive = 'bow_barbed_tips';
        run.unlockMastery(passive);
        masteryManager.upgrade(passive);
        run.unlockMastery('bow_recover_arrows');
        run.unlockMastery('bow_rupture');
        run.unlockMastery('bow_pinning_shot');
        run.addRelic('vampire_ring');
        expect(ids('BOW', 3)).toEqual([passive, 'bow_recover_arrows']);
        expect(ids('BOW', 5)).toEqual([passive, 'bow_rupture', 'bow_pinning_shot',
            'vampire_ring']);
        expect(buildEntries('ALL')[0].rank).toBe(2);
        expect(buildEntries('ALL')[1].label).toContain('Match 3 ');
        expect(buildEntries('ALL')[2].label).toContain('Match 4+');
        run.unlockMastery('bow_broadhead');
        expect(ids('BOW', 5)).toEqual([passive, 'bow_broadhead', 'vampire_ring']);
        expect(ids('BOW', 4)).toContain('bow_rupture');
    });

    it('explains the complete Coin payoff and only names compatible enchanted copies', () => {
        run.addRelic('greed_pact');
        run.addRelic('golden_armor');
        expect(getRewardNote({ type: 'RELIC', id: 'merchants_blade' }).text).toContain('6 Block');
        expect(getRewardNote({ type: 'RELIC', id: 'blast_buckler' }).text).toContain('Novas');
        run.startNewRun('huntress', undefined, { shapeRun: false });
        run.enchanted.MANA = 1;
        run.enchanted.POTION = 2;
        expect(getRewardNote({ type: 'RELIC', id: 'blast_buckler' }).text).toBe('Arcane Crystal');
    });

    it('offers the three playstyles in the general pool and explains their gem links', () => {
        const relics = ['merchants_blade', 'spellstring', 'gamblers_die'];
        expect(run.getAvailableRelicIds()).toEqual(expect.arrayContaining(relics));
        expect(getRewardNote({ type: 'RELIC', id: 'spellstring' }).label).toBe("With Hunter's Patience");
        for (const id of relics) {
            run.addRelic(id);
            expect(run.getAvailableRelicIds()).not.toContain(id);
        }
        expect(ids('COIN')).toEqual(['merchants_blade', 'gamblers_die']);
        expect(ids('BOW')).toEqual(['spellstring', 'gamblers_die']);
        expect(ids('MANA')).toEqual(['gamblers_die']);
        expect(offer('coin_uncommon_pockets').text).toContain('damage');
    });

    it('warns about the exact tier that would change, without modifying the build or draft', () => {
        run.unlockMastery('sword_uncommon_lightweight_hilt');
        run.unlockMastery('sword_epic_executioner');
        const note = offer('sword_rare_serrated_edge');
        expect(note.label).toContain('Match 4');
        expect(note.label).not.toContain('4+');
        expect(note.text).toContain('Replaces Lightweight Hilt');
        expect(ids('SWORD', 4)).toEqual(['sword_uncommon_lightweight_hilt']);
        expect(run.previousDraft).toEqual([]);
        expect(offer('sword_uncommon_sharpening_stone').text).not.toContain('Replaces');
    });

    it('explains a pairing in either order and keeps non-match relics in the inventory', () => {
        const relic = id => getRewardNote({ type: 'RELIC', id });
        run.addRelic('heavy_plating');
        expect(relic('mirror_armor').label).toBe('With Heavy Plating');
        expect(ids('SHIELD', 3)).not.toContain('heavy_plating');
        expect(ids('RELICS')).toContain('heavy_plating');
        run.addRelic('arcane_overflow');
        expect(offer('mana_uncommon_flow').text).toContain('overflow');
        run.startNewRun('warrior');
        run.unlockMastery('mana_uncommon_flow');
        expect(relic('arcane_overflow').label).toBe('With Essence Flow');
    });

    it('shows actual gold, HP, backpack and potion totals', () => {
        expect(getRewardNote({ type: 'GOLD', value: 20 }).text).toBe('10 → 30 Gold');
        expect(getRewardNote({ type: 'MAX_HP', value: 2 }).text).toBe('70/70 → 72/72 HP');
        expect(getRewardNote({ type: 'RELIC', id: 'travelers_backpack' }).text).toBe('95 / 95 HP');
        expect(getRewardNote({ type: 'POTION' }).text).toContain('0 → 1');
    });

    it('replaces wasted bandages at full HP and caps the displayed heal at missing HP', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        expect(rewardService.generateRewards(2)[0]).toMatchObject({ type: 'GOLD', value: 30 });
        run.player.currentHP -= 4;
        const heal = rewardService.generateRewards(2)[0];
        expect(heal).toMatchObject({ type: 'HEAL', value: 4, description: 'Heal 4 HP.' });
        expect(getRewardNote(heal).text).toBe('66/70 → 70/70 HP');
        run.player.currentHP = 5;
        expect(rewardService.generateRewards(2)[0].value).toBe(15);
    });
});
