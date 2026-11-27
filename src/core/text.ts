// Pembantu teks: ambil ayat dari ccs_text_bm.json dan isi {pemboleh_ubah}.
// TULEN: tiada Phaser, tiada DOM.

import type { TextData } from '../data/types';

export type Rng = () => number;

/** Ganti {nama} dalam templat dengan nilai. Kunci yang tiada dibiar seperti asal. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));
}

/** Pilih satu item secara rawak. */
export function pick<T>(list: readonly T[], rng: Rng = Math.random): T {
  return list[Math.floor(rng() * list.length) % list.length];
}

export class Texts {
  constructor(readonly data: TextData) {}

  /** Ayat UI. Baling error kalau kunci tiada (supaya kita perasan teks hilang dari JSON). */
  ui(key: string, vars?: Record<string, string | number>): string {
    const v = this.data.ui[key];
    if (typeof v !== 'string') throw new Error(`Teks UI tiada dalam JSON: ui.${key}`);
    return fmt(v, vars);
  }

  bentuk(b: keyof TextData['ui']['bentuk']): string {
    return this.data.ui.bentuk[b];
  }

  baristaReaction(gred: string, rng?: Rng): string {
    return pick(this.data.barista_reaction[gred], rng);
  }

  radar(message: string, rng?: Rng): string {
    return pick(this.data.radar[message], rng);
  }

  /** Ayat dari day_summary (string tunggal). */
  day(key: string, vars?: Record<string, string | number>): string {
    const v = this.data.day_summary[key];
    if (typeof v !== 'string') throw new Error(`Teks tiada dalam JSON: day_summary.${key}`);
    return fmt(v, vars);
  }

  achievement(id: string): { name: string; desc: string } {
    return this.data.achievements[id];
  }
}
