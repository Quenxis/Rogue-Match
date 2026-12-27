export const HEROES = {
    'warrior': {
        name: 'Warrior',
        specialization: 'knight',
        styleName: 'Knight',
        style: 'Swap your reserve into a match. Keep the gem you replace or reforge it into a weapon or shield.',
        texture: 'hero_sprite', // Must match ASSETS.HERO key in BootScene
        maxHP: 80,
        gold: 10,
        scale: 0.95,    // Scale override (1.0 = default fit)
        skills: ['REFORGE'],
        startingRelics: ['always_prepared']
    },
    'huntress': {
        name: 'Huntress',
        styleName: 'Huntress',
        style: 'Line up distant swaps or plan two at once. Make two matches or a 5+ for a Perfect Shot.',
        texture: 'huntress',
        maxHP: 70,
        gold: 10,
        scale: 0.8,
        skills: ['LONGSHOT', 'DOUBLE_DRAW'],
        startingRelics: ['quiver_of_plenty']
    },
    'plague_doctor': {
        name: 'Plague Doctor',
        styleName: 'Plaguebringer',
        style: 'Potions apply Toxin instead of healing. Extract it to recover HP.',
        maxHP: 65,
        gold: 10,
        skills: ['EXTRACTION', 'OUTBREAK'],
        startingRelics: ['corrupted_flask'],
        texture: 'hero_doctor', // Placeholder if not strictly defined, will fallback or use existing
        scale: 0.75
    }
};

export const BERSERKER = {
    ...HEROES.warrior,
    specialization: 'berserker',
    styleName: 'Berserker',
    style: 'Move your Bloodstone for HP. Chain Swords and Bows in Enrage. Each attack costs more blood.',
    skills: ['BLOOD_LEAP', 'ENRAGE'],
    startingRelics: ['blood_oath']
};

export const ALTERNATES = {
    warrior: BERSERKER,
    huntress: {
        ...HEROES.huntress,
        specialization: 'falconer',
        styleName: 'Falconer',
        style: 'Hunt marked gems across turns. Catch three for a bonus attack.',
        skills: ['HUNT', 'TALON_STRIKE'],
        startingRelics: ['marked_prey']
    },
    plague_doctor: {
        ...HEROES.plague_doctor,
        specialization: 'alchemist',
        styleName: 'Alchemist',
        style: 'Match Potions to prepare a brew. Your next match chooses its effect.',
        skills: ['DISTILL', 'OVERCHARGE'],
        startingRelics: ['experimental_formula']
    }
};

// Existing Guardian checkpoints keep their build. Only Knight and Berserker start new runs in the UI.
const legacyGuardian = {
    ...HEROES.warrior,
    specialization: 'guardian',
    styleName: 'Guardian',
    style: 'Keep half your Block each turn. Spend Block to hit back.',
    skills: ['SHIELD_SLAM'],
    startingRelics: ['enduring_guard']
};

export function heroLoadout(id, specialization) {
    if (id === 'warrior' && specialization === 'guardian') return legacyGuardian;
    if (specialization && ALTERNATES[id]?.specialization === specialization) return ALTERNATES[id];
    return HEROES[id] ?? HEROES.warrior;
}

export function heroLabel(id, specialization) {
    if (id === 'huntress' && specialization === 'falconer') return 'Huntress · Falconer';
    if (id === 'plague_doctor' && specialization === 'alchemist') return 'Plague Doctor · Alchemist';
    if (id !== 'warrior') return HEROES[id]?.name ?? '';
    if (specialization === BERSERKER.specialization) return 'Warrior · Berserker';
    return specialization === 'knight' ? 'Warrior · Knight' : 'Warrior · Guardian';
}
