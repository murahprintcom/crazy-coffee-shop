// "Beli bahan ikut menu": had cawan ikut resepi, troli, bayar.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { unitsOf } from '../src/core/inventory';
import { newGameState } from '../src/core/lab';
import { type Cart, addRecipeToCart, cartUnits, isSupplied, openDay, payCart, recipeCartLimit } from '../src/core/market';
import type { EconomyData, IngredientsData, MarketData, RecipeKey } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const mkt = readJson<MarketData>('public/data/ccs_market.json');
const ings = data.ingredients;
const byId = new Map(ings.map((i) => [i.id, i]));

/** Pasar hari ni dengan stok banyak untuk bahan Pasar Borong. */
function setup(money = 500) {
  const s = newGameState(econ, 4);
  s.money = money;
  openDay(s, ings, mkt, null);
  const md = s.market!;
  for (const id of Object.keys(md.stock)) if (md.stock[id] > 0) md.stock[id] = 30;
  return { s, md };
}
const R: RecipeKey = { base: 'espresso', flavours: ['mangga', 'kurma'], topping: 'cheese_foam', bentuk: 'iced' };

describe('Beli bahan ikut menu', () => {
  it('had cawan = stok pasar paling sikit antara bahan; harga = jumlah harga bahan', () => {
    const { s, md } = setup();
    md.stock.kurma = 3;
    const lim = recipeCartLimit(s, md, mkt, new Map(), R, byId);
    expect(lim.cups).toBe(3);
    expect(lim.why).toBe('sold_out');
    expect(lim.pricePerCup).toBeGreaterThan(0);
  });

  it('bahan tutup hari ni = 0 cawan (kelabu), bahan tu disenaraikan', () => {
    const { s, md } = setup();
    const closed = ings.find((i) => i.slot === 'base' && !isSupplied(i, md.weekday, mkt));
    expect(closed).toBeDefined();
    const r = { ...R, base: closed!.id };
    const lim = recipeCartLimit(s, md, mkt, new Map(), r, byId);
    expect(lim.cups).toBe(0);
    expect(lim.blocked).toContain(closed!.id);
  });

  it('troli dikira: tambah 5 cawan kurangkan had; duit & ruang stor pun menghad', () => {
    const { s, md } = setup(1000);
    const cart: Cart = new Map();
    addRecipeToCart(cart, R, 5);
    expect(cartUnits(cart)).toBe(20); // 4 bahan × 5
    expect(recipeCartLimit(s, md, mkt, cart, R, byId).cups).toBe(25);
    const poor = setup(10).s;
    const lim = recipeCartLimit(poor, md, mkt, new Map(), R, byId);
    expect(lim.why).toBe('no_money');
    expect(lim.cups).toBe(Math.floor(10 / lim.pricePerCup));
  });

  it('bayar: bahan masuk stor, duit ditolak, troli kosong', () => {
    const { s, md } = setup(1000);
    const cart: Cart = new Map();
    addRecipeToCart(cart, R, 3);
    const money = s.money;
    const { units, total } = payCart(s, md, mkt, cart, byId);
    expect(units).toBe(12);
    expect(s.money).toBeCloseTo(money - total, 2);
    expect(cart.size).toBe(0);
    for (const id of ['espresso', 'mangga', 'kurma', 'cheese_foam']) expect(unitsOf(s.inventory, id)).toBe(3);
  });
});
