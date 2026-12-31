import { primaryAction, primaryPress } from './PointerInput.js';
import { action, confirmPanel, crest, panel as frameArt } from './RouteUI.js';
import { HudArt } from './HudArt.js';
import { readRun } from '../core/RunSave.js';
import { runManager } from '../core/RunManager.js';
import { EventBus } from '../core/EventBus.js';
import { RELICS, relicStatus } from '../data/relics.js';
import { EVENTS, GAME_SETTINGS, SKILL_DATA } from '../core/Constants.js';
import { HEROES, heroLoadout } from '../data/heroes.js';
import { STATUS_GUIDE } from '../data/statusGuide.js';
import { audioManager } from '../core/AudioManager.js';
import { settingsManager } from '../core/SettingsManager.js';
import { BOARD_STYLES, DEFAULT_BOARD_STYLE } from '../data/boardStyles.js';
import { boardTexture } from './BoardArt.js';
import { lockTexture } from './LockArt.js';
import { RichTextHelper } from './RichTextHelper.js';
import { MasteryDeckOverlay } from './MasteryDeckOverlay.js';

export class TopBar {

    constructor(scene, { menu = false } = {}) {
        this.scene = scene;
        this.hud = scene.combatHud ?? HudArt.create(scene);
        this.menu = menu;
        if (menu) {
            this.createSettingsOverlay();
            this.createGuideOverlay();
            return;
        }
        this.width = this.scene.scale.width;
        this.height = 50; // Increased Height for 1080p

        this.container = this.scene.add.container(0, 0);
        this.container.setDepth(1000); // High depth
        this.container.setScrollFactor(0); // Fix to camera

        // Background Strip
        this.bg = this.scene.add.rectangle(0, 0, this.width, this.height, 0x222222).setOrigin(0, 0);
        this.container.add(this.bg);

        // Center Y for elements
        const cy = this.height / 2;
        const rightEdge = this.width;

        // --- Mastery Deck Button (📖) ---
        this.masteryBtn = this.hud ? this.hud.control('book', scene.logView ? 1758 : 1803) : this.scene.add.text(rightEdge - 170, cy, '📖', {
            font: '28px Verdana',
            fill: '#ffffff',
            padding: { x: 8, y: 5 }
        }).setOrigin(0.5);
        this.masteryBtn.setInteractive({ useHandCursor: true })
            .on('pointerdown', primaryAction(() => this.toggleMasteryDeck()));
        this.container.add(this.masteryBtn);

        // --- Guide Button (?) ---
        this.guideBtn = this.scene.add.text(rightEdge - 50, cy, '?', {
            font: 'bold 28px Verdana', // Larger Font
            fill: '#ffffff',
            padding: { x: 10, y: 5 }
        })
            .setOrigin(0.5)
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', primaryAction(() => this.toggleGuide()));
        this.container.add(this.guideBtn);

        // --- Settings Button (⚙️) ---
        this.settingsBtn = this.hud ? this.hud.control('gear', 1848) : this.scene.add.text(rightEdge - 110, cy, '⚙️', {
            font: '28px Verdana', // Larger Font
            fill: '#ffffff',
            padding: { x: 8, y: 5 }
        }).setOrigin(0.5);
        this.settingsBtn.setInteractive({ useHandCursor: true })
            .on('pointerdown', primaryAction(() => this.toggleSettings()));
        this.container.add(this.settingsBtn);

        this.createSettingsOverlay();
        this.createGuideOverlay();
        this.createMasteryOverlay();

        // --- HP Display ---
        this.hpText = this.scene.add.text(30, cy, '', { font: 'bold 22px Verdana', fill: '#ff4444' }) // Larger Font & Position
            .setOrigin(0, 0.5)
            .setResolution(2);

        // --- Gold Display ---
        this.goldText = this.scene.add.text(250, cy, '', { font: 'bold 22px Verdana', fill: '#ffd700' }) // Larger Font & Position
            .setOrigin(0, 0.5)
            .setResolution(2);

        this.container.add([this.hpText, this.goldText]);

        // --- Relics (Dynamic) ---
        this.relicContainer = this.scene.add.container(450, cy); // Adjusted X
        this.container.add(this.relicContainer);
        this.relicIcons = new Map();
        this.chargeMarks = new Map();
        this.relicPage = 0;

        // RICHER TOOLTIP (Container)
        // Add directly to scene to ensure it renders above everything (depth management)
        this.relicTooltip = this.scene.add.container(0, 0).setDepth(4000).setVisible(false).setScrollFactor(0);
        this.relicTooltipBg = this.scene.add.rectangle(0, 0, 200, 50, 0x000000, 0.9).setOrigin(0, 0); // Origin Top-Left for easier resizing
        this.relicTooltip.add(this.relicTooltipBg);
        // this.container.add(this.relicTooltip); // Do NOT add to TopBar container, so depth 4000 works globally vs Mastery Deck (3000)

        // --- Potions (Right Side) ---
        // Center around width * 0.65
        this.potionSlots = [];
        this.createPotionSlots(this.hud ? (scene.logView ? 1637 : 1682) : this.width * 0.65);
        this.hud?.header(this);

        // Initial Render
        this.render();

        // --- Scene Title (Top Right) ---
        // Moved left due to buttons
        this.titleText = this.scene.add.text(rightEdge - 230, cy, '', {
            font: 'bold 24px Verdana', // Larger Font
            fill: '#ffffff',
            align: 'right'
        }).setOrigin(1, 0.5).setResolution(2);
        this.container.add(this.titleText);


        // Invoked is better.

        // Listen for updates
        this.render = this.render.bind(this);
        this.refreshMasteryDeck = this.refreshMasteryDeck.bind(this); // Bind this too

        this.onMasteryUpdated = this.refreshMasteryDeck;

        EventBus.on('ui:refresh_topbar', this.render);
        EventBus.on('relic_added', this.render);
        this.onRelicTriggered = ({ relicId }) => {
            const icon = this.relicIcons.get(relicId);
            if (!icon) return;
            this.scene.tweens.killTweensOf(icon);
            icon.setScale(1.38);
            this.scene.tweens.add({ targets: icon, scale: 1, duration: 480, ease: 'Sine.easeInOut' });
        };
        EventBus.on(EVENTS.RELIC_TRIGGERED, this.onRelicTriggered);
        this.refreshRelicStates = this.refreshRelicStates.bind(this);
        EventBus.on(EVENTS.UI_UPDATE, this.refreshRelicStates);
        EventBus.on('mastery_updated', this.onMasteryUpdated);

        // Cleanup on scene shutdown
        if (this.scene.events) {
            this.scene.events.once('shutdown', this.destroy, this);
            this.scene.events.once('destroy', this.destroy, this);
        }
    }

