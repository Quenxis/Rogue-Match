import { BLOODSTONE, QUIVER, SKILL_DATA } from '../core/Constants.js';
import { previewSwap, previewStrike } from '../combat/MatchPreview.js';
import { shapeTargets, SPECIALS } from '../logic/SpecialGems.js';
import { SHAPES } from '../logic/ShapeGems.js';
import { gemTexture } from './SpecialGemArt.js';
import { drawFocus, drawGroups, previewGroups } from './MovePreviewArt.js';
import { blastColor } from './BlastArt.js';
import { runManager } from '../core/RunManager.js';

const label = key => key === 'currentHP' ? 'HP' : key[0].toUpperCase() + key.slice(1).toLowerCase().replace('_', ' ');
const amounts = changes => Object.entries(changes).map(([key, n]) => `${n > 0 ? '+' : '−'}${Math.abs(n)} ${label(key)}`);

// Keep the full breakdown for anything beyond the shot cost and one direct HP loss.
export function simpleShotDamage(result) {
    if (!result.shot || result.excessMana || result.budget?.length
        || result.groups.length !== 1 || result.perfectShot || result.moves || result.interest
        || result.possibleCrit || result.randomConversion || result.technique || result.opportunity
        || result.notes.length || result.sources.length || result.special.blasts.length || result.special.unlocks.length
        || Object.keys(result.player).some(key => key !== 'mana')
        || (result.player.mana ?? 0) !== -result.shot.mana || Object.keys(result.enemy).length !== 1) return null;
    return result.enemy.currentHP < 0 ? -result.enemy.currentHP : null;
}

export class MatchPreviewView {
    constructor(view) {
        this.view = view;
        this.scene = view.scene;
        this.hidden = new Map();
        this.projected = new Map();
    }

    // Keep the live sprite and hit area in place. Zero alpha would disable Phaser hit testing.
    conceal(sprite) {
        if (!this.hidden.has(sprite)) this.hidden.set(sprite, sprite.alpha);
        sprite.setAlpha(0.001);
    }

    select({ r, c, sprite }) {
        const { scene, view } = this;
        const fx = scene.add.graphics();
        this.selection = scene.add.container(0, 0, [fx]);
        view.tokenContainer.add(this.selection);
        drawFocus(fx, view, { r, c }, true);
        const tile = scene.gridLogic.getItemAt(r, c);
        if (tile.isLocked || tile.isTrash || tile.type === BLOODSTONE.type) return;
        this.conceal(sprite);
        const { x, y, scaleX, texture } = sprite;
        const shadow = scene.add.image(x + 1, y + 5, texture.key).setTintFill(0).setAlpha(0.72);
        const raised = scene.add.image(x, y - 3.5, texture.key);
        this.selection.add([shadow.setScale(scaleX * 1.03), raised.setScale(scaleX * 1.034)]);
    }

    clear(deselect = false) {
        this.scene.combatView?.brewPanel?.highlight();
        this.root?.destroy();
        this.root = null;
        this.projection?.destroy();
        this.projection = null;
        this.projected.clear();
        for (const [sprite, alpha] of this.hidden) {
            if (!deselect && sprite === this.view.selectedTile?.sprite) continue;
            if (sprite.active) sprite.setAlpha(alpha);
            this.hidden.delete(sprite);
        }
        if (deselect) {
            this.selection?.destroy();
            this.selection = null;
        } else if (this.selection?.active) {
            this.selection.setVisible(true);
        }
    }

