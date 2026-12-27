import { RELICS } from '../data/relics.js';

// Original item silhouettes, in 64 × 64 coordinates. The second layer picks out the lit edge.
const metal = 'M32 3L60 13L55 41L32 62L10 42L4 13Z';
const vest = 'M5 11L20 4Q32 20 44 4L59 11L52 28L46 24L52 52L32 61L12 52L18 24L12 28Z';
const glass = 'M21 5H43V13H39V23Q64 43 48 57L17 58Q2 43 25 23V13H21Z';
const icons = {
    twisted_compass: ['#c58945', 'M32 5A27 27 0 1 1 31 5ZM32 13A19 19 0 1 0 33 13Z',
        'M47 9L37 37L15 54L26 27Z', '#ef8074'],
    blast_buckler: ['#657994', 'M32 5A27 27 0 1 1 31 5Z',
        'M32 8L37 25L54 19L42 34L56 46L36 42L28 56L24 40L9 39L22 29L15 15L29 24Z'],
    merchants_blade: ['#afccd9', 'M12 47L22 37L23 24L55 4L47 28L27 43L19 55Z',
        'M8 32L34 53L27 59L3 37ZM56 5L39 26L45 25Z'],
    spellstring: ['#b778cd', 'M7 8Q55 5 56 56L22 47L12 27ZM15 15L27 40L50 50Q39 19 15 15Z',
        'M14 48L42 21L36 18L56 9L48 29L45 24L20 53L7 58Z'],
    gamblers_die: ['#dfbe93', 'M4 20L30 4L58 17L56 48L33 61L6 46Z',
        'M4 20L32 30L58 17L35 35L33 59L29 35ZM25 16L32 12L39 16L32 20ZM12 30H19V37H12ZM20 41H26V48H20ZM43 34H50V41H43Z',
        '#512c31'],
    vampire_ring: ['#e7b463', 'M31 13A24 24 0 1 1 30 13ZM31 22A15 15 0 1 0 32 22Z',
        'M17 11L26 3H40L48 11L32 29Z', '#f34e63'],
    golden_idol: ['#ce893f', 'M9 10L32 4L55 10L48 45L39 50L50 58H14L24 50L16 43Z',
        'M13 14L30 19L28 30L17 27ZM50 14L34 19L35 30L47 27ZM22 42L32 34L42 42Z'],
    spiked_shield: ['#6487a6', metal, 'M12 26L1 3L22 19ZM41 19L63 3L53 27ZM17 36L31 12L46 36L31 52Z'],
    phantom_gloves: ['#9a82bc', 'M14 55L4 29L11 24L20 34L14 12L21 8L29 25L27 5L35 3L38 25L44 8L51 11L48 30L56 22L61 28L46 57Z',
        'M13 54L48 51L46 60L17 62ZM24 40L34 28L43 38L34 47Z', '#b8f4e3'],
    crimson_hourglass: ['#c35058', 'M11 8H53L49 22L37 32L51 45L54 58H10L14 44L27 32L14 21Z',
        'M6 4H58V12H6ZM6 53H58V61H6ZM20 17H44L32 28ZM20 49L32 40L44 49Z'],
    greed_pact: ['#d3a772', 'M6 11L43 4L58 15L51 20L54 55L17 60L9 48L14 44Z',
        'M18 19L41 15L42 20L19 24ZM25 35L44 30L53 38L44 55L34 47Z', '#ae373c'],
    marked_prey: ['#966446', 'M3 9L32 19L61 9L51 32L38 38L45 54L32 62L18 54L26 38L11 30Z',
        'M17 9L33 15L47 8L41 27L32 38L23 25Z'],
    experimental_formula: ['#78b6bb', glass, 'M12 43L32 32L51 43L46 54H18Z', '#f3bb57'],
    corrupted_flask: ['#688695', glass, 'M14 40L28 42L44 32L52 46L45 54H18Z', '#b6e451'],
    blood_oath: ['#de3b50', 'M32 1Q36 14 51 35A21 21 0 1 1 13 35Z', 'M28 20Q11 39 22 47Z', '#ffbeb0'],
    always_prepared: ['#849ab0', metal, 'M7 48L21 39L33 23L58 6L46 30L28 42L14 58ZM10 27L36 54L30 57L5 33Z'],
    enduring_guard: ['#497caa', metal, 'M31 8L51 17L31 54L13 17Z'],
    tortoise_shell: ['#578566', 'M3 31L17 10L42 6L60 28L52 54L22 59L4 47Z',
        'M19 24L34 15L46 24L42 40L25 44ZM6 38L14 30L18 48ZM48 41L55 33L52 47Z', '#bfd37c'],
    travelers_backpack: ['#ae6944', 'M10 15L23 11L25 4H42L44 11L55 15L60 53L40 60H20L5 51Z',
        'M11 19H54L49 30H16ZM25 26H38V39H25ZM15 45H49V52H15Z'],
    phoenix_feather: ['#e35e36', 'M5 61L15 37L12 23L24 29L33 10L60 3L51 30L40 32L42 40L22 48Z',
        'M7 59L35 25L55 9L42 28Z'],
    healing_herb: ['#63944a', 'M13 59L24 40L7 36L3 15L22 24L28 33L37 11L59 4L51 27L35 32L22 61Z',
        'M20 53L33 39L57 34L46 53ZM27 35L30 18L17 5L15 19Z', '#b4e17d'],
    cracked_shield: ['#97a3af', metal, 'M30 4L22 32L36 29L26 54L45 20L30 24L41 7Z', '#30202e'],
    heavy_plating: ['#7f8e98', vest, 'M10 14L28 21L29 32L12 25ZM54 14L37 21L35 32L52 24ZM18 40L32 46L46 40L48 49L32 56L16 49Z',
        '#d7e3dd'],
    mirror_armor: ['#6c9fb8', vest, 'M32 12L46 28L32 51L18 29ZM14 13L20 18L8 21Z', '#c4f9ff'],
    mana_battery: ['#6359ad', 'M15 12H25V5H40V12H50V57H15Z',
        'M17 14H48V21H17ZM35 23L22 40H30L26 52L44 32H35Z', '#e7b3ff'],
    arcane_overflow: ['#9e6ed3', 'M32 1L12 35H29L21 62L57 21H40L47 1Z',
        'M36 8L20 30H36L28 49L48 25H32Z', '#ffe4f9'],
    golden_armor: ['#bf7636', vest, 'M9 11L16 8L31 20L47 8L56 12L33 41ZM18 39L32 48L45 39L47 48L32 56L17 49Z'],
    serrated_fang: ['#c5ad8f', 'M8 5L56 8L48 29L39 27L42 37L30 35L31 47L7 61L21 27Z',
        'M16 11L43 13L14 53L26 27Z', '#fff1ce'],
    regeneration_stone: ['#3d9b8a', 'M9 16L27 4L51 10L61 33L45 56L18 59L4 36Z',
        'M27 15H37V28H49V37H37V49H27V37H15V28H27Z', '#bef5a0']
};

export function relicArt(scene, id, x, y, size) {
    if (id === 'quiver_of_plenty') {
        return scene.add.image(x, y, 'huntress_hud', 'quiver').setDisplaySize(size, size).setAngle(19);
    }
    if (!icons[id]) {
        return scene.add.text(x, y, RELICS[id].icon, { fontSize: size + 'px' }).setOrigin(0.5);
    }
    const key = 'relic_' + id;
    if (!scene.textures.exists(key)) {
        const [base, outline, detail, highlight = '#ffdb8d'] = icons[id];
        const texture = scene.textures.createCanvas(key, 128, 128);
        const ctx = texture.getContext();
        ctx.scale(2, 2);
        ctx.strokeStyle = '#100f1c';
        ctx.lineWidth = 3.4;
        ctx.lineJoin = 'round';
        for (const [path, color] of [[outline, base], [detail, highlight]]) {
            const shape = new Path2D(path);
            ctx.stroke(shape);
            ctx.fillStyle = color;
            ctx.fill(shape, 'evenodd');
        }
        texture.refresh();
    }
    return scene.add.image(x, y, key).setDisplaySize(size, size);
}