    destroy() {
        this.clearRelicEffects();
        this.scene?.events?.off('shutdown', this.destroy, this);
        this.scene?.events?.off('destroy', this.destroy, this);
        EventBus.off('ui:refresh_topbar', this.render);
        EventBus.off('relic_added', this.render);
        EventBus.off(EVENTS.RELIC_TRIGGERED, this.onRelicTriggered);
        EventBus.off(EVENTS.UI_UPDATE, this.refreshRelicStates);
        EventBus.off('mastery_updated', this.onMasteryUpdated);
        if (this.relicTooltip) this.relicTooltip.destroy(); // Destroy manually as it's not in container
        if (this.container) this.container.destroy();
    }

    setTitle(text) {
        if (!this.hud) this.titleText.setText(text.toUpperCase());
    }

    createPotionSlots(centerX) {
        // Clear existing if any
        this.potionSlots.forEach(slot => {
            if (slot.btn) slot.btn.destroy();
            if (slot.icon) slot.icon.destroy();
            if (slot.bg) slot.bg.destroy();
        });
        this.potionSlots = [];

        const slotSize = 40;
        const spacing = 50;
        const cy = this.hud ? 43 : this.height / 2;

        // Start X so that the group is centered around centerX
        // 3 slots: -1, 0, +1 offsets?
        // x positions: centerX - spacing, centerX, centerX + spacing

        for (let i = 0; i < 3; i++) {
            // i=0 -> -1 offset, i=1 -> 0, i=2 -> +1
            const offset = (i - 1) * spacing;
            const x = centerX + offset;

            // Background (Empty Slot) - Lighter Border for Visibility
            // CIRCLE: radius = slotSize / 2
            const radius = slotSize / 2;
            const bg = this.scene.add.circle(x, cy, radius, 0x000000, 0.3)
                .setStrokeStyle(2, 0x888888);

            // Icon (Potion)
            const icon = this.hud ? this.hud.art('slot', x, cy, 49)
                : this.scene.add.text(x, cy, '🧪', { fontSize: '24px' }).setOrigin(0.5).setVisible(false);
            if (this.hud) bg.setVisible(false);

            // Click Area (Circle)
            const btn = this.scene.add.circle(x, cy, radius, 0x000000, 0)
                .setInteractive({ useHandCursor: true })
                .on('pointerdown', pointer => {
                    if (!primaryPress(pointer)) return;
                    this.usePotion(i);
                });

            this.container.add([bg, icon, btn]);
            btn.on('pointerover', () => {
                const p = runManager.player.potions[i];
                if (p) this.showTooltip(x, cy + slotSize / 2 + 5, `${p.name}\n${p.effect}`); // Adjusted Y for tooltip
            });
            btn.on('pointerout', () => this.hideTooltip());

            this.potionSlots.push({ bg: bg, icon: icon, btn: btn });
        }

        // Tooltip Text (Legacy removed - uses unified container)
        // this.tooltip = ... 

    }

