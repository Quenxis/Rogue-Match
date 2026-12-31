import { EXPERIMENT_NAME } from '../logic/ShapeGems.js';
import { runManager } from '../core/RunManager.js';
import { readRun } from '../core/RunSave.js';
import { recentRuns, totals, validBattles } from '../core/RunStats.js';
import { heroLabel } from '../data/heroes.js';
import { RELICS } from '../data/relics.js';
import { masteryManager } from '../logic/MasteryManager.js';
import { ENEMIES } from '../data/enemies.js';
import { OPPORTUNITIES } from '../combat/Opportunities.js';
import { bagTypes } from '../logic/GemBag.js';
import { validEnchants } from '../logic/SpecialGems.js';
import { gemNames } from '../logic/BuildGuide.js';

function reports() {
    const rows = recentRuns();
    const run = runManager.selectedHeroId ? runManager : readRun();
    if (run && !run.runOutcome) {
        rows.unshift({
            shapeRun: run.shapeRun,
            hero: run.selectedHeroId, specialization: run.specialization,
            outcome: 'In progress', battles: validBattles(run.battles), relicStats: run.relicStats
        });
    }
    return rows;
}

function counterRate({ counters, attempts }) {
    return attempts ? `${Math.round(100 * counters / attempts)}% (${counters}/${attempts})` : '—';
}

function rowData(battle) {
    const skills = battle.skills.map(s => `${s.name} ${s.counters}/${s.attempts}`);
    const event = battle.event;
    const opportunity = event
        ? `${event.debug ? '[Test] ' : ''}${OPPORTUNITIES[event.kind].name} · ${event.result}` : '—';
    return [
        `${battle.act} · ${battle.node}`, ENEMIES[battle.enemyId].name, battle.rounds,
        `${battle.entry} → ${battle.low ?? '—'} → ${battle.exit}`,
        battle.dealt, battle.taken, battle.blocked ?? '—', battle.healed, skills.join(', ') || '—',
        opportunity
    ];
}

function gemCounts(counts) {
    return bagTypes.map(type => `${gemNames[type]} ${counts[type]}`).join(', ');
}

function offerSummary(stats) {
    const rows = Object.entries(stats ?? {}).filter(([id, s]) => Object.hasOwn(RELICS, id)
        && Number.isSafeInteger(s?.offers) && Number.isSafeInteger(s?.picks));
    return rows.length ? 'Relics (offers/picks) · ' + rows.map(([id, s]) =>
        RELICS[id].name + ' ' + s.offers + '/' + s.picks).join(', ') : '';
}

function details(battle) {
    const { build, healing } = battle;
    const sources = Object.entries(healing ?? {}).map(([name, hp]) => `${name} +${hp}`);
    const relics = build?.relics.map(id => RELICS[id]?.name ?? id);
    const masteries = build?.masteries.map(([id, rank]) => `${masteryManager.traits.get(id)?.name ?? id} R${rank}`);
    let bag = build?.bag ? ` · Gem Bag: ${gemCounts(build.bag)}` : '';
    if (validEnchants(build?.enchanted, build?.bag)) {
        const upgrades = bagTypes.filter(t => build.enchanted[t]).map(t => `${gemNames[t]} ${build.enchanted[t]}`);
        if (upgrades.length) bag += ' · Enchanted: ' + upgrades.join(', ');
    }
    const b = battle.board;
    let board = b ? `Cascades: ${b.chains}/${b.swaps} scoring swaps · ${b.extraWaves} extra waves`
        + ` · Longest: ${b.longest} waves · Matched: ${gemCounts(b.matched)}` : '';
    if (b?.specials > 0) board += ` · Specials: ${b.specials} · Blasted: ${b.blasted}`;
    const uses = Object.entries(battle.relicUses ?? {}).filter(([id, u]) => Object.hasOwn(RELICS, id)
        && [u?.swap, u?.cascade, u?.other].every(Number.isSafeInteger));
    if (uses.length) board += '\n  Relic triggers (swap/cascade/other) · ' + uses.map(([id, u]) =>
        RELICS[id].name + ' ' + [u.swap, u.cascade, u.other].join('/')).join(', ');
    if (battle.cappedMoves > 0) board += ' · Move refunds capped: ' + battle.cappedMoves;
    return {
        board,
        sources: sources.join(', ') || '—',
        gear: build ? `Relics: ${relics.join(', ') || '—'} · Masteries: ${masteries.join(', ') || '—'}` + bag : ''
    };
}

