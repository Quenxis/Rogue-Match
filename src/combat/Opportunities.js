import { GEM_TYPES, POTION_DATA } from '../core/Constants.js';
import { ACTS } from '../data/acts.js';

export const OPPORTUNITIES = {
    gem: { name: 'Golden Gem', turns: 1, gold: 10 },
    chest: { name: 'Mysterious Chest', turns: 2, potion: POTION_DATA.MANA, fallback: 15 },
    spirit: { name: 'Forest Spirit', turns: 2, fallback: 8 },
    eclipse: { name: 'Sun & Moon', turns: 1, gold: 14, block: 7 }
};

const keys = Object.keys(OPPORTUNITIES);
const pick = items => items[Math.floor(Math.random() * items.length)];
const interval = 4;
const maxFights = ACTS.reduce((n, act) => n + act.length, 0);

// Indexed by regular wins across both acts. Checkpoint the schedule, never the temporary board targets.
export function planOpportunities() {
    const plan = [];
    let bag = [];
    for (let first = 0; first < maxFights; first += interval) {
        const last = plan.at(-1);
        if (!bag.length) bag = [...keys];
        const kind = pick(bag.filter(key => key !== last?.kind));
        bag.splice(bag.indexOf(kind), 1);
        const fights = Array.from({ length: interval }, (_, i) => first + i);
        const fight = pick(fights.filter(index => index !== last?.fight + 1));
        plan.push({ fight, kind, round: pick([1, 2]) });
    }
    return plan;
}

export function restoreOpportunities(plan) {
    if (Array.isArray(plan) && plan.length === Math.ceil(maxFights / interval)
        && plan.every((p, i) => keys.includes(p?.kind) && [1, 2].includes(p.round)
            && Number.isInteger(p.fight) && Math.floor(p.fight / interval) === i)) return plan;
    return planOpportunities();
}

// A chest uses landing cells, a gem follows its ID. Both must start with a legal scoring swap.
function reachableWaves(grid) {
    const waves = [];
    for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cols; c++) {
            if (r + 1 < grid.rows) waves.push(grid.matchesAfterSwap(r, c, r + 1, c));
            if (c + 1 < grid.cols) waves.push(grid.matchesAfterSwap(r, c, r, c + 1));
        }
    }
    return waves.filter(wave => wave.length);
}

// Each reward must be obtainable without the other. Prefer pairs that also have a double match.
function eclipseTargets(waves, grid, avoidId) {
    const movable = new Set(grid.grid.flat().filter(tile => !tile.isLocked && tile.id !== avoidId).map(t => t.id));
    const options = waves.map(wave => new Set(wave.map(m => m.id).filter(id => movable.has(id))));
    const ids = [...new Set(options.flatMap(wave => [...wave]))];
    const pairs = [];
    const doubles = [];
    for (const sun of ids) {
        for (const moon of ids) {
            if (sun === moon || !options.some(s => s.has(sun) && !s.has(moon))
                || !options.some(s => s.has(moon) && !s.has(sun))) continue;
            const pool = options.some(s => s.has(sun) && s.has(moon)) ? doubles : pairs;
            pool.push({ sun, moon });
        }
    }
    return pick(doubles.length ? doubles : pairs);
}

export function startOpportunity(kind, grid, avoidId) {
    const waves = reachableWaves(grid);
    if (!waves.length) return null;
    if (kind === 'eclipse') {
        const targets = eclipseTargets(waves, grid, avoidId);
        if (targets) return { kind, turns: OPPORTUNITIES[kind].turns, progress: 0, status: 'active', ...targets };
        kind = 'gem';
    }
    const matches = waves.flat();
    const def = OPPORTUNITIES[kind];
    const state = { kind, turns: def.turns, progress: 0, status: 'active' };
    const separate = matches.filter(m => m.id !== avoidId && grid.grid[m.r][m.c].id !== avoidId);
    const pool = separate.length ? separate : matches;
    const first = pick(pool);
    if (kind === 'gem') {
        state.id = first.id;
    } else if (kind === 'chest') {
        const distant = pool.filter(m => m.r !== first.r && m.c !== first.c);
        const other = matches.filter(m => m.r !== first.r || m.c !== first.c);
        state.cells = [first, pick(distant.length ? distant : other)].map(({ r, c }) => ({ r, c }));
        state.opened = 0;
    } else {
        const others = matches.filter(m => m.type !== first.type);
        state.order = [first.type, pick(others.length ? others : matches).type];
    }
    return state;
}