    clearRelicEffects() {
        for (const icon of this.relicIcons?.values() ?? []) this.scene.tweens.killTweensOf(icon);
        for (const mark of this.chargeMarks?.values() ?? []) this.scene.tweens.killTweensOf(mark);
        this.chargeMarks?.clear();
    }

    // A brief flash on arming, then a steady glint until the bonus is consumed.
    setCharged(id, icon, charged) {
        let mark = this.chargeMarks.get(id);
        if (!!mark?.visible === charged) return;
        if (!mark) {
            mark = this.scene.add.graphics().setPosition(icon.x, 18);
            mark.fillStyle(0xffad33, 0.3).fillEllipse(0, 0, 32, 6);
            mark.fillStyle(0xffce68).fillRect(-13, -1, 26, 2);
            mark.fillStyle(0xfff8cc).fillTriangle(-4, 0, 0, -5, 4, 0).fillTriangle(-4, 0, 0, 4, 4, 0);
            this.relicContainer.add(mark);
            this.chargeMarks.set(id, mark);
        }
        this.scene.tweens.killTweensOf(mark);
        mark.setVisible(charged);
        icon.setShadow?.(0, 0, '#ffb536', charged ? 8 : 0, false, charged);
        if (charged) {
            mark.setScale(0.25);
            this.scene.tweens.add({ targets: mark, scale: 1, duration: 360, ease: 'Back.easeOut' });
        }
    }

    refreshRelicStates() {
        for (const [id, icon] of this.relicIcons) {
            const state = relicStatus(id, this.scene.combatManager);
            icon.setAlpha(state?.spent ? 0.4 : 1);
            if (RELICS[id].chargeFlag) this.setCharged(id, icon, !!state?.charged);
            if (this.hoveredRelic === id && this.hoverStatus !== state?.label) this.showRelic(id);
        }
    }

    showRelic(id) {
        const data = RELICS[id];
        this.hoveredRelic = id;
        this.hoverStatus = relicStatus(id, this.scene.combatManager)?.label;
        const hint = this.hoverStatus ? '\n[c:#ffcf80]' + this.hoverStatus + '[/c]' : '';
        const x = this.relicContainer.x + this.relicIcons.get(id).x;
        this.showTooltip(x - 30, this.hud ? 136 : 50, data.name + '\n' + data.description + hint);
    }

    renderRelics() {
        const relics = runManager.getRelics();
        const limit = this.hud ? (this.scene.logView ? 7 : 5) : 15;
        const pages = Math.max(1, Math.ceil(relics.length / limit));
        this.relicPage = Math.min(this.relicPage, pages - 1);
        const key = this.relicPage + ':' + relics.join('|');
        // Keep hover and activation animations alive through unrelated HP and gold updates.
        if (key === this.relicKey) return;
        this.relicKey = key;
        this.clearRelicEffects();
        this.relicIcons.clear();
        this.relicContainer.removeAll(true);
        this.hideTooltip();
        if (!relics.length) return;
        const spacing = 40;
        if (pages > 1) {
            const page = this.scene.add.text(limit * spacing, 0, `‹  ${this.relicPage + 1}/${pages}  ›`, {
                font: 'bold 20px Calibri', color: '#ffcf80', padding: { x: 8, y: 7 }
            }).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
            page.on('pointerdown', pointer => {
                if (!primaryPress(pointer)) return;
                const left = this.relicContainer.x + page.x;
                const step = pointer.x < left + page.width / 2 ? -1 : 1;
                this.relicPage = (this.relicPage + step + pages) % pages;
                this.renderRelics();
            });
            this.relicContainer.add(page);
        }
        const start = this.relicPage * limit;
        relics.slice(start, start + limit).forEach((relicId, index) => {
            const data = RELICS[relicId];
            if (!data) return;

            const x = index * spacing;
            const y = 0;

            const icon = this.hud
                ? this.hud.relic(x + 12, relicId, data, relics.length === 1)
                : this.scene.add.text(x + 12, y, data.icon, { fontSize: '24px' }).setOrigin(0.5).setResolution(2);
            if (!this.hud && data.chargeFlag) icon.setPadding(8);

            // Interaction for Tooltip
            const hitArea = this.scene.add.rectangle(x + 12, y, 30, 30, 0x000000, 0).setOrigin(0.5)
                .setInteractive({ useHandCursor: true })
                .setScrollFactor(0); // Ensure input works with camera scroll

            hitArea.on('pointerover', () => this.showRelic(relicId));
            hitArea.on('pointerout', () => this.hideTooltip());

            this.relicContainer.add([icon, hitArea]);
            this.relicIcons.set(relicId, icon);
        });
        this.refreshRelicStates();
    }

