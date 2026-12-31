import { ACTS } from '../data/acts.js';
import { HEROES, heroLoadout } from '../data/heroes.js';
import { RELICS } from '../data/relics.js';
import { ENEMIES } from '../data/enemies.js';
import { POTION_DATA } from './Constants.js';
import { masteryManager } from '../logic/MasteryManager.js';
import { archiveRun, validBattles } from './RunStats.js';
import { restoreOpportunities } from '../combat/Opportunities.js';
import { validGemBag } from '../logic/GemBag.js';
import { validEnchants } from '../logic/SpecialGems.js';

const KEY = 'rogue-match.run';
const FORMAT = 2;
const potions = new Map(Object.values(POTION_DATA).map(potion => [potion.id, potion]));
const rooms = ['BATTLE', 'ELITE', 'BOSS', 'REST', 'SHOP', 'TREASURE', 'EVENT', 'VAULT', 'GEMSMITH'];
const count = value => Number.isSafeInteger(value) && value >= 0;

function validMap({ currentActIndex, currentTier, map }) {
    if (!count(currentActIndex) || !count(currentTier) || !Array.isArray(map)
        || map.length !== ACTS[currentActIndex]?.length || currentTier >= map.length) return false;

    return map.every((nodes, tier) => Array.isArray(nodes) && nodes.length > 0
        && nodes.every((node, index) => node?.tier === tier && node.index === index
            && node.id === `${tier}-${index}` && rooms.includes(node.type)
            && ['LOCKED', 'AVAILABLE', 'COMPLETED'].includes(node.status)
            && (!['BATTLE', 'ELITE', 'BOSS'].includes(node.type) || Object.hasOwn(ENEMIES, node.enemyId))
            && Array.isArray(node.next) && (tier === map.length - 1 || node.next.length > 0)
            && node.next.every(i => count(i) && map[tier + 1]?.[i])))
        && map[currentTier].some(node => node.status === 'AVAILABLE');
}

function valid(save) {
    if (save?.format !== FORMAT || !Object.hasOwn(HEROES, save.selectedHeroId) || !validMap(save)) return false;
    if (typeof save.shapeCascades !== 'boolean') return false;
    const { player, masteries, previousDraft, regularWins, specialization } = save;
    const loadout = heroLoadout(save.selectedHeroId, specialization);
    if (specialization !== undefined && specialization !== loadout.specialization) return false;
    if (save.gemBag !== undefined && !validGemBag(save.gemBag)) return false;
    if (save.enchanted !== undefined && !validEnchants(save.enchanted, save.gemBag)) return false;
    if (save.campBagUsed !== undefined && typeof save.campBagUsed !== 'boolean') return false;
    return count(regularWins) && count(player?.currentHP) && player.currentHP > 0
        && count(player.maxHP) && player.currentHP <= player.maxHP && count(player.gold)
        && Array.isArray(player.relics) && player.relics.every(id => Object.hasOwn(RELICS, id))
        && Array.isArray(player.potions) && player.potions.length <= 3 && player.potions.every(id => potions.has(id))
        && Array.isArray(previousDraft) && previousDraft.every(id => masteryManager.traits.has(id))
        && Array.isArray(masteries) && masteries.every(pair => Array.isArray(pair)
            && count(pair[1]) && masteryManager.ranks.get(pair[0])?.[pair[1] - 1]);
}

