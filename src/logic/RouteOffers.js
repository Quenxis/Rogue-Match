import { POTION_DATA } from '../core/Constants.js';
import { ENEMIES } from '../data/enemies.js';
import { RELICS } from '../data/relics.js';
import { masteryManager } from './MasteryManager.js';

export const RELIC_PRICE = 100;
export const RESTOCK_PRICE = 25;
const pick = items => items[Math.floor(Math.random() * items.length)];

function drawRelics(run, limit) {
    const pool = run.getAvailableRelicIds();
    const ids = [];
    while (pool.length && ids.length < limit) {
        const index = Math.floor(Math.random() * pool.length);
        ids.push(pool.splice(index, 1)[0]);
    }
    return ids;
}

export function eventsForAct(events, act) {
    return Array.isArray(events) ? events.filter(event => event?.act === act) : [];
}

// Only the current tier needs offers. Earlier completed nodes carry the act's event history.
export function prepareStops(run, events) {
    const pool = eventsForAct(events, run.currentActIndex);
    const history = run.map.flat().filter(n => n.status === 'COMPLETED' && n.eventId).map(n => n.eventId);
    const recent = new Set(history.slice(-Math.max(1, pool.length - 1)));
    const stops = run.map[run.currentTier].filter(n => n.status === 'AVAILABLE');
    const available = run.getAvailableRelicIds();
    const offered = new Set(stops.map(n => n.eventId));
    for (const node of stops) {
        if (node.type === 'SHOP') {
            const valid = Array.isArray(node.stock) && node.stock.length === Math.min(available.length, 6)
                && new Set(node.stock).size === node.stock.length
                && node.stock.every(id => available.includes(id));
            if (!valid) node.stock = drawRelics(run, 6);
        }
        if (node.type !== 'EVENT' || !pool.length) continue;
        let event = pool.find(e => e.id === node.eventId);
        if (!event) {
            const fresh = pool.filter(e => !recent.has(e.id));
            const unique = fresh.filter(e => !offered.has(e.id));
            event = pick(unique.length ? unique : fresh.length ? fresh : pool);
            node.eventId = event.id;
            offered.add(event.id);
        }
        if (event.options.some(o => o.effects.relic) && !available.includes(node.eventRelic)) {
            node.eventRelic = drawRelics(run, 1)[0] ?? null;
        }
    }
}

// Equipping a backpack grants permanent HP for this run. Never recycle equip-only bonuses.
export function tradeableRelics(run) {
    return run.getRelics().filter(id => RELICS[id] && !RELICS[id].heroSpecific && !RELICS[id].hooks?.onEquip);
}

export function trainableMasteries(run) {
    return [...run.matchMasteries].filter(id => masteryManager.nextRank(id));
}

export function inspectOption(run, effects, relicId, potionIndex = 0, selectedId) {
    const p = run.player;
    const changes = [];
    let blocked = '';
    if (effects.tradeRelic) {
        if (!tradeableRelics(run).includes(selectedId)) blocked = 'No eligible relic selected';
        else changes.push('Give ' + RELICS[selectedId].name);
    }
    if (effects.train) {
        const next = masteryManager.nextRank(selectedId);
        if (!next) blocked = 'No eligible Mastery';
        else changes.push(`${next.name} → Rank ${next.rank}`);
    }
    if (effects.tradePotion) {
        const required = POTION_DATA[effects.tradePotion];
        const index = required ? p.potions.findIndex(item => item.id === required.id) : potionIndex;
        const bottle = p.potions[index];
        if (!bottle) blocked = required ? `Requires a ${required.name}` : 'Requires a potion';
        changes.push(`Give ${bottle?.name ?? required?.name ?? 'one potion'}`);
        potionIndex = index;
    }
    if (effects.gold) {
        if (p.gold + effects.gold < 0) blocked ||= `Need ${-effects.gold} Gold`;
        changes.push(`${effects.gold > 0 ? '+' : '−'}${Math.abs(effects.gold)} Gold`);
    }
    if (effects.damage) changes.push(`−${effects.damage} HP`);
    if (effects.maxHP) changes.push(`+${effects.maxHP} Max HP`);
    if (effects.heal) {
        const heal = Math.min(effects.heal, p.maxHP + (effects.maxHP ?? 0) - p.currentHP);
        if (!heal && !effects.potion) blocked ||= 'Already at full HP';
        if (heal) changes.push(`+${heal} HP`);
    }
    if (effects.potion) {
        if (p.potions.length >= 3) blocked ||= 'Potion belt full';
        changes.push(POTION_DATA[effects.potion].name);
    }
    if (effects.relic) {
        if (!run.getAvailableRelicIds().includes(relicId)) blocked ||= 'No relics left';
        else changes.push(RELICS[relicId].name);
    }
    if (effects.gamble_relic) {
        const prize = run.getAvailableRelicIds().length ? 'a relic' : '50 Gold';
        changes.push(`${effects.gamble_relic * 100}% chance of ${prize}`);
    }
    if (effects.start_battle) changes.push(`Fight ${ENEMIES[effects.start_battle].name}`);
    return { blocked, changes, potionIndex, lethal: effects.damage >= p.currentHP };
}

export function resolveOption(run, effects, relicId, potionIndex, selectedId) {
    const preview = inspectOption(run, effects, relicId, potionIndex, selectedId);
    if (preview.blocked) return null;
    if (effects.tradePotion) run.removePotion(preview.potionIndex);
    if (effects.maxHP) run.player.maxHP += effects.maxHP;
    const result = run.applyEffect(effects);
    if (run.player.currentHP <= 0) return { defeated: true };
    if (effects.tradeRelic) run.removeRelic(selectedId);
    if (effects.train) masteryManager.upgrade(selectedId);
    if (effects.potion) run.addPotion(POTION_DATA[effects.potion]);
    if (effects.relic) run.addRelic(relicId);
    if (result.gambleWon) {
        const id = pick(run.getAvailableRelicIds());
        if (id) run.addRelic(id);
        else run.addGold(50);
        return { summary: id ? 'Won ' + RELICS[id].name : 'Won 50 Gold', relic: RELICS[id] };
    }
    if (result.gambleWon === false) return { summary: `Lost the toss  ·  −${Math.abs(effects.gold)} Gold` };
    return { summary: preview.changes.join('   ·   '), battle: effects.start_battle };
}

export const salePrice = potion => Math.floor(potion.cost / 2);

export class Merchant {
    constructor(run, stock = drawRelics(run, 6)) {
        this.run = run;
        this.relics = stock.slice(0, 3);
        this.reserve = stock.slice(3, 6);
        this.sold = new Set();
    }

    get replacements() {
        return Math.min(this.reserve.length, this.relics.filter(id => !this.sold.has(id)).length);
    }

    restock() {
        if (!this.replacements || !this.run.spendGold(RESTOCK_PRICE)) return false;
        this.relics = this.relics.map(id => this.sold.has(id) || !this.reserve.length ? id : this.reserve.shift());
        this.reserve = [];
        return true;
    }

    buy(item) {
        if (this.sold.has(item.id) || this.run.player.gold < item.cost) return false;
        if (item.type === 'RELIC') {
            if (!this.relics.includes(item.id) || !this.run.addRelic(item.id)) return false;
        } else if (item.type !== 'POTION' || !this.run.addPotion(item)) return false;
        this.run.spendGold(item.cost);
        this.sold.add(item.id);
        return true;
    }

    sell(index) {
        const item = this.run.player.potions[index];
        if (!item) return false;
        this.run.removePotion(index);
        this.run.addGold(salePrice(item));
        return true;
    }
}
