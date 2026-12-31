import { APP_VERSION } from './Version.js';
import { HEROES } from '../data/heroes.js';
import { ENEMIES } from '../data/enemies.js';
import { OPPORTUNITIES } from '../combat/Opportunities.js';
import { bagTypes, validGemBag } from '../logic/GemBag.js';

const HISTORY = 'rogue-match.combat-history';
const outcomes = ['Victory', 'Defeat', 'Event defeat'];
const limit = 5;
let memory;

// Only the live battle scene attaches a tracker. Preview swaps never write to the run.
export class BattleStats {
    constructor(combat, run) {
        this.entry = combat.player.currentHP;
        this.low = this.entry;
        this.blocked = 0;
        this.healing = {};
        this.relicUses = {};
        this.cappedMoves = 0;
        this.board = {
            swaps: 0, chains: 0, extraWaves: 0, longest: 0,
            specials: 0, blasted: 0,
            matched: Object.fromEntries(bagTypes.map(type => [type, 0]))
        };
        combat.player.battleStats = this;
        // Snapshot at entry so a consumed Phoenix Feather remains visible in this fight.
        if (run) {
            this.build = {
                bag: { ...run.gemBag },
                enchanted: { ...run.enchanted },
                relics: [...run.player.relics],
                masteries: Array.from(run.matchMasteries, id => [id, run.masteryRanks.get(id) ?? 1])
            };
        }
        this.rounds = 1;
        this.skills = [];
    }

    // Count scoring manual swaps and their cascades, excluding spells, enemy waves and trash.
    recordSwapWave(wave, matches) {
        const board = this.board;
        if (wave === 1) board.swaps++;
        if (wave === 2) board.chains++;
        if (wave > 1) board.extraWaves++;
        board.longest = Math.max(board.longest, wave);
        for (const { type } of matches) {
            if (Object.hasOwn(board.matched, type)) board.matched[type]++;
        }
    }

    recordRelic(id, source = 'other') {
        const uses = this.relicUses[id] ??= { swap: 0, cascade: 0, other: 0 };
        uses[source]++;
    }

    recordSpecials(triggers, blasts) {
        this.board.specials += triggers.length;
        this.board.blasted += blasts.filter(tile => tile.type !== 'TRASH').length;
    }

    recordHit(hp, absorbed) {
        this.low = Math.min(this.low, hp);
        this.blocked += absorbed;
    }

    recordHealing(source, amount) {
        if (amount > 0) this.healing[source] = (this.healing[source] ?? 0) + amount;
    }

    recordIntent(intent, technique) {
        // Count only resolved challenges with a counter. Partial reductions are not full counters.
        if (typeof technique?.countered !== 'boolean' || intent.alreadyEnraged) return;
        if (intent.technique === 'SOUL_ROOTS' && !intent.roots.length) return;
        if (intent.technique === 'PICKPOCKET' && !technique.steal && !intent.broken) return;
        if (intent.seedId != null && !technique.seedId && !intent.broken) return;
        let skill = this.skills.find(row => row.name === technique.name);
        if (!skill) {
            skill = { name: technique.name, counters: 0, attempts: 0 };
            this.skills.push(skill);
        }
        skill.attempts++;
        if (technique.countered) skill.counters++;
    }

    finish(run, combat) {
        if (this.finished) return;
        this.finished = true;
        const { player, enemy, enemyId, opportunity } = combat;
        const event = opportunity && {
            kind: opportunity.kind,
            result: opportunity.status === 'won' ? opportunity.reward : 'Missed',
            debug: !!opportunity.debug
        };
        run.battles.push({
            version: APP_VERSION, act: run.currentActIndex + 1, node: run.currentTier + 1,
            enemyId, rounds: this.rounds, entry: this.entry, exit: player.currentHP,
            dealt: enemy.hpLost, taken: player.hpLost,
            low: this.low, blocked: this.blocked, healing: { ...this.healing }, build: this.build,
            // Includes revives and excludes overhealing. HP outside combat is never counted.
            healed: player.currentHP + player.hpLost - this.entry,
            skills: this.skills, event, board: this.board, relicUses: this.relicUses, cappedMoves: this.cappedMoves
        });
    }
}

const count = n => Number.isSafeInteger(n) && n >= 0;

export function validBattles(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.filter(row => row && Object.hasOwn(ENEMIES, row.enemyId)
        && typeof row.version === 'string'
        && [row.act, row.node, row.rounds, row.entry, row.exit, row.dealt, row.taken, row.healed].every(count)
        && Array.isArray(row.skills) && row.skills.every(s => typeof s?.name === 'string'
            && count(s.counters) && count(s.attempts) && s.counters <= s.attempts))
        .map(row => {
            const { event, low, blocked, healing, build } = row;
            const result = { ...row };
            const board = row.board;
            if (!board || ![board.swaps, board.chains, board.extraWaves, board.longest].every(count)
                || !bagTypes.every(type => count(board.matched?.[type]))) delete result.board;
            if (build?.bag && !validGemBag(build.bag)) result.build = { ...build, bag: undefined };
            if (event && (!Object.hasOwn(OPPORTUNITIES, event.kind) || typeof event.result !== 'string')) {
                delete result.event;
            }
            if (!count(low) || low > Math.min(row.entry, row.exit)) delete result.low;
            if (!count(blocked)) delete result.blocked;
            if (!healing || typeof healing !== 'object' || Array.isArray(healing)
                || !Object.values(healing).every(count)) delete result.healing;
            if (!Array.isArray(build?.relics) || !build.relics.every(id => typeof id === 'string')
                || !Array.isArray(build.masteries) || !build.masteries.every(pair =>
                    Array.isArray(pair) && typeof pair[0] === 'string' && count(pair[1]))) delete result.build;
            return result;
        });
}

export function recentRuns() {
    if (memory) return [...memory];
    try {
        const saved = JSON.parse(localStorage.getItem(HISTORY));
        if (Array.isArray(saved)) {
            return saved.filter(r => outcomes.includes(r?.outcome) && Object.hasOwn(HEROES, r.hero))
                .slice(0, limit).map(r => ({ ...r, battles: validBattles(r.battles) }));
        }
    } catch {
        // History is optional, independent of the playable checkpoint.
    }
    return [];
}

export function runReport(run) {
    return {
        ...(run.shapeRun ? { shapeRun: true } : {}),
        hero: run.selectedHeroId, specialization: run.specialization, outcome: run.runOutcome,
        battles: run.battles, relicStats: run.relicStats
    };
}

export function archiveRun(run, outcome) {
    if (run.runOutcome || !outcomes.includes(outcome)) return;
    run.runOutcome = outcome;
    if (run.shapeRun) return;
    const history = [runReport(run), ...recentRuns()].slice(0, limit);
    try {
        localStorage.setItem(HISTORY, JSON.stringify(history));
        memory = undefined;
    } catch {
        memory = history;
    }
}

export function totals(battles) {
    const sum = { dealt: 0, taken: 0, healed: 0, rounds: 0, counters: 0, attempts: 0 };
    for (const battle of battles) {
        for (const key of ['dealt', 'taken', 'healed', 'rounds']) sum[key] += battle[key];
        for (const skill of battle.skills) {
            sum.counters += skill.counters;
            sum.attempts += skill.attempts;
        }
    }
    return sum;
}
