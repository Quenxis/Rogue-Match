import { runManager } from '../core/RunManager.js';
import { readRun } from '../core/RunSave.js';
import { recentRuns, totals, validBattles } from '../core/RunStats.js';
import { heroLabel } from '../data/heroes.js';
import { ENEMIES } from '../data/enemies.js';
import { OPPORTUNITIES } from '../combat/Opportunities.js';

function reports() {
    const rows = recentRuns();
    const run = runManager.selectedHeroId ? runManager : readRun();
    if (run && !run.runOutcome) {
        rows.unshift({
            hero: run.selectedHeroId, specialization: run.specialization,
            outcome: 'In progress', battles: validBattles(run.battles)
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
        `${battle.entry} → ${battle.exit}`, battle.dealt, battle.taken, battle.healed, skills.join(', ') || '—',
        opportunity
    ];
}

function title(run) {
    const count = run.battles.length;
    const version = run.battles.at(-1)?.version;
    return `${heroLabel(run.hero, run.specialization)} · ${run.outcome}`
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
            'Version | Act · Node | Enemy | Rounds | HP | Dealt | Taken | Healed | Full counters | Opportunity',
            ...battles.map(b => [b.version, ...rowData(b)].join(' | '))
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
    open.onclick = () => {
        const runs = reports();
        select.replaceChildren();
        select.hidden = !runs.length;
        runs.forEach((run, i) => select.add(new Option(`${i + 1}. ${title(run)}`, String(i))));
        select.onchange = () => render(dialog, runs[select.selectedIndex]);
        render(dialog, runs[0]);
        dialog.showModal();
        const enabled = game.input.enabled;
        game.input.enabled = false;
        dialog.onclose = () => { game.input.enabled = enabled; };
    };
}
