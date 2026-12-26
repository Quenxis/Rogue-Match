// Standalone Node benchmark. Never imported by the game. One process per ruleset.
import { registerHooks } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setImmediate as flush } from 'node:timers/promises';

const samples = Number(process.argv[2] ?? 40);
const variant = process.argv[3] ?? 'current';
const pressure = process.argv.includes('--pressure');
const tactical = process.argv.includes('--tactical');
if (pressure && variant === 'baseline') throw new Error('Use v0.4.61 for the pressure baseline');
if (tactical && !pressure) throw new Error('--tactical requires --pressure');
if (!Number.isInteger(samples) || samples < 1) throw new Error('Expected positive sample count');
if (variant === 'baseline' || variant === 'v0.4.61') {
    // Read the original ES modules directly from Git, without changing the branch or files.
    const root = new URL('../', import.meta.url);
    registerHooks({
        load(url, context, next) {
            if (!url.startsWith(root.href + 'src/')) return next(url, context);
            const commit = variant === 'baseline' ? 'a11a5aa' : '2d8716e';
            const ref = commit + ':' + url.slice(root.href.length);
            const source = execFileSync('git', ['show', ref], { cwd: fileURLToPath(root) });
            return { format: 'module', source, shortCircuit: true };
        }
    });
}

globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null };
console.log = () => {};
const { runManager: run } = await import('../src/core/RunManager.js');
const { CombatManager } = await import('../src/combat/CombatManager.js');
const { RelicSystem } = await import('../src/combat/RelicSystem.js');
const { GridData } = await import('../src/logic/GridData.js');
const { rewardService, DRAFT_RATES } = await import('../src/logic/RewardService.js');
const { logManager } = await import('../src/core/LogManager.js');
const { EventBus } = await import('../src/core/EventBus.js');
const { EVENTS, GAME_SETTINGS } = await import('../src/core/Constants.js');
const { ACTS } = await import('../src/data/acts.js');
const { ENEMIES } = await import('../src/data/enemies.js');
const { masteryManager, TRIGGERS } = await import('../src/logic/MasteryManager.js');

const shooting = ['baseline', 'v0.4.61'].includes(variant) ? null : await import('../src/combat/Sharpshooter.js');
const knight = shooting ? await import('../src/combat/Knight.js') : null;
const records = pressure ? await import('../src/core/RunStats.js') : null;

// Alternative tuning only in this process. No changes to the playable configuration.
if (variant === 'strict') {
    GAME_SETTINGS.MAX_MANA = 10;
    GAME_SETTINGS.MAX_BONUS_MOVES = 1;
    DRAFT_RATES.early = [0, 0.15, 0];
    DRAFT_RATES.late = [0.20, 0.60, 0.05];
    DRAFT_RATES.forest = [0.35, 0.80, 0.15];
    ACTS[1].scaling = { baseSteps: 2, hpPerStep: 0.07, damagePerStep: 1 };
    ENEMIES.thorn_guardian.maxHP = 140;
} else if (variant === 'generous') {
    GAME_SETTINGS.MAX_MANA = 20;
    GAME_SETTINGS.MAX_BONUS_MOVES = 3;
    DRAFT_RATES.early = [0.30, 0.65, 0];
    DRAFT_RATES.late = [0.45, 0.90, 0.20];
    DRAFT_RATES.forest = [0.65, 1, 0.35];
    ACTS[1].scaling = { baseSteps: 0, hpPerStep: 0.04, damagePerStep: 1 };
    ENEMIES.thorn_guardian.maxHP = 110;
} else if (variant === 'stacked') {
    // Isolate tier stacking while keeping the other changes in place.
    masteryManager.triggerBestMatch = (gem, traits, context) =>
        [3, 4, 5].filter(size => size <= context.matchSize)
            .flatMap(size => masteryManager.triggerTraits(TRIGGERS['MATCH_' + size], gem, traits, context));
} else if (!['current', 'baseline', 'v0.4.61'].includes(variant)) {
    throw new Error('Unknown tuning profile');
}

