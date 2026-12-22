import { totals } from '../core/RunStats.js';
import { ACTS } from '../data/acts.js';
import { ENEMIES } from '../data/enemies.js';
import { HEROES, heroLabel } from '../data/heroes.js';
import { action, backdrop, caption } from './RouteUI.js';

// Capture the last room before reset. Victory has already advanced past the boss.
export function showRunResult(scene, run) {
    const victory = run.runOutcome === 'Victory';
    const last = run.battles.at(-1);
    const summary = {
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
    const x = scene.scale.width / 2;
    const region = ACTS[act];
    backdrop(scene, 0.62, region);
    scene.add.rectangle(x, 530, 1060, 770, 0x0b1624, 0.96).setStrokeStyle(2, 0xb49052);
    const color = victory ? '#ffda88' : '#ffa293';
    caption(scene, x, 226, victory ? 'Victory' : 'Defeat', 'bold 68px Georgia', color);
    caption(scene, x, 303, `Act ${act + 1}   ·   ${region.name}   ·   Room ${room}`, '25px Arial', '#bfd8dc');
    const portrait = scene.add.image(x, 431, HEROES[hero].texture);
    portrait.setScale(188 / Math.max(portrait.width, portrait.height));
    caption(scene, x, 555, heroLabel(hero, specialization), 'bold 34px Georgia', '#fff0d9');
    const opponent = ENEMIES[enemy]?.name;
    const ending = opponent ? `${victory ? 'Defeated' : 'Fell to'} ${opponent}` : 'Fell during an event';
    caption(scene, x, 603, ending, '25px Arial', color);

    scene.add.rectangle(x, 643, 912, 2, 0x43505b);
    const values = [['FIGHTS', fights], ['ROUNDS', rounds], ['DEALT', dealt], ['TAKEN', taken], ['GOLD', gold]];
    values.forEach(([label, number], i) => {
        const left = x + (i - 2) * 182;
        caption(scene, left, 682, label, 'bold 20px Arial', '#adcbcf');
        caption(scene, left, 726, String(number), 'bold 34px Georgia', '#fff0d9');
    });

    action(scene, x - 185, 805, 340, 'View report', () => document.getElementById('open-stats').click());
    action(scene, x + 185, 805, 340, 'Choose hero  ›', () => scene.scene.restart({}), true);
    caption(scene, x, 872, 'Use Copy report to share your battle results with your feedback.',
        '21px Arial', '#adcbcf');
}