    render() {
        const p = runManager.player;
        this.hpText.setText(`${p.currentHP} / ${p.maxHP} HP`);
        if (this.hud) this.hpText.setScale(Math.min(1, 142 / this.hpText.width));
        this.goldText.setText(this.hud ? String(p.gold) : `Gold: ${p.gold}`);
        if (this.hud) this.goldText.setScale(Math.min(1, 64 / this.goldText.width));
        const previousRelics = this.relicKey;
        this.renderRelics();
        if (this.masteryDeck?.visible) {
            if (previousRelics !== this.relicKey) this.masteryDeck.refresh();
            else this.masteryDeck.refreshStats();
        }

        // Update Potions
        this.potionSlots.forEach((slot, index) => {
            const potion = p.potions[index];
            if (this.hud) {
                slot.icon.setFrame(potion?.id ?? 'slot');
                if (potion) slot.btn.setInteractive();
                else slot.btn.disableInteractive();
                return;
            }
            if (potion) {
                slot.icon.setVisible(true);
                // Emoji '🧪' doesn't need coloring, but we can color the border
                const color = potion.color || 0xffffff;
                slot.bg.setStrokeStyle(2, color);
                slot.btn.setInteractive();
            } else {
                slot.icon.setVisible(false);
                slot.bg.setStrokeStyle(2, 0x888888); // Default lighter gray
                slot.btn.disableInteractive();
            }
        });
    }

    usePotion(index) {
        this.hideTooltip(); // Fix: Force hide tooltip immediately on use
        console.log(`TopBar: Clicked Potion ${index}`);
        // Emit event for CombatManager to handle
        EventBus.emit('potion:use_requested', index);
    }

    updateRichTooltip(text) {
        // 1. Clear previous content (Keep BG)
        this.relicTooltip.list.slice().forEach(child => {
            if (child !== this.relicTooltipBg) child.destroy();
        });

        // 2. Delegate to Helper with Defaults
        const { width, height } = RichTextHelper.renderRichText(
            this.scene,
            this.relicTooltip,
            text
        );

        // 3. Resize Background
        this.relicTooltipBg.setSize(width, height);
    }

    showTooltip(x, y, text) {
        // Unified tooltip using RichTextHelper (Container)
        this.relicTooltip.setDepth(9999);
        this.updateRichTooltip(text);
        if (this.hud) x = Math.min(x, this.width - this.relicTooltipBg.width - 12);
        this.relicTooltip.setPosition(x, y);
        this.relicTooltip.setVisible(true);
    }

    hideTooltip() {
        this.hoveredRelic = null;
        this.relicTooltip.setVisible(false);
    }

    createGuideOverlay() {
        // Fullscreen Container
        this.guideContainer = this.scene.add.container(0, 0).setDepth(3000).setScrollFactor(0).setVisible(false);
        this.guideCurrentPage = 0;
        this.guidePages = [];

        // Dark Overlay (clicking here closes the guide)
        const centerX = this.scene.scale.width / 2;
        const centerY = this.scene.scale.height / 2;

        const overlay = this.scene.add.rectangle(centerX, centerY, this.scene.scale.width, this.scene.scale.height, 0x030916, 0.68).setInteractive();
        overlay.on('pointerdown', primaryAction(() => this.toggleGuide()));
        this.guideContainer.add(overlay);

        const winW = 1200;
        const winH = 800;
        const windowBg = this.scene.add.rectangle(centerX, centerY, winW, winH, 0x0b1624)
            .setStrokeStyle(2, 0xb49052).setInteractive();
        this.guideContainer.add([windowBg.setAlpha(0.001), frameArt(this.scene, centerX, centerY, winW, winH)]);

        // Close Button (only way to close besides clicking dark overlay)
        const closeBtn = this.scene.add.text(centerX + winW / 2 - 28, centerY - winH / 2 + 24, '✕', {
            font: 'bold 30px Calibri', fill: '#ffe4aa'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true })
            .on('pointerdown', primaryAction(() => this.toggleGuide()));
        this.guideContainer.add(closeBtn);

        // Title
        // centerX is already defined above
        const startY = centerY - winH / 2 + 40;
        const title = this.scene.add.text(centerX, startY, "Adventurer’s Guide", {
            font: 'bold 40px Constantia', fill: '#ffe4aa', stroke: '#000000', strokeThickness: 2
        }).setOrigin(0.5);
        this.guideContainer.add(title);
        if (this.hud) this.guideContainer.add(this.hud.art('book', centerX - title.width / 2 - 42, startY, 55));

        // Page Content Container
        this.guidePageContainer = this.scene.add.container(0, 0);
        this.guideContainer.add(this.guidePageContainer);

        // --- TAB BUTTONS (evenly distributed) ---
        const tabY = startY + 50;
        const tabNames = ['Tiles', 'Mechanics', 'Combat'];
        const tabGap = 20; // Consistent gap between tabs
        const tabPadX = 30;
        const tabPadY = 12;
        this.guideTabs = [];

        // Calculate total width needed and center
        // Approx char width 14px for font 20
        const tabWidths = tabNames.map(name => name.length * 14 + tabPadX * 2);
        const totalTabWidth = tabWidths.reduce((a, b) => a + b, 0) + tabGap * (tabNames.length - 1);
        let tabX = centerX - totalTabWidth / 2;

        tabNames.forEach((name, index) => {
            const thisTabW = tabWidths[index];
            const tab = this.scene.add.text(tabX + thisTabW / 2, tabY, name, {
                font: 'bold 20px Calibri', fill: '#bfd8dc', backgroundColor: '#132432',
                padding: { x: tabPadX, y: tabPadY }
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });

            tab.on('pointerdown', primaryAction(() => this.showGuidePage(index)));
            tab.on('pointerover', () => { if (this.guideCurrentPage !== index) tab.setStyle({ fill: '#e3eff0' }); });
            tab.on('pointerout', () => { if (this.guideCurrentPage !== index) tab.setStyle({ fill: '#bfd8dc' }); });

            this.guideContainer.add(tab);
            this.guideTabs.push(tab);
            tabX += thisTabW + tabGap;
        });

        // Create all pages (hidden initially)
        this.createGuidePage0(); // Tiles
        this.createGuidePage1(); // Mechanics (Status + Tiers combined)
        this.createGuidePage2(); // Combat/Stats

        // Show first page
        this.showGuidePage(0);
    }