// The CLI owns its event loop. Replace animation delays with cancellable microtasks.
// Several refills can occur in one millisecond here. Keep their tile IDs distinct as in live play.
let refillClock = 1000000;
Date.now = () => (refillClock += 100);
globalThis.setTimeout = callback => {
    const timer = { remove() { timer.cancelled = true; } };
    queueMicrotask(() => {
        if (!timer.cancelled) callback();
    });
    return timer;
};
globalThis.clearTimeout = timer => timer?.remove();
const time = { delayedCall: (ms, callback) => setTimeout(callback, ms) };

function seed(value) {
    // Spread adjacent sample IDs before the first roll, including relic draws.
    value = Math.imul(value, 0x9e3779b1);
    Math.random = () => {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        return value / 4294967296;
    };
}

// Greedy one-swap policy. Inspect immediate matches only, never future refills.
function chooseMove(grid, cm) {
    const cells = grid.grid;
    const { player, enemy } = cm;
    const doctor = run.selectedHeroId === 'plague_doctor';
    const defend = enemy.currentIntent.type === 'ATTACK' && player.block < enemy.currentIntent.value;
    const weights = {
        SWORD: 6, BOW: enemy.block ? 5 : 3, COIN: 0.3,
        POTION: doctor ? 6.2 : player.currentHP < player.maxHP - 3 ? 2 : 0.5,
        MANA: player.mana < 8 ? 4 : 1,
        SHIELD: defend ? 5 : run.selectedHeroId === 'warrior' ? 3 : 1
    };
    const intent = enemy.currentIntent;
    const technique = tactical ? cm.getTechnique() : null;
    if (tactical && intent.type === 'ATTACK' && player.block < (technique?.value ?? intent.value) + enemy.getStrength()) {
        weights.SHIELD = 7;
    }
    let best = -1;
    let swap;
    function evaluate(hits) {
        let score = hits.reduce((sum, tile) => sum + weights[tile.type], 0) * (hits.length >= 4 ? 1.5 : 1);
        if (technique && !technique.countered) {
            const types = new Set(hits.map(hit => hit.type));
            if (hits.some(hit => hit.id === technique.seedId)) score += 21;
            if (technique.targets?.some(type => types.has(type))) score += 16;
            if (intent.technique === 'HEART_PULSE' && !technique.targets?.length
                && hits.some(hit => !intent.matchedTypes.has(hit.type))) score += 12;
            if (intent.technique === 'WEB_BITE' && hits.some(hit => cells[hit.r][hit.c].isLocked)) score += 10;
            if (intent.technique === 'MANA_DEVOUR' && types.has('MANA')) score += 15;
        }
        return score;
    }
    for (let r = 0; r < grid.rows; r++) {
        for (let c = 0; c < grid.cols; c++) {
            for (const [y, x] of [[r + 1, c], [r, c + 1]]) {
                const a = cells[r][c];
                const b = cells[y]?.[x];
                if (!b || a.type === b.type || a.isTrash || b.isTrash || a.isLocked || b.isLocked) continue;
                cells[r][c] = b;
                cells[y][x] = a;
                const hits = grid.findMatches();
                cells[r][c] = a;
                cells[y][x] = b;
                if (!hits.length) continue;
                const score = evaluate(hits);
                if (score > best) {
                    best = score;
                    swap = [r, c, y, x];
                }
            }
        }
    }
    if (knight && knight.reserveReady(cm)) {
        const cost = cm.skillSystem.calculateCost('REFORGE');
        const options = new Set([cm.reserve, ...knight.EQUIPMENT]);
        for (const type of options) {
            if (type !== cm.reserve && player.mana < cost) continue;
            for (let r = 0; r < grid.rows; r++) {
                for (let c = 0; c < grid.cols; c++) {
                    const target = { r, c, id: cells[r][c].id };
                    const plan = knight.planExchange(cm, target, type);
                    if (!plan) continue;
                    const score = evaluate(plan.matches) - (plan.exchange.reforge ? cost + 1 : 0.6);
                    if (score <= best) continue;
                    best = score;
                    swap = plan.exchange;
                }
            }
        }
    }
    return swap;
}

