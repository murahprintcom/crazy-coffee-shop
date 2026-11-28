import Phaser from 'phaser';
import { HUES, PALETTE, hex } from './palette';
import { VIEW } from './view';

// Gaya UI "Sticker Komik" (keputusan Hemsem, 28 Nov 2026 — docs/ui-proposal/):
// garis luar hitam tebal, bayang keras di kanan-bawah, jalur terang di atas & gelap di bawah.
// Semua dilukis DALAM kotak (x, y, w, h) yang diberi supaya susun atur lama tak berubah.

/** Tebal bayang keras (px). */
export const STICKER_SHADOW = 2;

/** Warna palette satu tona lebih terang (+1) atau gelap (-1). */
export function shade(color: string, dir: 1 | -1): string {
  const c = color.toLowerCase();
  for (const h of HUES) {
    const d = PALETTE[`${h}Dark`].toLowerCase();
    const b = PALETTE[h].toLowerCase();
    const l = PALETTE[`${h}Light`].toLowerCase();
    if (c === b) return dir > 0 ? l : d;
    if (c === d) return dir > 0 ? b : PALETTE.outline;
    if (c === l) return dir > 0 ? PALETTE.white : b;
  }
  if (c === PALETTE.outline) return dir > 0 ? PALETTE.greyDark : PALETTE.outline;
  return color;
}

export interface StickerOpts {
  /** Lukis bayang keras (default ya). */
  shadow?: boolean;
  /** Tebal garis luar (default 2). */
  outline?: number;
  /** Jalur terang/gelap atas & bawah (default ya). */
  bevel?: boolean;
  /** Cincin kuning di luar (baris "aku" / dipilih). */
  selected?: boolean;
  /** Anjak muka sticker (butang ditekan). */
  pressed?: boolean;
  /** Warna garis luar (default outline). */
  stroke?: string;
}

/** Lukis satu sticker ke dalam Graphics (koordinat tempatan). */
export function drawSticker(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: string, o: StickerOpts = {}): void {
  const s = o.shadow === false ? 0 : STICKER_SHADOW;
  const ol = o.outline ?? 2;
  const fw = w - s;
  const fh = h - s;
  const off = o.pressed ? s : 0;
  if (s && !o.pressed) {
    g.fillStyle(hex(PALETTE.outline));
    g.fillRect(x + s, y + s, fw, fh);
  }
  if (o.selected) {
    g.fillStyle(hex(PALETTE.outline));
    g.fillRect(x + off - 3, y + off - 3, fw + 6, fh + 6);
    g.fillStyle(hex(PALETTE.yellow));
    g.fillRect(x + off - 2, y + off - 2, fw + 4, fh + 4);
  }
  g.fillStyle(hex(o.stroke ?? PALETTE.outline));
  g.fillRect(x + off, y + off, fw, fh);
  g.fillStyle(hex(fill));
  g.fillRect(x + off + ol, y + off + ol, fw - 2 * ol, fh - 2 * ol);
  if (o.bevel !== false && fh - 2 * ol >= 8) {
    const band = fh - 2 * ol >= 20 ? 2 : 1;
    g.fillStyle(hex(shade(fill, 1)));
    g.fillRect(x + off + ol, y + off + ol, fw - 2 * ol, band);
    g.fillStyle(hex(shade(fill, -1)));
    g.fillRect(x + off + ol, y + off + fh - ol - band, fw - 2 * ol, band);
  }
}

/** Panel / baris senarai bergaya sticker. (x, y) = sudut kiri atas. */
export function stickerPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill: string, o: StickerOpts = {}): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  drawSticker(g, x, y, w, h, fill, o);
  return g;
}

/** Bar atas: banner kuning dengan garis bawah tebal. Teks di atasnya guna warna gelap. */
export function stickerTopBar(scene: Phaser.Scene, h: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(hex(PALETTE.outline));
  g.fillRect(0, 0, VIEW.W, h);
  g.fillStyle(hex(PALETTE.yellow));
  g.fillRect(0, 0, VIEW.W, h - 2);
  g.fillStyle(hex(PALETTE.yellowLight));
  g.fillRect(0, 0, VIEW.W, 2);
  g.fillStyle(hex(PALETTE.yellowDark));
  g.fillRect(0, h - 4, VIEW.W, 2);
  return g;
}

/** Warna teks atas bar atas. */
export const TOPBAR_TEXT = PALETTE.outline;

/** Bar bawah: jalur ungu dengan garis atas tebal. */
export function stickerBottomBar(scene: Phaser.Scene, y: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(hex(PALETTE.outline));
  g.fillRect(0, y, VIEW.W, VIEW.H - y);
  g.fillStyle(hex(PALETTE.purpleDark));
  g.fillRect(0, y + 2, VIEW.W, VIEW.H - y - 2);
  g.fillStyle(hex(PALETTE.purple));
  g.fillRect(0, y + 2, VIEW.W, 2);
  return g;
}

const TILE = 'ui_tiles';
const T = 32;

/** Latar jubin kopitiam (versi gelap supaya teks krim kekal jelas). Dipanggil oleh setupCamera. */
export function addBackdrop(scene: Phaser.Scene): void {
  if (!scene.textures.exists(TILE)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    // Jubin besar, garis halus (1 px setiap jubin) + bunga kecil di simpang
    g.fillStyle(hex(PALETTE.brownDark));
    g.fillRect(0, 0, T, T);
    g.fillStyle(hex(PALETTE.brown));
    for (let i = 0; i < T; i += 2) {
      g.fillRect(i, 0, 1, 1);
      g.fillRect(0, i, 1, 1);
    }
    g.fillStyle(hex(PALETTE.tanDark));
    g.fillRect(T / 2, T / 2 - 1, 1, 3);
    g.fillRect(T / 2 - 1, T / 2, 3, 1);
    g.generateTexture(TILE, T, T);
    g.destroy();
  }
  scene.add.tileSprite(0, 0, VIEW.W, VIEW.H, TILE).setOrigin(0, 0).setDepth(-1000);
}