    show(sprite) {
        if (this.scene.combatView?.ragePanel?.targeting) return;
        this.clear();
        const { selectedTile, scene, isInputLocked } = this.view;
        const { combatManager: combat, gridLogic: grid } = scene;
        if (isInputLocked || grid.pendingResolution || !combat?.canInteract()) return;
        const target = { r: sprite.getData('row'), c: sprite.getData('col') };
        if (combat.skillSystem.targetSkill === 'TALON_STRIKE') {
            this.drawPreview(previewStrike(combat, grid, target.r, target.c));
            return;
        }
        if (!selectedTile) {
            const item = grid.getItemAt(sprite.getData('row'), sprite.getData('col'));
            if (!item?.special && !item?.infected) return;
            const shape = SHAPES[item.special];
            const spec = item.special ? shape ?? SPECIALS[item.type]
                : { name: 'Infected', description: 'Clear this gem to apply 2 Toxin.', color: 0xbdee6a };
            const top = (scene.opportunityView?.visible ? 272 : 101) + (scene.combatHud ? 55 : 0);
            this.root = scene.add.container(0, 0).setDepth(180);
            const title = scene.add.text(58, top + 16, spec.name, { font: 'bold 28px Georgia', color: '#ffe6ad' });
            const compass = item.special && ['SWORD', 'MANA'].includes(item.type)
                && runManager.hasRelic('twisted_compass');
            const hint = shape ? ' Swap with any movable neighbor for 1 move, match it or hit it with a blast.'
                : compass ? ' Move it into a match to aim along your swap.' : '';
            const desc = scene.add.text(58, top + 62, spec.description + hint, {
                font: '23px Arial', color: '#f1f5ff', wordWrap: { width: 440 }
            });
            const box = scene.add.rectangle(34, top, 488, desc.height + 86, 0x101b2a, 0.97)
                .setOrigin(0).setStrokeStyle(2, shape ? blastColor(item.type) : spec.color);
            this.root.add([box, title, desc]);
            if (shape) {
                const frame = scene.add.graphics();
                this.root.add(frame);
                const targets = shapeTargets(grid.grid, target.r, target.c)
                    .filter(({ r, c }) => grid.grid[r][c].type !== BLOODSTONE.type);
                const locked = ({ r, c }) => grid.grid[r][c].isLocked;
                drawGroups(frame, this.view, previewGroups([], {
                    triggers: [{ shape: item.special, type: item.type, targets }],
                    blasts: targets.filter(tile => !locked(tile)), unlocks: targets.filter(locked)
                }));
            }
            return;
        }
        if (combat.currentMoves <= 0 || !selectedTile.sprite.scene) return;
        if (Math.abs(selectedTile.r - target.r) + Math.abs(selectedTile.c - target.c) !== 1) return;
        this.drawPreview(previewSwap(combat, grid, selectedTile, target));
    }

    drawPreview(result) {
        if (!result) return;
        const scene = this.scene;
        scene.combatView?.brewPanel?.highlight(result.recipe);

        this.root = scene.add.container(0, 0).setDepth(180);
        const frame = scene.add.graphics();
        this.root.add(frame);
        const damage = scene.combatHud && simpleShotDamage(result);
        if (damage) {
            const row = result.matches.reduce((sum, tile) => sum + tile.r, 0) / result.matches.length;
            const y = Math.max(175, Math.min(689, this.view.getY(row)));
            scene.combatHud.damagePreview(this.root, y, damage);
        } else {
            this.drawSummary(frame, result);
        }
        if (result.projectedSwap) this.drawSwap(frame, result);
        else if (!result.setup) this.drawHighlights(frame, result);
    }

    drawSwap(frame, { projectedSwap, matches, special }) {
        const { scene, view } = this;
        this.selection?.setVisible(false);
        this.projection = scene.add.container(0, 0);
        view.tokenContainer.add(this.projection);
        const creations = special.creations ?? [];
        const same = (a, b) => a.r === b.r && a.c === b.c;
        const project = ({ r, c, id }, texture) => {
            const copy = scene.add.image(view.getX(c), view.getY(r), texture);
            this.projection.add(copy.setScale((view.tileSize - 8) / Math.max(copy.width, copy.height)));
            this.projected.set(id, copy);
        };
        for (const cell of projectedSwap) {
            const sprite = view.sprites[cell.id];
            this.conceal(sprite);
            if (!creations.some(gem => same(gem, cell))) project(cell, sprite.texture.key);
        }
        for (const gem of creations) {
            const source = matches.find(tile => same(tile, gem));
            this.conceal(view.sprites[source.id]);
            project(source, gemTexture(gem));
        }
        drawGroups(frame, view, previewGroups(matches, special));
        drawFocus(frame, view, projectedSwap[1], false);
    }

