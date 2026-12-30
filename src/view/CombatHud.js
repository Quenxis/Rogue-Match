import { ASSETS, GAME_SETTINGS, QUIVER, SKILL_DATA, STATUS_TYPES } from '../core/Constants.js';
import { techniqueTexture } from './TechniqueIcons.js';
import { heroLoadout } from '../data/heroes.js';
import { runManager } from '../core/RunManager.js';
import { isShot } from '../combat/Sharpshooter.js';
import { HudArt, atlas } from './HudArt.js';

const ivory = '#f6e8ca';
const gold = '#ffdb95';
const serif = 'Constantia';
const left = 286;
const right = 1634;
const barY = 801;
const skillY = 897;

// Presentation only. CombatView and ShotPanel still own the input and the combat state.
export class CombatHud extends HudArt {
    health(view, player) {
        const x = player ? left : right;
        const bar = view.createHealthBar(x, barY, 336, 15, 0xd95149, player);
        bar.bg.setStrokeStyle().setFillStyle(0x371c29);
        bar.container.addAt(this.art('shade', 0, 6, 600, 270), 0);
        const label = player ? heroLoadout(runManager.selectedHeroId, runManager.specialization).styleName
            : view.combatManager.enemy.name;
        const name = this.text(-167, -30, label, 'bold 25px ' + serif);
        if (name.width > 228) name.setScale(228 / name.width);
        bar.container.add(name);
        bar.text.setPosition(166, -29).setOrigin(1, 0.5).setFont('bold 26px Calibri').setColor(ivory);
        bar.statusContainer.setY(0);
        return bar;
    }

    // Keep the left side of the first row clear for Mana, including a projected cost.
    playerStatusPosition(index, quiver = false) {
        // The Huntress uses the entire Mana row for arrow count and discount controls.
        if (quiver) return { x: -160 + (index % 6) * 50, y: 88 + Math.floor(index / 6) * 46 };
        const row = index < 4 ? 0 : 1 + Math.floor((index - 4) / 6);
        const column = row ? (index - 4) % 6 : index;
        return { x: 126 - column * 50, y: 38 + row * 46 };
    }

    // Share the row under enemy HP with the live technique, including its tooltip hit area.
    enemyStatusPosition(view, index) {
        const leftEdge = -view.enemyHPBar.maxWidth / 2 + 8;
        const badge = view.techniqueBadge?.root;
        let start = leftEdge;
        if (badge?.visible) {
            const area = badge.input.hitArea;
            start = badge.x + area.x + area.width + 8;
        } else if (this.shuffle?.visible && view.intentContainer.visible) {
            start += 62;
        }
        const spacing = 50;
        const columns = Math.max(0, Math.floor((-leftEdge - start + 10) / spacing));
        if (index < columns) return { x: start + index * spacing, y: 42 };
        return { x: leftEdge + (index - columns) * spacing, y: 88 };
    }

    setupIntent(view) {
        const { intentContainer, intentText } = view;
        const area = this.add.zone(0, 0, 134, 64).setInteractive({ useHandCursor: true });
        view.bindIntentTooltip(area);
        intentContainer.add(area);
        intentText.setFont('bold 32px Calibri').setOrigin(0.5).setStroke('#090e1b', 2);
    }

    intent(view, intent, technique) {
        const { intentContainer, intentText, intentIcon, intentEmoji, techniqueBadge } = view;
        const attack = intent.type === 'ATTACK';
        const block = intent.type === 'DEFEND' || intent.type === 'BLOCK';
        const strength = intent.effect === 'STRENGTH';
        const boosted = intent.technique === 'BLOOD_HUNT' && technique && !technique.countered;
        const offset = view.combatManager.enemyId === 'wolf' ? 10 : -12;
        intentContainer.setPosition(view.rightX, Math.max(270, view.intentBaseY + offset));
        intentIcon.setAlpha(technique?.cancelled ? 0.42 : 1);
        if (strength) {
            const texture = techniqueTexture(this.scene, 'STRENGTH');
            intentEmoji.setVisible(false);
            intentIcon.setVisible(true).setTexture(texture).clearTint();
        } else if (attack || (block && !technique?.recoil)) {
            intentEmoji.setVisible(false);
            intentIcon.setVisible(true).setTexture(attack ? ASSETS.SWORD : ASSETS.SHIELD).clearTint();
            if (block && !intentText.text) intentText.setText('0');
        }
        // Recoil is damage to the enemy. A sword would imply an incoming hit.
        if (technique?.recoil) intentIcon.setVisible(false);
        const x = intentText.text ? -23 : 0;
        intentIcon.setPosition(x, 0).setDisplaySize(47, 47);
        intentEmoji.setPosition(x, 0).setFontSize(28);
        intentText.setPosition(technique?.recoil ? 0 : 25, 0);
        const tone = strength ? gold : technique?.recoil ? '#98e4c5' : '#a2deed';
        intentText.setColor(attack ? (boosted ? '#ff9274' : '#ffbc97') : tone);

        // Earthquake has a second effect but no counterplay badge.
        const shuffle = intent.effect === 'SHUFFLE';
        if (shuffle && !this.shuffle) {
            const texture = techniqueTexture(this.scene, 'SHUFFLE');
            this.shuffle = this.add.image(right - 140 - intentContainer.x, barY + 45 - intentContainer.y, texture)
                .setDisplaySize(46, 46).setInteractive({ useHandCursor: true });
            intentContainer.add(this.shuffle);
            view.bindIntentTooltip(this.shuffle);
        }
        this.shuffle?.setVisible(shuffle);

        this.technique = technique;
        if (technique) this.techniqueStrip(techniqueBadge, intent, technique);
    }