// Only map boundaries are resumable. Store content IDs, never live objects or combat listeners.
export function saveRun(run) {
    const { currentActIndex, currentTier, map, selectedHeroId, regularWins, previousDraft, player } = run;
    const save = {
        format: FORMAT, currentActIndex, currentTier, map, selectedHeroId, regularWins, previousDraft,
        specialization: run.specialization,
        shapeCascades: run.shapeCascades,
        gemBag: run.gemBag,
        enchanted: run.enchanted,
        campBagUsed: run.campBagUsed,
        battles: run.battles,
        relicStats: run.relicStats,
        opportunities: run.opportunities,
        player: {
            currentHP: player.currentHP, maxHP: player.maxHP, gold: player.gold,
            relics: player.relics, potions: player.potions.map(potion => potion.id)
        },
        masteries: Array.from(run.matchMasteries, id => [id, run.masteryRanks.get(id) ?? 1])
    };
    try {
        if (!valid(save)) return false;
        // A newer checkpoint (or a defeat) in another tab takes precedence over this session.
        const current = localStorage.getItem(KEY);
        // Keep the original value across failed writes. null means the slot was empty.
        if (run.lastCheckpoint === null && run.expectedCheckpoint === undefined) run.expectedCheckpoint = current;
        if (current !== (run.lastCheckpoint ?? run.expectedCheckpoint)) return false;
        const raw = JSON.stringify(save);
        localStorage.setItem(KEY, raw);
        run.lastCheckpoint = raw;
        run.expectedCheckpoint = undefined;
        return true;
    } catch {
        return false;
    }
}

export function readRun() {
    return readSlot().save;
}

// The confirmation applies to the exact contents observed before entering the map.
export function readSlot() {
    let raw = null;
    try {
        raw = localStorage.getItem(KEY);
        const save = raw && JSON.parse(raw);
        if (save && valid(save)) return { raw, save };
    } catch {
        // Broken data or denied storage must not block hero selection.
    }
    return { raw, save: null };
}

export function restoreRun(run, save) {
    if (!valid(save)) return false;
    run.resetRun();
    run.shapeRun = true;
    run.shapeCascades = save.shapeCascades;
    run.lastCheckpoint = JSON.stringify(save);
    run.selectedHeroId = save.selectedHeroId;
    const legacy = save.selectedHeroId === 'warrior' && save.specialization === undefined;
    const loadout = heroLoadout(save.selectedHeroId, legacy ? 'guardian' : save.specialization);
    run.specialization = loadout.specialization;
    run.battles = validBattles(save.battles);
    for (const [id, stats] of Object.entries(save.relicStats ?? {})) {
        if (Object.hasOwn(RELICS, id) && count(stats?.offers) && count(stats?.picks)) {
            run.relicStats[id] = { offers: stats.offers, picks: stats.picks };
        }
    }
    run.opportunities = restoreOpportunities(save.opportunities);
    run.currentActIndex = save.currentActIndex;
    run.currentTier = save.currentTier;
    run.map = save.map;
    run.currentNode = run.map[run.currentTier - 1]?.find(node => node.status === 'COMPLETED') ?? null;
    run.regularWins = save.regularWins;
    if (save.gemBag) run.gemBag = { ...save.gemBag };
    if (save.enchanted) run.enchanted = { ...save.enchanted };
    run.campBagUsed = save.campBagUsed ?? false;
    run.previousDraft = save.previousDraft;
    run.matchMasteries = new Set(save.masteries.map(([id]) => id));
    run.masteryRanks = new Map(save.masteries.filter(([, rank]) => rank > 1));
    const { currentHP, maxHP, gold, relics } = save.player;
    Object.assign(run.player, {
        currentHP, maxHP, gold, relics,
        deck: [...loadout.skills],
        potions: save.player.potions.map(id => potions.get(id))
    });
    return true;
}

export function finishBattle(run, combat, outcome) {
    // Lethal waves can still apply lifesteal or deal damage after a fatal Parry.
    queueMicrotask(() => {
        if (combat.isDestroyed) return;
        combat.battleStats.finish(run, combat);
        if (outcome) clearRun(run, outcome);
    });
}

export function clearRun(run, outcome) {
    if (outcome) archiveRun(run, outcome);
    try {
        if (run.lastCheckpoint !== null && localStorage.getItem(KEY) === run.lastCheckpoint) {
            localStorage.removeItem(KEY);
        }
    } catch {
        console.warn('[RunSave] Unable to clear checkpoint.');
    }
}
