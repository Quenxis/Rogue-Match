import { EXPERIMENT_NAME } from '../logic/ShapeGems.js';
import { primaryPress } from '../view/PointerInput.js';
import { backdrop, caption, crest } from '../view/RouteUI.js';
import { showRunResult } from '../view/RunSummary.js';
import { runManager } from '../core/RunManager.js';
import { saveRun } from '../core/RunSave.js';
import { rewardService } from '../logic/RewardService.js';
import { eventsForAct, prepareStops, RELIC_PRICE } from '../logic/RouteOffers.js';
import { RELICS } from '../data/relics.js';
import { TopBar } from '../view/TopBar.js';
import { EventBus } from '../core/EventBus.js';
import { audioManager } from '../core/AudioManager.js';
import { GAME_SETTINGS, POTION_DATA } from '../core/Constants.js';
import { ACTS } from '../data/acts.js';

const rooms = {
    BATTLE: 'Battle', ELITE: 'Elite', EVENT: 'Event', SHOP: 'Shop', TREASURE: 'Treasure',
    VAULT: 'Vault', GEMSMITH: 'Gemsmith', REST: 'Camp', BOSS: 'Boss', COMPLETED: 'Done'
};

function marker(scene, type, x, y, size, lit) {
    if (lit && type === 'SHOP') return scene.topBar.hud.art('gold', x, y, size);
    const index = Object.keys(rooms).indexOf(type);
    const frame = type + (lit ? '_lit' : '');
    const sheet = scene.textures.get('room_marks');
    if (!sheet.has(frame)) sheet.add(frame, 0, index * 128, lit ? 128 : 0, 128, 128);
    return scene.add.image(x, y, 'room_marks', frame).setDisplaySize(size, size);
}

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

        backdrop(this, 0.49);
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
            const fixedGapY = Math.min(163, 495 / Math.max(1, count - 1));
            const totalHeight = (count - 1) * fixedGapY;
            const startY = centerY + 36 - (totalHeight / 2);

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
        const lineColor = 0xafc3bb;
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
                            const next = tiers[tierIndex + 1][nextIndex];
                            const taken = node.status === 'COMPLETED' && next.status === 'COMPLETED';
                            const live = node.status === 'COMPLETED' && next.status === 'AVAILABLE';
                            const steps = dist / (dashLength + gapLength);
                            if (taken) {
                                graphics.lineStyle(4, 0x95d3c4).lineBetween(x1, y1, x2, y2);
                                return;
                            }

                            for (let i = 0; i < steps; i++) {
                                const t1 = i / steps;
                                const t2 = (i + 0.6) / steps; // draw 60% of the segment (dash)

                                const lx1 = Phaser.Math.Linear(x1, x2, t1);
                                const ly1 = Phaser.Math.Linear(y1, y2, t1);
                                const lx2 = Phaser.Math.Linear(x1, x2, t2);
                                const ly2 = Phaser.Math.Linear(y1, y2, t2);

                                graphics.lineStyle(lineThickness, live ? 0xffce81 : lineColor, live ? 1 : 0.52);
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
        const receipt = this.add.text(width / 2, height - 64, `Vault   +${amount} Gold`, {
            font: 'bold 30px Georgia', color: '#ffdf90', backgroundColor: '#0b1927',
            padding: { x: 28, y: 12 }
        }).setOrigin(0.5).setDepth(6);
        this.tweens.add({
            targets: receipt, y: receipt.y - 20, alpha: 0, delay: 1450, duration: 470,
            onComplete: () => receipt.destroy()
        });
    }

    drawRouteGuide(x) {
        const room = runManager.currentTier + 1;
        caption(this, x, 111, `R O O M   ${room}   /   ${runManager.map.length}`, 'bold 22px Calibri', '#e9bd7e');
        caption(this, x, 171, 'Choose your path', 'bold 56px Constantia', '#fff0d6');
        crest(this, x, 223);
        const types = Object.keys(rooms).filter(id => id !== 'COMPLETED');
        types.forEach((type, i) => {
            const left = x + (i - 4) * 177 - 52;
            marker(this, type, left, 942, 42, type === 'BOSS');
            caption(this, left + 31, 942, rooms[type], '25px Calibri', '#f6e8ca', undefined, 'left');
        });
    }

    drawNode(x, y, node) {
        const available = node.status === 'AVAILABLE' && node.tier === runManager.currentTier;
        const done = node.status === 'COMPLETED';
        const boss = node.type === 'BOSS';
        const radius = boss ? 46 : available ? 37 : 32;
        const fill = done ? 0x254341 : boss ? 0x2d192b : 0x0d1a26;
        const edge = done ? 0x95d3c4 : boss ? 0xd27580 : 0x837962;
        if (available) {
            const glow = this.add.circle(x, y, radius + 7, 0xfdd174, 0.26);
            this.tweens.add({ targets: glow, scale: 1.38, alpha: 0, duration: 1600, repeat: -1 });
            this.add.circle(x, y, radius + 7).setStrokeStyle(3, 0xffda85);
        }
        const circle = this.add.circle(x, y, radius, fill).setStrokeStyle(2, available ? 0xffda85 : edge);
        const type = done ? 'COMPLETED' : node.type;
        const icon = marker(this, type, x, y, radius * (available || boss ? 1.8 : 1.26), !done && (available || boss));
        if (done) icon.setTint(0x9fe5d4);
        else if (!available && !boss) icon.setAlpha(node.tier < runManager.currentTier ? 0.4 : 0.87);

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
                const reward = runManager.shapeRun
                    ? `${rewardService.forgeGold(1)}–${rewardService.forgeGold(3)} Gold · Optional gem trade`
                    : 'Enchant 1–3 gems in your bag';
                hint = 'Gemsmith  ·  Chain two blasts to break crystals\nNo combat  ·  ' + reward;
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
            circle.on('pointerdown', pointer => {
                if (!primaryPress(pointer)) return;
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
        this.checkpointSaved = saved;
        if (runManager.shapeRun) {
            this.saveLabel.setText(EXPERIMENT_NAME + '   ·   No saves or history').setColor('#ffdb8d');
            return;
        }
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
