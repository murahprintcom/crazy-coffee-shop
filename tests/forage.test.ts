// Prototype 5 (Cari Bahan) M25: gred bahan, bonus jualan, mini-game (logik tulen).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildMenuDrinks, gradedCupPrice, simulateDay } from '../src/core/daySim';
import { addToMenu } from '../src/core/economy';
import {
  fishingGrade,
  forageLocations,
  forageStatus,
  haulValue,
  isLocationOpen,
  mergeHaul,
  orchardGrade,
  pickCatch,
  startTrip,
  storeHaul,
  tripRng,
} from '../src/core/forage';
import { addStock, bestGradeOf, takeRecipe, takeUnits, unitsOf } from '../src/core/inventory';
import { type GameState, newGameState, runLabTest } from '../src/core/lab';
import { weekdayOf } from '../src/core/market';
import { buildTop90 } from '../src/core/radar';
import { seededRng } from '../src/core/random';
import { RecipeScorer, recipeId, recipeIngredients } from '../src/core/recipe';
import { deserialize, serialize } from '../src/core/save';
import type { CustomersData, EconomyData, ForageData, IngGrade, IngredientsData, MarketData, RecipeKey, TextData } from '../src/data/types';
import { giveAllStock } from './helpers';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const mkt = readJson<MarketData>('public/data/ccs_market.json');
const customers = readJson<CustomersData>('public/data/ccs_customers.json');
const forage = readJson<ForageData>('public/data/ccs_forage.json');
const byId = new Map(data.ingredients.map((i) => [i.id, i]));
const I = (id: string) => byId.get(id)!;

/** Hari game pertama (≥ 1) yang jatuh pada hari minggu tu. */
const dayWithWeekday = (wd: number) => {
  for (let d = 1; d <= 7; d++) if (weekdayOf(d, mkt) === wd) return d;
  throw new Error('tiada');
};

describe('ccs_forage.json', () => {
  it('setiap lokasi wujud dalam pasar, tangkapan dari lokasi tu sendiri', () => {
    for (const loc of forageLocations(forage)) {
      expect(mkt.supply[loc], loc).toBeDefined();
      const L = forage.locations[loc];
      expect(L.cost).toBeGreaterThan(0);
      expect(L.catches.length).toBeGreaterThan(0);
      for (const c of L.catches) {
        expect(byId.get(c.id), c.id).toBeDefined();
        expect(I(c.id).source).toBe(loc);
        expect(c.units).toBeGreaterThan(0);
      }
    }
  });

  it('bonus gred naik ikut susunan, gred Pasar = 0', () => {
    const b = forage.grades.map((g) => forage.gradePriceBonus[g]);
    for (let i = 1; i < b.length; i++) expect(b[i]).toBeGreaterThan(b[i - 1]);
    expect(forage.gradePriceBonus[forage.marketGrade]).toBe(0);
  });

  it('teks BM ada untuk setiap lokasi', () => {
    const text = readJson<TextData>('public/data/ccs_text_bm.json');
    for (const loc of forageLocations(forage)) expect(text.forage.locations[loc]?.name, loc).toBeTruthy();
    for (const g of forage.grades) expect(text.forage.grades[g], g).toBeTruthy();
  });
});

