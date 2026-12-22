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
        expect(merchant.replacements).toBe(2);
        expect(merchant.restock()).toBe(true);
        expect(merchant.relics).toEqual([stock[0], stock[3], stock[4]]);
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