    createGuidePage0() {
        // PAGE 0: TILES
        const page = this.scene.add.container(0, 0);
        const centerX = this.scene.scale.width / 2;
        const startX = centerX - 500; // Wider start
        const rowH = 60; // Taller rows
        let y = 280; // Start lower due to bigger header

        // TILES
        page.add(this.createGuideHeader(startX, y, 'TILES'));
        y += 50;
        const potionHint = runManager.hasRelic('experimental_formula')
            ? 'Brew with a manual Potion match. Follow with Potions to heal.'
            : 'Heal 2 HP for 3 tiles, 1 per tile for 4+. Corrupted Flask applies Toxin.';
        const tiles = [
            ['SWORD', 'Sword', 'Deal 2 damage plus Strength per tile.', 0xff8664],
            ['SHIELD', 'Shield', 'Gain 2 Block per tile.', 0x74bfff],
            ['POTION', 'Potion', potionHint, 0x44ff44],
            ['MANA', 'Mana', `Gain 1 Mana per tile, up to ${GAME_SETTINGS.MAX_MANA}.`, 0x44ffff],
            ['COIN', 'Coin', 'Gain 1 Gold per tile.', 0xffd700],
            ['BOW', 'Bow', 'Pierce Block for 3, 4 or 5 damage on matches of 3, 4 or 5+ tiles.', 0xcccccc]
        ];

        tiles.forEach(tile => {
            page.add(this.createGuideRow(startX, y, ...tile));
            y += rowH;
        });
        y += 18;

        // HAZARDS
        page.add(this.createGuideHeader(startX, y, 'HAZARDS'));
        y += 50;
        page.add(this.createGuideRow(startX, y, lockTexture(this.scene), 'Lock',
            'Match to clear. A blast breaks only the lock.', 0xd197ff));
        y += rowH;
        page.add(this.createGuideRow(startX, y, 'trash', 'Trash', 'Useless tile. Match nearby to remove.', 0x888888));

        page.add(this.createGuideLine(startX, 868,
            'Click a tile, hover over a neighbor to preview a match of 3 or more, then click to swap.'));
        this.guidePages.push(page);
        this.guidePageContainer.add(page);
    }