    techniqueStrip(badge, intent, technique) {
        const { root, targets, glyph, progress } = badge;
        if (!this.frames) {
            root.setPosition(-140, 45);
            this.frames = this.add.graphics();
            this.effectValue = this.text(0, 0, '', 'bold 22px Calibri');
            this.pulseIcon = this.add.image(0, 0, techniqueTexture(this.scene, 'HEART_PULSE')).setDisplaySize(30, 30);
            root.addAt(this.frames, 0);
            root.add([this.effectValue, this.pulseIcon]);
            progress.setFont('bold 19px Calibri').setOrigin(0, 0.5).setPosition(34, 0);
        }
        glyph.setY(0).setDisplaySize(48, 48);
        const wolf = intent.technique === 'BLOOD_HUNT';
        if (wolf) {
            const frame = technique.countered ? 'fang_gray' : 'fang';
            glyph.setTexture(atlas, frame).setDisplaySize(57, 57);
        }

        // Framed gems are match objectives. The unframed gem above the fighter is the action.
        const border = this.frames.clear();
        let cursor = 34 + (technique.progress ? progress.width + 12 : 0);
        for (const target of targets) {
            if (!target.visible) continue;
            border.fillStyle(0x101e29, 0.94).fillRoundedRect(cursor, -20, 40, 40, 5);
            border.lineStyle(1.5, 0xb9a57c).strokeRoundedRect(cursor, -20, 40, 40, 5);
            target.setPosition(cursor + 20, 0).setDisplaySize(35, 35);
            cursor += 49;
        }

        const charge = technique.charge;
        this.pulseIcon.setVisible(!!charge);
        if (charge) {
            border.lineStyle(1, 0x9b8664).lineBetween(cursor + 4, -15, cursor + 4, 15);
            this.pulseIcon.setPosition(cursor + 34, 0);
            cursor += 54;
        }
        const value = wolf ? intent.bonus : charge?.bonus;
        this.effectValue.setVisible(value !== undefined);
        if (value !== undefined) {
            this.effectValue.setX(cursor).setText('+' + value);
            this.effectValue.setColor(technique.countered ? '#bcbcc2' : wolf ? '#ffa17f' : '#f1b1ed');
            cursor += this.effectValue.width + 9;
        }
        root.input.hitArea.width = cursor + 30;
    }

    showTechniqueTooltip(view) {
        const { tooltipContainer, tooltipBg, intentContainer, intentText, combatManager } = view;
        const { name, hint, description } = this.technique;
        const intent = combatManager.enemy.currentIntent;
        const wolf = intent.technique === 'BLOOD_HUNT';
        const width = 514;
        view.clearTooltipContent();
        const title = this.text(17, 24, name, 'bold 24px ' + serif, gold);
        const attack = intent.type === 'ATTACK';
        const weak = attack && !this.technique.cancelled
            && combatManager.enemy.statusManager.getStack(STATUS_TYPES.WEAKNESS);
        const damage = intentText.text + ' DMG' + (weak ? ' · Weakness' : '');
        const summary = attack ? damage : view.currentIntentTooltip.split('\n')[0];
        const amount = this.text(width - 17, 24, summary, 'bold 22px Calibri', attack ? '#ffb28d' : '#a2deed');
        amount.setOrigin(1, 0.5);
        const line = this.add.rectangle(width / 2, 46, width - 34, 1, 0x526160);
        const body = this.text(17, 56, description, '21px Calibri', '#f4e9d8').setOrigin(0);
        body.setWordWrapWidth(width - 34);
        const state = wolf && !this.technique.countered ? 'Bonus included in the attack' : hint;
        const note = this.text(17, body.y + body.height + 6, state, 'bold 20px Calibri', '#9de3d5').setOrigin(0);
        note.setWordWrapWidth(width - 34);
        const height = note.y + note.height + 12;
        tooltipBg.setSize(width, height);
        tooltipContainer.add([title, amount, line, body, note]);
        tooltipContainer.setPosition(right - width / 2, Math.max(76, intentContainer.y - 44 - height));
        tooltipContainer.setVisible(true);
    }

