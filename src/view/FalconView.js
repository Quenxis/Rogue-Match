import { PREY, SKILLS } from '../core/Constants.js';
import { canTarget } from '../combat/Falconer.js';
import { drawMarkLight, swoop } from './FalconFlight.js';
import { arrive, hunt, registerScout, ARRIVAL_MS, HUNT_MS, MARK_MS, SCOUT } from './FalconScout.js';
import { dive, poseFalcon, stopPreview, takeOffFromGem } from './TalonStrikePreview.js';

const gold = 0xffc15a;
const ink = 0x101923;

function claws(g, x, y, age) {
    if (age >= 0 && age < 300) {
        const pulse = Math.sin(Math.PI * age / 300);
        g.fillStyle(gold, pulse * 0.9).fillRoundedRect(x - 18, y - 17, 36, 34, 9);
    }
    g.fillStyle(ink, 0.96).fillRoundedRect(x - 15, y - 14, 30, 28, 8);
    g.lineStyle(1.5, 0xc48131).strokeRoundedRect(x - 15, y - 14, 30, 28, 8);
    const spread = age >= 0 ? Math.max(0, 1 - age / 260) : 0;
    for (let i = -1; i <= 1; i++) {
        const a = x + i * (7 + spread * 6);
        const h = (i === 0 ? 11 : 8) + spread * 6;
        g.fillStyle(i === 0 ? 0xfff1a3 : gold).fillTriangle(a - 6, y - h, a + 3, y + h, a + 1, y - 3);
    }
}

export class FalconView {
    constructor(scene) {
        this.scene = scene;
        this.sparks = scene.add.graphics().setDepth(121);
        registerScout(scene.textures);
        this.light = scene.add.graphics().setDepth(116);
        this.lights = new Map();
        this.marks = scene.add.graphics().setDepth(16);
        const frame = scene.add.graphics();
        frame.fillStyle(ink, 0.95).fillRoundedRect(0, 0, 458, 127, 14);
        frame.lineStyle(2, 0xaa8255).strokeRoundedRect(0, 0, 458, 127, 14);
        claws(frame, 34, 29);
        this.panel = scene.add.container(73, 862, [frame]).setDepth(100);
        const line = (x, y, font, color) => {
            const text = scene.add.text(x, y, '', { font, color }).setOrigin(0, 0.5).setResolution(2);
            this.panel.add(text);
            return text;
        };
        this.title = line(61, 29, 'bold 24px Georgia', '#ffe4b2');
        this.hint = line(20, 70, '22px Arial', '#edf4f9');
        this.detail = line(20, 101, '19px Arial', '#e4c799');
        const skills = scene.combatManager.skillSystem;
        skills.onDive = target => {
            this.flight = null;
            return dive(scene, target);
        };
        skills.onHunt = ({ id, c }) => {
            const side = c < scene.gridView.cols / 2 ? -1 : 1;
            const hunting = this.start({ kind: 'hunt', id, side, duration: HUNT_MS });
            this.lights.set(id, hunting ? 110 - MARK_MS : 0);
        };
        this.cancel = () => {
            if (skills.targetSkill) {
                scene.gridView.matchPreview.clear();
                skills.execute(skills.targetSkill);
            }
        };
        scene.input.keyboard.on('keydown-ESC', this.cancel);
        scene.events.once('shutdown', () => scene.input.keyboard.off('keydown-ESC', this.cancel));
        const arriving = this.start({ kind: 'arrival', duration: ARRIVAL_MS });
        let delay = arriving ? ARRIVAL_MS - 395 : 0;
        for (const id of scene.combatManager.prey.ids) {
            this.lights.set(id, -delay);
            delay += 130;
        }
    }

    get isResolvingAction() {
        return this.flight?.kind === 'hunt' || this.flight?.kind === 'bonus';
    }

    start(flight) {
        stopPreview(this.scene.gridView);
        if (!this.scene.textures.exists('falcon_strike') || this.flight?.kind === 'bonus') return false;
        if (['arrival', 'hunt'].includes(flight.kind) && !this.scene.textures.exists(SCOUT)) return false;
        this.flight = { ...flight, age: 0 };
        return true;
    }

    victory() {
        this.start({ kind: 'victory', duration: 790 });
    }

    attack(tint) {
        const from = takeOffFromGem(this.scene.gridView);
        const contact = from ? 430 : 335;
        return this.start({ kind: 'bonus', from, contact, tint, duration: contact + 570 });
    }