export function tickOpportunity(state) {
    if (state?.status === 'active' && --state.turns === 0) state.status = 'expired';
}

export function describeOpportunity(state, fullBelt, enraged = false) {
    const def = OPPORTUNITIES[state.kind];
    if (state.status === 'won') return state.reward;
    if (state.status === 'expired' && state.strikeLoss && state.turns > 0) return 'Target lost to Talon Strike';
    if (state.status === 'expired' && state.blastLoss && state.turns > 0) return 'Target lost in the blast';
    if (state.status !== 'active') return 'Opportunity passed';
    if (state.kind === 'eclipse' && enraged && state.moon !== null) {
        return state.sun === null ? 'Moon · No Block in Enrage' : `Sun +${def.gold} Gold   ·   Moon disabled`;
    }
    if (state.kind === 'eclipse' && state.sun === null) return `Match the Moon for +${def.block} Block`;
    if (state.kind === 'eclipse' && state.moon === null) return `Match the Sun for +${def.gold} Gold`;
    if (state.kind === 'eclipse') return `Sun +${def.gold} Gold   ·   Moon +${def.block} Block`;
    if (state.kind === 'gem') return `Match the gilded gem for +${def.gold} Gold`;
    if (state.kind === 'chest') {
        const reward = fullBelt ? `+${def.fallback} Gold` : def.potion.name;
        return `Match both marked cells · ${reward}`;
    }
    return `+1 move if usable, otherwise ${def.fallback} Gold`;
}

// Runs once per player wave, after normal match effects. Nested targets are immutable for hover previews.
export function resolveOpportunity(combat, matches, blasts = [], removed = null) {
    const state = combat.opportunity;
    if (state?.status !== 'active' || combat.player.isDead) return;
    const gems = matches.filter(m => !m.isTrash && m.type !== 'TRASH' && m.type !== GEM_TYPES.EMPTY);
    const def = OPPORTUNITIES[state.kind];
    if ((blasts.length || removed) && (state.kind === 'gem' || state.kind === 'eclipse')) {
        const targets = state.kind === 'gem' ? ['id'] : ['sun', 'moon'];
        for (const key of targets) {
            if (blasts.some(tile => tile.id === state[key])) {
                state.strikeLoss = null;
                state[key] = null;
                state.blastLoss = key;
            }
        }
        const struck = removed && targets.find(key => state[key] === removed.id);
        if (struck) {
            state[struck] = null;
            state.strikeLoss = struck;
        }
        if (targets.every(key => state[key] === null)) {
            state.status = 'expired';
            return;
        }
    }
    let gold = 0;
    if (state.kind === 'eclipse') {
        const rewards = [];
        if (gems.some(m => m.id === state.sun)) {
            combat.player.addGold(def.gold);
            rewards.push(`+${def.gold} Gold`);
        }
        if (gems.some(m => m.id === state.moon)) {
            if (combat.player.enraged) {
                state.moonBlocked = true;
                rewards.push('Moon · No Block in Enrage');
            } else {
                combat.player.addBlock(def.block);
                rewards.push(`+${def.block} Block`);
            }
        }
        if (!rewards.length) return;
        state.progress = rewards.length;
        state.reward = rewards.join(' · ');
    } else if (state.kind === 'gem') {
        if (!gems.some(m => m.id === state.id)) return;
        state.progress = 1;
        gold = def.gold;
    } else if (state.kind === 'chest') {
        state.cells.forEach(({ r, c }, index) => {
            const bit = 1 << index;
            if (!(state.opened & bit) && gems.some(m => m.r === r && m.c === c)) {
                state.opened |= bit;
                state.progress++;
            }
        });
        if (state.progress < 2) return;
        if (combat.collectPotion(def.potion)) state.reward = def.potion.name;
        else gold = def.fallback;
    } else {
        if (!gems.some(m => m.type === state.order[state.progress])) return;
        if (++state.progress < state.order.length) return;
        const usable = !combat.enemy.isDead && !combat.endingAfterCascade;
        if (usable && combat.grantBonusMove(def.name)) state.reward = '+1 Move';
        else gold = def.fallback;
    }
    if (gold) {
        combat.player.addGold(gold);
        state.reward = `+${gold} Gold`;
    }
    state.status = 'won';
    combat.logger.log(`${def.name} · ${state.reward}`, 'positive');
}