    createGuidePage1() {
        // PAGE 1: MECHANICS (Status Effects + Match Tiers combined)
        const page = this.scene.add.container(0, 0);
        const centerX = this.scene.scale.width / 2;
        const startX = centerX - 500; // Wider start (-500 from center)
        let y = 280;

        // --- STATUS EFFECTS (compact) ---
        page.add(this.createGuideHeader(startX, y, 'STATUS EFFECTS'));
        y += 40;

        STATUS_GUIDE.forEach((eff, idx) => {
            // Zebra striping
            if (idx % 2 === 1) {
                page.add(this.scene.add.rectangle(startX + 500, y, 1000, 32, 0x2a2a3a, 0.4));
            }
            const iconT = this.scene.add.text(startX + 20, y, eff.icon, { font: '24px Calibri' }).setOrigin(0, 0.5);
            const nameT = this.scene.add.text(startX + 60, y, eff.name, {
                font: 'bold 20px Calibri', fill: eff.color
            }).setOrigin(0, 0.5);
            const descT = this.scene.add.text(startX + 200, y, eff.desc, {
                font: '18px Calibri', fill: '#d2e3e5'
            }).setOrigin(0, 0.5);
            page.add([iconT, nameT, descT]);
            y += 34;
        });

        y += 10;
        page.add(this.createGuideHeader(startX, y, 'SPECIAL GEMS'));
        y += 40;
        const rules = [
            'Match 4 to create a row or column blast. T, L or + creates a 3 × 3 Bomb at the intersection.',
            'Match 5+ in a line for a Nova that clears its own gem type. Specials fall like ordinary gems.',
            'Swap a special with any movable neighbor for 1 move, match it or hit it with another blast.',
            'Swap two specials to combine them. Preview the highlighted tiles before you commit.'
        ];
        rules.forEach(line => {
            page.add(this.createGuideLine(startX, y, line));
            y += 32;
        });

        this.guidePages.push(page);
        this.guidePageContainer.add(page);
    }

    createGuidePage2() {
        // PAGE 2: COMBAT & STATS
        const page = this.scene.add.container(0, 0);
        const centerX = this.scene.scale.width / 2;
        const startX = centerX - 500; // Wider start
        let y = 280;

        page.add(this.createGuideHeader(startX, y, 'TURN FLOW'));
        y += 40;
        const rules = [
            `Start with ${GAME_SETTINGS.MAX_MOVES} moves per turn. Swap neighboring tiles to make a match.`,
            `Refunds and extra moves share a limit of ${GAME_SETTINGS.MAX_BONUS_MOVES} per turn.`,
            'Only the first Enrage path costs a move. Mana resets each battle.',
            'End Turn lets the enemy act. Block absorbs damage and normally clears at your next turn.'
        ];
        rules.forEach(line => {
            page.add(this.createGuideLine(startX, y, line));
            y += 32;
        });

        y += 16;
        page.add(this.createGuideHeader(startX, y, 'HERO SKILLS'));
        y += 40;
        const loadouts = Object.keys(HEROES).map(id => heroLoadout(id, runManager.specialization));
        const compact = loadouts.reduce((n, hero) => n + hero.skills.length, 0) > 5;
        loadouts.forEach(hero => {
            hero.skills.forEach(id => {
                const skill = SKILL_DATA[id];
                const icon = this.scene.add.image(startX + 30, y + 32, skill.icon).setDisplaySize(60, 60);
                const label = this.scene.add.text(startX + 78, y + 18, hero.name, {
                    font: 'bold 18px Calibri', fill: '#ffcf80'
                });
                const details = this.scene.add.container(startX + 220, y - 10);
                RichTextHelper.renderRichText(this.scene, details, RichTextHelper.getSkillTooltipText(skill), {
                    font: compact ? '17px Calibri' : '18px Calibri',
                    fontSize: compact ? '17px' : '18px',
                    iconSize: compact ? 20 : 22,
                    lineHeight: compact ? 21 : 23,
                    maxWidth: 800
                });
                page.add([icon, label, details]);
                y += compact ? 73 : 88;
            });
        });

        this.guidePages.push(page);
        this.guidePageContainer.add(page);
    }

    showGuidePage(index) {
        this.guideCurrentPage = index;

        // Hide all pages
        this.guidePages.forEach((page, i) => page.setVisible(i === index));

        // Update tab styles
        this.guideTabs.forEach((tab, i) => {
            if (i === index) {
                tab.setStyle({ fill: '#ffda94', backgroundColor: '#3e3329' });
            } else {
                tab.setStyle({ fill: '#bfd8dc', backgroundColor: '#132432' });
            }
        });
    }

    createGuideHeader(x, y, text) {
        const t = this.scene.add.text(x, y, text, {
            font: 'bold 19px Calibri', fill: '#ffe4aa'
        });
        const line = this.scene.add.rectangle(x + 75, y + 24, 150, 2, 0x59645f);
        return [t, line];
    }

    createGuideRow(x, y, iconKey, name, desc, color, zebra = false) {
        const elements = [];

        // Zebra striping background
        if (zebra) {
            const bg = this.scene.add.rectangle(x + 250, y, 520, 32, 0x2a2a3a, 0.5);
            elements.push(bg);
        }

        const i = this.scene.add.image(x + 16, y, iconKey).setDisplaySize(42, 42).setOrigin(0.5);
        const n = this.scene.add.text(x + 42, y, name, {
            font: 'bold 19px Calibri', fill: '#' + color.toString(16).padStart(6, '0')
        }).setOrigin(0, 0.5);
        const d = this.scene.add.text(x + 146, y, desc, {
            font: '21px Calibri', fill: '#d2e3e5'
        }).setOrigin(0, 0.5);

        elements.push(i, n, d);
        return elements;
    }

