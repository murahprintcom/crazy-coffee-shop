// M14: Upgrade kedai (SPEC Prototype 3 §5).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyDayEnd, simulateDay } from '../src/core/daySim';
import { addStock, freeSpace, shelfLife } from '../src/core/inventory';
import { newGameState } from '../src/core/lab';
import { seededRng } from '../src/core/random';
import { deserialize, serialize } from '../src/core/save';
import { buyUpgrade, effectiveMarket, hypeDecayMult, levelOf, nextLevel, visitorMult } from '../src/core/upgrades';
import type { CustomersData, EconomyData, IngredientsData, MarketData, TextData, UpgradesData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<UpgradesData>('public/data/ccs_upgrades.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const mkt = readJson<MarketData>('public/data/ccs_market.json');
const customers = readJson<CustomersData>('public/data/ccs_customers.json');
const ings = readJson<IngredientsData>('public/data/ccs_ingredients.json').ingredients;
const text = readJson<TextData>('public/data/ccs_text_bm.json');
const I = (id: string) => ings.find((i) => i.id === id)!;

describe('Data upgrade', () => {
  it('4 upgrade × 3 tahap, harga naik setiap tahap, ada teks', () => {
    expect(data.order).toEqual(['stor', 'peti_sejuk', 'kerusi', 'papan_tanda']);
    for (const id of data.order) {
      const lv = data.upgrades[id].levels;
      expect(lv).toHaveLength(3);
      for (let i = 1; i < lv.length; i++) expect(lv[i].price).toBeGreaterThan(lv[i - 1].price);
      expect(text.upgrades[id].name).toBeTruthy();
    }
    for (const f of data.freshFamilies) expect(mkt.shelfLifeByFamily[f], f).toBeDefined();
  });
});

describe('Beli upgrade', () => {
  it('tolak duit, naik tahap; maksimum 3; duit tak cukup = ditolak tanpa ubah state', () => {
    const s = newGameState(econ);
    s.money = 10000;
    for (let i = 1; i <= 3; i++) {
      const price = nextLevel(s, 'kerusi', data)!.price;
      const before = s.money;
      expect(buyUpgrade(s, 'kerusi', data)).toMatchObject({ ok: true, level: i });
      expect(s.money).toBeCloseTo(before - price, 2);
    }
    expect(buyUpgrade(s, 'kerusi', data)).toMatchObject({ ok: false, reason: 'max' });
    s.money = 10;
    expect(buyUpgrade(s, 'stor', data)).toMatchObject({ ok: false, reason: 'no_money' });
    expect(levelOf(s, 'stor')).toBe(0);
    expect(s.money).toBe(10);
  });
});

describe('Kesan upgrade', () => {
  it('stor: kapasiti naik ikut tahap', () => {
    const s = newGameState(econ);
    s.money = 10000;
    expect(effectiveMarket(mkt, s, data).storageCapacity).toBe(mkt.storageCapacity);
    buyUpgrade(s, 'stor', data);
    const m1 = effectiveMarket(mkt, s, data);
    expect(m1.storageCapacity).toBe(mkt.storageCapacity + data.upgrades.stor.levels[0].storageBonus!);
    expect(freeSpace([], m1)).toBe(m1.storageCapacity);
  });

  it('peti sejuk: bahan segar tahan lebih lama, bahan kering tak berubah', () => {
    const s = newGameState(econ);
    s.money = 10000;
    buyUpgrade(s, 'peti_sejuk', data);
    const m = effectiveMarket(mkt, s, data);
    const bonus = data.upgrades.peti_sejuk.levels[0].shelfLifeBonus!;
    expect(shelfLife(I('susu_segar'), m)).toBe(shelfLife(I('susu_segar'), mkt) + bonus);
    expect(shelfLife(I('espresso'), m)).toBe(shelfLife(I('espresso'), mkt));
    // Kelompok baru guna jangka hayat baru
    const inv: ReturnType<typeof newGameState>['inventory'] = [];
    addStock(inv, I('susu_segar'), 3, 5, 1, m);
    expect(inv[0].lastDay).toBe(5 + shelfLife(I('susu_segar'), mkt) + bonus - 1);
  });

  it('kerusi: lebih ramai pengunjung', () => {
    const s = newGameState(econ);
    s.money = 10000;
    const base = simulateDay({ menu: [], customers, econ, hype: 20, reputation: 10, event: null, rng: seededRng(1), visitorMult: visitorMult(s, data) });
    buyUpgrade(s, 'kerusi', data);
    buyUpgrade(s, 'kerusi', data);
    const more = simulateDay({ menu: [], customers, econ, hype: 20, reputation: 10, event: null, rng: seededRng(1), visitorMult: visitorMult(s, data) });
    expect(visitorMult(s, data)).toBe(data.upgrades.kerusi.levels[1].visitorMult);
    expect(more.visitors).toBeGreaterThan(base.visitors);
  });

  it('papan tanda: hype jatuh lebih perlahan', () => {
    const run = (upgrade: boolean) => {
      const s = newGameState(econ);
      s.money = 10000;
      if (upgrade) buyUpgrade(s, 'papan_tanda', data);
      s.hype = 50;
      const day = simulateDay({ menu: [], customers, econ, hype: s.hype, reputation: 0, event: null, rng: seededRng(2) });
      applyDayEnd(s, day, econ, seededRng(2), { hypeDecayMult: hypeDecayMult(s, data) });
      return s.hype;
    };
    expect(run(true)).toBeGreaterThan(run(false));
  });

  it('tanpa upgrade: semua pengganda 1 & data pasar sama', () => {
    const s = newGameState(econ);
    expect(visitorMult(s, data)).toBe(1);
    expect(hypeDecayMult(s, data)).toBe(1);
    expect(effectiveMarket(mkt, s, data)).toBe(mkt);
  });
});

describe('Save', () => {
  it('tahap upgrade disimpan; save lama dapat {}', () => {
    const s = newGameState(econ);
    s.upgrades = { stor: 2, kerusi: 1 };
    expect(deserialize(serialize(s), econ)!.upgrades).toEqual({ stor: 2, kerusi: 1 });
    const raw = JSON.parse(serialize(s));
    delete raw.state.upgrades;
    expect(deserialize(JSON.stringify(raw), econ)!.upgrades).toEqual({});
  });
});
