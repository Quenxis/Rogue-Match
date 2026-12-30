import { primaryAction } from '../view/PointerInput.js';
import { runManager } from '../core/RunManager.js';
import { rewardService } from '../logic/RewardService.js';
import { TopBar } from '../view/TopBar.js';
import { treasureChest } from '../view/TreasureChest.js';
import { action, backdrop, caption, crest } from '../view/RouteUI.js';

export class TreasureScene extends Phaser.Scene {
    constructor() {
        super('TreasureScene');
    }

    create() {
        const x = this.scale.width / 2;
        const forest = runManager.currentActIndex === 1;
        backdrop(this, 0.5);
        this.topBar = new TopBar(this);
        this.topBar.setTitle('Treasure');
        caption(this, x, 185, runManager.currentAct.name.toUpperCase(), 'bold 22px Arial', '#efd399');
        caption(this, x, 253, forest ? 'The Verdant Cache' : 'The Gaoler’s Hoard',
            'bold 58px Georgia', '#fff2d6');
        crest(this, x, 316);
        const open = treasureChest(this, x, 546, forest);
        const target = this.add.zone(x, 546, 438, 282).setInteractive({ useHandCursor: true });
        let opened = false;
        const reveal = () => {
            if (opened) return;
            opened = true;
            target.disableInteractive();
            button.setVisible(false);
            open();
            this.time.delayedCall(840, () => {
                const rewards = { choices: [rewardService.treasure()], gold: 0, mastery: false };
                this.scene.start('RewardScene', { treasure: true, rewards });
            });
        };
        const button = action(this, x, 831, 320, 'Open chest', reveal, true);
        target.on('pointerdown', primaryAction(reveal));
    }
}
