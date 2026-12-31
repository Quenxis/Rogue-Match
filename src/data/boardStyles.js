export const BOARD_STYLES = {
    steel: { name: 'Forged Steel', tone: '#292625', opacity: 1, blur: 0, contrast: 0.72 },
    slate: { name: 'Matte Slate', tone: '#122331', opacity: 0.94, blur: 6, contrast: 0.44 },
    glass: { name: 'Smoked Glass', tone: '#061622', opacity: 0.66, blur: 9, contrast: 0.67 },
    velvet: { name: 'Midnight Velvet', tone: '#211927', opacity: 0.97, blur: 4, contrast: 0.55 }
};

export const DEFAULT_BOARD_STYLE = 'steel';
export const LOCATION_FRAMES = { bg_gaol: 'gaol', bg_grove: 'grove' };

export function boardFrame(background, enabled) {
    return enabled && Object.hasOwn(LOCATION_FRAMES, background) ? LOCATION_FRAMES[background] : 'plain';
}
