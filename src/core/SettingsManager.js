/**
 * @file SettingsManager.js
 * @description Handles persistent user settings using localStorage.
 */

import { BOARD_STYLES } from '../data/boardStyles.js';

export class SettingsManager {
    constructor() {
        this.STORAGE_KEY = 'rogue_match_settings';
        this.settings = this.load();
    }

    /**
     * Load settings from localStorage.
     * @returns {object}
     */
    load() {
        try {
            const data = localStorage.getItem(this.STORAGE_KEY);
            const values = data ? JSON.parse(data) : {};
            if (!values || typeof values !== 'object' || Array.isArray(values)) return {};
            if (!Number.isFinite(values.volume) || values.volume < 0 || values.volume > 1) delete values.volume;
            if (typeof values.boardStyle !== 'string' || !Object.hasOwn(BOARD_STYLES, values.boardStyle)) {
                delete values.boardStyle;
            }
            for (const key of ['muted', 'autoEndTurn', 'showCombatLog', 'locationFrame']) {
                if (typeof values[key] !== 'boolean') delete values[key];
            }
            return values;
        } catch (e) {
            console.warn('SettingsManager: Failed to load settings from localStorage.', e);
            return {};
        }
    }

    /**
     * Save current settings to localStorage.
     */
    save() {
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.settings));
        } catch (e) {
            console.warn('SettingsManager: Failed to save settings to localStorage.', e);
        }
    }

    /**
     * Get a setting value.
     * @param {string} key 
     * @param {*} defaultValue 
     * @returns {*}
     */
    get(key, defaultValue) {
        return this.settings[key] !== undefined ? this.settings[key] : defaultValue;
    }

    /**
     * Set a setting value and save immediately.
     * @param {string} key 
     * @param {*} value 
     */
    set(key, value) {
        this.settings[key] = value;
        this.save();
    }
}

export const settingsManager = new SettingsManager();
