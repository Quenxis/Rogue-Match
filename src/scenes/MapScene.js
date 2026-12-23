import { backdrop, caption } from '../view/RouteUI.js';
import { showRunResult } from '../view/RunSummary.js';
import { runManager } from '../core/RunManager.js';
import { saveRun } from '../core/RunSave.js';
import { eventsForAct, prepareStops, RELIC_PRICE } from '../logic/RouteOffers.js';
import { RELICS } from '../data/relics.js';
import { TopBar } from '../view/TopBar.js';
import { EventBus } from '../core/EventBus.js';
import { audioManager } from '../core/AudioManager.js';
import { GAME_SETTINGS, POTION_DATA } from '../core/Constants.js';
import { ACTS } from '../data/acts.js';

const rooms = {
    BATTLE: { name: 'Battle', icon: '⚔️', color: 0x5c5c5c },
    ELITE: { name: 'Elite', icon: '😈', color: 0xa03000, radius: 20 },
    EVENT: { name: 'Event', icon: '❓', color: 0x6a0dad },
    SHOP: { name: 'Shop', icon: '💰', color: 0xc5a000 },
    TREASURE: { name: 'Treasure', icon: '💎', color: 0x4682b4 },
    VAULT: { name: 'Vault', icon: '🔐', color: 0x156c63 },
    GEMSMITH: { name: 'Gemsmith', icon: '⚒️', color: 0x994b1b },
    REST: { name: 'Camp', icon: '🔥', color: 0xff4500, radius: 20 },
    BOSS: { name: 'Boss', icon: '💀', color: 0x8b0000, radius: 24 }
};

export class MapScene extends Phaser.Scene {
    constructor() {
        super('MapScene');
    }

    create(data = {}) {
        // Play BGM
        audioManager.playBGM('bgm_main', this);

        // If no run matches, go to Hero Select!
        // (Do NOT auto-start a run, as that bypasses selection)
        if (!runManager.map.length) {
            console.log('[MapScene] No active run found (Map empty). Redirecting to HeroSelectScene.');
            this.scene.start('HeroSelectScene');
            return;
        }

        console.log(`[MapScene] Create. Act Index: ${runManager.currentActIndex}, Act Name: ${ACTS[runManager.currentActIndex]?.name}, Map Length: ${runManager.map.length}`);

        // --- SINGLE SCREEN CONFIGURATION ---
        const mapWidth = this.scale.width;
        const mapHeight = this.scale.height;
        if (runManager.currentTier >= runManager.map.length) {
            showRunResult(this, runManager);
            return;
        }
        // No Bounds needed if fitting perfectly, or match width
        this.cameras.main.setBounds(0, 0, mapWidth, mapHeight);

        // UI: TopBar
        this.topBar = new TopBar(this);
        const actName = ACTS[runManager.currentActIndex] ? ACTS[runManager.currentActIndex].name : 'The Unknown';
        this.topBar.setTitle(actName);

        // Listen for Potion Use (Map context)
        this.onPotionUseBound = (index) => this.handlePotionUse(index);
        EventBus.on('potion:use_requested', this.onPotionUseBound);

        // Cleanup
        this.events.once('shutdown', this.shutdown, this);

        const tiers = runManager.map;
        const centerX = this.scale.width / 2;
        const centerY = this.scale.height / 2;

        backdrop(this, 0.65);
        this.drawRouteGuide(centerX);
        this.saveLabel = this.add.text(mapWidth / 2, mapHeight - 32, '', {
            font: 'bold 19px Arial', stroke: '#09151c', strokeThickness: 4
        }).setOrigin(0.5).setDepth(5);
        prepareStops(runManager, this.cache.json.get('events'));
        this.saveCheckpoint();

        // --- CALC POSITIONS & DRAW LINES ---
        const paddingX = 100 * GAME_SETTINGS.MAP_SCALE;
        const availableWidth = mapWidth - (paddingX * 2);
        const gapX = availableWidth / (Math.max(tiers.length - 1, 1));
        const startX = paddingX;

        // Calculate visual positions
        const nodePositions = []; // [tier][index] = {x, y}

        tiers.forEach((tierNodes, tierIndex) => {
            nodePositions[tierIndex] = [];

            // Leave room for the route header and legend, including the outer selection rings.
            const count = tierNodes.length;
            const fixedGapY = (mapHeight - 300) / 5;
            const totalHeight = (count - 1) * fixedGapY;
            const startY = centerY - (totalHeight / 2);

            const x = startX + (tierIndex * gapX);

            tierNodes.forEach((node, nodeIndex) => {
                // Jitter
                const seed = (tierIndex * 1337) + (nodeIndex * 73);
                const jitterX = Math.sin(seed) * 10;
                const jitterY = Math.cos(seed * 0.5) * 15;

                const nodeX = x + jitterX;
                const nodeY = startY + (nodeIndex * fixedGapY) + jitterY;
                nodePositions[tierIndex][nodeIndex] = { x: nodeX, y: nodeY };
            });
        });

        // DRAW LINES (Dashed & Offset)
        const graphics = this.add.graphics();
        const lineThickness = 3;
        const lineColor = 0xe4cc99;
        const dashLength = 10;
        const gapLength = 8;
        const nodeRadius = 22 * GAME_SETTINGS.MAP_SCALE; // Avg radius to offset

        tiers.forEach((tierNodes, tierIndex) => {
            tierNodes.forEach((node, nodeIndex) => {
                if (node.next && node.next.length > 0) {
                    const startPos = nodePositions[tierIndex][nodeIndex];

                    node.next.forEach(nextIndex => {
                        if (nodePositions[tierIndex + 1] && nodePositions[tierIndex + 1][nextIndex]) {
                            const endPos = nodePositions[tierIndex + 1][nextIndex];

                            // Calculate Offset Points
                            const angle = Phaser.Math.Angle.Between(startPos.x, startPos.y, endPos.x, endPos.y);
                            const offsetX = Math.cos(angle) * nodeRadius;
                            const offsetY = Math.sin(angle) * nodeRadius;

                            const x1 = startPos.x + offsetX;
                            const y1 = startPos.y + offsetY;
                            const x2 = endPos.x - offsetX;
                            const y2 = endPos.y - offsetY;

                            // Draw Dashed Line manually
                            const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
                            const steps = dist / (dashLength + gapLength);

                            for (let i = 0; i < steps; i++) {
                                const t1 = i / steps;
                                const t2 = (i + 0.6) / steps; // draw 60% of the segment (dash)

                                const lx1 = Phaser.Math.Linear(x1, x2, t1);
                                const ly1 = Phaser.Math.Linear(y1, y2, t1);
                                const lx2 = Phaser.Math.Linear(x1, x2, t2);
                                const ly2 = Phaser.Math.Linear(y1, y2, t2);

                                graphics.lineStyle(lineThickness, lineColor, 0.6);
                                graphics.beginPath();
                                graphics.moveTo(lx1, ly1);
                                graphics.lineTo(lx2, ly2);
                                graphics.strokePath();
                            }
                        }
                    });
                }
            });
        });

        // DRAW NODES
        tiers.forEach((tierNodes, tierIndex) => {
            tierNodes.forEach((node, nodeIndex) => {
                const pos = nodePositions[tierIndex][nodeIndex];
                this.drawNode(pos.x, pos.y, node);
            });
        });

        // Center Camera
        this.cameras.main.centerOn(centerX, centerY);
        this.showVaultReceipt(data);
    }

