import { readFileSync } from 'node:fs';
import { runManager as run } from '../src/core/RunManager.js';
import { POTION_DATA as bottles } from '../src/core/Constants.js';
import { saveRun, readRun, restoreRun } from '../src/core/RunSave.js';
import { Merchant, inspectOption, prepareStops, resolveOption } from '../src/logic/RouteOffers.js';

const events = JSON.parse(readFileSync(new URL('../src/data/events.json', import.meta.url), 'utf8'));
const effects = (id, index) => events.find(e => e.id === id).options[index].effects;
const stock = ['heavy_plating', 'greed_pact', 'arcane_overflow', 'mirror_armor', 'mana_battery', 'healing_herb'];

beforeEach(() => {
    run.startNewRun('huntress');
});

afterEach(() => {
    run.resetRun();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('Route offers', () => {
    it('filters incompatible and legacy prizes, including shop reserve and named event rewards', () => {
        run.startNewRun('huntress', undefined, { shapeRun: false });
        const [shop, event] = run.map[0];
        const stale = ['mana_battery', 'golden_idol', 'blast_buckler', 'cracked_shield'];
        Object.assign(shop, { type: 'SHOP', stock: stale });
        Object.assign(event, { type: 'EVENT', eventId: 'sunken_armory', eventRelic: 'blast_buckler' });
        run.enchanted.POTION = 2;
        prepareStops(run, events);
        expect(shop.stock[0]).toBe('mana_battery');
        expect(new Set(shop.stock).size).toBe(6);
        for (const id of ['blast_buckler', 'twisted_compass', 'golden_idol', 'cracked_shield']) {
            expect(shop.stock).not.toContain(id);
            expect(event.eventRelic).not.toBe(id);
            expect(run.getAvailableRelicIds()).not.toContain(id);
        }
        expect(run.getAvailableRelicIds()).toContain('phantom_gloves');
        run.enchanted.BOW = 2;
        expect(run.getAvailableRelicIds()).toContain('blast_buckler');
        expect(run.getAvailableRelicIds()).not.toContain('twisted_compass');
        run.enchanted.MANA = 1;
        expect(run.getAvailableRelicIds()).toContain('twisted_compass');
        vi.spyOn(Math, 'random').mockReturnValue(0.99);
        expect(run.generateEliteRewards().map(c => c.id)).not.toContain('twisted_compass');
        expect(run.getAvailableRelicIds()).toContain('twisted_compass');
        vi.restoreAllMocks();
        vi.spyOn(Math, 'random').mockReturnValue(0);
        expect(run.generateEliteRewards().map(c => c.id)).toContain('twisted_compass');
        expect(run.generateEliteRewards().map(c => c.id)).toContain('twisted_compass');
        run.addRelic('twisted_compass');
        expect(run.getAvailableRelicIds()).not.toContain('twisted_compass');
    });

    it('never forces a risky relic from a blind prize even with only majors and gloves left', () => {
        run.startNewRun('huntress', undefined, { shapeRun: false });
        run.enchanted.SWORD = 1;
        const avoid = ['crimson_hourglass', 'greed_pact', 'twisted_compass', 'phantom_gloves'];
        for (const id of run.getAvailableRelicIds()) if (!avoid.includes(id)) run.addRelic(id);
        expect(run.getAvailableRelicIds().sort()).toEqual(avoid.sort());
        vi.spyOn(Math, 'random').mockReturnValue(0);
        const gamble = { gamble_relic: 0.5 };
        expect(inspectOption(run, gamble).changes.join()).toContain('50 Gold');
        expect(resolveOption(run, gamble).summary).toContain('50 Gold');
        expect(run.getAvailableRelicIds().sort()).toEqual(avoid);
    });

    it('draws elite offers without replacement and falls back to gold when exhausted', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0);
        const ids = run.getAvailableRelicIds();
        expect(run.generateEliteRewards().map(c => c.id)).toEqual(ids.slice(0, 3));
        for (const id of ids.slice(1)) run.addRelic(id);
        expect(run.generateEliteRewards()).toEqual([
            { type: 'RELIC', id: ids[0] }, { type: 'GOLD', value: 75 }, { type: 'GOLD', value: 75 }
        ]);
    });

    it('keeps the map and shop available if event data is missing', () => {
        const [event, shop] = run.map[0];
        Object.assign(event, { type: 'EVENT', eventId: 'sunken_armory' });
        shop.type = 'SHOP';
        prepareStops(run, null);
        expect(event.eventId).toBe('sunken_armory');
        expect(shop.stock).toHaveLength(6);
        prepareStops(run, events);
        expect(run.getAvailableRelicIds()).toContain(event.eventRelic);
    });

    it.each([0, 1])('uses all five events before repeating in act %i', act => {
        if (act) run.startNextAct();
        const seen = new Set();
        for (let i = 0; i < 5; i++) {
            const node = run.map[i].find(n => n.status === 'AVAILABLE');
            node.type = 'EVENT';
            prepareStops(run, events);
            expect(events.find(e => e.id === node.eventId).act).toBe(act);
            seen.add(node.eventId);
            run.enterNode(node);
            run.completeLevel();
        }
        expect(seen.size).toBe(5);
    });

    it('only melts an owned spare for an available reward, preserving the starter and backpack HP', () => {
        run.addRelic('travelers_backpack');
        run.addRelic('greed_pact');
        const hp = run.player.maxHP;
        const trade = (id, prize = 'golden_armor') => resolveOption(run, effects('ember_forge', 0), prize, 0, id);
        expect(trade('travelers_backpack')).toBeNull();
        expect(trade('quiver_of_plenty')).toBeNull();
        expect(trade('greed_pact', 'travelers_backpack')).toBeNull();
        expect(trade('greed_pact').summary).toContain('Golden Armor');
        expect(trade('greed_pact', 'heavy_plating')).toBeNull();
        expect(run.getRelics()).toEqual(['quiver_of_plenty', 'travelers_backpack', 'golden_armor']);
        expect(run.player.maxHP).toBe(hp);
    });

    it('charges only for valid Willow ranks and consumes the correct bottle', () => {
        const id = 'coin_uncommon_pockets';
        const train = index => resolveOption(run, effects('whispering_willow', index), null, 0, id);
        const hp = run.player.currentHP;
        expect(train(0)).toBeNull();
        run.unlockMastery(id);
        expect(train(1)).toBeNull();
        run.addPotion(bottles.HEAL);
        run.addPotion(bottles.MANA);
        expect(train(1).summary).toContain('Rank 2');
        expect(run.player.potions).toEqual([bottles.HEAL]);
        expect(train(0).summary).toContain('Rank 3');
        expect(train(0)).toBeNull();
        expect(run.masteryRanks.get(id)).toBe(3);
        expect(run.player.currentHP).toBe(hp - 12);
    });

    it('keeps the offered prize and both relic selections when reloading the same map', () => {
        let raw;
        vi.stubGlobal('localStorage', {
            getItem: () => raw, setItem: (_, value) => { raw = value; }
        });
        run.addRelic('heavy_plating');
        Object.assign(run.map[0][0], { type: 'EVENT', eventId: 'sunken_armory' });
        run.map[0][1].type = 'SHOP';
        prepareStops(run, events);
        const [event, shop] = run.map[0];
        expect(new Set(shop.stock).size).toBe(6);
        for (const id of [...shop.stock, event.eventRelic]) expect(run.getAvailableRelicIds()).toContain(id);
        expect(saveRun(run)).toBe(true);
        expect(restoreRun(run, readRun())).toBe(true);
        const random = vi.spyOn(Math, 'random');
        prepareStops(run, events);
        expect(random).not.toHaveBeenCalled();
        expect(run.map[0][0].eventRelic).toBe(event.eventRelic);
        expect(run.map[0][1].stock).toEqual(shop.stock);
    });

    it('does not charge a blocked trade and takes exactly the selected bottle on success', () => {
        const trade = effects('silk_toll', 0);
        run.addPotion(bottles.HEAL);
        run.addPotion(bottles.MANA);
        expect(resolveOption(run, trade, 'travelers_backpack', 1)).toBeNull();
        run.addGold(30);
        expect(resolveOption(run, trade, 'travelers_backpack', 2)).toBeNull();
        expect(run.player.potions).toHaveLength(2);
        expect(run.player.gold).toBe(40);
        resolveOption(run, trade, 'travelers_backpack', 1);
        expect(run.player.potions).toEqual([bottles.HEAL]);
        expect(run.player.gold).toBe(0);
        expect(run.player.maxHP).toBe(95);
        run.addGold(50);
        expect(resolveOption(run, trade, 'travelers_backpack', 0)).toBeNull();
        expect(run.player.gold).toBe(50);
    });

    it('checks capacity, actual healing and the exact payment at the Moonwell', () => {
        run.player.currentHP = 69;
        run.addPotion(bottles.HEAL);
        run.addPotion(bottles.STRENGTH);
        run.addPotion(bottles.HEAL);
        expect(resolveOption(run, effects('moonwell', 0))).toBeNull();
        expect(resolveOption(run, effects('moonwell', 1))).toBeNull();
        expect(run.player.gold).toBe(10);
        run.removePotion(2);
        resolveOption(run, effects('moonwell', 0));
        expect(run.player.currentHP).toBe(70);
        expect(run.player.gold).toBe(0);
        expect(inspectOption(run, effects('moonwell', 1)).changes).toContain('+4 HP');
        resolveOption(run, effects('moonwell', 1));
        expect(run.player.currentHP).toBe(74);
        expect(run.player.potions).toEqual([bottles.HEAL, bottles.STRENGTH]);
    });

    it('shows lethal damage and resolves death before a relic can heal the player', () => {
        const dive = effects('sunken_armory', 1);
        run.player.currentHP = 14;
        expect(inspectOption(run, dive, 'travelers_backpack').lethal).toBe(true);
        expect(resolveOption(run, dive, 'travelers_backpack')).toEqual({ defeated: true });
        expect(run.hasRelic('travelers_backpack')).toBe(false);
        expect(run.player.currentHP).toBe(0);
    });

    it('keeps the approved slime encounter and the forest fight outside regular rewards', () => {
        expect(resolveOption(run, effects('mysterious_stranger', 1)).battle).toBe('slime');
        run.startNextAct();
        const node = run.map[0][0];
        node.type = 'EVENT';
        run.enterNode(node);
        expect(resolveOption(run, effects('pack_trail', 0)).battle).toBe('wolf');
        run.completeLevel();
        expect(run.regularWins).toBe(0);
        expect(run.player.gold).toBe(48);
    });
});