    projectGem(r, c, texture) {
        const x = this.view.getX(c);
        const y = this.view.getY(r);
        const side = this.view.tileSize - 6;
        const gem = this.scene.add.image(x, y, texture);
        gem.setScale((side - 8) / Math.max(gem.width, gem.height));
        this.root.add([this.scene.add.rectangle(x, y, side, side, 0x0d1b27), gem]);
    }

    drawSummary(frame, result) {
        const scene = this.scene;
        const width = 498;
        const x = 56;
        const top = (scene.opportunityView?.visible ? 278 : 116) + (scene.combatHud ? 55 : 0);
        let y = top;
        const text = (left, top, value, size, color, wrap, bold = true) => {
            const line = scene.add.text(left, top, value, {
                font: `${bold ? 'bold ' : ''}${size}px Arial`, color, wordWrap: { width: wrap }, lineSpacing: 4
            }).setResolution(2);
            this.root.add(line);
            return line.height;
        };

        if (result.setup) {
            frame.fillStyle(0x0b141f, 0.96).fillRoundedRect(x - 24, top - 24, width, 105, 16);
            frame.lineStyle(2, 0xb8915a).strokeRoundedRect(x - 24, top - 24, width, 105, 16);
            text(x, y, 'PHANTOM GLOVES  ·  SETUP', 20, '#eac281', 442);
            const price = result.cost ? '1 move' : 'Free · once per battle';
            const warning = result.bleedGain ? `  ·  +${result.bleedGain} Bleed` : '';
            text(x, y + 34, price + '  ·  No match' + warning, 24, result.bleedGain ? '#ffa68f' : '#9ee5d5', 442);
            return;
        }
        text(x, y, result.removed ? 'TALON STRIKE  ·  FIRST WAVE' : 'FIRST WAVE', 20, '#eac281', 420);
        let cursor = x + 170;
        for (const { type, count } of result.groups) {
            if (cursor > x + width - 95) {
                y += 40;
                cursor = x + 170;
            }
            const icon = scene.add.image(cursor, y + 11, type);
            icon.setScale(37 / Math.max(icon.width, icon.height));
            this.root.add(icon);
            text(cursor + 24, y - 2, '×' + count, 24, '#f8ead6', 68);
            cursor += 100;
        }
        y += 47;

        if (result.exchange) {
            const { next } = result.exchange;
            const gem = scene.add.image(x + 298, y + 10, next);
            gem.setScale(38 / Math.max(gem.width, gem.height));
            this.root.add(gem);
            text(x, y, '1 move    ·    New reserve', 22, '#9de8d9', 280);
            text(x + 327, y, next[0] + next.slice(1).toLowerCase(), 22, '#ffde96', 120);
            y += 43;
        }
        if (result.shot) {
            const { mana, arrow, extended } = result.shot;
            const mode = extended ? 'EXTENDED' : 'COST';
            const cost = [mana + ' Mana', ...(arrow ? ['1 arrow'] : []), '1 move'].join('  ·  ');
            y += text(x, y, mode + '    ' + cost, 21, extended ? '#ffc182' : '#aedbff', 450) + 10;
            if (result.perfectShot) {
                const note = `PERFECT SHOT   ·   ${QUIVER.perfectDamage} base piercing`;
                y += text(x, y, note, 22, '#ffdc73', 450) + 10;
            }
        }
        const player = amounts(result.player);
        if (result.manaStored || result.excessMana) {
            const mana = '+' + result.manaStored + ' Mana → ' + result.manaAfter;
            const index = Object.keys(result.player).indexOf('mana');
            if (index < 0) player.push(mana);
            else player[index] = mana;
        }
        if (result.moves) player.push(`+${result.moves} move${result.moves === 1 ? '' : 's'}`);
        if (result.interest) player.push(`+${result.interest}% interest`);
        const enemy = amounts(result.enemy);
        const row = (title, items, color) => {
            if (!items.length) return;
            text(x, y + 4, title, 19, color, 90);
            y += text(x + 95, y, items.join('  ·  '), 24, '#fff8ec', width - 138) + 10;
        };
        row('YOU', player, '#7ce5cf');
        if (result.excessMana) {
            y += text(x, y, 'Over Mana cap   ·   ' + result.excessMana, 22, '#ffda91', 450) + 10;
        }
        if (result.budget?.length) {
            const prices = result.budget.map(({ id, cost }) => SKILL_DATA[id].name + ' (' + cost + ')');
            y += text(x, y, 'Mana covers   ·   ' + prices.join('  /  '), 22, '#97dfff', 450) + 10;
        }
        row('ENEMY', enemy, '#ff978b');
        if (!player.length && !enemy.length && !result.notes.length) {
            y += text(x, y, 'No stat change', 23, '#dadbd9', 440) + 10;
        }
        const notes = [...result.notes];
        if (result.rageChange) {
            const { from, to } = result.rageChange;
            notes.push(`Blood Rage   ${from} → ${to}`);
        }
        if (result.possibleCrit) notes.push('50% crit chance · shown without crit');
        if (result.randomConversion) notes.push('Random board effect after clearing');
        const { blasts, unlocks, combo } = result.special;
        const label = combo?.name ?? 'Blast';
        if (blasts.length) notes.push(`${label} · ${blasts.length} extra ${blasts.length === 1 ? 'tile' : 'tiles'}`);
        else if (combo) notes.push(label);
        if (unlocks.length) notes.push(`Unlock · ${unlocks.length} ${unlocks.length === 1 ? 'tile' : 'tiles'}`);
        if (result.technique) notes.push(result.technique);
        if (result.opportunity) notes.push(result.opportunity);
        for (const note of notes) y += text(x, y, note, 21, '#ffda91', width - 44, false) + 8;
        if (result.sources.length) {
            const sources = result.sources.slice(0, 5).join('  ·  ');
            const extra = result.sources.length > 5 ? `  +${result.sources.length - 5}` : '';
            y += text(x, y + 3, sources + extra, 20, '#afc8d6', width - 44, false) + 6;
        }
        frame.fillStyle(0x0b141f, 0.96).fillRoundedRect(x - 24, top - 24, width, y - top + 42, 16);
        frame.lineStyle(2, 0xb8915a, 0.85).strokeRoundedRect(x - 24, top - 24, width, y - top + 42, 16);
    }

