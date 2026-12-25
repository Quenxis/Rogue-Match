export const HEROES = {
    'warrior': {
        name: 'Warrior',
        specialization: 'guardian',
        style: 'Keep half your Block each turn. Spend Block to hit back.',
        texture: 'hero_sprite', // Must match ASSETS.HERO key in BootScene
        maxHP: 80,
        gold: 10,
        scale: 0.95,    // Scale override (1.0 = default fit)
        skills: ['SHIELD_SLAM'], // Starting Skills
        startingRelics: ['enduring_guard'] // Starting Passives (Relics)
    },
    'huntress': {
        name: 'Huntress',
        style: 'Match 4 or more Bows to regain a move. Aim for piercing hits.',
        texture: 'huntress',
        maxHP: 70,
        gold: 10,
        scale: 0.8,
        skills: ['AIMED_SHOT'], // New Starting Skill
        startingRelics: ['quiver_of_plenty'] // Fits the theme
    },
    'plague_doctor': {
        name: 'Plague Doctor',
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
    style: 'Move your Bloodstone for HP. Chain Swords and Bows in Enrage. Each attack costs more blood.',
    skills: ['BLOOD_LEAP', 'ENRAGE'],
    startingRelics: ['blood_oath']
};

export const ALTERNATES = {
    warrior: BERSERKER,
    huntress: {
        ...HEROES.huntress,
        specialization: 'falconer',
        style: 'Hunt marked gems across turns. Catch three for a bonus attack.',
        skills: ['HUNT', 'TALON_STRIKE'],
        startingRelics: ['marked_prey']
    },
    plague_doctor: {
        ...HEROES.plague_doctor,
        specialization: 'alchemist',
        style: 'Match Potions to prepare a brew. Your next match chooses its effect.',
        skills: ['DISTILL', 'OVERCHARGE'],
        startingRelics: ['experimental_formula']
    }
};

export function heroLoadout(id, specialization) {
    if (specialization && ALTERNATES[id]?.specialization === specialization) return ALTERNATES[id];
    return HEROES[id] ?? HEROES.warrior;
}

export function heroLabel(id, specialization) {
    if (id === 'huntress' && specialization === 'falconer') return 'Huntress · Falconer';
    if (id === 'plague_doctor' && specialization === 'alchemist') return 'Plague Doctor · Alchemist';
    if (id !== 'warrior') return HEROES[id]?.name ?? '';
    return specialization === BERSERKER.specialization ? 'Warrior · Berserker' : 'Warrior · Guardian';
}
