import { CombatManager } from './CombatManager.js';
import { payShot, projectedBoard, shotSwap } from './Sharpshooter.js';
import { rage, planPath } from './Berserker.js';
import { RECIPES } from './Alchemy.js';
import { RelicSystem } from './RelicSystem.js';
import { EventBusImpl } from '../core/EventBus.js';
import { EVENTS, GEM_TYPES, STATUS_TYPES } from '../core/Constants.js';
import { runManager } from '../core/RunManager.js';
import { HOURGLASS_BLEED, RELICS } from '../data/relics.js';
import { OPPORTUNITIES } from './Opportunities.js';
import { changesBoard, planSpecials, SPECIALS } from '../logic/SpecialGems.js';
import { movesSpecial, SHAPES } from '../logic/ShapeGems.js';
import { canTarget } from './Falconer.js';
import { planExchange } from './Knight.js';

function copyStats(from, to, preview) {
    to.maxHP = from.maxHP;
    to.currentHP = from.currentHP;
    to.block = from.block;
    to.statusManager.stacks = { ...from.statusManager.stacks };
    to.events = preview.events;
    to.logger = preview.logger;
}

// One wave only. This combat owns its bus, entities and log. It never binds window.combat,
// commits HP/gold, rolls random numbers, starts timers or runs the queued board conversions.
class PreviewCombat extends CombatManager {
    bindEvents() {
        this.events = new EventBusImpl();
        this.events.on(EVENTS.ITEM_SWAPPED, this.onSwap);
        this.events.on(EVENTS.MATCHES_FOUND, this.onMatchesFound);
        this.events.on(EVENTS.ENTITY_DIED, this.onEntityDied);
    }

    constructor(combat, board, matches, special, swap, removed, path) {
        super({ gridLogic: board }, { enemyId: combat.enemyId });
        this.logger = { log() {} };
        this.turnState = { ...combat.turnState };
        this.brew = combat.brew;
        if (combat.prey) this.prey = { ...combat.prey, ids: new Set(combat.prey.ids) };
        this.currentMoves = combat.currentMoves;
        this.bonusMoves = combat.bonusMoves;
        this.hasDefended = combat.hasDefended;
        this.interest = combat.interest ?? 0;
        copyStats(combat.player, this.player, this);
        copyStats(combat.enemy, this.enemy, this);
        this.arrows = combat.arrows;
        this.useDiscount = combat.useDiscount;
        this.player.hpLost = combat.player.hpLost;
        this.player.rageSpentAt = combat.player.rageSpentAt;
        this.player.enrageDepth = combat.player.enrageDepth;
        this.player.mana = combat.player.mana;
        this.manaStored = 0;
        this.excessMana = 0;
        const gain = this.player.addMana.bind(this.player);
        this.player.addMana = amount => {
            const before = this.player.mana;
            gain(amount);
            const stored = this.player.mana - before;
            this.manaStored += stored;
            this.excessMana += amount - stored;
        };
        this.player.gold = combat.player.gold;
        this.player.strength = combat.player.strength;
        const intent = combat.enemy.currentIntent;
        this.enemy.currentIntent = { ...intent };
        if (intent?.matchedTypes) this.enemy.currentIntent.matchedTypes = new Set(intent.matchedTypes);
        this.enemy.heartOpen = combat.enemy.heartOpen;
        if (combat.opportunity) this.opportunity = { ...combat.opportunity };
        this.skillSystem.getSwordCount = () => board.grid.flat().filter(t => t.type === GEM_TYPES.SWORD).length;
        this.rollCritical = () => {
            this.possibleCrit = true;
            return false;
        };

        this.sources = new Set();
        for (const { type, shape } of special.triggers) this.sources.add((SHAPES[shape] ?? SPECIALS[type]).name);
        this.randomConversion = special.triggers.some(t => !t.shape && changesBoard(t.type));
        this.onPreviewTrait = trait => this.sources.add(trait.name);
        this.events.on(EVENTS.RELIC_TRIGGERED, ({ relicId }) => this.sources.add(RELICS[relicId].name));
        const relics = new RelicSystem(this);
        if (path) {
            this.skillSystem.payPath(path);
        } else if (removed) {
            this.player.mana -= combat.skillSystem.calculateCost('TALON_STRIKE');
            this.player.statusManager.consumeStacks(STATUS_TYPES.FOCUS);
            this.turnState.castSkill = true;
        } else {
            if (swap?.shot) payShot(this, swap.shot);
            if (swap?.exchange?.reforge) {
                this.player.mana -= this.skillSystem.calculateCost('REFORGE');
                this.player.statusManager.consumeStacks(STATUS_TYPES.FOCUS);
                this.turnState.castSkill = true;
            }
            this.events.emit(EVENTS.ITEM_SWAPPED);
        }
        this.events.emit(EVENTS.MATCHES_FOUND, {
            matches, removed, special, path, directSwap: !!swap, swap, beforeGravity: () => { this.randomConversion = true; }
        });
        // Arcane Elixir caps its bonus before it reaches addMana.
        if (this.brewResult?.type === 'MANA' && this.brew === 0) {
            this.excessMana += RECIPES.MANA.amount * combat.brew - this.brewResult.amount;
        }
        relics.destroy();
    }

