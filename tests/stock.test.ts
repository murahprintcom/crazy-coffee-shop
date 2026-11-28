// M9: Lab & Kedai guna stok (SPEC Prototype 2 §6).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyDayEnd, buildMenuDrinks, simulateDay } from '../src/core/daySim';
import { addToMenu } from '../src/core/economy';
import { unitsOf } from '../src/core/inventory';
import { type GameState, labTestCost, missingStock, newGameState, runLabTest } from '../src/core/lab';
import { giveStarterStock } from '../src/core/market';
import { buildTop90 } from '../src/core/radar';
import { seededRng } from '../src/core/random';
import { RecipeScorer, recipeId } from '../src/core/recipe';
import type { CustomersData, EconomyData, IngredientsData, MarketData, RecipeKey } from '../src/data/types';
import { giveAllStock } from './helpers';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const mkt = readJson<MarketData>('public/data/ccs_market.json');
const customers = readJson<CustomersData>('public/data/ccs_customers.json');
const scorer = new RecipeScorer(data);
const top90 = buildTop90(data);
const byId = new Map(data.ingredients.map((i) => [i.id, i]));
const R = (base: string, flavour: string, topping: string, bentuk: RecipeKey['bentuk']): RecipeKey => ({ base, flavour, topping, bentuk });

/** Stor dengan N unit tepat untuk 3 bahan resepi. */
function exactStock(s: GameState, r: RecipeKey, n: number): void {
  s.inventory = [r.base, r.flavour, r.topping].map((id) => ({ ingredientId: id, units: n, boughtDay: 1, lastDay: 99, unitCost: 1 }));
}

describe('Lab guna stok', () => {
  const recipe = R('espresso', 'mangga', 'cheese_foam', 'iced');

  it('test tolak 1 unit setiap bahan + tunai kos asas x labTestCashShare', () => {
    const s = newGameState(econ);
    giveStarterStock(s.inventory, 1, byId, mkt);
    const before = [recipe.base, recipe.flavour, recipe.topping].map((id) => unitsOf(s.inventory, id));
    const out = runLabTest(s, scorer, top90, recipe, econ);
    expect(out.ok).toBe(true);
    expect(out.cost).toBeCloseTo(scorer.cost(recipe) * econ.labTestCashShare, 2);
    expect(s.money).toBeCloseTo(econ.startMoney - labTestCost(scorer.cost(recipe), econ), 2);
    [recipe.base, recipe.flavour, recipe.topping].forEach((id, i) => expect(unitsOf(s.inventory, id)).toBe(before[i] - 1));
  });

  it('stok tak cukup -> ditolak, senarai bahan yang takde, state tak berubah', () => {
    const s = newGameState(econ);
    giveStarterStock(s.inventory, 1, byId, mkt);
    const r = R('espresso', 'budu', 'keropok_lekor', 'iced'); // budu & lekor bukan stok permulaan
    expect(missingStock(s.inventory, r)).toEqual(['budu', 'keropok_lekor']);
    const money = s.money;
    const out = runLabTest(s, scorer, top90, r, econ);
    expect(out).toMatchObject({ ok: false, reason: 'no_stock', missing: ['budu', 'keropok_lekor'] });
    expect(s.money).toBe(money);
    expect(s.testsToday).toBe(0);
    expect(unitsOf(s.inventory, 'espresso')).toBe(mkt.starterStock.units);
  });

  it('hari 1: stok permulaan cukup untuk 5 test resepi sama', () => {
    const s = newGameState(econ);
    giveStarterStock(s.inventory, 1, byId, mkt);
    for (let i = 0; i < econ.labTestsPerDay; i++) expect(runLabTest(s, scorer, top90, recipe, econ).ok).toBe(true);
    expect(unitsOf(s.inventory, 'espresso')).toBe(mkt.starterStock.units - econ.labTestsPerDay);
  });
});