    showVaultReceipt(data) {
        const amount = data?.vaultReward;
        if (!(amount > 0)) return;
        // Phaser reuses scene data on the next start without a payload.
        data.vaultReward = 0;
        const { width, height } = this.scale;
        const receipt = this.add.text(width / 2, height - 106, `Vault   +${amount} Gold`, {
            font: 'bold 30px Georgia', color: '#ffdf90', backgroundColor: '#0b1927',
            padding: { x: 28, y: 12 }
        }).setOrigin(0.5).setDepth(6);
        this.tweens.add({
            targets: receipt, y: receipt.y - 20, alpha: 0, delay: 1450, duration: 470,
            onComplete: () => receipt.destroy()
        });
    }

    drawRouteGuide(x) {
        const act = runManager.currentActIndex + 1;
        const room = runManager.currentTier + 1;
        const progress = `Act ${act} / ${ACTS.length}     ·     Room ${room} / ${runManager.map.length}`;
        caption(this, x, 124, progress, 'bold 34px Georgia', '#ffe4aa');
        caption(this, x, 174, 'Choose a glowing room to continue', '25px Arial', '#d2e3e5');

        const types = Object.values(rooms);
        this.add.rectangle(x, 879, 1730, 72, 0x0b1624, 0.9).setStrokeStyle(1, 0x796646);
        types.forEach(({ icon, color, name }, index) => {
            const left = x + (index - (types.length - 1) / 2) * 190 - 64;
            this.add.circle(left, 879, 21, color).setStrokeStyle(2, 0xba9d76);
            caption(this, left, 879, icon, '23px Arial', '#ffffff');
            caption(this, left + 34, 879, name, 'bold 23px Arial', '#e3eff0', undefined, 'left');
        });
    }