    createGuideLine(x, y, text) {
        return this.scene.add.text(x, y, text, {
            font: '18px Calibri', fill: '#e3eff0'
        });
    }

    toggleGuide() {
        if (!this.guideContainer) return;
        this.guideContainer.setVisible(!this.guideContainer.visible);
        if (this.settingsContainer) this.settingsContainer.setVisible(false); // Close other
    }

    createBoardPicker(panel, center, top) {
        const scene = this.scene;
        const background = scene.boardBackdropKey ?? runManager.currentAct?.background ?? 'bg_gaol';
        const cards = Object.entries(BOARD_STYLES).map(([id, style], index) => {
            const x = center + (index % 2 ? 140 : -140);
            const y = top + Math.floor(index / 2) * 158;
            const card = scene.add.rectangle(x, y, 250, 142, 0x101f2d).setInteractive({ useHandCursor: true });
            const key = boardTexture(scene, id, background);
            const sample = scene.add.image(x, y - 18, key, 'sample').setDisplaySize(222, 74);
            const gems = ['MANA', 'COIN', 'SWORD'].map((type, i) =>
                scene.add.image(x + (i - 1) * 74, y - 18, type).setDisplaySize(71, 71));
            const label = scene.add.text(x, y + 42, style.name, { font: 'bold 24px Calibri' }).setOrigin(0.5);
            panel.add([card, sample, ...gems, label]);
            card.on('pointerdown', primaryAction(() => {
                if (settingsManager.get('boardStyle', DEFAULT_BOARD_STYLE) === id) return;
                settingsManager.set('boardStyle', id);
                scene.gridView?.refreshBoardArt();
                refresh();
            }));
            return selected => {
                const active = selected === id;
                card.setStrokeStyle(active ? 3 : 1, active ? 0xe7be78 : 0x547080);
                card.setFillStyle(active ? 0x393126 : 0x101f2d);
                label.setText((active ? '✓ ' : '') + style.name).setColor(active ? '#ffe4aa' : '#c7dade');
            };
        });
        const refresh = () => {
            const selected = settingsManager.get('boardStyle', DEFAULT_BOARD_STYLE);
            cards.forEach(update => update(selected));
        };
        return refresh;
    }

    createSettingsOverlay() {
        const x = this.scene.scale.width / 2;
        const y = this.scene.scale.height / 2;
        const panel = this.scene.add.container(0, 0).setDepth(3000).setScrollFactor(0).setVisible(false);
        this.settingsContainer = panel;
        const shade = this.scene.add.rectangle(x, y, x * 2, y * 2, 0x030916, 0.8).setInteractive();
        shade.on('pointerdown', primaryAction(() => this.toggleSettings()));
        const frame = this.scene.add.rectangle(x, y, 1320, 760, 0x0b1624, 0.001).setInteractive();
        panel.add([shade, frame, frameArt(this.scene, x, y, 1320, 760), crest(this.scene, x, y - 263)]);
        panel.add(this.scene.add.rectangle(x, y + 12, 1, 466, 0x43505b));
        const label = (left, top, value, font = 'bold 26px Constantia', color = '#d2e3e5') => {
            const text = this.scene.add.text(left, top, value, { font, color }).setOrigin(0, 0.5);
            panel.add(text);
            return text;
        };
        label(x, y - 316, 'Settings', 'bold 47px Constantia', '#ffe4aa').setOrigin(0.5);
        label(x + 601, y - 324, '×', 'bold 40px Calibri', '#ffe4aa').setOrigin(0.5)
            .setInteractive({ useHandCursor: true }).on('pointerdown', primaryAction(() => this.toggleSettings()));

        const left = x - 316;
        const right = x + 316;
        const volumeY = y - 122;
        label(left - 266, volumeY - 62, 'Music volume');
        this.volumeLabel = label(left + 266, volumeY - 62, '', 'bold 24px Calibri', '#ffe4aa').setOrigin(1, 0.5);
        const width = 532;
        const track = this.scene.add.rectangle(left, volumeY, width, 12, 0x324655);
        this.volFill = this.scene.add.rectangle(left - width / 2, volumeY, width, 12, 0x62baa7).setOrigin(0, 0.5);
        this.volKnob = this.scene.add.circle(left, volumeY, 14, 0xffe4aa);
        const slider = this.scene.add.zone(left, volumeY, width + 30, 48)
            .setInteractive({ useHandCursor: true, draggable: true });
        const adjust = primaryAction(pointer => this.setVolumeFromPointer(pointer, width, left));
        slider.on('pointerdown', adjust).on('drag', adjust);
        panel.add([track, this.volFill, this.volKnob, slider]);

        const toggle = (center, top, key, initial, title, hint, onChange) => {
            panel.add(this.scene.add.rectangle(center, top - 52, width, 1, 0x43505b));
            label(center - 266, top - 13, title);
            label(center - 266, top + 20, hint, '19px Calibri', '#adcbcf');
            const button = this.scene.add.rectangle(center + 213, top, 106, 52, 0x182c3a)
                .setInteractive({ useHandCursor: true });
            panel.add(button);
            const state = label(center + 213, top, '', 'bold 21px Calibri').setOrigin(0.5);
            const refresh = () => {
                const enabled = settingsManager.get(key, initial);
                button.setFillStyle(enabled ? 0x24524e : 0x182c3a)
                    .setStrokeStyle(1, enabled ? 0x84e1ce : 0x547080);
                state.setText(enabled ? '✓ On' : 'Off');
            };
            button.on('pointerdown', pointer => {
                if (!primaryPress(pointer)) return;
                const enabled = !settingsManager.get(key, initial);
                settingsManager.set(key, enabled);
                refresh();
                onChange?.(enabled);
            });
            return refresh;
        };
        const syncTurn = toggle(left, y + 8, 'autoEndTurn', false, 'Auto end turn',
            'End when no moves or skills are available.');
        const syncLog = toggle(left, y + 162, 'showCombatLog', true, 'Combat log',
            'Show the battle history during combat.',
            enabled => EventBus.emit('settings:toggle_combat_log', enabled));
        label(right - 266, y - 212, 'Board background');
        let syncPicker;
        const syncFrame = toggle(right, y + 204, 'locationFrame', true, 'Location frame',
            'Match the frame to the current act.', () => this.scene.gridView?.refreshBoardArt());
        const doneX = this.menu ? x : x + 141;
        panel.add(action(this.scene, doneX, y + 304, 240, 'Done', () => this.toggleSettings(), true));
        if (!this.menu) {
            panel.add(action(this.scene, x - 141, y + 304, 240, 'Main menu', () => this.returnToMenu()));
        }
        this.syncSettings = () => {
            this.updateVolumeVisuals(audioManager.volume, width, left);
            syncTurn();
            syncLog();
            syncPicker ??= this.createBoardPicker(panel, right, y - 106);
            syncPicker();
            syncFrame();
        };
    }

