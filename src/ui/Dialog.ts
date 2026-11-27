import Phaser from 'phaser';
import { Button } from './Button';
import { PALETTE, hex } from './palette';
import { FONT, makeText } from './text';
import { VIEW } from './view';

export interface DialogButton {
  label: string;
  fill?: string;
  onClick: () => void;
}

/**
 * Kotak dialog di tengah skrin. Latar gelap menghalang tekan benda lain.
 * Setiap butang tutup dialog dulu, kemudian jalankan onClick.
 */
export function showDialog(scene: Phaser.Scene, message: string, buttons: DialogButton[]): () => void {
  const { W: width, H: height } = VIEW;
  const depth = 50;
  const parts: Phaser.GameObjects.GameObject[] = [];

  const shade = scene.add.rectangle(0, 0, width, height, hex(PALETTE.uiDark), 0.8).setOrigin(0, 0).setDepth(depth).setInteractive();
  parts.push(shade);

  const panelW = width - 30;
  const msg = makeText(scene, width / 2, 0, message, {
    fontSize: FONT.normal,
    align: 'center',
    wordWrapWidth: panelW - 16,
  })
    .setOrigin(0.5, 0)
    .setDepth(depth + 2);
  const btnH = 36;
  const panelH = msg.height + 16 + buttons.length * (btnH + 6) + 8;
  const panelY = (height - panelH) / 2;
  msg.setY(panelY + 10);

  const panel = scene.add
    .rectangle(width / 2, panelY, panelW, panelH, hex(PALETTE.brown1))
    .setOrigin(0.5, 0)
    .setStrokeStyle(2, hex(PALETTE.beige))
    .setDepth(depth + 1);
  parts.push(panel, msg);

  const close = () => {
    parts.forEach((p) => p.destroy());
  };

  buttons.forEach((b, i) => {
    const y = panelY + msg.height + 18 + i * (btnH + 6);
    const btn = new Button(scene, 30, y, width - 60, btnH, b.label, () => {
      close();
      b.onClick();
    }, { fill: b.fill ?? PALETTE.brown2 });
    btn.bg.setDepth(depth + 2);
    btn.label.setDepth(depth + 3);
    parts.push(btn.bg, btn.label);
  });

  return close;
}
