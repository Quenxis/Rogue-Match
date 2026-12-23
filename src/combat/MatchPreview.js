import { CombatManager } from './CombatManager.js';
import { reckoningDamage } from './skills/SkillSystem.js';
import { RelicSystem } from './RelicSystem.js';
import { EventBusImpl } from '../core/EventBus.js';
import { EVENTS, GEM_TYPES, STATUS_TYPES } from '../core/Constants.js';
import { runManager } from '../core/RunManager.js';
import { RELICS } from '../data/relics.js';
import { OPPORTUNITIES } from './Opportunities.js';
import { changesBoard, planSpecials, SPECIALS } from '../logic/SpecialGems.js';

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

    constructor(combat, board, matches, special) {
        super({ gridLogic: board }, { enemyId: combat.enemyId });
        this.logger = { log() {} };
        this.turnState = { ...combat.turnState };
        this.currentMoves = combat.currentMoves;
        this.bonusMoves = combat.bonusMoves;
        this.hasDefended = combat.hasDefended;
        this.interest = combat.interest ?? 0;
        copyStats(combat.player, this.player, this);
        copyStats(combat.enemy, this.enemy, this);
        this.player.mana = combat.player.mana;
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
        for (const { type } of special.triggers) this.sources.add(SPECIALS[type].name);
        this.randomConversion = special.triggers.some(t => changesBoard(t.type));
        this.onPreviewTrait = trait => this.sources.add(trait.name);
        this.events.on(EVENTS.RELIC_TRIGGERED, ({ relicId }) => this.sources.add(RELICS[relicId].name));
        const relics = new RelicSystem(this);
        this.events.emit(EVENTS.ITEM_SWAPPED);
        this.events.emit(EVENTS.MATCHES_FOUND, {
            matches, special, directSwap: true, beforeGravity: () => { this.randomConversion = true; }
        });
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
    const matches = grid.matchesAfterSwap(first.r, first.c, second.r, second.c);
    if (!matches.length) return null;
    const tiles = grid.grid.map(row => row.slice());
    const cleared = matches.concat(grid.checkAdjacentTrash(matches));
    tiles[first.r][first.c] = grid.grid[second.r][second.c];
    tiles[second.r][second.c] = grid.grid[first.r][first.c];
    const special = planSpecials(tiles, cleared);
    for (const { r, c } of special.unlocks) tiles[r][c] = { ...tiles[r][c], isLocked: false };
    for (const { r, c } of cleared.concat(special.blasts)) {
        tiles[r][c] = { type: GEM_TYPES.EMPTY };
    }
    const preview = new PreviewCombat(combat, { grid: tiles }, cleared, special);
    const before = combat.getTechnique();
    const after = preview.getTechnique();
    const event = preview.opportunity;
    let opportunity = event && event.progress !== combat.opportunity.progress
        ? `${OPPORTUNITIES[event.kind].name} · ${event.reward ?? '1 / 2'}` : null;
    if (event?.blastLoss && !opportunity && event.blastLoss !== combat.opportunity.blastLoss) {
        const lost = event.status === 'expired' ? OPPORTUNITIES[event.kind].name
            : event.blastLoss === 'moon' ? 'Moon' : 'Sun';
        opportunity = `${lost} · lost in blast`;
    }
    const groups = [];
    for (const type of new Set(matches.map(match => match.type))) {
        const same = matches.filter(match => match.type === type);
        for (const group of combat.findConnectedGroups(same)) groups.push({ type, count: group.length });
    }
    let reckoning;
    if (combat.player.skills.includes('RECKONING') && !preview.player.isDead) {
        const from = reckoningDamage(combat.player);
        const to = reckoningDamage(preview.player);
        if (from !== to) reckoning = { from, to };
    }
    return {
        groups, matches, reckoning, special,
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
