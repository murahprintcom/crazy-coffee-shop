import Phaser from 'phaser';
import type { Ingredient } from '../data/types';
import { Button } from './Button';
import { ING_GRADE_COLOR, PALETTE } from './palette';
import { frame } from './sprites';
import { FONT, makeText } from './text';

export const ICON = 32; // saiz butang ikon (min 32x32 untuk jari)
const GAP = 2;
/** Id dalaman untuk petak "tiada" (cth tanpa topping). */
const NONE = '';

/** Nama pendek 1 baris di bawah ikon (cth "Susu S", "Budu"). */
function shortName(name: string): string {
  const [a, b] = name.split(' ');
  return b ? `${a.slice(0, 4)} ${b[0]}` : a.slice(0, 6);
}

export interface SlotPickerOptions {
  /** Berapa bahan boleh dipilih serentak (1 = pilih satu sahaja). Tekan sekali lagi untuk buang. */
  max?: number;
  /** Ada petak "tiada" di depan (cth "Tiada" untuk tanpa topping). */
  noneLabel?: string;
  /** Dipanggil bila cuba pilih lebih dari `max`. */
  onFull?: () => void;
}

/**
 * Satu baris pilihan bahan: [label] [◀] [ikon x N] [▶]
 * Ikon boleh diselak ke kiri/kanan dengan butang anak panah.
 * Mod banyak pilihan (max > 1) untuk flavour; petak "tiada" untuk topping.
 */
