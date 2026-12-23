/**
 * @file Game.js
 * @description Main Game Configuration and Entry Point.
 * @dependencies Phaser, BattleScene, BootScene
 */

import { BattleScene } from '../scenes/BattleScene.js';
import { BootScene } from '../scenes/BootScene.js';
import { MapScene } from '../scenes/MapScene.js';
import { RewardScene } from '../scenes/RewardScene.js';
import { ShopScene } from '../scenes/ShopScene.js';
import { EventScene } from '../scenes/EventScene.js';
import { VaultScene } from '../scenes/VaultScene.js';
import { GemsmithScene } from '../scenes/GemsmithScene.js';
import { TreasureScene } from '../scenes/TreasureScene.js';
import { logManager } from './LogManager.js';
import { initDebugTools } from './DebugTools.js';
import { DebugView } from '../view/DebugView.js';
import { installRunStats } from '../view/RunStatsView.js';

import { HeroSelectScene } from '../scenes/HeroSelectScene.js';
import { RestScene } from '../scenes/RestScene.js';

import { createVersionWatermark } from '../view/UIHelper.js';
export { APP_VERSION } from './Version.js';

const config = {
    type: Phaser.AUTO,
    width: 1920, // Full HD
    height: 1080,
    parent: 'game-container',
    backgroundColor: '#000000',
    scene: [
        BootScene, HeroSelectScene, MapScene, BattleScene, RewardScene, ShopScene,
        EventScene, TreasureScene, RestScene, VaultScene, GemsmithScene
    ],
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    render: {
        pixelArt: false,
        antialias: true,
        roundPixels: false // Improved scaling for HD assets
    }
};

let game = null;

export function startGame() {
    createVersionWatermark();
    logManager.init('log-content');
    logManager.log('<strong>Game Started</strong>', 'turn');
    initDebugTools();
    const game = new Phaser.Game(config); // Keep local const
    window.game = game; // Expose global
    window.debugView = new DebugView();
    installRunStats(game);
}
