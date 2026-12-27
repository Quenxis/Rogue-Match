// Layered, hand-drawn glyphs in a 64-pixel square.
const glyphs = {
    STRENGTH: [
        ['#ca622a', 'M7 25L32 4L57 25L53 38L32 22L11 38ZM11 45L32 29L53 45L50 57L32 45L14 57Z'],
        ['#ffc463', 'M7 25L32 4L57 25L32 15ZM11 45L32 29L53 45L32 38Z'],
        ['#fff0b6', 'M13 21L32 4L29 12ZM16 42L32 29L29 36Z']
    ],
    SHUFFLE: [
        ['#db9862', 'M4 13H14Q24 13 32 28L26 37Q19 22 13 22H4ZM32 40L38 31Q43 42 48 42V35'
            + 'L61 47L48 59V52Q38 52 32 40'],
        ['#fbe9bf', 'M4 42H13Q20 42 28 27Q35 12 48 12V5L61 17L48 29V22Q41 22 34 36Q26 52 13 52H4Z']
    ],
    ACID_POOL: [
        ['#78ce26', 'M5 48Q9 39 22 40L42 40Q61 42 59 51Q54 59 30 58Q5 58 5 48'],
        ['#cdff59', 'M31 4Q6 35 24 42Q37 49 45 34Q47 27 31 4M51 18Q41 33 53 31Q59 30 51 18'],
        ['#ffffdb', 'M29 19Q18 32 27 35Z']
    ],
    PICKPOCKET: [
        ['#e49032', 'M18 7L31 12L45 6L39 21Q65 44 49 55Q30 63 13 54Q2 42 25 21Z'],
        ['#ffda69', 'M17 37Q27 24 43 33Q52 47 36 54Q17 55 17 37'],
        ['#985020', 'M18 18H44L46 24H18ZM31 33L38 42L31 50L24 42Z'],
        ['#fff8ce', 'M15 30L23 26L14 40Z']
    ],
    REASSEMBLE: [
        ['#ffefcb', 'M7 17Q2 8 13 9Q22 0 23 14L32 23L24 31L15 22Q4 26 7 17'
            + 'M34 41L41 33L50 42Q63 38 57 50Q56 61 47 56Q38 61 41 48Z'],
        ['#7df4e6', 'M55 8L51 25L45 20L36 29L32 24L41 15L36 10ZM8 54L11 37L17 42L26 33L31 38L22 47L27 52Z']
    ],
    BERSERK: [
        ['#fa5644', 'M6 9L25 21L31 7L40 21L58 9L52 37L40 56L33 48L24 57L11 36Z'],
        ['#51162a', 'M12 22L29 32L18 34ZM52 22L35 32L46 34ZM21 45L32 36L43 45L32 42Z'],
        ['#ffe697', 'M22 51L14 36L24 40ZM42 51L50 36L40 40Z']
    ],
    INFERNO: [
        ['#ff572a', 'M32 59Q2 55 9 22L19 32Q28 21 24 4Q44 13 43 31L52 17Q66 51 32 59'],
        ['#ffbe36', 'M31 57Q15 52 19 36L26 40L33 19Q51 46 31 57'],
        ['#fffac4', 'M32 55Q24 52 32 38Q40 52 32 55']
    ],
    RESONANCE: [
        ['#a884ff', 'M31 4L45 25L32 59L18 25ZM5 16L15 24L20 48L6 35ZM58 16L49 24L44 48L58 35Z'],
        ['#ecdeff', 'M31 10L32 27L23 24ZM33 29L42 26L32 50Z']
    ],
    MANA_DEVOUR: [
        ['#d481ff', 'M5 15L30 26L15 25L22 38L10 34ZM59 15L34 26L49 25L42 38L54 34ZM10 40L32 50L54 40L32 61Z'],
        ['#8eeaff', 'M32 4L43 16L32 40L21 16Z'],
        ['#f8f6ff', 'M31 10L31 23L25 16Z']
    ],
    SOUL_ROOTS: [
        ['#ed98ff', 'M23 4L31 16L42 6L37 22L54 15L46 27L58 35L41 32L35 39L46 43L53 58L40 48L30 47L16 60L21 44L28 34L14 38L6 50L8 32L22 25Z'],
        ['#fff0c1', 'M32 17L39 26L31 36L24 26Z']
    ],
    THORNFALL: [
        ['#ff829c', 'M6 10L20 21L19 32L26 30L23 50L7 29L15 30ZM25 5L39 13L34 24L42 19L32 59L23 25L30 29ZM48 15L60 9L54 32L59 29L42 51L42 28L47 33Z'],
        ['#ffe3bd', 'M28 11L35 16L32 26ZM11 17L17 24L17 28ZM51 19L56 15L51 28Z']
    ],
    CURSED_SEED: [
        ['#a459eb', 'M32 57Q8 51 6 22L17 30L15 15Q29 28 32 57M32 57Q56 51 58 22L47 30L49 15Q35 28 32 57'],
        ['#ff89ff', 'M32 5Q56 35 32 49Q8 35 32 5'],
        ['#fff0fe', 'M32 13L36 31L29 37L26 30Z']
    ],
    WEB_BITE: [
        ['#ddccff', 'M30 4H34V60H30ZM4 30H60V34H4ZM10 13L13 10L54 51L51 54ZM10 51L51 10L54 13L13 54Z'],
        ['#c194ff', 'M32 5L51 13L59 32L51 51L32 59L13 51L5 32L13 13ZM32 9L16 16L9 32L16 48L32 55L48 48L55 32L48 16Z'],
        ['#421964', 'M32 14L50 32L32 50L14 32Z'],
        ['#fd8ccd', 'M32 20Q51 40 32 45Q13 40 32 20']
    ],
    BLOOD_HUNT: [
        ['#ff5556', 'M7 43Q14 19 34 9L28 21ZM16 55Q22 25 48 9L42 25ZM30 58Q38 32 57 21L50 36Z'],
        ['#ffdb98', 'M7 43L25 20L34 9ZM16 55L37 22L48 9ZM30 58L48 31L57 21Z']
    ],
    SAP_RISE: [
        ['#68c87f', 'M12 49Q4 19 30 17Q48 15 54 6Q60 57 22 50L39 26Z'],
        ['#d3ff94', 'M9 55L44 20L22 48L17 58ZM28 27L19 20L32 22ZM32 41L45 35L41 40Z']
    ],
    HEART_PULSE: [
        ['#e66bff', 'M32 57L5 29L8 15L22 9L32 18L42 9L56 15L59 29Z'],
        ['#922bd4', 'M5 29L22 27L32 57L42 27L59 29L32 57Z'],
        ['#ffdefa', 'M9 25L12 17L21 13L26 18L17 19ZM24 28L32 20L40 28L32 43Z']
    ]
};

// Preserve the contrast between layers when the special effect is inactive.
function grayscale(color) {
    const [r, g, b] = color.slice(1).match(/../g).map(channel => parseInt(channel, 16));
    const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    return `rgb(${gray}, ${gray}, ${gray})`;
}

export function techniqueTexture(scene, key, countered = false) {
    const name = 'technique_' + key + (countered ? '_gray' : '');
    if (scene.textures.exists(name)) return name;
    const texture = scene.textures.createCanvas(name, 128, 128);
    const ctx = texture.getContext();
    ctx.scale(2, 2);
    // Ink the silhouette first so the inner highlights stay clear on bright backgrounds.
    const layers = glyphs[key].map(([color, path]) => [color, new Path2D(path)]);
    ctx.strokeStyle = '#100d19';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    for (const [, path] of layers) ctx.stroke(path);
    for (const [color, path] of layers) {
        ctx.fillStyle = countered ? grayscale(color) : color;
        ctx.fill(path, 'evenodd');
    }
    texture.refresh();
    return name;
}