    drawHighlights(frame, result) {
        const { blasts, unlocks } = result.special;
        // Skill and Reserve panels own their projections and targeting colors.
        const position = tile => result.shot
            ? { x: this.view.getX(tile.c), y: this.view.getY(tile.r) }
            : this.view.sprites[tile.id];
        const side = this.view.tileSize - 7;
        for (const tile of blasts.concat(unlocks)) {
            const gem = position(tile);
            if (!gem) continue;
            const left = gem.x - side / 2;
            const top = gem.y - side / 2;
            const tone = unlocks.includes(tile) ? 0x79dcff : 0xff7946;
            frame.fillStyle(tone, 0.24).fillRoundedRect(left, top, side, side, 12);
            frame.lineStyle(3, tone, 0.92).strokeRoundedRect(left, top, side, side, 12);
        }
        for (const match of result.matches) {
            const gem = position(match);
            if (!gem) continue;
            const left = gem.x - side / 2;
            const top = gem.y - side / 2;
            frame.fillStyle(0xffdf8f, 0.1).fillRoundedRect(left, top, side, side, 14);
            frame.lineStyle(3, 0xffdf8f, 0.9).strokeRoundedRect(left, top, side, side, 14);
        }
        for (const gem of result.special.creations ?? []) {
            this.projectGem(gem.r, gem.c, gemTexture(gem));
            const x = this.view.getX(gem.c);
            const y = this.view.getY(gem.r);
            this.root.add(this.scene.add.rectangle(x, y, side, side)
                .setStrokeStyle(4, SHAPES[gem.special].color));
        }
    }
}
