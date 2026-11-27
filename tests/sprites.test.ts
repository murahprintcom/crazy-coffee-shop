import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildAllSheets } from '../scripts/sprites/build.ts';
import { assertPaletteOnly, composeSheet } from '../scripts/sprites/canvas.ts';
import type { CustomersData, IngredientsData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const sheets = buildAllSheets();

describe('Sprite', () => {
  it('semua piksel guna warna palette sahaja', () => {
    for (const s of sheets) expect(() => assertPaletteOnly(composeSheet(s).toRGBA(), s.key)).not.toThrow();
  });

  it('setiap bahan dalam JSON ada ikon', () => {
    const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
    const icons = sheets.find((s) => s.key === 'ingredients')!.frames.map((f) => f.name);
    for (const ing of data.ingredients) expect(icons, ing.id).toContain(ing.id);
  });

  it('setiap customer ada sheet dengan frame jalan & reaksi', () => {
    const cust = readJson<CustomersData>('public/data/ccs_customers.json');
    for (const c of cust.customers) {
      const s = sheets.find((x) => x.key === `customer_${c.id}`);
      expect(s, c.id).toBeDefined();
      expect(s!.frames.map((f) => f.name)).toEqual(['idle', 'walk_0', 'walk_1', 'walk_2', 'walk_3', 'react']);
    }
  });

  it('cawan ada 3 lapisan untuk setiap bentuk', () => {
    const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
    const names = sheets.find((s) => s.key === 'cups')!.frames.map((f) => f.name);
    for (const b of data.bentuk) for (const layer of ['liquid', 'topping', 'front']) expect(names).toContain(`${b}_${layer}`);
  });

  it('public/assets/sprites.json terkini (jalankan npm run sprites kalau gagal)', () => {
    const manifest = readJson<{ sheets: Record<string, { frames: string[]; frameW: number; frameH: number }> }>('public/assets/sprites.json');
    for (const s of sheets) {
      expect(manifest.sheets[s.key]?.frames, s.key).toEqual(s.frames.map((f) => f.name));
      expect(manifest.sheets[s.key].frameW).toBe(s.frameW);
      expect(manifest.sheets[s.key].frameH).toBe(s.frameH);
    }
  });
});
