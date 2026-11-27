import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { PALETTE, hex } from './palette';
import { FONT, makeText } from './text';

export interface ButtonOptions {
  fill?: string;
  textColor?: string;
  fontSize?: number;
  stroke?: string;
  /** Anjak teks ke bawah (px) — untuk butang yang ada ikon di atas teks. */
  labelOffsetY?: number;
  /** Bunyi klik (default: ya). */
  sound?: boolean;
}

/**
 * Butang ringkas: kotak + teks. Ditekan dengan tap atau klik.
 * (x, y) = sudut kiri atas. Saiz minimum 32x32 ikut CLAUDE.md.
 */
export class Button {
  readonly bg: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
  private enabled = true;
  private selected = false;
  private pressed = false;
  private fill: number;
  private readonly labelOffsetY: number;
  private readonly sound: boolean;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    text: string,
    private onClick: () => void,
    opts: ButtonOptions = {},
  ) {
    this.fill = hex(opts.fill ?? PALETTE.brown2);
    this.labelOffsetY = opts.labelOffsetY ?? 0;
    this.sound = opts.sound ?? true;
    this.bg = scene.add.rectangle(x, y, w, h, this.fill).setOrigin(0, 0);
    this.bg.setStrokeStyle(1, hex(opts.stroke ?? PALETTE.outline));
    this.label = makeText(scene, x + w / 2, y + h / 2 + (opts.labelOffsetY ?? 0), text, {
      fontSize: opts.fontSize ?? FONT.normal,
      color: opts.textColor ?? PALETTE.cream,
      align: 'center',
      wordWrapWidth: w - 2,
    }).setOrigin(0.5);

    this.bg.setInteractive({ useHandCursor: true });
    this.bg.on('pointerdown', () => {
      if (!this.enabled) return;
      this.pressed = true;
      this.redraw();
    });
    this.bg.on('pointerout', () => {
      this.pressed = false;
      this.redraw();
    });
    this.bg.on('pointerup', () => {
      if (!this.enabled || !this.pressed) return;
      this.pressed = false;
      this.redraw();
      if (this.sound) playSfx('click');
      this.onClick();
    });
  }

  setText(text: string): this {
    this.label.setText(text);
    return this;
  }

  setFill(color: string): this {
    this.fill = hex(color);
    this.redraw();
    return this;
  }

  setEnabled(on: boolean): this {
    this.enabled = on;
    this.redraw();
    return this;
  }

  setSelected(on: boolean): this {
    this.selected = on;
    this.redraw();
    return this;
  }

  setVisible(on: boolean): this {
    this.bg.setVisible(on);
    this.label.setVisible(on);
    return this;
  }

  private redraw(): void {
    this.bg.setFillStyle(this.fill);
    this.bg.setAlpha(this.enabled ? 1 : 0.4);
    this.label.setAlpha(this.enabled ? 1 : 0.5);
    this.bg.setStrokeStyle(this.selected ? 2 : 1, hex(this.selected ? PALETTE.yellow : PALETTE.outline));
    const offset = this.pressed ? 1 : 0;
    this.label.setPosition(this.bg.x + this.bg.width / 2, this.bg.y + this.bg.height / 2 + offset + this.labelOffsetY);
  }
}
