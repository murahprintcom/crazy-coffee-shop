import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { PALETTE } from './palette';
import { STICKER_SHADOW, drawSticker } from './sticker';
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
 * Butang gaya "Sticker Komik": garis luar tebal + bayang keras; bila ditekan
 * muka butang "lekat" ke bawah. Ditekan dengan tap atau klik.
 * (x, y) = sudut kiri atas; bayang dilukis di dalam kotak w×h. Saiz minimum 32x32 ikut CLAUDE.md.
 */
export class Button {
  /** Bekas grafik butang (x, y = sudut kiri atas; width/height = saiz butang). */
  readonly bg: Phaser.GameObjects.Container;
  readonly label: Phaser.GameObjects.Text;
  private readonly gfx: Phaser.GameObjects.Graphics;
  private enabled = true;
  private selected = false;
  private pressed = false;
  private fill: string;
  private readonly stroke: string;
  private readonly labelOffsetY: number;
  private readonly sound: boolean;
  private readonly w: number;
  private readonly h: number;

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
    this.fill = opts.fill ?? PALETTE.brown2;
    this.stroke = opts.stroke ?? PALETTE.outline;
    this.labelOffsetY = opts.labelOffsetY ?? 0;
    this.sound = opts.sound ?? true;
    this.w = w;
    this.h = h;
    this.gfx = scene.add.graphics();
    this.bg = scene.add.container(x, y, [this.gfx]).setSize(w, h);
    this.label = makeText(scene, 0, 0, text, {
      fontSize: opts.fontSize ?? FONT.normal,
      color: opts.textColor ?? PALETTE.cream,
      align: 'center',
      wordWrapWidth: w - 6,
    })
      .setOrigin(0.5)
      .setStroke(PALETTE.outline, 3);

    // Container: Phaser tambah displayOrigin (= separuh saiz) pada titik sentuh sebelum
    // semak hitArea, jadi kotak sentuh mesti dianjak w/2, h/2 supaya tepat atas butang.
    this.bg.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(w / 2, h / 2, w, h),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });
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
    this.redraw();
  }

  setText(text: string): this {
    this.label.setText(text);
    return this;
  }

  setFill(color: string): this {
    this.fill = color;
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
    const g = this.gfx;
    g.clear();
    const off = !this.enabled ? 0 : this.pressed ? STICKER_SHADOW : 0;
    drawSticker(g, 0, 0, this.w, this.h, this.enabled ? this.fill : PALETTE.greyDark, {
      pressed: this.pressed && this.enabled,
      shadow: this.enabled,
      selected: this.selected,
      stroke: this.enabled ? this.stroke : PALETTE.grey,
      outline: this.w >= 24 && this.h >= 24 ? 2 : 1,
    });
    this.label.setAlpha(this.enabled ? 1 : 0.45);
    // Muka butang = kotak tolak bayang; teks di tengah muka
    const cx = this.bg.x + (this.w - STICKER_SHADOW) / 2 + off;
    const cy = this.bg.y + (this.h - STICKER_SHADOW) / 2 + off + this.labelOffsetY;
    this.label.setPosition(cx, cy);
  }
}