export class SlotPicker {
  private page = 0;
  private readonly icons: Button[] = [];
  private readonly images: Phaser.GameObjects.Image[] = [];
  private readonly counts: Phaser.GameObjects.Text[] = [];
  private readonly locks: Phaser.GameObjects.Text[] = [];
  /** Bilangan unit dalam stor (null = tak papar). */
  countOf: ((id: string) => number) | null = null;
  /** P5: gred terbaik dalam stor kalau bukan gred Pasar biasa (null = tak papar). */
  gradeOf: ((id: string) => string | null) | null = null;
  private readonly prev: Button;
  private readonly next: Button;
  private readonly labelText: Phaser.GameObjects.Text;
  private readonly label: string;
  private chosen: string[] = [];
  private readonly scene: Phaser.Scene;
  /** null = petak "tiada". */
  private readonly items: (Ingredient | null)[];
  private readonly perPage: number;
  private readonly max: number;
  private readonly opts: SlotPickerOptions;
  private readonly onChange: (ids: string[]) => void;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    label: string,
    items: Ingredient[],
    perPage: number,
    onChange: (ids: string[]) => void,
    opts: SlotPickerOptions = {},
  ) {
    this.scene = scene;
    this.items = opts.noneLabel ? [null, ...items] : items;
    this.perPage = perPage;
    this.onChange = onChange;
    this.max = opts.max ?? 1;
    this.opts = opts;
    this.label = label;
    const labelW = 40;
    this.labelText = makeText(scene, x, y + ICON / 2, label, { fontSize: FONT.small, color: PALETTE.beige, wordWrapWidth: labelW - 2 }).setOrigin(0, 0.5);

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
      this.counts.push(makeText(scene, cx + ICON - 1, y + 1, '', { fontSize: FONT.small, color: PALETTE.cream, bold: true }).setOrigin(1, 0).setDepth(2));
      this.locks.push(makeText(scene, cx + 1, y, '🔒', { fontSize: FONT.small }).setDepth(2).setVisible(false));
      cx += ICON + GAP;
    }
    this.next = new Button(scene, cx, y, ICON, ICON, '▶', () => this.turn(1), { fill: PALETTE.brown1 });
    this.render();
  }

  /** Mod banyak pilihan: bahan dipilih dikunci di depan baris, sentiasa nampak bila selak. */
  private get pinned(): boolean {
    return this.max > 1;
  }

  /** Senarai yang diselak (mod kunci: tanpa bahan yang dah dikunci). */
  private get browse(): (Ingredient | null)[] {
    return this.pinned ? this.items.filter((i) => !i || !this.chosen.includes(i.id)) : this.items;
  }

  /** Bilangan petak untuk diselak (mod kunci: tolak petak yang dikunci). */
  private get freeSlots(): number {
    return this.pinned ? Math.max(1, this.perPage - this.chosen.length) : this.perPage;
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.browse.length / this.freeSlots));
  }

  /** Apa yang ada dalam setiap petak sekarang: bahan dikunci dulu, kemudian halaman semasa. */
  private get view(): { ing: Ingredient | null; locked: boolean }[] {
    const lockedIngs = this.pinned ? this.chosen.map((id) => this.items.find((i) => i?.id === id) ?? null).filter((i): i is Ingredient => i !== null) : [];
    const page = this.browse.slice(this.page * this.freeSlots, (this.page + 1) * this.freeSlots);
    return [...lockedIngs.map((ing) => ({ ing, locked: true })), ...page.map((ing) => ({ ing, locked: false }))];
  }

  /** Id bahan yang dipilih (kosong = tiada / belum pilih). */
  get selected(): string[] {
    return [...this.chosen];
  }

  /** Lukis semula (cth selepas stok berubah). */
  refresh(): void {
    this.render();
  }

  /** Pilih bahan dari luar (cth pulihkan pilihan bila balik ke Lab). Tak panggil onChange. */
  select(ids: string[]): void {
    this.chosen = ids.slice(0, this.max);
    const first = this.chosen[0] ?? (this.opts.noneLabel ? NONE : null);
    if (this.pinned) {
      this.page = 0;
    } else {
      const idx = first === null ? -1 : this.items.findIndex((i) => (i?.id ?? NONE) === first);
      if (idx >= 0) this.page = Math.floor(idx / this.perPage);
    }
    this.render();
  }

  private turn(dir: number): void {
    this.page = (this.page + dir + this.pageCount) % this.pageCount;
    this.render();
  }

  private pickSlot(i: number): void {
    const cell = this.view[i];
    if (!cell) return;
    const ing = cell.ing;
    if (!ing) {
      // Petak "tiada"
      this.chosen = [];
    } else if (this.max === 1) {
      this.chosen = [ing.id];
    } else if (this.chosen.includes(ing.id)) {
      this.chosen = this.chosen.filter((x) => x !== ing.id);
    } else if (this.chosen.length >= this.max) {
      this.opts.onFull?.();
      return;
    } else {
      this.chosen = [...this.chosen, ing.id];
    }
    // Mod kunci: jumlah petak bebas berubah, jaga halaman dalam julat
    this.page = Math.min(this.page, this.pageCount - 1);
    this.render();
    this.onChange(this.selected);
  }

  private render(): void {
    // Mod banyak pilihan: label tunjuk bilangan dipilih (cth "FLAVOUR 2/3")
    this.labelText.setText(this.max > 1 ? `${this.label}\n${this.chosen.length}/${this.max}` : this.label);
    const view = this.view;
    this.icons.forEach((btn, i) => {
      const cell = view[i];
      const img = this.images[i];
      const count = this.counts[i];
      this.locks[i].setVisible(cell?.locked === true);
      if (!cell) {
        btn.setVisible(false);
        img.setVisible(false);
        count.setVisible(false);
        return;
      }
      const ing = cell.ing;
      if (!ing) {
        const sel = this.chosen.length === 0;
        btn.setVisible(true).setFill(sel ? PALETTE.brownLight : PALETTE.brown).setText(this.opts.noneLabel ?? '').setSelected(sel);
        btn.label.setColor(PALETTE.cream);
        img.setVisible(false);
        count.setVisible(false);
        return;
      }
      const sel = this.chosen.includes(ing.id);
      const n = this.countOf ? this.countOf(ing.id) : null;
      const empty = n === 0;
      btn.setVisible(true).setFill(sel ? PALETTE.brownLight : empty ? PALETTE.uiDark : PALETTE.brown).setText(shortName(ing.name)).setSelected(sel);
      btn.label.setColor(empty ? PALETTE.tan : PALETTE.cream);
      // Bahan 0 unit: kelabu (masih boleh pilih, tapi tak boleh test)
      img.setVisible(true).setFrame(frame(this.scene, 'ingredients', ing.id)).setAlpha(empty ? 0.35 : 1);
      const g = !empty && this.gradeOf ? this.gradeOf(ing.id) : null;
      count
        .setVisible(n !== null)
        // 3 digit + huruf gred tak muat dalam sel 32 px: 99+ (warna masih tunjuk gred)
        .setText(n === null ? '' : n > 99 ? (g ? '99+' : String(n)) : g ? `${n}${g}` : String(n))
        .setColor(empty ? PALETTE.red2 : g ? PALETTE[ING_GRADE_COLOR[g]] : PALETTE.yellow);
    });
    const multi = this.pageCount > 1;
    this.prev.setEnabled(multi);
    this.next.setEnabled(multi);
  }
}