describe('gred dalam stor', () => {
  it('kelompok gred berbeza tak digabung; ambil FIFO pulangkan gred', () => {
    const inv: GameState['inventory'] = [];
    addStock(inv, I('salmon'), 2, 1, 0, mkt, 'S');
    addStock(inv, I('salmon'), 3, 1, 0, mkt, 'S');
    addStock(inv, I('salmon'), 2, 1, 0, mkt, 'C');
    expect(inv.length).toBe(2);
    expect(unitsOf(inv, 'salmon')).toBe(7);
    // Kelompok lama (tanpa gred) habis dulu kalau luput dulu
    inv.push({ ingredientId: 'salmon', units: 1, boughtDay: 0, lastDay: 0, unitCost: 1 });
    const g = takeUnits(inv, 'salmon', 4)!;
    expect(g[0]).toBeUndefined();
    expect(g.length).toBe(4);
    expect(takeUnits(inv, 'salmon', 99)).toBeNull();
    expect(unitsOf(inv, 'salmon')).toBe(4);
  });

  it('bestGradeOf pilih gred tertinggi & kira unitnya', () => {
    const inv: GameState['inventory'] = [];
    expect(bestGradeOf(inv, 'durian', forage.grades, forage.marketGrade)).toBeNull();
    inv.push({ ingredientId: 'durian', units: 4, boughtDay: 1, lastDay: 9, unitCost: 2 });
    expect(bestGradeOf(inv, 'durian', forage.grades, forage.marketGrade)).toEqual({ grade: 'B', units: 4 });
    addStock(inv, I('durian'), 1, 1, 0, mkt, 'A');
    addStock(inv, I('durian'), 2, 2, 0, mkt, 'A');
    expect(bestGradeOf(inv, 'durian', forage.grades, forage.marketGrade)).toEqual({ grade: 'A', units: 3 });
  });

  it('takeRecipe pulangkan gred setiap cawan', () => {
    const inv: GameState['inventory'] = [];
    const r = { base: 'espresso', flavours: ['durian'], topping: null };
    addStock(inv, I('espresso'), 2, 1, 1, mkt);
    addStock(inv, I('durian'), 1, 1, 0, mkt, 'S');
    addStock(inv, I('durian'), 1, 2, 0, mkt, 'C');
    const per = takeRecipe(inv, r, 2)!;
    expect(per).toEqual([
      [undefined, 'S'],
      [undefined, 'C'],
    ]);
    expect(takeRecipe(inv, r, 1)).toBeNull();
  });

  it('save: gred kekal; save P4 lama (tiada forage) dapat state kosong', () => {
    const s = newGameState(econ);
    addStock(s.inventory, I('petai'), 2, 1, 0, mkt, 'A');
    s.forage.lastTrip.kampung = 3;
    const back = deserialize(serialize(s), econ)!;
    expect(back.inventory[0].grade).toBe('A');
    expect(back.forage.lastTrip.kampung).toBe(3);
    const old = JSON.parse(serialize(s));
    delete old.state.forage;
    const back2 = deserialize(JSON.stringify(old), econ)!;
    expect(back2.forage).toEqual({ lastTrip: {} });
  });
});

describe('harga cawan ikut gred', () => {
  it('semua gred Pasar = harga menu; S naik, C turun; bundar 10 sen', () => {
    expect(gradedCupPrice(5.9, [undefined, 'B', undefined], forage)).toBe(5.9);
    expect(gradedCupPrice(5.9, ['S', 'S', 'S'], forage)).toBe(7.7); // 5.9 × 1.3 = 7.67
    expect(gradedCupPrice(5.9, ['C', 'C'], forage)).toBe(5.3); // 5.9 × 0.9 = 5.31
    expect(gradedCupPrice(5.9, ['S', undefined, undefined], forage)).toBe(6.5); // ×1.1 = 6.49
    const p = gradedCupPrice(7.9, ['A', 'C', 'B'], forage);
    expect(Math.round(p * 10) / 10).toBe(p);
  });

  const scorer = new RecipeScorer(data);
  const top90 = buildTop90(data);
  const recipe: RecipeKey = { base: 'espresso', flavours: ['durian'], topping: 'cheese_foam', bentuk: 'iced' };
  function shop(grade: IngGrade | undefined): GameState {
    const s = giveAllStock(newGameState(econ));
    s.hype = 60;
    runLabTest(s, scorer, top90, recipe, econ);
    addToMenu(s, recipeId(recipe), econ);
    s.inventory = [];
    for (const id of recipeIngredients(recipe)) addStock(s.inventory, I(id), 50, 1, 0, { ...mkt, storageCapacity: 999 }, grade);
    return s;
  }
  const sim = (s: GameState, withForage: boolean) =>
    simulateDay({
      menu: buildMenuDrinks(s, scorer, econ),
      customers,
      econ,
      hype: s.hype,
      reputation: s.reputation,
      event: null,
      rng: seededRng(11),
      inventory: s.inventory,
      forage: withForage ? forage : undefined,
    });

  it('stok gred Pasar: hasil jualan sama macam P4, bonus 0', () => {
    const a = sim(shop(undefined), false);
    const b = sim(shop(undefined), true);
    expect(a.sold).toBeGreaterThan(0);
    expect(b.revenue).toBe(a.revenue);
    expect(b.gradeBonus).toBe(0);
  });

  it('stok gred S: jualan sama, hasil lebih tinggi; gred C lebih rendah', () => {
    const base = sim(shop(undefined), true);
    const s = sim(shop('S'), true);
    const c = sim(shop('C'), true);
    expect(s.sold).toBe(base.sold);
    expect(s.revenue).toBeGreaterThan(base.revenue);
    expect(s.gradeBonus).toBeCloseTo(s.revenue - base.revenue, 1);
    expect(c.revenue).toBeLessThan(base.revenue);
    expect(c.gradeBonus).toBeLessThan(0);
  });
});

