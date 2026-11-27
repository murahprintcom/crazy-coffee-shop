import Phaser from 'phaser';
import { VIEW, setupCamera } from '../ui/view';
import { getContext } from '../game';
import { PALETTE } from '../ui/palette';
import { FONT, makeText } from '../ui/text';

// Skrin tajuk ringkas. Tekan mana-mana untuk masuk Lab.
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const ctx = getContext(this);
    const { texts } = ctx;
    const { W: width, H: height } = VIEW;

    setupCamera(this);
    makeText(this, width / 2, height / 2 - 20, texts.ui('title'), {
      fontSize: FONT.huge,
      color: PALETTE.cream,
      bold: true,
      align: 'center',
      wordWrapWidth: width - 20,
    }).setOrigin(0.5);
    const tap = makeText(this, width / 2, height / 2 + 20, texts.ui('tap_to_start'), { fontSize: FONT.big, color: PALETTE.yellow }).setOrigin(
      0.5,
    );
    this.tweens.add({ targets: tap, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });

    this.input.once('pointerup', () => this.scene.start(ctx.state.day === 1 ? 'Lab' : 'Market'));
  }
}
