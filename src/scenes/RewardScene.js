import { primaryAction } from '../view/PointerInput.js';
import { backdrop, action } from '../view/RouteUI.js';
import { runManager } from '../core/RunManager.js';
import { rewardService, REWARD_TYPES } from '../logic/RewardService.js';
import { RELICS } from '../data/relics.js';
import { TopBar } from '../view/TopBar.js';
import { MasteryCard } from '../view/MasteryCard.js';
import { getRewardNote } from '../logic/BuildGuide.js';
import { offerGems } from '../logic/GemBag.js';
import { gemBagView } from '../view/GemBagView.js';
import { enchantView } from '../view/EnchantView.js';

const STAGE_CLICK_GUARD_MS = 400;

export class RewardScene extends Phaser.Scene {
    constructor() {
        super('RewardScene');
    }

    init(data = {}) {
        const rewards = data.rewards || {};
        this.treasure = !!data.treasure;
        this.debugBag = !!data.debugBag;
        this.bagReward = this.debugBag || !!rewards.gemBag;
        this.debugEnchant = !!data.debugEnchant;
        this.forgeCount = data.forgeCount ?? 0;
        this.enchantCount = this.debugEnchant ? 2 : this.forgeCount || rewards.enchant;
        this.baseGold = rewards.gold ?? 10;
        this.specialChoices = Array.isArray(rewards.choices) ? rewards.choices : [];
        for (const choice of this.specialChoices) {
            if (choice.type === 'RELIC') runManager.recordRelic(choice.id, 'offers');
        }
        this.tier = data.tier !== undefined ? data.tier : (runManager.currentTier ?? 0);
        this.offerMastery = rewards.mastery ?? true;
        this.stage = this.specialChoices.length ? 'RELIC' : this.offerMastery ? 'MASTERY' : 'SUPPLIES';
        this.hasChosen = false;
        this.finished = false;
        this.acceptChoiceAt = 0;
        this.goldAdded = false;
        this.rewardCards = [];
        this.takeButton = null;
        this.subtitleText = null;
    }

    create() {
        const centerX = this.scale.width / 2;

        const { height } = this.scale;
        backdrop(this, 0.51);

        // Add base gold immediately
        if (!this.goldAdded && !this.treasure && !this.debugBag && !this.debugEnchant && !this.forgeCount) {
            runManager.addGold(this.baseGold);
            this.goldAdded = true;
        }

        this.topBar = new TopBar(this);
        if (this.enchantCount) {
            const subtitle = this.debugEnchant ? 'Dev Menu   ·   Free enchantment'
                : this.forgeCount ? 'Gem Workshop' : `Victory   ·   +${this.baseGold} Gold`;
            this.add.text(centerX, 142, subtitle, { font: 'bold 26px Calibri', color: '#f3cd85' }).setOrigin(0.5);
            enchantView(this, runManager, this.enchantCount, this.debugEnchant, changed => {
                if (changed) this.time.delayedCall(950, () => this.finishRewards());
                else this.finishRewards();
            });
            return;
        }
        if (this.bagReward) {
            const subtitle = this.debugBag ? 'Dev Menu   ·   Free exchange' : `Victory   ·   +${this.baseGold} Gold`;
            this.add.text(centerX, 155, subtitle, { font: 'bold 26px Calibri', color: '#f3cd85' }).setOrigin(0.5);
            this.add.text(centerX, 232, 'Reshape your Gem Bag', {
                font: 'bold 58px Constantia', color: '#fff2d6'
            }).setOrigin(0.5);
            const bag = runManager.gemBag;
            gemBagView(this, bag, offerGems(bag), message => {
                if (message) this.time.delayedCall(800, () => this.finishRewards());
                else this.finishRewards();
            });
            return;
        }
        this.add.text(centerX, 131, this.treasure ? 'T R E A S U R E' : 'V I C T O R Y', {
            font: 'bold 26px Calibri', color: '#f3cd85'
        }).setOrigin(0.5);
        this.subtitleText = this.add.text(centerX, 203, '', {
            font: 'bold 58px Constantia', color: '#fff2d6'
        }).setOrigin(0.5);
        if (!this.treasure) {
            this.add.image(centerX - 101, 273, 'COIN').setDisplaySize(36, 36);
            this.add.text(centerX + 21, 273, `+${this.baseGold} Gold collected`, {
                font: '24px Calibri', color: '#ffe49c'
            }).setOrigin(0.5);
        }
        action(this, centerX - 312, height - 108, 233, 'Your build', () => this.topBar.toggleMasteryDeck());

        this.renderCurrentStage();
    }

