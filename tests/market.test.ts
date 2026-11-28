import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addStock, canMake, consume, consumeRecipe, expiringToday, freeSpace, removeExpired, shelfLife, totalUnits, unitsOf } from '../src/core/inventory';
import { newGameState } from '../src/core/lab';
import {
  applyPlan,
  buy,
  dayRng,
  ensureDayOpen,
  priceTrend,
  giveStarterStock,
  isSupplied,
  marketPrice,
  openDay,
  planTotal,
  refillPlan,
  rollMarketDay,
  weekdayName,
  weekdayOf,
} from '../src/core/market';
import { deserialize, serialize } from '../src/core/save';
import type { EconomyData, IngredientsData, MarketData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const mkt = readJson<MarketData>('public/data/ccs_market.json');
const ings = data.ingredients;
const byId = new Map(ings.map((i) => [i.id, i]));
const I = (id: string) => byId.get(id)!;

/** Cari hari game (>=1) yang jatuh pada hari minggu tertentu. */
const dayFor = (weekday: number) => {
  for (let d = 1; d <= 7; d++) if (weekdayOf(d, mkt) === weekday) return d;
  throw new Error('x');
};

describe('Data pasar', () => {
  it('setiap bahan ada jangka hayat & sumber yang dikenali', () => {
    for (const ing of ings) {
      expect(shelfLife(ing, mkt), ing.id).toBeGreaterThan(0);
      expect(mkt.supply[ing.source], ing.source).toBeDefined();
    }
  });

  it('stok permulaan & event guna bahan/sumber yang wujud', () => {
    for (const id of mkt.starterStock.items) expect(byId.has(id), id).toBe(true);
    for (const ev of Object.values(mkt.events)) {
      for (const id of ev.ids ?? []) expect(byId.has(id), id).toBe(true);
      for (const s of ev.sources ?? []) expect(mkt.supply[s], s).toBeDefined();
      for (const f of ev.families ?? []) expect(ings.some((i) => i.family === f), f).toBe(true);
    }
  });

  it('stok permulaan muat dalam stor', () => {
    expect(mkt.starterStock.items.length * mkt.starterStock.units).toBeLessThanOrEqual(mkt.storageCapacity);
  });
});

describe('Stor', () => {
  it('tambah ikut kapasiti', () => {
    const inv: ReturnType<typeof newGameState>['inventory'] = [];
    expect(addStock(inv, I('espresso'), mkt.storageCapacity + 10, 1, 1, mkt)).toBe(mkt.storageCapacity);
    expect(totalUnits(inv)).toBe(mkt.storageCapacity);
    expect(freeSpace(inv, mkt)).toBe(0);
    expect(addStock(inv, I('teh_hitam'), 5, 1, 1, mkt)).toBe(0);
  });

  it('FIFO: guna yang paling hampir luput dulu', () => {
    const inv: ReturnType<typeof newGameState>['inventory'] = [];
    addStock(inv, I('susu_segar'), 3, 5, 1.2, mkt); // baru
    addStock(inv, I('susu_segar'), 2, 3, 1.0, mkt); // lama
    expect(consume(inv, 'susu_segar', 3)).toBe(true);
    expect(unitsOf(inv, 'susu_segar')).toBe(2);
    expect(inv.every((b) => b.boughtDay === 5)).toBe(true);
  });

  it('guna semua atau tiada', () => {
    const inv: ReturnType<typeof newGameState>['inventory'] = [];
    addStock(inv, I('susu_segar'), 2, 1, 1, mkt);
    expect(consume(inv, 'susu_segar', 3)).toBe(false);
    expect(unitsOf(inv, 'susu_segar')).toBe(2);
  });

  it('resepi: canMake & consumeRecipe', () => {
    const inv: ReturnType<typeof newGameState>['inventory'] = [];
    addStock(inv, I('espresso'), 5, 1, 1, mkt);
    addStock(inv, I('gula_melaka'), 3, 1, 1, mkt);
    addStock(inv, I('cheese_foam'), 4, 1, 1, mkt);
    const r = { base: 'espresso', flavours: ['gula_melaka'], topping: 'cheese_foam' };
    expect(canMake(inv, r)).toBe(3);
    expect(consumeRecipe(inv, r, 4)).toBe(false);
    expect(consumeRecipe(inv, r, 2)).toBe(true);
    expect(canMake(inv, r)).toBe(1);
    expect(unitsOf(inv, 'espresso')).toBe(3);
  });

  it('luput: boleh guna sehingga hari terakhir, dibuang hari selepasnya, rugi dikira', () => {
    const inv: ReturnType<typeof newGameState>['inventory'] = [];
    const salmon = I('salmon');
    const life = shelfLife(salmon, mkt);
    addStock(inv, salmon, 4, 10, 6, mkt);
    const last = 10 + life - 1;
    expect(expiringToday(inv, 'salmon', last)).toBe(4);
    expect(removeExpired(inv, last)).toEqual([]);
    expect(removeExpired(inv, last + 1)).toEqual([{ ingredientId: 'salmon', units: 4, value: 24 }]);
    expect(unitsOf(inv, 'salmon')).toBe(0);
  });

  it('stok percuma luput tanpa rugi', () => {
    const inv: ReturnType<typeof newGameState>['inventory'] = [];
    giveStarterStock(inv, 1, byId, mkt);
    expect(totalUnits(inv)).toBe(mkt.starterStock.items.length * mkt.starterStock.units);
    const waste = removeExpired(inv, 100);
    expect(waste.reduce((a, w) => a + w.value, 0)).toBe(0);
  });
});

describe('Pasar', () => {
  it('hari minggu: hari 1 = Isnin, berpusing setiap 7 hari', () => {
    expect(weekdayName(1, mkt)).toBe(mkt.weekdays[mkt.startWeekday]);
    expect(weekdayOf(8, mkt)).toBe(weekdayOf(1, mkt));
  });

  it('seed + hari sama = pasar sama (refresh tak ubah harga)', () => {
    const a = rollMarketDay({}, 3, ings, mkt, null, dayRng(42, 3));
    const b = rollMarketDay({}, 3, ings, mkt, null, dayRng(42, 3));
    expect(a).toEqual(b);
  });

  it('bahan hanya ada stok pada hari pembekal buka', () => {
    for (let wd = 0; wd < 7; wd++) {
      const d = dayFor(wd);
      const md = rollMarketDay({}, d, ings, mkt, null, dayRng(7, d));
      for (const ing of ings) {
        if (isSupplied(ing, wd, mkt)) expect(md.stock[ing.id], ing.id).toBeGreaterThan(0);
        else expect(md.stock[ing.id], ing.id).toBe(0);
      }
    }
    // Jeti: budu hanya Selasa & Jumaat
    expect(mkt.supply.jeti.days).toEqual([1, 4]);
  });

  it('faktor harga kekal dalam julat walaupun 200 hari', () => {
    let prev: Record<string, number> = {};
    for (let d = 1; d <= 200; d++) {
      const md = rollMarketDay(prev, d, ings, mkt, null, dayRng(9, d));
      for (const f of Object.values(md.priceFactor)) {
        expect(f).toBeGreaterThanOrEqual(mkt.price.minFactor);
        expect(f).toBeLessThanOrEqual(mkt.price.maxFactor);
      }
      prev = md.priceFactor;
    }
  });

  it('harga dibundar ke 10 sen & tawaran diskaun 50%', () => {
    const md = rollMarketDay({}, 1, ings, mkt, null, dayRng(5, 1));
    for (const ing of ings) {
      const p = marketPrice(ing, md, mkt);
      expect(Math.abs(p * 10 - Math.round(p * 10))).toBeLessThan(1e-9);
      expect(p).toBeGreaterThanOrEqual(mkt.price.minPrice);
    }
    expect(md.deals).toHaveLength(mkt.dailyDeal.count);
    const deal = I(md.deals[0]);
    const noDeal = { ...md, deals: [] };
    expect(marketPrice(deal, md, mkt)).toBeLessThan(marketPrice(deal, noDeal, mkt));
  });

  it('event "Jeti tangkapan besar" betul-betul murahkan & tambah stok bahan Jeti', () => {
    const fri = dayFor(4);
    const normal = rollMarketDay({}, fri, ings, mkt, null, dayRng(3, fri));
    const event = rollMarketDay({}, fri, ings, mkt, 'jeti_tangkapan_besar', dayRng(3, fri));
    const budu = I('budu');
    expect(marketPrice(budu, { ...event, deals: [] }, mkt)).toBeLessThan(marketPrice(budu, { ...normal, deals: [] }, mkt));
    expect(event.stock.budu).toBeGreaterThan(normal.stock.budu);
    // Bahan bukan Jeti tak terjejas
    expect(event.stock.espresso).toBe(normal.stock.espresso);
  });

  it('beli: tolak duit, stok pasar, tambah stor & belanja harian', () => {
    const s = newGameState(econ, 11);
    openDay(s, ings, mkt, null);
    const md = s.market!;
    const ing = I('espresso');
    const price = marketPrice(ing, md, mkt);
    const before = md.stock.espresso;
    const r = buy(s, md, ing, 5, mkt);
    expect(r).toMatchObject({ ok: true, units: 5 });
    expect(s.money).toBeCloseTo(econ.startMoney - price * 5, 2);
    expect(s.daySpend).toBeCloseTo(price * 5, 2);
    expect(md.stock.espresso).toBe(before - 5);
    expect(unitsOf(s.inventory, 'espresso')).toBe(5);
  });

  it('beli dihadkan oleh duit / ruang / stok pasar / hari pembekal', () => {
    const s = newGameState(econ, 11);
    openDay(s, ings, mkt, null);
    const md = s.market!;
    s.money = marketPrice(I('espresso'), md, mkt) * 2 + 0.01;
    const r = buy(s, md, I('espresso'), 10, mkt);
    expect(r).toMatchObject({ ok: true, units: 2, limitedBy: 'no_money' });
    s.money = 0;
    expect(buy(s, md, I('espresso'), 1, mkt)).toEqual({ ok: false, reason: 'no_money' });
  });

  it('tak boleh beli bahan Jeti pada hari Isnin (Jeti tutup)', () => {
    const s = newGameState(econ, 11);
    s.money = 1000;
    s.day = dayFor(0);
    openDay(s, ings, mkt, null);
    expect(isSupplied(I('budu'), s.market!.weekday, mkt)).toBe(false);
    expect(buy(s, s.market!, I('budu'), 1, mkt)).toEqual({ ok: false, reason: 'not_supplied' });
    expect(s.money).toBe(1000);
  });

  it('isi semula menu: beli cukup untuk N cawan, tolak stok sedia ada', () => {
    const s = newGameState(econ, 4);
    s.money = 1000;
    openDay(s, ings, mkt, null);
    const md = s.market!;
    const r = { base: 'espresso', flavours: ['kurma'], topping: 'cheese_foam' };
    addStock(s.inventory, I('espresso'), 4, s.day, 1, mkt);
    const plan = refillPlan(s, md, [r], 10, byId, mkt);
    const line = (id: string) => plan.find((l) => l.ingredientId === id)!;
    expect(line('espresso').need).toBe(6);
    expect(line('kurma').need).toBe(10);
    const total = planTotal(plan);
    const spent = applyPlan(s, md, plan, byId, mkt);
    expect(spent).toBeCloseTo(total, 2);
    expect(canMake(s.inventory, r)).toBe(10);
  });

  it('isi semula menu tak lebih duit atau ruang stor', () => {
    const s = newGameState(econ, 4);
    s.money = 20;
    openDay(s, ings, mkt, null);
    const md = s.market!;
    const menu = [
      { base: 'espresso', flavours: ['kurma'], topping: 'cheese_foam' },
      { base: 'teh_hitam', flavours: ['mangga'], topping: 'ais_krim' },
    ];
    const plan = refillPlan(s, md, menu, 15, byId, mkt);
    expect(planTotal(plan)).toBeLessThanOrEqual(20);
    expect(plan.some((l) => l.short === 'no_money')).toBe(true);
    applyPlan(s, md, plan, byId, mkt);
    expect(s.money).toBeGreaterThanOrEqual(0);
    expect(totalUnits(s.inventory)).toBeLessThanOrEqual(mkt.storageCapacity);
  });

  it('buka hari: buang luput, kira rugi, reset belanja, pasar baru', () => {
    const s = newGameState(econ, 8);
    addStock(s.inventory, I('salmon'), 3, 1, 5, mkt); // salmon hayat 2 hari
    s.daySpend = 50;
    s.day = 1 + shelfLife(I('salmon'), mkt);
    const waste = openDay(s, ings, mkt, null);
    expect(waste).toEqual([{ ingredientId: 'salmon', units: 3, value: 15 }]);
    expect(s.dayWaste).toBe(15);
    expect(s.daySpend).toBe(0);
    expect(s.market?.day).toBe(s.day);
  });

  it('save simpan stor & pasar; save lama (P1) dapat nilai kosong', () => {
    const s = newGameState(econ, 99);
    openDay(s, ings, mkt, null);
    giveStarterStock(s.inventory, s.day, byId, mkt);
    const back = deserialize(serialize(s), econ)!;
    expect(back.inventory).toEqual(s.inventory);
    expect(back.market).toEqual(s.market);
    expect(back.marketSeed).toBe(99);
    const old = deserialize(JSON.stringify({ v: 1, savedAt: 0, state: { day: 5, money: 300 } }), econ)!;
    expect(old.inventory).toEqual([]);
    expect(old.market).toBeNull();
  });
});

describe('Buka hari automatik', () => {
  it('save baru: dapat stok permulaan & pasar hari 1', () => {
    const s = newGameState(econ, 3);
    ensureDayOpen(s, ings, mkt, byId);
    expect(totalUnits(s.inventory)).toBe(mkt.starterStock.items.length * mkt.starterStock.units);
    expect(s.market?.day).toBe(1);
    // panggil semula hari sama: tiada apa berubah
    const before = JSON.stringify(s);
    ensureDayOpen(s, ings, mkt, byId);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('save Prototype 1 (hari 6, tiada pasar) pun dapat stok permulaan', () => {
    const s = newGameState(econ, 3);
    s.day = 6;
    ensureDayOpen(s, ings, mkt, byId);
    expect(totalUnits(s.inventory)).toBeGreaterThan(0);
    expect(s.market?.day).toBe(6);
  });

  it('hari baru: pasar baru, anak panah harga ikut semalam', () => {
    const s = newGameState(econ, 3);
    ensureDayOpen(s, ings, mkt, byId);
    expect(priceTrend(I('espresso'), s.market!, mkt)).toBe(0); // hari pertama
    s.day = 2;
    ensureDayOpen(s, ings, mkt, byId);
    expect(s.market?.day).toBe(2);
    const trends = ings.map((i) => priceTrend(i, s.market!, mkt));
    expect(trends.some((t) => t !== 0)).toBe(true);
  });
});
