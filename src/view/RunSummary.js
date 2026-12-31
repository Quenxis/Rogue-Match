import { EXPERIMENT_NAME } from '../logic/ShapeGems.js';
import { runReport, totals } from '../core/RunStats.js';
import { ACTS } from '../data/acts.js';
import { ENEMIES } from '../data/enemies.js';
import { HEROES, heroLabel } from '../data/heroes.js';
import { action, backdrop, caption, crest } from './RouteUI.js';

// Capture the last room before reset. Victory has already advanced past the boss.
export function showRunResult(scene, run) {
    const victory = run.runOutcome === 'Victory';
    const last = run.battles.at(-1);
    const summary = {
        report: runReport(run),
        shapeRun: run.shapeRun,
        victory,
        hero: run.selectedHeroId,
        specialization: run.specialization,
        act: run.currentActIndex,
        room: victory ? run.currentTier : run.currentTier + 1,
        enemy: run.runOutcome === 'Event defeat' ? null : last?.enemyId,
        gold: run.player.gold,
        fights: run.battles.length,
        ...totals(run.battles)
    };
    run.resetRun();
    scene.scene.start('HeroSelectScene', { summary });
}

export function drawRunSummary(scene, result) {
    const { victory, hero, specialization, act, room, enemy, gold, fights, rounds, dealt, taken } = result;
    const x = 1326;
    const region = ACTS[act];
    backdrop(scene, 0.53, region);
    const color = victory ? '#ffda88' : '#ffa293';
    const portrait = scene.add.image(412, 725, HEROES[hero].texture).setOrigin(0.5, 1);
    portrait.setScale(578 / Math.max(portrait.width, portrait.height));
    const label = result.shapeRun ? EXPERIMENT_NAME + '   ·   Knight' : heroLabel(hero, specialization);
    caption(scene, x, 256, label, 'bold 31px Constantia', '#ffedca');
    caption(scene, x, 339, victory ? 'Victory' : 'Defeat', 'bold 74px Constantia', color);
    crest(scene, x, 419, 415);
    caption(scene, x, 478, `Act ${act + 1}   ·   ${region.name}   ·   Room ${room}`, '25px Calibri', '#dde5e2');
    const opponent = ENEMIES[enemy]?.name;
    const ending = opponent ? `${victory ? 'Defeated' : 'Fell to'} ${opponent}` : 'Fell during an event';
    caption(scene, x, 533, ending, '28px Calibri', color);
    const values = [['FIGHTS', fights], ['ROUNDS', rounds], ['DEALT', dealt], ['TAKEN', taken], ['GOLD', gold]];
    values.forEach(([label, number], i) => {
        const left = x + (i - 2) * 157;
        caption(scene, left, 632, label, 'bold 22px Calibri', '#c4d4de');
        caption(scene, left, 682, String(number), 'bold 38px Constantia', '#fff0d9');
    });
    action(scene, x - 178, 803, 310, 'View report', () => scene.game.events.emit('report:result', result.report));
    action(scene, x + 178, 803, 310, 'Main menu', () => scene.scene.restart({}), true);
}