function draft(count, randomSeed, stats) {
    seed(randomSeed);
    for (let i = 0; i < count; i++) {
        const firstAct = pressure ? 6 : 7;
        run.currentActIndex = i < firstAct ? 0 : 1;
        const tier = pressure ? [0, 1, 2, 5, 9, 11, 2, 5, 9][i] : [0, 1, 3, 5, 7, 9, 11][i % 7];
        const rewards = rewardService.generateRewards(tier);
        const traits = rewards.filter(item => item.type === 'TRAIT');
        const pick = traits.at(-1);
        if (pick) {
            run.unlockMastery(pick.id);
            if (pick.rarity === 'RARE') stats.rare++;
            if (pick.rarity === 'EPIC') stats.epic++;
        }
    }
    // Sample one relic from each of three elite/boss drafts, ignoring shop purchases.
    if (!process.argv.includes('--starter')) {
        seed(400000 + randomSeed);
        for (const threshold of pressure ? [4, 6, 8] : [4, 7, 10]) {
            if (count >= threshold) run.addRelic(run.generateEliteRewards()[0].id);
        }
    }
}

async function fight(hero, scenario, index, stats) {
    const [act, tier, drafts, enemyId] = scenario;
    seed(index);
    run.startNewRun(hero);
    draft(drafts, 100000 + index, stats);
    run.currentActIndex = act;
    run.currentTier = tier;
    const id = enemyId === 'elite' ? ACTS[act].elites[0] : enemyId;
    const nodeType = tier === 11 ? 'BOSS' : ENEMIES[id].isElite ? 'ELITE' : 'BATTLE';
    seed(200000 + index * 7919 + tier * 13 + act);
    const grid = new GridData(8, 8);
    grid.initialize();
    const scene = { time, gridLogic: grid, combatView: { isAnimating: false } };
    const cm = new CombatManager(scene, { nodeType, enemyId: id });
    const relics = new RelicSystem(cm);
    const animate = data => {
        scene.combatView.isAnimating = true;
        queueMicrotask(() => {
            data.onComplete();
            scene.combatView.isAnimating = false;
        });
    };
    const animations = ['enemy:mana_devour', 'enemy:prismatic_resonance', EVENTS.OUTBREAK_CAST, EVENTS.MIDAS_TOUCH_CAST];
    for (const name of animations) EventBus.on(name, animate);
    let peak = 0;
    const recordMana = ({ player }) => {
        peak = Math.max(peak, player.mana);
    };
    EventBus.on(EVENTS.UI_UPDATE, recordMana);
    if (pressure) cm.battleStats = new records.BattleStats(cm, run);
    cm.init();
    let rounds = 1;
    let swaps = 0;
    let casts = 0;
    let extra = 0;
    while (cm.turn !== 'ENDED' && rounds <= 40 && casts < 100) {
        const toxin = cm.enemy.statusManager.getStack('TOXIN');
        let plan;
        let fallback;
        // Prefer a Perfect Shot across both skills, then the first affordable shot.
        const skill = cm.player.skills.find(id => {
            if (id === 'REFORGE') return false; // Evaluate together with the reserve match.
            if (shooting?.isShot(id)) {
                for (const option of shooting.shotOptions(cm, id)) {
                    fallback ??= { id, option };
                    if (!option.perfect) continue;
                    plan = option;
                    return true;
                }
                return false;
            }
            if (id === 'EXTRACTION' && (toxin < 5 || cm.player.currentHP > cm.player.maxHP - 8)) return false;
            return cm.skillSystem.canUseSkill(id);
        }) ?? fallback?.id;
        const before = cm.currentMoves;
        const aimed = shooting?.isShot(skill);
        if (skill) {
            if (!cm.skillSystem.execute(skill)) throw new Error('Rejected skill');
            if (aimed) {
                plan ??= fallback.option;
                if (!cm.skillSystem.execute(skill, plan)) throw new Error('Rejected shot');
                await grid.pendingResolution;
                swaps++;
            }
            casts++;
        } else if (before > 0 && !(tactical && before === 1 && cm.enemy.currentIntent.technique === 'BLOOD_HUNT')) {
            grid.checkDeadlock();
            const move = chooseMove(grid, cm);
            if (move?.next) {
                if (!knight.exchangeReserve(cm, move, move.type)) throw new Error('Invalid reserve move');
                if (move.reforge) casts++;
                await grid.pendingResolution;
            } else if (!move || !await grid.swapItems(...move)) {
                throw new Error('Invalid board move');
            }
            swaps++;
        } else {
            cm.endTurn();
            await flush();
            if (cm.turn === 'PLAYER') rounds++;
            continue;
        }
        await flush();
        extra += cm.currentMoves - before + (skill && !aimed ? 0 : 1);
    }
    const timeout = cm.turn !== 'ENDED';
    if (pressure) {
        cm.battleStats.finish(run, cm);
        const summary = records.totals(run.battles);
        stats.counters += summary.counters;
        stats.attempts += summary.attempts;
    }
    stats.timeouts += Number(timeout);
    stats.wins += Number(cm.enemy.isDead && !cm.player.isDead);
    stats.rounds += Math.min(rounds, 40);
    stats.loss += cm.player.maxHP - cm.player.currentHP;
    stats.extra += extra;
    stats.swaps += swaps;
    stats.peak += peak;
    for (const name of animations) EventBus.off(name, animate);
    EventBus.off(EVENTS.UI_UPDATE, recordMana);
    relics.destroy();
    cm.destroy();
    grid.destroy();
    logManager.clear();
}