    clearRewardCards() {
        this.takeButton?.destroy();
        this.takeButton = null;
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
        const startY = this.scale.height * 0.57;
        const gapX = 504;

        const choices = this.stage === 'RELIC' ? this.specialChoices
            : this.stage === 'SUPPLIES' ? rewardService.generateSupplies() : rewardService.generateRewards(this.tier);
        const twoStages = this.specialChoices.length && this.offerMastery;
        const labels = {
            RELIC: twoStages ? 'Choose a relic  ·  1 / 2' : 'Choose a relic',
            MASTERY: twoStages ? 'Choose a reward  ·  2 / 2' : 'Choose a reward',
            SUPPLIES: 'Take supplies'
        };
        this.subtitleText?.setText(this.treasure ? 'Take your treasure' : labels[this.stage]);

        const startX = centerX - ((choices.length - 1) * gapX) / 2;
        if (this.stage === 'RELIC' && choices.some(choice => choice.type === 'RELIC')) {
            const skip = this.add.text(centerX + 492, this.scale.height - 108, 'Skip relic  ›', {
                font: 'bold 23px Calibri', color: '#c4d4de', backgroundColor: '#142130', padding: { x: 26, y: 15 }
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });
            skip.on('pointerover', () => skip.setColor('#ffe6ae'));
            skip.on('pointerout', () => skip.setColor('#c4d4de'));
            skip.on('pointerdown', primaryAction(() => this.handleChoice({ type: 'SKIP_RELIC' })));
            this.rewardCards.push(skip);
        }
        const cards = choices.map((choice, i) => this.createRewardCard(startX + i * gapX, startY, choice));
        const select = index => {
            if (this.hasChosen || this.time.now < this.acceptChoiceAt) return;
            cards.forEach((card, i) => card.selection.setVisible(index === i));
            const choice = choices[index];
            const data = cards[index].trait;
            this.takeButton?.destroy();
            const name = data.name ?? data.title;
            this.takeButton = action(this, centerX + 75, this.scale.height - 108, 470, 'Take ' + name,
                () => this.handleChoice(choice), true);
        };
        cards.forEach((card, i) => card.bg.on('pointerdown', primaryAction(() => select(i))));
        // Store the active confirmation separately: it can be replaced as often as the player likes.
        this.takeButton = action(this, centerX + 75, this.scale.height - 108, 470, 'Choose a card', null);
        if (choices.length === 1 && this.time.now >= this.acceptChoiceAt) select(0);
    }

    createRewardCard(x, y, choice) {
        let cardData = { ...choice, rarity: choice.rarity ?? 'SUPPLY' };

        if (choice.type === 'RELIC') {
            const relic = RELICS[choice.id];
            cardData = {
                relicId: choice.id,
                name: relic ? relic.name : choice.id,
                rarity: relic?.major ? 'MAJOR RELIC' : 'RELIC',
                description: relic ? relic.description : ''
            };
        } else if (choice.type === REWARD_TYPES.GOLD) {
            cardData.type = 'COIN';
            if (!cardData.title) cardData.name = `+${choice.value} Gold`;
            if (!cardData.description) cardData.description = `Gain ${choice.value} Gold.`;
        } else if (choice.type === REWARD_TYPES.HEAL || choice.type === REWARD_TYPES.MAX_HP) {
            cardData.type = 'POTION';
        } else if (choice.type === REWARD_TYPES.POTION) {
            cardData.icon = choice.potion.icon;
        } else if (choice.type === REWARD_TYPES.TRAIT && choice.gemType) {
            cardData.type = choice.gemType;
        }

        cardData.note = getRewardNote(choice);
        const card = new MasteryCard(this, x, y, cardData, 458, 570);
        this.add.existing(card);
        this.rewardCards.push(card);

        card.bg.on('pointerover', () => {
            this.tweens.killTweensOf(card);
            this.tweens.add({ targets: card, scale: 1.035, duration: 100 });
        })
            .on('pointerout', () => {
                this.tweens.killTweensOf(card);
                this.tweens.add({ targets: card, scale: 1.0, duration: 100 });
            });
        return card;
    }

    handleChoice(choice) {
        if (this.hasChosen || this.time.now < this.acceptChoiceAt) return;
        if (choice.type === 'SKIP_RELIC' && this.stage !== 'RELIC') return;
        this.hasChosen = true;

        if (this.stage === 'RELIC') {
            if (choice.type === 'RELIC' && choice.id) {
                runManager.addRelic(choice.id, true);
                console.log(`[Reward] Gained Relic: ${choice.id}`);
            } else if (choice.type === REWARD_TYPES.GOLD && choice.value) {
                runManager.addGold(choice.value);
                console.log(`[Reward] Gained Bonus Gold: ${choice.value}`);
            }

            if (this.topBar && this.topBar.render) {
                this.topBar.render();
            }

            if (!this.offerMastery) {
                this.finishRewards();
                return;
            }
            this.stage = 'MASTERY';
            // The new cards occupy the same positions. Ignore the second click of a double-click.
            this.acceptChoiceAt = this.time.now + STAGE_CLICK_GUARD_MS;
            this.renderCurrentStage();
            return;
        }

        if (choice.type === REWARD_TYPES.TRAIT) {
            runManager.unlockMastery(choice.id);
            console.log(`[Reward] Gained Trait: ${choice.title}`);
        } else if (choice.type === REWARD_TYPES.POTION) {
            if (!runManager.addPotion(choice.potion)) {
                this.hasChosen = false;
                return;
            }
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

        this.finishRewards();
    }

    finishRewards() {
        if (this.finished) return;
        this.finished = true;
        if (!this.debugBag && !this.debugEnchant) runManager.completeLevel();
        this.scene.start('MapScene');
    }
}