describe('trip mini-game', () => {
  it('lokasi buka ikut hari pembekal', () => {
    for (const loc of forageLocations(forage)) {
      for (let wd = 0; wd < 7; wd++) expect(isLocationOpen(loc, dayWithWeekday(wd), mkt)).toBe(mkt.supply[loc].days.includes(wd));
    }
  });

  it('startTrip tolak kos, 1× sehari, tutup & tak cukup duit ditolak', () => {
    const open = dayWithWeekday(mkt.supply.jeti.days[0]);
    const s = newGameState(econ);
    s.day = open;
    const money = s.money;
    expect(forageStatus(s, 'jeti', forage, mkt)).toBe('ok');
    expect(startTrip(s, 'jeti', forage, mkt)).toBe(true);
    expect(s.money).toBe(money - forage.locations.jeti.cost);
    expect(s.daySpend).toBe(forage.locations.jeti.cost);
    expect(forageStatus(s, 'jeti', forage, mkt)).toBe('done');
    expect(startTrip(s, 'jeti', forage, mkt)).toBe(false);
    s.day += 7; // minggu depan hari sama: boleh lagi
    expect(forageStatus(s, 'jeti', forage, mkt)).toBe('ok');
    s.money = forage.locations.jeti.cost - 1;
    expect(forageStatus(s, 'jeti', forage, mkt)).toBe('no_money');
    const closed = [1, 2, 3, 4, 5, 6, 7].find((d) => !isLocationOpen('jeti', d, mkt))!;
    s.day = closed;
    s.money = 999;
    expect(forageStatus(s, 'jeti', forage, mkt)).toBe('closed');
    expect(forageStatus(s, 'tiada_lokasi', forage, mkt)).toBe('closed');
  });

  it('gred memancing ikut jarak dari tengah; luar zon hijau = lepas', () => {
    const f = forage.fishing;
    expect(fishingGrade(0, forage)).toBe('S');
    expect(fishingGrade(-f.gradeByDistance.S, forage)).toBe('S');
    expect(fishingGrade((f.gradeByDistance.S + f.gradeByDistance.A) / 2, forage)).toBe('A');
    expect(fishingGrade(f.gradeByDistance.B, forage)).toBe('B');
    if (f.greenZone > f.gradeByDistance.B) expect(fishingGrade(f.greenZone, forage)).toBe('C');
    expect(fishingGrade(f.greenZone + 0.01, forage)).toBeNull();
    expect(fishingGrade(1, forage)).toBeNull();
  });

  it('gred kutip ikut combo', () => {
    const g = forage.orchard.gradeByCombo;
    expect(orchardGrade(1, forage)).toBe('C');
    expect(orchardGrade(g.B, forage)).toBe('B');
    expect(orchardGrade(g.A, forage)).toBe('A');
    expect(orchardGrade(g.S + 5, forage)).toBe('S');
  });

  it('tangkapan rawak tetap ikut seed & semua dari senarai', () => {
    const s = newGameState(econ, 1234);
    s.day = 5;
    const a = tripRng(s, 'jeti');
    const b = tripRng(s, 'jeti');
    const ids = new Set(forage.locations.jeti.catches.map((c) => c.id));
    for (let i = 0; i < 50; i++) {
      const x = pickCatch('jeti', forage, a);
      expect(ids.has(x.id)).toBe(true);
      expect(pickCatch('jeti', forage, b).id).toBe(x.id);
    }
    expect(tripRng(s, 'kampung')()).not.toBe(tripRng(s, 'jeti')());
  });

  it('mergeHaul gabung & susun gred tinggi dulu; storeHaul masuk stor dengan gred, lebihan dibuang', () => {
    const items = mergeHaul(
      [
        { id: 'petai', units: 2, grade: 'C' },
        { id: 'durian', units: 1, grade: 'S' },
        { id: 'petai', units: 2, grade: 'C' },
      ],
      forage,
    );
    expect(items).toEqual([
      { id: 'durian', units: 1, grade: 'S' },
      { id: 'petai', units: 4, grade: 'C' },
    ]);
    expect(haulValue(items, byId)).toBeCloseTo(I('durian').basePrice + 4 * I('petai').basePrice, 2);

    const s = newGameState(econ);
    const small = { ...mkt, storageCapacity: 3 };
    expect(storeHaul(s, items, byId, small)).toEqual({ stored: 3, lost: 2 });
    expect(bestGradeOf(s.inventory, 'durian', forage.grades, forage.marketGrade)).toEqual({ grade: 'S', units: 1 });
    expect(s.inventory.every((b) => b.unitCost === 0)).toBe(true);
  });
});