function measureMaps() {
    let value = 42;
    Math.random = () => {
        value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
        return value / 4294967296;
    };
    const result = { maps: samples, starts: 0, missing: 0, unsafeTiers: 0, noTreasure: 0 };
    for (let i = 0; i < samples; i++) {
        run.currentActIndex = process.argv.includes('--act-one') ? 0 : i % 2;
        run.generateMap();
        const map = run.map;
        const reachesTreasure = node => node.type === 'TREASURE' ||
            node.next.some(j => reachesTreasure(map[node.tier + 1][j]));
        result.starts += map[0].length;
        result.missing += map[0].filter(node => !reachesTreasure(node)).length;
        if (!map.flat().some(node => node.type === 'TREASURE')) result.noTreasure++;
        for (const tier of map.slice(3, 7)) {
            if (tier.length === 3 && !tier.some(node => ['BATTLE', 'EVENT'].includes(node.type))) {
                result.unsafeTiers++;
            }
        }
    }
    console.info(result);
}

if (process.argv.includes('--maps')) {
    measureMaps();
    process.exit(0);
}

// Representative drafts, not a whole run. Start at full HP, no camp upgrades or shop purchases.
const cases = pressure ? [
    [0, 0, 0, 'slime'], [0, 3, 3, 'dragon'], [0, 11, 5, 'crystal_burrower'],
    [1, 0, 6, 'wolf'], [1, 4, 7, 'elite'], [1, 7, 8, 'ent'], [1, 9, 8, 'spider'],
    [1, 11, 9, 'corrupted_treant']
] : [
    [0, 0, 0, 'slime'], [0, 7, 4, 'orc'], [0, 11, 6, 'crystal_burrower'],
    [1, 4, 9, 'wolf'], [1, 6, 10, 'elite'], [1, 11, 13, 'corrupted_treant']
];
const columns = 'variant,hero,enemy,n,wins,timeouts,rounds,hpLost,extraMoves,swaps,peakMana,rare,epic';
console.info(columns + (pressure ? ',counters,attempts' : ''));
for (const hero of ['warrior', 'huntress', 'plague_doctor']) {
    for (const scenario of cases) {
        const stats = { wins: 0, timeouts: 0, rounds: 0, loss: 0, extra: 0, swaps: 0, peak: 0, rare: 0, epic: 0 };
        if (pressure) Object.assign(stats, { counters: 0, attempts: 0 });
        for (let i = 1; i <= samples; i++) await fight(hero, scenario, i, stats);
        const means = Object.values(stats).slice(2).map(value => (value / samples).toFixed(2));
        console.info([variant, hero, scenario[3], samples, stats.wins, stats.timeouts, ...means].join(','));
    }
}