export function battleReport(battles) {
    const lines = [
        'Version | Act · Node | Enemy | Rounds | HP in → min → out | Dealt | Taken | Blocked | Healed'
        + ' | Full counters | Opportunity | Heal sources'
    ];
    let previous;
    for (const battle of battles) {
        const { sources, gear, board } = details(battle);
        lines.push([battle.version, ...rowData(battle), sources].join(' | '));
        if (board) lines.push('  ' + board);
        if (gear && gear !== previous) lines.push('  Build at entry · ' + gear);
        previous = gear;
    }
    return lines.join('\n');
}

function title(run) {
    const count = run.battles.length;
    const version = run.battles.at(-1)?.version;
    const hero = run.shapeRun ? EXPERIMENT_NAME + ' · Knight' : heroLabel(run.hero, run.specialization);
    return `${hero} · ${run.outcome}`
        + ` · ${count} ${count === 1 ? 'fight' : 'fights'}`
        + (version ? ` · v${version}` : '');
}

function render(dialog, run) {
    const battles = run?.battles ?? [];
    const sum = totals(battles);
    const metrics = dialog.querySelector('section');
    const body = dialog.querySelector('tbody');
    metrics.replaceChildren();
    body.replaceChildren();
    const entries = [
        ['Rounds', sum.rounds], ['Dealt', sum.dealt], ['Taken', sum.taken],
        ['Healed', sum.healed], ['Full counters', counterRate(sum)]
    ];
    for (const [label, value] of entries) {
        const card = document.createElement('div');
        const number = document.createElement('strong');
        number.textContent = value;
        card.append(label, number);
        metrics.append(card);
    }
    for (const battle of battles) {
        const tr = body.insertRow();
        for (const value of rowData(battle)) tr.insertCell().textContent = value;
        if (!battle.build && !battle.healing) continue;
        const { sources, gear, board } = details(battle);
        const info = body.insertRow();
        info.hidden = true;
        info.className = 'fight-details';
        const cell = info.insertCell();
        cell.colSpan = tr.cells.length;
        cell.textContent = ['Healing: ' + sources, gear, board].filter(Boolean).join('\n');
        const button = document.createElement('button');
        const enemy = tr.cells[1];
        button.type = 'button';
        button.textContent = enemy.textContent;
        button.setAttribute('aria-expanded', 'false');
        button.onclick = () => {
            info.hidden = !info.hidden;
            button.setAttribute('aria-expanded', String(!info.hidden));
        };
        enemy.replaceChildren(button);
    }
    const offers = offerSummary(run?.relicStats);
    if (offers) {
        const cell = body.insertRow().insertCell();
        cell.colSpan = dialog.querySelector('thead tr').cells.length;
        cell.style.whiteSpace = 'normal';
        cell.textContent = offers;
    }
    dialog.querySelector('table').hidden = !battles.length;
    dialog.querySelector('#stats-empty').hidden = !!battles.length;
    const fallback = dialog.querySelector('textarea');
    fallback.hidden = true;
    const copy = dialog.querySelector('#copy-stats');
    copy.disabled = !battles.length;
    copy.textContent = 'Copy report';
    copy.onclick = async () => {
        const index = dialog.querySelector('select').selectedIndex;
        const lines = [
            title(run), entries.map(pair => pair.join(' ')).join(' | '),
            battleReport(battles), offers
        ];
        const text = lines.join('\n');
        try {
            await navigator.clipboard.writeText(text);
            if (dialog.querySelector('select').selectedIndex !== index) return;
            copy.textContent = 'Copied ✓';
        } catch {
            if (dialog.querySelector('select').selectedIndex !== index) return;
            fallback.value = text;
            fallback.hidden = false;
            fallback.select();
            copy.textContent = 'Press Ctrl+C';
        }
    };
}

export function installRunStats(game) {
    const dialog = document.querySelector('#run-stats');
    const select = dialog.querySelector('select');
    const open = document.querySelector('#open-stats');
    // Phaser also listens on window. Keep report clicks off the board and reward cards.
    for (const element of [open, dialog]) {
        for (const name of ['mousedown', 'mouseup', 'touchstart', 'touchend']) {
            element.addEventListener(name, event => event.stopPropagation());
        }
    }
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.querySelector('#close-stats').onclick = () => dialog.close();
    open.onclick = () => show(reports());
    game.events.on('report:result', report => show([report]));

    function show(runs) {
        select.replaceChildren();
        select.hidden = !runs.length;
        runs.forEach((run, i) => select.add(new Option(`${i + 1}. ${title(run)}`, String(i))));
        select.onchange = () => render(dialog, runs[select.selectedIndex]);
        render(dialog, runs[0]);
        dialog.showModal();
        const enabled = game.input.enabled;
        game.input.enabled = false;
        dialog.onclose = () => { game.input.enabled = enabled; };
    }
}
