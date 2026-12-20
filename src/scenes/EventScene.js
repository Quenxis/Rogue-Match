import { runManager } from '../core/RunManager.js';
// Removed: import eventData from '../data/events.json'
import { RELICS } from '../data/relics.js';
import { TopBar } from '../view/TopBar.js';

export class EventScene extends Phaser.Scene {
    constructor() {
        super('EventScene');
    }

    init(data) {
        // Load from Cache
        const eventData = this.cache.json.get('events');

        // Find event by ID, or pick random if not specified
        if (data.eventId) {
            this.event = eventData.find(e => e.id === data.eventId);
        } else {
            this.event = eventData[Math.floor(Math.random() * eventData.length)];
        }
    }

    create() {
        // console.log(`[EventScene] Create. RunManager Gold: ${runManager.player.gold}`);
        const centerX = this.scale.width / 2;
        const centerY = this.scale.height / 2;

        // UI Setup
        this.add.rectangle(centerX, centerY, this.scale.width, this.scale.height, 0x111111); // Dark BG

        this.topBar = new TopBar(this);
        this.topBar.setTitle('EVENT');

        if (!this.event) {
            this.add.text(centerX, 300, 'Error: Event not found', { font: '32px Arial', fill: '#ff0000' }).setOrigin(0.5);
            this.time.delayedCall(2000, () => this.scene.start('MapScene'));
            return;
        }

        // Title
        this.add.text(centerX, this.scale.height * 0.15, this.event.title, {
            font: 'bold 42px serif',
            fill: '#ffd700',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);

        // Image Placeholder
        const imageY = this.scale.height * 0.35;
        this.add.rectangle(centerX, imageY, 400, 200, 0x333333).setStrokeStyle(2, 0x666666);
        this.add.text(centerX, imageY, '[ IMAGE ]', { font: '20px Arial', fill: '#888888' }).setOrigin(0.5);

        // Description
        this.add.text(centerX, this.scale.height * 0.55, this.event.description, {
            font: '24px Arial',
            fill: '#cccccc',
            wordWrap: { width: 800 },
            align: 'center'
        }).setOrigin(0.5);

        // Options container
        this.renderOptions(centerX, this.scale.height * 0.65);
    }

    renderOptions(x, startY) {
        this.optionButtons = [];
        this.event.options.forEach((opt, index) => {
            const btnY = startY + (index * 80);

            // Check Requirements
            let isEnabled = true;
            let reqText = '';

            if (opt.effects && opt.effects.gold < 0) {
                const cost = Math.abs(opt.effects.gold);
                if (runManager.player.gold < cost) {
                    isEnabled = false;
                    reqText = ` (Need ${cost} Gold)`;
                }
            }

            const btnText = opt.text + (isEnabled ? '' : reqText);
            const btn = this.createButton(x, btnY, btnText, isEnabled ? () => {
                this.selectOption(opt);
            } : null, isEnabled); // Pass isEnabled flag to createButton if needed, or handle null callback

            this.optionButtons.push(btn);
        });
    }

    createButton(x, y, text, callback, isEnabled = true) {
        const container = this.add.container(x, y);

        const fillColor = isEnabled ? 0x222222 : 0x550000; // Red tint if disabled, or just gray
        const alpha = isEnabled ? 1 : 0.5;

        const bg = this.add.rectangle(0, 0, 800, 60, fillColor).setStrokeStyle(1, 0xaaaaaa)
            .setAlpha(alpha);

        if (isEnabled) {
            bg.setInteractive({ useHandCursor: true })
                .on('pointerover', () => bg.setFillStyle(0x444444))
                .on('pointerout', () => bg.setFillStyle(0x222222))
                .on('pointerdown', callback);
        }

        const txt = this.add.text(0, 0, text, { font: '20px Arial', fill: '#ffffff' }).setOrigin(0.5).setAlpha(alpha);

        container.add([bg, txt]);
        return container;
    }

    selectOption(option) {
        // Disable buttons
        this.optionButtons.forEach(btn => btn.destroy());

        // Apply Effects
        const result = runManager.applyEffect(option.effects);

        // Update TopBar
        if (this.topBar && this.topBar.render) {
            this.topBar.render();
        }

        // Standard defeat check if event damage drops player to 0 HP
        if (runManager.player.currentHP <= 0) {
            const centerX = this.scale.width / 2;
            this.add.text(centerX, this.scale.height * 0.6, `${option.resultText}\n\nYou have fallen.`, {
                font: '24px Arial',
                fill: '#ff4444',
                wordWrap: { width: 800 },
                align: 'center'
            }).setOrigin(0.5);

            this.time.delayedCall(1500, () => {
                runManager.resetRun();
                this.scene.start('HeroSelectScene');
            });
            return;
        }

        let finalText = option.resultText;

        // Custom Logic for 'gamble_relic' from RunManager
        if (result.gambleWon) {
            const available = runManager.getAvailableRelicIds();

            if (available.length > 0) {
                const randomId = available[Math.floor(Math.random() * available.length)];
                const relic = RELICS[randomId];
                runManager.addRelic(randomId);
                finalText += `\n\nReward: ${relic.name}\n${relic.description}`;
            } else {
                finalText += `\n\n(All relics collected! +50 Gold)`;
                runManager.addGold(50);
            }
        }

        // Custom Logic for 'start_battle'
        if (option.effects.start_battle) {
            // Delay and start battle
            this.time.delayedCall(1000, () => {
                this.scene.start('BattleScene', { enemyId: option.effects.start_battle });
            });
            return;
        }

        const centerX = this.scale.width / 2;

        // Show Result
        this.add.text(centerX, this.scale.height * 0.6, finalText, {
            font: '24px Arial',
            fill: '#ffffff',
            wordWrap: { width: 800 },
            align: 'center'
        }).setOrigin(0.5);

        // Continue Button
        this.time.delayedCall(1000, () => {
            this.createButton(centerX, this.scale.height * 0.8, "Continue", () => { // Fixed Y position
                runManager.completeLevel();
                this.scene.start('MapScene');
            });
        });

        // Update TopBar
        if (this.topBar && this.topBar.render) {
            this.topBar.render();
        }
    }
}