    damagePreview(root, y, damage) {
        const x = 1335;
        const ink = this.add.graphics().setPosition(x, y);
        ink.fillStyle(0x0d1822, 0.94).fillPoints([
            { x: 0, y: -40 }, { x: 154, y: -40 }, { x: 136, y: -26 },
            { x: 145, y: -28 }, { x: 113, y: 38 }, { x: 0, y: 38 }
        ], true);
        ink.lineStyle(2, 0xddc080).lineBetween(0, 38, 113, 38);
        root.add([
            ink, this.text(x + 13, y - 13, damage + ' DMG', 'bold 26px ' + serif, gold),
            this.text(x + 13, y + 15, 'First wave', '20px Calibri')
        ]);
    }

    toolbar(view) {
        const bar = view.actionBar;
        bar.setPosition(960, skillY);
        // Knight owns a draggable reserve and three reforge sockets in the same space.
        if (!view.combatManager.reserve) {
            const single = view.combatManager.player.skills.length === 1;
            bar.add(this.art('tray', 0, 0, single ? 320 : 534, 85));
        }
        view.manaIcon.setTexture(atlas, 'drop').setPosition(left - 155 - bar.x, barY + 38 - bar.y)
            .setDisplaySize(34, 34);
        view.manaText.setPosition(left - 135 - bar.x, barY + 38 - bar.y).setOrigin(0, 0.5)
            .setFont('bold 23px Calibri');
    }

    skill(id, index, single) {
        const data = SKILL_DATA[id];
        const second = index === 1;
        const container = this.add.container(single ? 0 : second ? 131 : -132, 0);
        const highlight = this.art('hover', 0, 0, 253, 76).setFlipX(second).setVisible(false);
        const bg = this.add.rectangle(0, 0, 250, 72, 0, 0).setInteractive({ useHandCursor: true });
        const icon = isShot(id) ? this.art(id, -94, 0, 64)
            : this.add.image(-94, 0, data.icon, data.frame).setDisplaySize(60, 60);
        const label = this.text(1, 0, data.name, 'bold 23px ' + serif).setOrigin(0.5);
        if (label.width > 121) label.setScale(121 / label.width);
        const badge = this.art('drop', 83, 0, 29);
        const badgeText = this.text(104, 0, '', 'bold 25px Calibri', '#e1c8ff').setOrigin(0.5);
        container.add([highlight, bg, icon, label, badge, badgeText]);
        if (data.shieldCost) {
            container.add(this.add.image(-15, 62, ASSETS.ICON_SHIELD).setDisplaySize(33, 33));
            container.add(this.text(5, 62, String(data.shieldCost), 'bold 22px Calibri'));
        }
        const button = { container, bg, icon, highlight, label, badge, badgeText };
        bg.on('pointerover', () => {
            button.hover = true;
            highlight.setVisible(true);
        });
        bg.on('pointerout', () => {
            button.hover = false;
            highlight.setVisible(button.active);
        });
        return button;
    }

    refreshSkill(btn, active, enabled) {
        btn.active = active;
        btn.container.setAlpha(enabled || active ? 1 : 0.55);
        btn.highlight.setFrame(active ? 'aim' : 'hover').setVisible(!!(active || btn.hover));
    }

    turns(view) {
        this.art('shade', 1630, 943, 580, 168).setDepth(97);
        this.endPlate = this.art('turn', 1730, 941, 160, 56).setDepth(98);
        view.endTurnBtn.setPosition(1725, 941).setText('End Turn').setFont('bold 23px ' + serif)
            .setColor(ivory).setBackgroundColor(null).setPadding(24, 11);
        view.endTurnBtn.on('pointerover', () => this.endPlate.setTint(0xffcd86));
        view.endTurnBtn.on('pointerout', () => this.endPlate.clearTint());
        view.movesText.setPosition(1629, 941);
        view.bonusMovesText.setPosition(1630, 980);
        this.pips = [];
    }

    // The projected cost is paid before any matches, bonuses or cascades resolve.
    resources(view, panel, price) {
        const { currentMoves, player, arrows } = view.combatManager;
        const spend = (value, cost, cap) => cost ? `${value} → ${value - cost}` : `${value} / ${cap}`;
        view.manaText.setText(spend(player.mana, price?.mana, GAME_SETTINGS.MAX_MANA));
        if (panel) panel.title.setText(spend(arrows, price?.arrow, QUIVER.capacity));
        const count = currentMoves === 1 ? 'move' : 'moves';
        view.movesText.setText(price ? `${currentMoves} → ${currentMoves - 1}` : `${currentMoves} ${count}`);
        const slots = view.combatManager.maxMoves + view.combatManager.bonusMoves;
        while (this.pips.length < slots) {
            this.pips.push(this.art('pip', 0, 941, 25).setDepth(100));
        }
        this.pips.forEach((pip, i) => {
            pip.setVisible(i < slots).setX(1500 - 21 * (slots - 1 - i));
            pip.setAlpha(i < currentMoves ? 1 : 0.2);
            pip.setTint(price && i === currentMoves - 1 ? 0xffb76b : 0xffffff);
        });
    }
}
