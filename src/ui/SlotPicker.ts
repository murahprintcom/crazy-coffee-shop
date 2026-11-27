import Phaser from 'phaser';
import type { Ingredient } from '../data/types';
import { Button } from './Button';
import { FAMILY_COLOR, PALETTE } from './palette';
import { FONT, makeText } from './text';

export const ICON = 32; // saiz ikon (min 32x32 untuk jari)
const GAP = 2;

/** Warna teks yang nampak jelas atas warna latar. */
function textOn(bg: string): string {
  const n = parseInt(bg.slice(1), 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 140 ? PALETTE.outline : PALETTE.cream;
}

/** Nama pendek 2 baris untuk ikon placeholder (cth "Susu\nSegar"). */
function shortName(name: string): string {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w.slice(0, 5))
    .join('\n');
}

/**
 * Satu baris pilihan bahan: [label] [◀] [ikon x N] [▶]
 * Ikon boleh diselak ke kiri/kanan dengan butang anak panah.
 */
export class SlotPicker {
  private page = 0;
  private readonly icons: Button[] = [];
  private readonly prev: Button;
  private readonly next: Button;
  private selectedId: string | null = null;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    label: string,
    private readonly items: Ingredient[],
    private readonly perPage: number,
    private readonly onPick: (ing: Ingredient) => void,
  ) {
    const labelW = 40;
    makeText(scene, x, y + ICON / 2, label, { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);

    let cx = x + labelW;
    this.prev = new Button(scene, cx, y, ICON, ICON, '◀', () => this.turn(-1), { fill: PALETTE.brown1 });
    cx += ICON + GAP;
    for (let i = 0; i < perPage; i++) {
      const btn = new Button(scene, cx, y, ICON, ICON, '', () => this.pickSlot(i), { fontSize: FONT.small });
      this.icons.push(btn);
      cx += ICON + GAP;
    }
    this.next = new Button(scene, cx, y, ICON, ICON, '▶', () => this.turn(1), { fill: PALETTE.brown1 });
    this.render();
  }

  get pageCount(): number {
    return Math.ceil(this.items.length / this.perPage);
  }

  get selected(): string | null {
    return this.selectedId;
  }

  /** Pilih bahan dari luar (cth pulihkan pilihan bila balik ke Lab). Tak panggil onPick. */
  select(id: string | null): void {
    this.selectedId = id;
    const idx = id ? this.items.findIndex((i) => i.id === id) : -1;
    if (idx >= 0) this.page = Math.floor(idx / this.perPage);
    this.render();
  }

  private turn(dir: number): void {
    this.page = (this.page + dir + this.pageCount) % this.pageCount;
    this.render();
  }

  private pickSlot(i: number): void {
    const ing = this.items[this.page * this.perPage + i];
    if (!ing) return;
    this.selectedId = ing.id;
    this.render();
    this.onPick(ing);
  }

  private render(): void {
    this.icons.forEach((btn, i) => {
      const ing = this.items[this.page * this.perPage + i];
      if (!ing) {
        btn.setVisible(false);
        return;
      }
      const color = PALETTE[FAMILY_COLOR[ing.family] ?? 'tan'];
      btn.setVisible(true).setFill(color).setText(shortName(ing.name)).setSelected(ing.id === this.selectedId);
      btn.label.setColor(textOn(color));
    });
    const multi = this.pageCount > 1;
    this.prev.setEnabled(multi);
    this.next.setEnabled(multi);
  }
}
