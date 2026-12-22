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
    style: 'Reckoning hits harder the lower your HP. Healing reduces its power.',
    skills: ['RECKONING'],
    startingRelics: ['blood_oath']
};

export function heroLoadout(id, specialization) {
    if (id === 'warrior' && specialization === BERSERKER.specialization) return BERSERKER;
    return HEROES[id] ?? HEROES.warrior;
}

export function heroLabel(id, specialization) {
    if (id !== 'warrior') return HEROES[id]?.name ?? '';
    return specialization === BERSERKER.specialization ? 'Warrior · Berserker' : 'Warrior · Guardian';
}