    drawNode(x, y, node) {
        const room = rooms[node.type] ?? rooms.BATTLE;
        const color = node.status === 'COMPLETED' ? 0x333333 : room.color;
        const label = room.icon;
        const radius = (room.radius ?? 18) * GAME_SETTINGS.MAP_SCALE;
        const fontSize = Math.floor((node.type === 'BOSS' ? 24 : 20) * GAME_SETTINGS.MAP_SCALE) + 'px';
        const available = node.status === 'AVAILABLE' && node.tier === runManager.currentTier;

        // Container
        const container = this.add.container(x, y);

        // Glow for Available (Strict: Current Tier Only)
        if (available) {
            const glow = this.add.circle(0, 0, radius + 5, 0xffffff, 0.4);
            this.tweens.add({
                targets: glow,
                scale: 1.2,
                alpha: 0,
                duration: 1000,
                repeat: -1
            });
            const ring = this.add.circle(0, 0, radius + 8).setStrokeStyle(3, 0xffda85);
            container.add([glow, ring]);
        }

        const circle = this.add.circle(0, 0, radius, color);
        circle.setStrokeStyle(3, available ? 0xffecb2 : 0xba9d76);

        const text = this.add.text(0, 0, label, {
            fontSize: fontSize,
            fontFamily: 'Arial'
        }).setOrigin(0.5);

        // Alpha for Locked or "Past Available" to push them back visually
        if (node.status === 'LOCKED' || (node.status === 'AVAILABLE' && node.tier !== runManager.currentTier)) {
            circle.setAlpha(0.78);
            text.setAlpha(0.85);
        }

        container.add([circle, text]);

        // Interaction: STRICT (Current Tier Only)
        if (available) {
            circle.setInteractive({ useHandCursor: true });
            let hint = {
                BATTLE: 'Battle  ·  Defeat the enemy to advance',
                ELITE: 'Elite  ·  Risk a tougher fight for a relic',
                REST: runManager.campBagUsed ? 'Camp  ·  Recover HP or upgrade a Mastery'
                    : 'Camp  ·  Rest, train or reshape your Gem Bag',
                BOSS: 'Boss  ·  Defeat the guardian of this act'
            }[node.type];
            if (node.type === 'EVENT') {
                const events = eventsForAct(this.cache.json.get('events'), runManager.currentActIndex);
                const event = events.find(event => event.id === node.eventId);
                hint = event?.hint ? event.title + '\n' + event.hint : event?.title;
            } else if (node.type === 'TREASURE') {
                hint = 'Treasure  ·  Open a chest for a random relic';
            } else if (node.type === 'GEMSMITH') {
                hint = 'Gemsmith  ·  Chain two blasts to break crystals\nNo combat  ·  Enchant 1–3 gems in your bag';
            } else if (node.type === 'VAULT') {
                hint = 'The Vault  ·  Match across three seals in four swaps\nNo combat  ·  Earn up to 50 Gold';
            } else if (node.type === 'SHOP') {
                const names = node.stock.slice(0, 3).map(id => RELICS[id].name);
                hint = names.length ? `Merchant  ·  ${RELIC_PRICE} Gold each\n${names.join('  ·  ')}` : 'Potion shop';
            }
            if (hint) {
                const left = Math.min(x + 54, this.scale.width - 550);
                circle.on('pointerover', () => this.topBar.showTooltip(left, y - 135, hint));
                circle.on('pointerout', () => this.topBar.hideTooltip());
            }
            circle.on('pointerdown', () => {
                this.handleNodeClick(node);
            });
        }
    }

    handleNodeClick(node) {
        console.log(`[MapScene] Clicked Node: ${node.id} (Tier ${node.tier}, ${node.type}) - Status: ${node.status}`);
        runManager.enterNode(node);

        if (node.type === 'SHOP') {
            this.scene.start('ShopScene');
        } else if (node.type === 'TREASURE') {
            this.scene.start('TreasureScene');
        } else if (node.type === 'GEMSMITH') {
            this.scene.start('GemsmithScene', { id: node.forgeId });
        } else if (node.type === 'VAULT') {
            this.scene.start('VaultScene', { id: node.vaultId });
        } else if (node.type === 'EVENT') {
            this.scene.start('EventScene', { eventId: node.eventId });
        } else if (node.type === 'REST') {
            this.scene.start('RestScene');
        } else {
            // Battle / Elite / Boss
            this.scene.start('BattleScene', {
                nodeType: node.type,
                enemyId: node.enemyId
            });
        }
    }

    shutdown() {
        EventBus.off('potion:use_requested', this.onPotionUseBound);
    }

    saveCheckpoint() {
        const saved = saveRun(runManager);
        this.saveLabel.setText(saved ? '✓  Run saved' : 'Could not save this run')
            .setColor(saved ? '#c1e6d1' : '#ffba85');
        this.tweens.killTweensOf(this.saveLabel);
        this.saveLabel.setAlpha(1);
        if (saved) this.tweens.add({ targets: this.saveLabel, delay: 1700, alpha: 0, duration: 450 });
    }

    handlePotionUse(index) {
        if (!this.scene.isActive()) return;
        const potion = runManager.player.potions[index];
        if (!potion) return;

        if (potion.type === 'POTION') {
            if (potion.id === POTION_DATA.HEAL.id && runManager.player.currentHP < runManager.player.maxHP) {
                runManager.removePotion(index);
                const player = runManager.player;
                player.currentHP = Math.min(player.currentHP + POTION_DATA.HEAL.value, player.maxHP);
                this.saveCheckpoint();
                EventBus.emit('ui:refresh_topbar');
            }
        }
    }
}
