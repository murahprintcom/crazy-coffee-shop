import Phaser from 'phaser';
import { PALETTE, hex } from './palette';
import { FONT, makeText } from './text';
import { VIEW } from './view';

const DURATION = 1400;

/** Mesej kecil yang muncul sekejap kemudian hilang. */
export function toast(scene: Phaser.Scene, x: number, y: number, msg: string, color: string = PALETTE.cream): void {
  const txt = makeText(scene, x, y, msg, {
    fontSize: FONT.normal,
    color,
    align: 'center',
    wordWrapWidth: VIEW.W - 20,
  })
    .setOrigin(0.5)
    .setDepth(40);
  const bg = scene.add
    .rectangle(x, y, txt.width + 10, txt.height + 4, hex(PALETTE.uiDark))
    .setStrokeStyle(1, hex(color))
    .setDepth(39);
  scene.tweens.add({
    targets: [txt, bg],
    y: y - 14,
    alpha: 0,
    delay: DURATION * 0.6,
    duration: DURATION * 0.4,
    onComplete: () => {
      txt.destroy();
      bg.destroy();
    },
  });
}
