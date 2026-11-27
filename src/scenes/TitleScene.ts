import Phaser from 'phaser';
import type { TextData } from '../data/types';
import { COLORS } from '../ui/palette';

// Skrin tajuk ringkas (placeholder M0)
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create(): void {
    const text = this.cache.json.get('text') as TextData;
    const { width, height } = this.scale;

    this.cameras.main.setBackgroundColor(COLORS.uiDark);
    this.add
      .text(width / 2, height / 2 - 20, text.ui.title, { fontFamily: 'monospace', fontSize: '24px', color: COLORS.cream })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 20, text.ui.tap_to_start, { fontFamily: 'monospace', fontSize: '12px', color: COLORS.yellow })
      .setOrigin(0.5);
  }
}