    returnToMenu() {
        // Only a map checkpoint can be restored. Never save a partially resolved room.
        const onMap = this.scene.scene.key === 'MapScene';
        const resumable = runManager.lastCheckpoint === JSON.stringify(readRun());
        const exit = () => this.scene.scene.start('HeroSelectScene', {});
        if (onMap && this.scene.checkpointSaved && resumable) return exit();
        const detail = resumable ? 'Continue will restore your last map save.'
            : 'No current checkpoint is available for this run.';
        const warning = resumable ? 'Progress since that save will be lost.' : 'Unsaved progress will be lost.';
        const dialog = confirmPanel(this.scene, 'Return to main menu?', detail, warning, 'Leave run',
            () => dialog.destroy(), exit);
    }

    createMasteryOverlay() {
        // Init Overlay Component
        this.masteryDeck = new MasteryDeckOverlay(this.scene);
    }

    toggleMasteryDeck() {
        if (!this.masteryDeck) return;

        // Toggle visibility
        this.masteryDeck.toggle();

        // Hide others if opening
        if (this.masteryDeck.visible) {
            if (this.guideContainer) this.guideContainer.setVisible(false);
            if (this.settingsContainer) this.settingsContainer.setVisible(false);
        }
    }

    refreshMasteryDeck() {
        // Delegate
        if (this.masteryDeck && this.masteryDeck.visible) {
            this.masteryDeck.refresh();
        }
    }

    setVolumeFromPointer(pointer, barW, centerX) {
        if (!this.settingsContainer.visible) return;

        const startX = centerX - barW / 2;
        let value = (pointer.x - startX) / barW;
        value = Phaser.Math.Clamp(value, 0, 1);

        this.updateVolumeVisuals(value, barW, centerX); // Pass centerX

        audioManager.setVolume(value);
    }

    updateVolumeVisuals(value, barW = 200, centerX = null) {
        if (!this.volFill || !this.volKnob) return;
        if (centerX === null) centerX = this.scene.scale.width / 2; // Default if not passed

        this.volumeLabel.setText(Math.round(value * 100) + '%');
        this.volFill.setDisplaySize(value * barW, 12);
        this.volKnob.x = (centerX - barW / 2) + (value * barW);
    }

    toggleSettings() {
        if (!this.settingsContainer) return;
        this.settingsContainer.setVisible(!this.settingsContainer.visible);
        if (this.guideContainer) this.guideContainer.setVisible(false); // Close other

        if (this.settingsContainer.visible) this.syncSettings();
    }
}
