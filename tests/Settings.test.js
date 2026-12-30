import { CombatLogView } from '../src/view/CombatLogView.js';
import { SettingsManager } from '../src/core/SettingsManager.js';

describe('Stored preferences', () => {
    afterEach(() => vi.unstubAllGlobals());

    it.each(['null', '[]', 'false', '"text"', '42', '{'])('loads usable defaults for %s', raw => {
        vi.stubGlobal('localStorage', { getItem: () => raw, setItem: vi.fn() });
        const settings = new SettingsManager();
        expect(settings.get('volume', 0.5)).toBe(0.5);
        settings.set('volume', 0);
        expect(settings.get('volume')).toBe(0);
    });

    it('keeps the combat log usable with invalid preferences and denied writes', () => {
        const log = Object.assign(Object.create(CombatLogView.prototype), {
            scene: { scale: { width: 1920, height: 1080 } }, width: 350, minHeight: 30, container: { x: 0 }
        });
        vi.stubGlobal('localStorage', {
            getItem: () => JSON.stringify({ width: -10, fontSize: 20, expanded: 'false' }),
            setItem: () => { throw new Error('quota'); }
        });
        log.loadSettings();
        expect(log).toMatchObject({ width: 350, fontSize: 20, isExpanded: false });
        expect(() => log.saveSettings()).not.toThrow();
    });

    it('preserves valid toggles while ignoring bad volume and string booleans', () => {
        vi.stubGlobal('localStorage', {
            getItem: () => JSON.stringify({ volume: 12, autoEndTurn: 'false', muted: true, showCombatLog: false })
        });
        expect(new SettingsManager().settings).toEqual({ muted: true, showCombatLog: false });
    });
});