    collectPotion() {
        return runManager.player.potions.length < 3;
    }

    emitState() {
        // No HUD updates or writes to the live run.
    }

    checkWinCondition() {
        if (this.player.isDead && !this.revived && runManager.hasRelic('phoenix_feather')) {
            this.player.currentHP = Math.floor(this.player.maxHP * 0.5);
            this.player.isDead = false;
            this.revived = true;
            this.sources.add(RELICS.phoenix_feather.name);
        }
    }
}

// Compare Mana prices only. Moves, targets and once-per-turn limits still govern casting.
function newlyFunded(combat, preview) {
    if (preview.player.isDead || preview.enemy.isDead) return [];
    const skills = [];
    for (const id of combat.player.skills) {
        if (combat.player.mana >= combat.skillSystem.calculateCost(id)) continue;
        const cost = preview.skillSystem.calculateCost(id);
        if (preview.player.mana >= cost) skills.push({ id, cost });
    }
    return skills;
}

function changes(from, to) {
    const result = {};
    for (const key of ['currentHP', 'block', 'mana', 'gold']) {
        if (to[key] !== from[key]) result[key] = to[key] - from[key];
    }
    for (const type of Object.values(STATUS_TYPES)) {
        const delta = to.statusManager.getStack(type) - from.statusManager.getStack(type);
        if (delta) result[type] = delta;
    }
    return result;
}

export function previewSwap(combat, grid, first, second) {
    if (combat.player.enraged) return null;
    if (!grid.canExchange(first.r, first.c, second.r, second.c)) return null;
    const matches = grid.matchesAfterSwap(first.r, first.c, second.r, second.c);
    const activate = grid.shapeRun && movesSpecial(grid.grid[first.r][first.c], grid.grid[second.r][second.c]);
    if (!matches.length && !activate) {
        const cost = grid.setupCost(grid.grid[first.r][first.c], grid.grid[second.r][second.c]);
        if (cost === null || combat.currentMoves <= 0) return null;
        const bleed = cost === 1 && combat.currentMoves === 1 && runManager.hasRelic('crimson_hourglass')
            && !combat.turnState.crimsonTriggered;
        const bleedGain = bleed ? combat.player.statusManager.stackGain(STATUS_TYPES.BLEED, HOURGLASS_BLEED) : 0;
        return { setup: true, cost, bleed, bleedGain };
    }
    const tiles = grid.grid.map(row => row.slice());
    const cleared = matches.concat(grid.checkAdjacentTrash(matches));
    tiles[first.r][first.c] = grid.grid[second.r][second.c];
    tiles[second.r][second.c] = grid.grid[first.r][first.c];
    const swap = { r1: first.r, c1: first.c, r2: second.r, c2: second.c };
    const result = previewWave(combat, tiles, matches, cleared, swap);
    if (activate || result.special.creations?.length || (grid.shapeRun && result.special.triggers.length)) {
        result.projectedSwap = [
            { r: first.r, c: first.c, id: grid.grid[second.r][second.c].id },
            { r: second.r, c: second.c, id: grid.grid[first.r][first.c].id }
        ];
    }
    return result;
}

export function previewExchange(combat, target, type) {
    const plan = planExchange(combat, target, type);
    if (!plan) return null;
    const { tiles, matches, exchange } = plan;
    const cleared = matches.concat(combat.scene.gridLogic.checkAdjacentTrash(matches));
    const result = previewWave(combat, tiles, matches, cleared, { exchange });
    result.exchange = exchange;
    return result;
}

export function previewShot(combat, grid, shot) {
    const tiles = projectedBoard(grid, shot.pairs);
    const cleared = shot.matches.concat(grid.checkAdjacentTrash(shot.matches));
    const result = previewWave(combat, tiles, shot.matches, cleared, shotSwap(shot));
    result.shot = shot;
    return result;
}

export function previewStrike(combat, grid, r, c) {
    const tile = grid.getItemAt(r, c);
    if (!canTarget(combat.prey, 'TALON_STRIKE', tile) || !combat.skillSystem.canUseSkill('TALON_STRIKE')) return null;
    const removed = { r, c, id: tile.id, type: tile.type };
    return previewWave(combat, grid.grid.map(row => row.slice()), [], [removed], null, removed);
}

