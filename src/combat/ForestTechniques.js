import { GAME_SETTINGS, GEM_TYPES } from '../core/Constants.js';

// Both the HUD and execution use the same result. Attack values precede Strength and Weakness.
export function previewTechnique(enemy, grid, moves) {
    const intent = enemy.currentIntent;
    switch (intent?.technique) {
        case 'SOUL_ROOTS': {
            const targets = intent.roots.filter(type => !intent.matchedTypes.has(type));
            const bonus = targets.length * intent.perRoot;
            const expose = targets.length === 0;
            return {
                name: 'Soul Roots', value: intent.value, targets, countered: expose,
                charge: { bonus, expose },
                description: `Match each shown gem type this turn. Each remaining root adds ${intent.perRoot} DMG`
                    + ' to Heart Pulse. Cut all to expose the heart after the pulse.',
                hint: expose ? 'All roots cut · heart will open' : `Next pulse · +${bonus} DMG`
            };
        }
        case 'THORNFALL': {
            const extra = Math.round((GAME_SETTINGS.VULNERABLE_MULTIPLIER - 1) * 100);
            return {
                name: 'Thornfall', value: intent.value, countered: !!intent.broken,
                heartOpen: enemy.heartOpen,
                locks: intent.broken ? 0 : intent.locks,
                description: (enemy.heartOpen ? `Heart open! Deal +${extra}% damage this turn. ` : '')
                    + `After attacking, locks ${intent.locks} gems. Swap to match ${intent.matchSize}+`
                    + ' to prevent locks. Cascades do not count.',
                hint: intent.broken ? 'Thorns cleared · attack remains' : `${intent.locks} locks incoming`
            };
        }
        case 'CURSED_SEED': {
            const broken = !!intent.broken;
            const recoil = enemy.damageAfterVulnerability(intent.recoil);
            const missing = !broken && !grid?.grid?.some(row =>
                row.some(tile => tile.id === intent.seedId && tile.type !== GEM_TYPES.EMPTY));
            const intact = !broken && !missing;
            return {
                name: 'Cursed Seed',
                description: `An intact seed grants ${intent.value} Block and ${intent.thorns} Thorns. `
                    + 'Even blocked hits trigger Thorns. Lose 1 Thorn each turn.',
                seedId: intact ? intent.seedId : null,
                value: intact ? intent.value : 0,
                thorns: intact ? intent.thorns : 0,
                recoil: broken ? recoil : 0,
                countered: !intact,
                hint: broken ? `Shattered! Guardian takes ${recoil} DMG`
                    : missing ? 'Seed lost · no Block or Thorns' : `Match the marked gem to deal ${recoil} DMG`
            };
        }
        case 'WEB_BITE': {
            const locked = grid?.grid?.flat().filter(tile => tile.isLocked).length ?? 0;
            const bonus = Math.min(locked, intent.maxLocks) * intent.perLock;
            return {
                name: 'Web Bite', value: intent.value + bonus, countered: !locked,
                description: `Match locked gems to weaken the bite. Each lock adds ${intent.perLock} DMG`
                    + ` (up to ${intent.maxLocks} locks).`,
                hint: locked ? `${locked} locked · +${bonus} DMG`
                    : 'No locks · bite weakened'
            };
        }
        case 'BLOOD_HUNT':
            return {
                name: 'Blood Hunt', value: intent.value + (moves > 0 ? 0 : intent.bonus),
                description: `If you end the turn with no moves left, the wolf deals ${intent.bonus} extra damage.`,
                countered: moves > 0,
                hint: moves > 0 ? `Keep 1 move to avoid +${intent.bonus} DMG` : `No moves left · +${intent.bonus} DMG`
            };
        case 'SAP_RISE':
            return {
                name: 'Sap Rise', value: intent.value, heal: intent.broken ? 0 : intent.heal,
                description: `Gains ${intent.value} Block and heals up to ${intent.heal} HP.`
                    + ' Matching Potions this turn cancels the heal.',
                countered: !!intent.broken,
                hint: intent.broken ? 'Healing stopped · still gains Block'
                    : `Match Potions to stop ${intent.heal} healing`
            };
        case 'HEART_PULSE': {
            const count = intent.matchedTypes.size;
            const targets = intent.requiredTypes.filter(type => !intent.matchedTypes.has(type));
            const broken = count >= intent.types && !targets.length;
            const progress = `${Math.min(count, intent.types - targets.length)}/${intent.types}`;
            const missing = targets.length ? ' · Need ' + targets.join(' + ') : '';
            return {
                name: 'Heart Pulse', value: intent.value + intent.rootBonus + (broken ? 0 : intent.bonus),
                description: `Match ${intent.types} different types including the shown gems to cut ${intent.bonus} DMG.`
                    + (intent.exposeHeart ? ' After the hit, the heart is Vulnerable for one turn.'
                        : ` Remaining roots add ${intent.rootBonus} damage.`),
                targets, progress,
                countered: broken,
                hint: broken ? `Pulse weakened · −${intent.bonus} DMG`
                    : `Pulse ${progress}${missing}`
            };
        }
        default:
            return null;
    }
}
