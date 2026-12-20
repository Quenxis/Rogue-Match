import { runManager } from '../core/RunManager.js';
import { rewardService, REWARD_TYPES } from '../logic/RewardService.js';
import { RELICS } from '../data/relics.js';
import { TopBar } from '../view/TopBar.js';
import { MasteryCard } from '../view/MasteryCard.js';

export class RewardScene extends Phaser.Scene {
    constructor() {
        super('RewardScene');
    }

    init(data = {}) {
        const rewards = data.rewards || {};
        this.baseGold = rewards.gold ?? 10;
        this.specialChoices = Array.isArray(rewards.choices) ? rewards.choices : [];
        this.tier = data.tier !== undefined ? data.tier : (runManager.currentTier ?? 0);
        this.stage = this.specialChoices.length > 0 ? 'RELIC' : 'MASTERY';
        this.hasChosen = false;
        this.goldAdded = false;
        this.rewardCards = [];
        this.subtitleText = null;
    }

    create() {
        const centerX = this.scale.width / 2;

        // Overlay Background (Opaque to hide potential visual artifacts)
        this.add.rectangle(centerX, this.scale.height / 2, this.scale.width, this.scale.height, 0x000000, 1.0);

        // UI: Top Bar
        this.topBar = new TopBar(this);

        // Title
        this.add.text(centerX, this.scale.height * 0.15, 'VICTORY!', {
            font: 'bold 48px Arial',
            fill: '#ffd700',
            stroke: '#000000',
            strokeThickness: 6
        }).setOrigin(0.5);

        // Base Gold
        const goldY = this.scale.height * 0.22;
        this.add.text(centerX, goldY, `Base Loot: 💰 +${this.baseGold}`, {
            font: '24px Arial', fill: '#ffff00'
        }).setOrigin(0.5);

        // Add base gold immediately
        if (!this.goldAdded) {
            runManager.addGold(this.baseGold);
            this.goldAdded = true;
        }

        // Subtitle (updated per stage)
        this.subtitleText = this.add.text(centerX, this.scale.height * 0.3, '', {
            font: 'bold 28px Arial', fill: '#ffffff'
        }).setOrigin(0.5);

        this.renderCurrentStage();
    }

    clearRewardCards() {
        if (this.rewardCards && this.rewardCards.length > 0) {
            this.rewardCards.forEach(card => {
                if (card && card.destroy) card.destroy();
            });
        }
        this.rewardCards = [];
    }

    renderCurrentStage() {
        this.clearRewardCards();
        this.hasChosen = false;

        const centerX = this.scale.width / 2;
        const startY = this.scale.height * 0.58;
        const gapX = 260;

        const choices = this.stage === 'RELIC'
            ? this.specialChoices
            : rewardService.generateRewards(this.tier);

        if (this.subtitleText) {
            this.subtitleText.setText(this.stage === 'RELIC' ? 'CHOOSE A RELIC' : 'CHOOSE A MASTERY');
        }

        const startX = centerX - ((choices.length - 1) * gapX) / 2;
        choices.forEach((choice, index) => {
            this.createRewardCard(startX + (index * gapX), startY, choice);
        });
    }

    createRewardCard(x, y, choice) {
        let cardData = { ...choice };

        if (choice.type === 'RELIC') {
            const relic = RELICS[choice.id];
            cardData = {
                type: 'SHIELD',
                name: relic ? relic.name : choice.id,
                rarity: 'RELIC',
                description: relic ? relic.description : ''
            };
        } else if (choice.type === REWARD_TYPES.GOLD) {
            cardData.type = 'COIN';
            if (!cardData.name) cardData.name = `+${choice.value} Gold`;
            if (!cardData.description) cardData.description = `Gain ${choice.value} Gold.`;
        } else if (choice.type === REWARD_TYPES.HEAL) {
            cardData.type = 'POTION';
        } else if (choice.type === REWARD_TYPES.MAX_HP) {
            cardData.type = 'POTION';
        } else if (choice.type === REWARD_TYPES.TRAIT && choice.gemType) {
            cardData.type = choice.gemType;
        }

        const card = new MasteryCard(this, x, y, cardData, 240, 360);
        this.add.existing(card);
        this.rewardCards.push(card);

        card.bg.on('pointerover', () => {
            this.tweens.add({ targets: card, scale: 1.05, duration: 100 });
        })
            .on('pointerout', () => {
                this.tweens.add({ targets: card, scale: 1.0, duration: 100 });
            })
            .on('pointerdown', () => {
                this.handleChoice(choice);
            });
    }

    handleChoice(choice) {
        if (this.hasChosen) return;
        this.hasChosen = true;

        if (this.stage === 'RELIC') {
            if (choice.type === 'RELIC' && choice.id) {
                runManager.addRelic(choice.id);
                console.log(`[Reward] Gained Relic: ${choice.id}`);
            } else if (choice.type === REWARD_TYPES.GOLD && choice.value) {
                runManager.addGold(choice.value);
                console.log(`[Reward] Gained Bonus Gold: ${choice.value}`);
            }

            if (this.topBar && this.topBar.render) {
                this.topBar.render();
            }

            this.stage = 'MASTERY';
            this.renderCurrentStage();
            return;
        }

        if (choice.type === REWARD_TYPES.TRAIT) {
            runManager.unlockMastery(choice.id);
            console.log(`[Reward] Gained Trait: ${choice.title}`);
        } else if (choice.type === REWARD_TYPES.GOLD) {
            runManager.addGold(choice.value);
        } else if (choice.type === REWARD_TYPES.HEAL) {
            runManager.player.currentHP = Math.min(runManager.player.maxHP, runManager.player.currentHP + choice.value);
            if (this.topBar && this.topBar.render) this.topBar.render();
        } else if (choice.type === REWARD_TYPES.MAX_HP) {
            runManager.player.maxHP += choice.value;
            runManager.player.currentHP = Math.min(runManager.player.maxHP, runManager.player.currentHP + choice.value);
            if (this.topBar && this.topBar.render) this.topBar.render();
        }

        // Proceed
        runManager.completeLevel();
        this.scene.start('MapScene');
    }
}