export function stepMatches(grid, start, end) {
    const tiles = grid.grid.map(row => row.slice());
    tiles[start.r][start.c] = grid.grid[end.r][end.c];
    tiles[end.r][end.c] = grid.grid[start.r][start.c];
    return grid.getAllMatches(tiles);
}

export function previewPath(combat, grid, target) {
    const path = planPath(combat, target);
    if (!path) return null;
    const matches = path.tiles;
    const cleared = matches.concat(grid.checkAdjacentTrash(matches));
    return previewWave(combat, grid.grid.map(row => row.slice()), matches, cleared, null, null, path);
}

function previewWave(combat, tiles, matches, cleared, swap, removed = null, path = null) {
    const shapes = swap && combat.scene?.gridLogic?.shapeRun ? { swap, create: true } : null;
    const special = planSpecials(tiles, cleared, runManager.hasRelic('twisted_compass') ? swap : null, shapes);
    for (const { r, c } of special.unlocks) tiles[r][c] = { ...tiles[r][c], isLocked: false };
    for (const { r, c } of cleared.concat(special.blasts)) {
        tiles[r][c] = { type: GEM_TYPES.EMPTY };
    }
    if (path) {
        const { start } = path;
        const end = path.tiles.at(-1);
        tiles[end.r][end.c] = tiles[start.r][start.c];
        tiles[start.r][start.c] = { type: GEM_TYPES.EMPTY };
    }
    const preview = new PreviewCombat(combat, { grid: tiles }, removed ? [] : cleared, special, swap, removed, path);
    const before = combat.getTechnique();
    const after = preview.getTechnique();
    const event = preview.opportunity;
    let opportunity = event && event.progress !== combat.opportunity.progress
        ? `${OPPORTUNITIES[event.kind].name} · ${event.reward ?? '1 / 2'}` : null;
    const lostTarget = event?.strikeLoss ?? event?.blastLoss;
    const previousLoss = combat.opportunity?.strikeLoss ?? combat.opportunity?.blastLoss;
    if (lostTarget && !opportunity && lostTarget !== previousLoss) {
        const lost = event.status === 'expired' ? OPPORTUNITIES[event.kind].name
            : lostTarget === 'moon' ? 'Moon' : 'Sun';
        opportunity = event.strikeLoss ? `${lost} · lost to Talon Strike` : `${lost} · lost in blast`;
    }
    const groups = [];
    for (const type of new Set(matches.map(match => match.type))) {
        const same = matches.filter(match => match.type === type);
        const connected = path ? [same] : combat.findConnectedGroups(same);
        for (const group of connected) groups.push({ type, count: group.length });
    }
    let rageChange;
    if (combat.player.skills.includes('ENRAGE') && !preview.player.isDead) {
        const from = rage(combat.player);
        const to = rage(preview.player);
        if (from !== to) rageChange = { from, to };
    }
    const notes = [];
    for (const gem of special.creations ?? []) {
        notes.push('Creates ' + SHAPES[gem.special].name);
    }
    if (preview.brewResult) notes.push(preview.brewResult.note);
    if (preview.preyNote) notes.push(preview.preyNote);
    for (const tile of special.triggers) {
        if (tile.axis) notes.push(`Compass · ${SPECIALS[tile.type].name} → ${tile.axis}`);
    }
    if (preview.turnState.bucklerUsed && !combat.turnState.bucklerUsed) {
        const shields = special.blasts.filter(t => t.type === 'SHIELD').length;
        notes.push(`Buckler · ${shields} Shields blasted → +${RELICS.blast_buckler.block} Block`);
    }
    if (runManager.hasRelic('greed_pact') && !preview.turnState.goldCollected
        && special.blasts.some(t => t.type === 'COIN')) notes.push('Pact still due · match Coins');
    if (runManager.hasRelic('tortoise_shell') && !combat.turnState.damageDealt
        && preview.turnState.damageDealt) notes.push('Sword match · lose Shell bonus');
    return {
        groups, matches, removed, rageChange, special, notes,
        perfectShot: !!swap?.shot && !!preview.turnState.perfectShot,
        recipe: preview.brewResult?.type,
        budget: newlyFunded(combat, preview),
        manaAfter: preview.player.mana,
        manaStored: preview.manaStored,
        excessMana: preview.excessMana,
        player: changes(combat.player, preview.player),
        enemy: changes(combat.enemy, preview.enemy),
        moves: preview.bonusMoves - combat.bonusMoves,
        interest: Math.round(100 * (preview.interest - (combat.interest ?? 0))),
        technique: after && before?.hint !== after.hint ? after.hint : null,
        opportunity,
        possibleCrit: !!preview.possibleCrit,
        randomConversion: !!preview.randomConversion,
        sources: [...preview.sources]
    };
}
