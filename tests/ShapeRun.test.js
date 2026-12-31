import { runManager as run } from '../src/core/RunManager.js';
import { clearRun, readRun, restoreRun, saveRun } from '../src/core/RunSave.js';
import { recentRuns } from '../src/core/RunStats.js';
import { HEROES, ALTERNATES } from '../src/data/heroes.js';
import { rewardService } from '../src/logic/RewardService.js';
import { enchant, enchantOffers } from '../src/logic/SpecialGems.js';
import { offerGemTrade, validGemBag } from '../src/logic/GemBag.js';

globalThis.Phaser ??= { Scene: class {}, GameObjects: { Container: class {} } };
const { GemsmithScene } = await import('../src/scenes/GemsmithScene.js');
const { showRunResult } = await import('../src/view/RunSummary.js');

const startKnight = () => run.startNewRun('warrior', 'knight');

describe('Special gems in normal runs', () => {
    afterEach(() => {
        run.resetRun();
        vi.unstubAllGlobals();
    });

    beforeEach(() => {
        const storage = new Map();
        vi.stubGlobal('localStorage', {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value),
            removeItem: key => storage.delete(key)
        });
    });

    const styles = Object.entries(HEROES).flatMap(([id, hero]) =>
        [hero, ALTERNATES[id]].map(kit => ({ id, kit, name: kit.styleName })));
    it.each(styles)('restores shape rules and loadout for $name in Act II', ({ id, kit }) => {
        run.startNewRun(id, kit.specialization);
        expect(run.shapeRun).toBe(true);
        expect(run.shapeCascades).toBe(true);
        run.shapeCascades = false;
        run.campBagUsed = true;
        Object.assign(run.gemBag, { SWORD: 7, POTION: 5 });
        run.startNextAct();
        expect(run.shapeCascades).toBe(false);
        expect(saveRun(run)).toBe(true);
        const saved = readRun();
        run.resetRun();
        expect(restoreRun(run, saved)).toBe(true);
        expect(run.shapeRun).toBe(true);
        expect(run.shapeCascades).toBe(false);
        expect(run.selectedHeroId).toBe(id);
        expect(run.specialization).toBe(kit.specialization);
        expect(run.player.deck).toEqual(kit.skills);
        expect(run.currentActIndex).toBe(1);
        expect(run.gemBag).toMatchObject({ SWORD: 7, POTION: 5 });
        expect(run.campBagUsed).toBe(true);
        expect(saveRun(run)).toBe(true);
    });

    it('ignores old checkpoints without deleting them or the history', () => {
        startKnight();
        expect(saveRun(run)).toBe(true);
        const old = { ...readRun(), format: 1 };
        const key = 'rogue-match.run';
        localStorage.setItem(key, JSON.stringify(old));
        localStorage.setItem('rogue-match.combat-history', JSON.stringify([{ hero: 'huntress', outcome: 'Victory' }]));
        expect(readRun()).toBeNull();
        expect(restoreRun(run, old)).toBe(false);
        expect(saveRun(run)).toBe(false);
        clearRun(run);
        expect(localStorage.getItem(key)).toBe(JSON.stringify(old));
        expect(recentRuns()[0].hero).toBe('huntress');
    });

    it.each(['Victory', 'Defeat', 'Event defeat'])('archives %s once and protects a newer slot', outcome => {
        run.startNewRun('huntress', 'falconer');
        expect(saveRun(run)).toBe(true);
        const checkpoint = readRun();
        startKnight();
        expect(saveRun(run)).toBe(true);
        const newer = readRun();
        expect(restoreRun(run, checkpoint)).toBe(true);
        expect(saveRun(run)).toBe(false);
        clearRun(run, outcome);
        clearRun(run, outcome);
        const scene = { start: vi.fn() };
        showRunResult({ scene }, run);
        const { summary } = scene.start.mock.calls[0][1];
        expect(summary).toMatchObject({ specialization: 'falconer', report: { hero: 'huntress', outcome } });
        expect(recentRuns()).toEqual([summary.report]);
        expect(run.shapeCascades).toBe(true);
        expect(readRun()).toEqual(newer);
        expect(restoreRun(run, readRun())).toBe(true);
        expect(run.specialization).toBe('knight');
        clearRun(run);
        expect(readRun()).toBeNull();
    });

    it('uses shape blasts instead of permanent enchant sources by default', () => {
        startKnight();
        expect(rewardService.victoryPlan('BATTLE', 2, 0, 2)).toEqual({ mastery: false, goldOnly: true });
        expect(enchantOffers(run, 2, true)).toEqual([]);
        expect(enchant(run, 'SWORD', 2)).toBe(0);
        expect(run.unlockMastery('coin_rare_midas_touch')).toBe(false);
        expect(run.getAvailableRelicIds()).toContain('blast_buckler');
        for (const id of ['twisted_compass', 'phantom_gloves']) {
            expect(run.getAvailableRelicIds()).not.toContain(id);
            expect(run.addRelic(id)).toBe(false);
        }
        run.startNewRun('warrior', 'knight', { shapeRun: false });
        expect(run.getAvailableRelicIds()).not.toContain('blast_buckler');
        expect(enchant(run, 'SWORD', 2)).toBe(2);
        expect(run.unlockMastery('coin_rare_midas_touch')).toBe(true);
        expect(run.getAvailableRelicIds()).toEqual(expect.arrayContaining(['twisted_compass', 'phantom_gloves']));
    });

    function forgeRoom(count) {
        startKnight();
        const node = run.map[0][0];
        node.type = 'GEMSMITH';
        run.enterNode(node);
        const room = new GemsmithScene();
        room.scene = { start: vi.fn() };
        room.phase = 'done';
        room.result = { count };
        room.offer = { add: 'SWORD', remove: 'POTION' };
        return room;
    }

    it.each([[1, 15], [2, 30], [3, 45]])('pays Gemsmith tier %i once', (count, coins) => {
        const room = forgeRoom(count);
        const gold = run.player.gold;
        const bag = { ...run.gemBag };
        room.finish();
        room.finish();
        room.finish(true);
        expect(run.gemBag).toEqual(bag);
        expect(run.player.gold).toBe(gold + coins);
        expect(run.currentTier).toBe(1);
        expect(room.scene.start).toHaveBeenCalledWith('MapScene');
    });

    it.each([[2, 15], [3, 30]])('trades once from tier %i even with an empty purse', (count, net) => {
        const room = forgeRoom(count);
        run.player.gold = 0;
        const bag = { ...run.gemBag };
        room.finish(true);
        room.finish(true);
        room.finish();
        expect(run.player.gold).toBe(net);
        expect(run.gemBag).toEqual({ ...bag, SWORD: 7, POTION: 5 });
        expect(validGemBag(run.gemBag)).toBe(true);
        expect(run.campBagUsed).toBe(false);
        expect(run.currentTier).toBe(1);
        expect(room.scene.start).toHaveBeenCalledExactlyOnceWith('MapScene');
    });

    it('rejects a trade below half and keeps the full payout available', () => {
        const room = forgeRoom(1);
        const gold = run.player.gold;
        const bag = { ...run.gemBag };
        room.finish(true);
        expect(room.phase).toBe('done');
        expect(run.player.gold).toBe(gold);
        expect(run.gemBag).toEqual(bag);
        expect(room.scene.start).not.toHaveBeenCalled();
        room.finish();
        expect(run.player.gold).toBe(gold + 15);
    });

    it('offers only legal pairs and rechecks the limits before a trade', () => {
        const room = forgeRoom(3);
        Object.assign(run.gemBag, { SWORD: 8, SHIELD: 5, POTION: 5 });
        const bag = { ...run.gemBag };
        const gold = run.player.gold;
        const protectedGems = { ...bag, COIN: 5 };
        for (const roll of [0, 0.5, 0.999]) {
            const offer = offerGemTrade(bag, protectedGems, () => roll);
            expect(offer.remove).toBe('COIN');
            expect(['SWORD', 'COIN']).not.toContain(offer.add);
        }
        expect(offerGemTrade(bag, bag)).toBeNull();
        room.finish(true);
        expect(run.gemBag).toEqual(bag);
        expect(run.player.gold).toBe(gold);
        expect(room.scene.start).not.toHaveBeenCalled();
        room.finish();
        expect(run.player.gold).toBe(gold + 45);
        run.startNewRun('warrior', 'knight', { shapeRun: false });
        expect(rewardService.forgeTradeGold(3)).toBeNull();
    });
});
