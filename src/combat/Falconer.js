import { PREY, SKILLS, GEM_TYPES } from '../core/Constants.js';

function isGem(tile) {
    return tile && !tile.isTrash && tile.type !== 'TRASH' && tile.type !== GEM_TYPES.EMPTY;
}

export function canTarget(prey, skill, tile) {
    if (!prey || !isGem(tile) || tile.isLocked) return false;
    const marked = prey.ids.has(tile.id);
    return skill === SKILLS.HUNT ? !marked : skill === SKILLS.TALON_STRIKE && marked;
}

// Carry marks by gem ID, including extra Hunt targets. Only replace missing gems or start a completed hunt anew.
export function markPrey(grid, intent, opportunity, previous) {
    const gems = grid.grid.flat().filter(isGem);
    const kept = gems.filter(tile => previous?.ids.has(tile.id));
    const caught = previous && previous.caught < PREY.count ? previous.caught : 0;
    const prey = { ids: new Set(kept.map(tile => tile.id)), caught };
    const needed = PREY.count - caught;
    if (prey.ids.size >= needed) return prey;

    const reachable = new Set(grid.getMatchableIds());
    const reserved = new Set([intent?.seedId, opportunity?.id, opportunity?.sun, opportunity?.moon]);
    const pool = gems.filter(tile => canTarget(prey, SKILLS.HUNT, tile));
    const types = new Set(kept.map(tile => tile.type));
    // Prefer one immediate match, then gems that need setup. Fall back to the other pool if necessary.
    let wantReachable = !kept.some(tile => reachable.has(tile.id));
    const score = tile => (reachable.has(tile.id) === wantReachable ? 4 : 0)
        + (reserved.has(tile.id) ? 0 : 2) + (types.has(tile.type) ? 0 : 1);
    while (prey.ids.size < needed && pool.length) {
        const best = Math.max(...pool.map(score));
        const options = pool.filter(t => score(t) === best);
        const tile = options[Math.floor(Math.random() * options.length)];
        prey.ids.add(tile.id);
        wantReachable = false;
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
    const progress = bonus ? `Bonus hit · ${PREY.bonus} DMG` : `${prey.caught} caught this hunt`;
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
