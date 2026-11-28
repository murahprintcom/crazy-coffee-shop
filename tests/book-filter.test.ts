// Buku Resepi: semua gred + tapisan gred & stok.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bookEntries } from '../src/core/book';
import { canMake } from '../src/core/inventory';
import { newGameState, runLabTest } from '../src/core/lab';
import { buildTop90 } from '../src/core/radar';
import { RecipeScorer, recipeId, recipeIngredients } from '../src/core/recipe';
import type { EconomyData, IngredientsData, RecipeKey } from '../src/data/types';
import { giveAllStock } from './helpers';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const scorer = new RecipeScorer(data);
const top90 = buildTop90(data);

/** State dengan: 1 Legendary dijumpai + beberapa drink gred biasa. */
function setup() {
  const s = giveAllStock(newGameState(econ));
  const ordinary: RecipeKey[] = [
    { base: 'espresso', flavours: ['mangga'], topping: 'cheese_foam', bentuk: 'iced' },
    { base: 'milo', flavours: ['kurma'], topping: 'ais_krim', bentuk: 'blended' },
    { base: 'air_tebu', flavours: ['budu'], topping: 'keropok_lekor', bentuk: 'iced' },
  ];
  for (const r of [data.legendary[0], ...ordinary]) {
    s.testsToday = 0;
    expect(runLabTest(s, scorer, top90, r, econ).ok).toBe(true);
  }
  return { s, ordinary };
}

describe('Buku: senarai semua gred', () => {
  it('Semua = 90 slot Top 90 + setiap drink gred A–F yang ditest, tiada berganda', () => {
    const { s, ordinary } = setup();
    const all = bookEntries(top90, s, null, 'all', () => 1);
    expect(all.length).toBe(90 + ordinary.length);
    expect(new Set(all.map((e) => e.id)).size).toBe(all.length);
    // Susunan: SSS dulu, F (kalau ada) last
    expect(all[0].grade).toBe('SSS');
    for (const r of ordinary) expect(all.some((e) => e.id === recipeId(r) && e.top === null && e.found)).toBe(true);
  });

  it('tapis gred: SSS = 10 slot (yang belum jumpa tiada resepi); gred biasa = drink ditest gred tu sahaja', () => {
    const { s } = setup();
    const sss = bookEntries(top90, s, 'SSS', 'all', () => 1);
    expect(sss).toHaveLength(10);
    expect(sss.filter((e) => e.found)).toHaveLength(1);
    expect(sss.filter((e) => !e.found).every((e) => e.recipe === null)).toBe(true);
    for (const g of ['A', 'B', 'C', 'D', 'F'] as const) {
      const list = bookEntries(top90, s, g, 'all', () => 1);
      expect(list.every((e) => e.grade === g && s.tested[e.id].gred === g)).toBe(true);
    }
  });

  it('tapis stok: cukup / tak cukup ikut stor, resepi rahsia disembunyikan', () => {
    const { s, ordinary } = setup();
    // Kosongkan stor kecuali bahan drink pertama
    const keep = ordinary[0];
    s.inventory = s.inventory.filter((b) => recipeIngredients(keep).includes(b.ingredientId));
    const cups = (r: RecipeKey) => canMake(s.inventory, r);
    const can = bookEntries(top90, s, null, 'can', cups);
    const cannot = bookEntries(top90, s, null, 'cannot', cups);
    expect(can.map((e) => e.id)).toEqual([recipeId(keep)]);
    expect(cannot.every((e) => e.recipe !== null && cups(e.recipe) === 0)).toBe(true);
    // Semua yang diketahui = cukup + tak cukup
    const known = bookEntries(top90, s, null, 'all', cups).filter((e) => e.recipe);
    expect(can.length + cannot.length).toBe(known.length);
  });
});