describe('Merchant', () => {
    it('restocks unsold slots once, preserves sold slots and never mutates the saved offer', () => {
        const merchant = new Merchant(run, stock);
        expect(merchant.restock()).toBe(false);
        run.addGold(200);
        const item = { type: 'RELIC', id: stock[0], cost: 100 };
        expect(merchant.buy(item)).toBe(true);
        expect(merchant.buy(item)).toBe(false);
        expect(run.relicStats.heavy_plating).toEqual({ offers: 1, picks: 1 });
        expect(run.relicStats.mirror_armor).toBeUndefined();
        expect(merchant.replacements).toBe(2);
        expect(merchant.restock()).toBe(true);
        expect(merchant.relics).toEqual([stock[0], stock[3], stock[4]]);
        expect(run.relicStats.mirror_armor).toEqual({ offers: 1, picks: 0 });
        expect(merchant.restock()).toBe(false);
        expect(stock).toHaveLength(6);
        expect(run.player.gold).toBe(85);
    });

    it('refuses empty restocks, a full belt and repeat purchases after selling', () => {
        const merchant = new Merchant(run, []);
        run.addGold(100);
        expect(merchant.restock()).toBe(false);
        for (let i = 0; i < 3; i++) run.addPotion(bottles.HEAL);
        expect(merchant.buy(bottles.MANA)).toBe(false);
        expect(merchant.sell(1)).toBe(true);
        expect(run.player.gold).toBe(125);
        expect(merchant.buy(bottles.MANA)).toBe(true);
        expect(merchant.sell(2)).toBe(true);
        expect(merchant.buy(bottles.MANA)).toBe(false);
        expect(run.player.gold).toBe(105);
    });
});
