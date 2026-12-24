import { PREY, SKILLS, GEM_TYPES } from '../core/Constants.js';

export function canTarget(prey, skill, tile) {
    if (!prey || !tile || tile.isLocked || tile.isTrash || tile.type === 'TRASH' || tile.type === GEM_TYPES.EMPTY) {
        return false;
    }
    const marked = prey.ids.has(tile.id);
    return skill === SKILLS.HUNT ? !marked : skill === SKILLS.TALON_STRIKE && marked;
}

// Favor distinct matchable colors and leave other objectives readable when possible.
export function markPrey(grid, intent, opportunity) {
    const prey = { ids: new Set(), caught: 0 };
    const reachable = new Set(grid.getMatchableIds());
    const reserved = new Set([intent?.seedId, opportunity?.id, opportunity?.sun, opportunity?.moon]);
    const pool = grid.grid.flat().filter(tile => canTarget(prey, SKILLS.HUNT, tile));
    const types = new Set();
    const score = tile => (reachable.has(tile.id) ? 4 : 0) + (reserved.has(tile.id) ? 0 : 2)
        + (types.has(tile.type) ? 0 : 1);
    while (prey.ids.size < PREY.count && pool.length) {
        const best = Math.max(...pool.map(score));
        const options = pool.filter(t => score(t) === best);
        const tile = options[Math.floor(Math.random() * options.length)];
        prey.ids.add(tile.id);
        types.add(tile.type);
        pool.splice(pool.indexOf(tile), 1);
    }
    return prey;
}

// One piercing attack per wave, followed by a separate blockable hit for the third catch.
export function catchPrey(combat, { matches, special, removed }) {
    const { prey, player, enemy } = combat;
    if (!prey || player.isDead) return;
    const direct = (removed ? [removed] : matches).filter(tile => prey.ids.delete(tile.id)).length;
    const blasted = special?.blasts.filter(tile => prey.ids.delete(tile.id)).length ?? 0;
    const count = direct + blasted;
    if (!count) return;
    const bonus = prey.caught < PREY.count && prey.caught + count >= PREY.count;
    prey.caught += count;
    const damage = direct * PREY.direct + blasted * PREY.blast;
    const progress = bonus ? `Bonus hit · ${PREY.bonus} DMG` : `${prey.caught} caught this turn`;
    combat.preyNote = `Prey · ${damage} piercing · ${progress}`;
    combat.logger.log(combat.preyNote, 'skill');
    combat.notifyRelic('marked_prey');
    if (!enemy.isDead) {
        enemy.takeDamage(damage, player, { isPiercing: true, type: bonus ? 'PREY_CONTACT' : 'NORMAL' });
    }
    if (bonus && !enemy.isDead && !player.isDead) {
        enemy.takeDamage(PREY.bonus, player, { type: 'PREY_BONUS' });
    }
}