    updateFlight(delta) {
        this.idle = (this.idle ?? 0) + delta;
        const skills = this.scene.combatManager.skillSystem;
        if (this.idle > 19000 && !skills.diving && !this.flight && !skills.targetSkill) {
            this.start({ kind: 'shadow', duration: 980 });
        }
        const flight = this.flight;
        this.sparks.clear();
        this.light.clear();
        this.bird?.setVisible(false);
        if (!flight) return;
        if (flight.kind === 'hunt' && !this.scene.combatManager.prey?.ids.has(flight.id)) {
            this.flight = null;
            return;
        }
        this.idle = 0;
        flight.age += delta;
        const { age, duration, kind } = flight;
        if (age >= duration) {
            this.flight = null;
            return;
        }
        const view = this.scene.combatView;
        const bird = this.bird ??= this.scene.add.image(0, 0, 'falcon_strike', 0);
        bird.setVisible(true).setDepth(115).clearTint().setAngle(0).setAlpha(1);
        if (kind === 'arrival') return arrive(bird, view, age);
        if (kind === 'hunt') {
            const sprite = this.scene.gridView.sprites[flight.id];
            if (sprite?.visible) hunt(bird, sprite, this.light, age, flight.side);
            else bird.setVisible(false);
            return;
        }

        if (bird.texture.key === SCOUT) bird.setTexture('falcon_strike', 0);
        if (kind === 'bonus') return swoop(bird, flight, view, this.sparks);
        const u = age / duration;
        const px = -145 + (this.scene.scale.width + 290) * u;
        const dy = (px - 365) / 490;
        poseFalcon(bird, [0, 1, 5, 6, 7, 8][Math.floor(u * 6)]);
        if (kind === 'shadow') {
            bird.setPosition(px, view.groundY - 28 + 26 * dy);
            bird.setDepth(0.5).setTintFill(0x04080b).setAlpha(0.26).setScale(0.42, 0.15);
        } else {
            bird.setPosition(px, 280 - 165 * Math.min(1, dy * dy)).setScale(0.36);
        }
    }

    update(delta) {
        this.updateFlight(delta);
        const { combatManager: combat, gridView, gridLogic } = this.scene;
        const { prey, skillSystem } = combat;
        const mode = skillSystem.targetSkill;
        const g = this.marks.clear();
        this.panel.setVisible(!!prey);
        for (const [id, age] of this.lights) {
            if (!prey?.ids.has(id) || age >= 380) this.lights.delete(id);
            else this.lights.set(id, age + delta);
        }
        if (!prey) return;
        const done = prey.caught >= PREY.count;
        if (prey.caught > (this.lastCount ?? 0)) {
            this.scene.tweens.add({
                targets: this.title, scale: 1.09, duration: 145, yoyo: true, ease: 'Sine.easeOut'
            });
        }
        if (prey.caught !== this.lastCount) {
            this.lastCount = prey.caught;
            this.title.setColor(done ? '#ffd064' : '#ffe4b2');
            this.title.setText(`Marked Prey     ${Math.min(prey.caught, PREY.count)} / ${PREY.count}`);
        }
        if (mode) {
            this.hint.setText(mode === SKILLS.HUNT ? 'Choose an unmarked gem.' : 'Choose a marked gem to strike.');
            this.detail.setText('Esc or click the skill again to cancel.');
        } else {
            this.hint.setText(`Match / strike ${PREY.direct}  ·  Blast ${PREY.blast}  ·  Piercing`);
            this.detail.setText(done ? 'Bonus attack triggered this turn.'
                : `Catch ${PREY.count} this turn for a bonus hit of ${PREY.bonus} DMG.`);
        }
        if (mode) {
            for (const row of gridLogic.grid) {
                for (const tile of row) {
                    const sprite = gridView.sprites[tile.id];
                    if (!sprite) continue;
                    if (!canTarget(prey, mode, tile)) {
                        g.fillStyle(0x060b15, 0.63).fillRoundedRect(sprite.x - 42, sprite.y - 42, 84, 84, 9);
                    } else if (mode === SKILLS.TALON_STRIKE) {
                        g.lineStyle(3, gold).strokeRoundedRect(sprite.x - 41, sprite.y - 41, 82, 82, 14);
                    }
                }
            }
        }
        for (const id of prey.ids) {
            const sprite = gridView.sprites[id];
            if (!sprite?.visible) continue;
            const x = sprite.x - 27;
            const y = sprite.y - 26;
            if (this.lights.has(id)) drawMarkLight(g, x, y, this.lights.get(id));
            claws(g, x, y, this.lights.get(id));
        }
    }
}
