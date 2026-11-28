// M10: perakaunan Ringkasan Hari & event pasar dalam teaser (SPEC Prototype 2 §4.4, §6.4).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyDayEnd, simulateDay } from '../src/core/daySim';
import { newGameState, runLabTest } from '../src/core/lab';
import { buy, ensureDayOpen, eventPossible, marketPrice, pickMarketEvent, rollMarketDay, dayRng, weekdayOf } from '../src/core/market';
import { buildTop90 } from '../src/core/radar';
import { seededRng } from '../src/core/random';
import { RecipeScorer } from '../src/core/recipe';
import { deserialize, serialize } from '../src/core/save';
import type { CustomersData, EconomyData, IngredientsData, MarketData, RecipeKey } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const mkt = readJson<MarketData>('public/data/ccs_market.json');
const customers = readJson<CustomersData>('public/data/ccs_customers.json');
const text = readJson<{ day_summary: Record<string, unknown> }>('public/data/ccs_text_bm.json');
const ings = data.ingredients;
const byId = new Map(ings.map((i) => [i.id, i]));
const scorer = new RecipeScorer(data);
const top90 = buildTop90(data);

describe('Event pasar', () => {
  it('sama untuk seed + hari yang sama (teaser semalam = pasar hari ni)', () => {
    for (let d = 1; d <= 30; d++) expect(pickMarketEvent(11, d, ings, mkt)).toBe(pickMarketEvent(11, d, ings, mkt));
  });

  it('hanya event yang ada kesan pada hari minggu tu (cth tangkapan jeti hanya hari jeti buka)', () => {
    let seen = 0;
    for (let seed = 1; seed <= 40; seed++) {
      for (let d = 1; d <= 28; d++) {
        const ev = pickMarketEvent(seed, d, ings, mkt);
        if (!ev) continue;
        seen++;
        expect(eventPossible(mkt.events[ev], weekdayOf(d, mkt), ings, mkt)).toBe(true);
        if (ev === 'jeti_tangkapan_besar') expect(mkt.supply.jeti.days).toContain(weekdayOf(d, mkt));
      }
    }
    // Lebih kurang eventChance daripada semua hari
    expect(seen / (40 * 28)).toBeGreaterThan(mkt.eventChance * 0.6);
    expect(seen / (40 * 28)).toBeLessThan(mkt.eventChance * 1.4);
  });

  it('setiap event ada teks teaser & teks hari ni', () => {
    const teaser = text.day_summary.market_teaser as Record<string, string>;
    const today = text.day_summary.market_today as Record<string, string>;
    for (const k of Object.keys(mkt.events)) {
      expect(teaser[k]).toBeTruthy();
      expect(today[k]).toBeTruthy();
    }
  });

  it('hari baru dibuka dengan event yang dipilih, dan event betul-betul ubah harga', () => {
    const s = newGameState(econ, 5);
    ensureDayOpen(s, ings, mkt, byId);
    for (let i = 0; i < 40; i++) {
      s.day += 1;
      ensureDayOpen(s, ings, mkt, byId);
      expect(s.market!.event).toBe(pickMarketEvent(5, s.day, ings, mkt));
    }
    // Harga susu naik: susu segar lebih mahal dari hari sama tanpa event
    const day = 3;
    const plain = rollMarketDay({}, day, ings, mkt, null, dayRng(1, day));
    const ev = rollMarketDay({}, day, ings, mkt, 'harga_susu_naik', dayRng(1, day));
    expect(marketPrice(byId.get('susu_segar')!, ev, mkt)).toBeGreaterThan(marketPrice(byId.get('susu_segar')!, plain, mkt));
  });
});

describe('Perakaunan hari', () => {
  it('untung bersih = jualan − belanja pasar − kos test Lab; MI hari ni dikira', () => {
    const s = newGameState(econ, 3);
    ensureDayOpen(s, ings, mkt, byId); // stok permulaan
    const recipe: RecipeKey = { base: 'espresso', flavours: ['mangga'], topping: 'cheese_foam', bentuk: 'iced' };
    const lab = runLabTest(s, scorer, top90, recipe, econ);
    expect(lab.ok).toBe(true);
    const ing = byId.get('espresso')!;
    const b = buy(s, s.market!, ing, 3, mkt);
    expect(b.ok).toBe(true);
    const moneyBefore = s.money;
    expect(s.dayLabCost).toBe(lab.cost);

    const r = simulateDay({ menu: [], customers, econ, hype: 0, reputation: 0, event: null, rng: seededRng(1), inventory: s.inventory });
    const sum = applyDayEnd(s, r, econ, seededRng(2));
    expect(sum.money.spend).toBe(b.ok ? b.cost : 0);
    expect(sum.money.labCost).toBe(lab.cost);
    expect(sum.money.net).toBeCloseTo(r.revenue - sum.money.spend - lab.cost, 2);
    expect(sum.money.mi).toBe(lab.ok ? lab.miGained : 0);
    expect(s.money).toBeCloseTo(moneyBefore + r.revenue, 2);

    // Hari baru: kiraan harian reset
    ensureDayOpen(s, ings, mkt, byId);
    expect(s.daySpend).toBe(0);
    expect(s.dayLabCost).toBe(0);
    expect(s.dayMI).toBe(0);
  });

  it('save lama tanpa dayLabCost/dayMI dimuat dengan 0', () => {
    const s = newGameState(econ);
    const raw = JSON.parse(serialize(s));
    delete raw.state?.dayLabCost;
    delete raw.state?.dayMI;
    delete raw.dayLabCost;
    delete raw.dayMI;
    const back = deserialize(JSON.stringify(raw), econ)!;
    expect(back.dayLabCost).toBe(0);
    expect(back.dayMI).toBe(0);
  });
});
