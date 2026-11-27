import Phaser from 'phaser';
import type { Ingredient } from '../data/types';
import { Button } from './Button';
import { PALETTE } from './palette';
import { frame } from './sprites';
import { FONT, makeText } from './text';

export const ICON = 32; // saiz butang ikon (min 32x32 untuk jari)
const GAP = 2;

/** Nama pendek 1 baris di bawah ikon (cth "Susu S", "Budu"). */
function shortName(name: string): string {
  const [a, b] = name.split(' ');
  return b ? `${a.slice(0, 4)} ${b[0]}` : a.slice(0, 6);
}

/**
 * Satu baris pilihan bahan: [label] [◀] [ikon x N] [▶]
 * Ikon boleh diselak ke kiri/kanan dengan butang anak panah.
 */
export class SlotPicker {
  private page = 0;
  private readonly icons: Button[] = [];
  private readonly images: Phaser.GameObjects.Image[] = [];
  private readonly prev: Button;
  private readonly next: Button;
  private selectedId: string | null = null;
  private readonly scene: Phaser.Scene;
  private readonly items: Ingredient[];
  private readonly perPage: number;
  private readonly onPick: (ing: Ingredient) => void;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, items: Ingredient[], perPage: number, onPick: (ing: Ingredient) => void) {
    this.scene = scene;
    this.items = items;
    this.perPage = perPage;
    this.onPick = onPick;
    const labelW = 40;
    makeText(scene, x, y + ICON / 2, label, { fontSize: FONT.small, color: PALETTE.beige }).setOrigin(0, 0.5);

    let cx = x + labelW;
    this.prev = new Button(scene, cx, y, ICON, ICON, '◀', () => this.turn(-1), { fill: PALETTE.brown1 });
    cx += ICON + GAP;
    for (let i = 0; i < perPage; i++) {
      const btn = new Button(scene, cx, y, ICON, ICON, '', () => this.pickSlot(i), {
        fontSize: FONT.small,
        labelOffsetY: 10,
        fill: PALETTE.brown,
      });
      this.icons.push(btn);
      this.images.push(scene.add.image(cx + ICON / 2, y + 12, 'ingredients', 0));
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
      const img = this.images[i];
      if (!ing) {
        btn.setVisible(false);
        img.setVisible(false);
        return;
      }
      const sel = ing.id === this.selectedId;
      btn.setVisible(true).setFill(sel ? PALETTE.brownLight : PALETTE.brown).setText(shortName(ing.name)).setSelected(sel);
      btn.label.setColor(PALETTE.cream);
      img.setVisible(true).setFrame(frame(this.scene, 'ingredients', ing.id));
    });
    const multi = this.pageCount > 1;
    this.prev.setEnabled(multi);
    this.next.setEnabled(multi);
  }
}