describe('Kedai guna stok', () => {
  // Resepi gred tinggi supaya ramai beli
  const sig = data.signatureS[0];
  const legend = data.legendary[0];

  function shopState(stock: number): GameState {
    const s = newGameState(econ);
    giveAllStock(s);
    s.hype = 60;
    runLabTest(s, scorer, top90, sig, econ);
    runLabTest(s, scorer, top90, legend, econ);
    addToMenu(s, recipeId(sig), econ);
    addToMenu(s, recipeId(legend), econ);
    s.inventory = [];
    for (const r of [sig, legend]) {
      for (const id of [r.base, r.flavour, r.topping]) {
        const b = s.inventory.find((x) => x.ingredientId === id);
        if (b) b.units += stock;
        else s.inventory.push({ ingredientId: id, units: stock, boughtDay: 1, lastDay: 99, unitCost: 1 });
      }
    }
    return s;
  }
  const sim = (s: GameState, seed: number) =>
    simulateDay({ menu: buildMenuDrinks(s, scorer, econ), customers, econ, hype: s.hype, reputation: s.reputation, event: null, rng: seededRng(seed), inventory: s.inventory });

  it('jualan tolak stok; tiada jual lebih dari stok; state asal tak berubah sampai hujung hari', () => {
    const s = shopState(3);
    const invBefore = JSON.stringify(s.inventory);
    const r = sim(s, 7);
    expect(JSON.stringify(s.inventory)).toBe(invBefore);
    for (const d of [sig, legend]) expect(r.soldBy[recipeId(d)] ?? 0).toBeLessThanOrEqual(3);
    expect(r.cost).toBe(0);
    expect(r.profit).toBe(r.revenue);
    const initial = new Map(s.inventory.map((b) => [b.ingredientId, b.units]));
    applyDayEnd(s, r, econ, seededRng(1));
    for (const [id, n] of initial) {
      const used = [sig, legend]
        .filter((d) => [d.base, d.flavour, d.topping].includes(id))
        .reduce((a, d) => a + (r.soldBy[recipeId(d)] ?? 0), 0);
      expect(unitsOf(s.inventory, id)).toBe(n - used);
    }
  });

  it('drink HABIS -> jualan terlepas, bubble habis, masa habis direkod', () => {
    let found = false;
    for (let seed = 1; seed <= 50 && !found; seed++) {
      const s = shopState(2);
      const r = sim(s, seed);
      if (r.missed === 0) continue;
      found = true;
      const sad = r.visits.filter((v) => v.outcome === 'habis');
      const missedTotal = Object.values(r.missedBy).reduce((a, b) => a + b, 0);
      expect(missedTotal).toBe(r.missed);
      sad.forEach((v) => {
        expect(v.bubble).toBe('habis');
        expect(v.commentGroup).toBe('habis');
        expect(r.soldOutAt[v.drinkId!]).toBeLessThanOrEqual(v.t);
      });
      expect(Object.keys(r.soldOutAt).length).toBeGreaterThan(0);
    }
    expect(found).toBe(true);
  });

  it('takde stok langsung -> semua drink habis dari awal, takde jualan', () => {
    const s = shopState(0);
    const r = sim(s, 3);
    expect(r.sold).toBe(0);
    expect(r.revenue).toBe(0);
    expect(r.soldOutAt[recipeId(sig)]).toBe(0);
    expect(r.visits.some((v) => v.outcome === 'habis')).toBe(true);
  });

  it('stok banyak -> takde terlepas (sama macam P1)', () => {
    const s = shopState(500);
    const r = sim(s, 3);
    expect(r.missed).toBe(0);
    expect(r.sold).toBeGreaterThan(0);
  });

  it('teks komen "habis" wujud', () => {
    const text = readJson<{ customer_comment: Record<string, string[]> }>('public/data/ccs_text_bm.json');
    expect(text.customer_comment.habis?.length).toBeGreaterThan(0);
  });

  it('exactStock helper: resepi boleh dibuat tepat N kali', () => {
    const s = newGameState(econ);
    exactStock(s, sig, 4);
    expect(missingStock(s.inventory, sig)).toEqual([]);
  });
});
