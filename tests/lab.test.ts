import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stockedState } from './helpers';
import { describe, expect, it } from 'vitest';
import { applyDayEnd, simulateDay } from '../src/core/daySim';
import { labTestCost, runLabTest, testsLeft } from '../src/core/lab';
import { seededRng } from '../src/core/random';
import { deserialize, serialize } from '../src/core/save';
import { buildTop90, radar } from '../src/core/radar';
import { RecipeScorer, recipeId, recipeIngredients } from '../src/core/recipe';
import { Texts, fmt } from '../src/core/text';
import type { CustomersData, EconomyData, IngredientsData, RecipeKey, TextData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const text = readJson<TextData>('public/data/ccs_text_bm.json');
const scorer = new RecipeScorer(data);
const top90 = buildTop90(data);

const R = (base: string, flavour: string | string[], topping: string | null, bentuk: RecipeKey['bentuk']): RecipeKey => ({
  base,
  flavours: (Array.isArray(flavour) ? flavour : [flavour]).sort(),
  topping,
  bentuk,
});

describe('Radar Rasa', () => {
  it('Top 90 = 10 SSS + 30 SS + 50 S, SSS dulu', () => {
    expect(top90).toHaveLength(90);
    expect(top90[0].tier).toBe('SSS');
    expect(top90.filter((t) => t.tier === 'SS')).toHaveLength(30);
  });

  // Pantai Timur Special = air_kelapa + budu + limau_kasturi + keropok_lekor (Ais), 4 bahan
  it('3 daripada 4 bahan Legendary betul -> PANAS, sasaran emas (acceptance SPEC §12)', () => {
    const r = radar(R('air_kelapa', ['budu', 'limau_kasturi'], 'cendol', 'iced'), top90, new Set());
    expect(r.padan).toBe(3);
    expect(r.total).toBe(4);
    expect(r.target?.tier).toBe('SSS');
    expect(r.target?.name).toBe('Pantai Timur Special');
    expect(r.message).toBe('2');
  });

  it('semua bahan betul, bentuk salah -> 3_bentuk_salah', () => {
    const r = radar(R('air_kelapa', ['budu', 'limau_kasturi'], 'keropok_lekor', 'hot'), top90, new Set());
    expect(r.padan).toBe(4);
    expect(r.bentukMatch).toBe(false);
    expect(r.message).toBe('3_bentuk_salah');
  });

  it('semua bahan sasaran ada + bahan lebih -> lebih', () => {
    const r = radar(R('air_kelapa', ['budu', 'limau_kasturi', 'mangga'], 'keropok_lekor', 'iced'), top90, new Set());
    expect(r.message).toBe('lebih');
    expect(r.lebih).toBe(1);
  });

  it('semua betul (susunan flavour tak penting) -> jumpa', () => {
    expect(radar(R('air_kelapa', ['limau_kasturi', 'budu'], 'keropok_lekor', 'iced'), top90, new Set()).message).toBe('jumpa');
  });

  it('tanpa topping: Kimchi Fizz = soda + kimchi + limau kasturi (Foam)', () => {
    expect(radar(R('soda', ['kimchi', 'limau_kasturi'], null, 'sparkling'), top90, new Set()).message).toBe('jumpa');
    // Tambah topping = bahan lebih
    expect(radar(R('soda', ['kimchi', 'limau_kasturi'], 'cendol', 'sparkling'), top90, new Set()).message).toBe('lebih');
  });

  it('resepi yang dah dijumpai tak jadi sasaran lagi', () => {
    const found = new Set([top90[0].id]);
    const r = radar(R('air_kelapa', ['budu', 'limau_kasturi'], 'keropok_lekor', 'iced'), top90, found);
    expect(r.target?.id).not.toBe(top90[0].id);
    // Tiada 2 resepi rahsia kongsi > 1 bahan, jadi padan maksimum 1 sekarang
    expect(r.padan).toBeLessThanOrEqual(1);
  });

  it('seri -> keutamaan gred tinggi dulu', () => {
    const tested = R('espresso', 'pandan', 'cendol', 'hot');
    const r = radar(tested, top90, new Set());
    const mine = recipeIngredients(tested);
    const ratio = (t: (typeof top90)[number]) => recipeIngredients(t).filter((x) => mine.includes(x)).length / recipeIngredients(t).length;
    const best = Math.max(...top90.map(ratio));
    expect(r.target?.id).toBe(top90.find((t) => ratio(t) === best)?.id);
  });

  it('semua dah dijumpai -> tiada sasaran', () => {
    const r = radar(R('espresso', 'pandan', 'cendol', 'hot'), top90, new Set(top90.map((t) => t.id)));
    expect(r.target).toBeNull();
  });
});

describe('Test di Lab', () => {
  it('tolak tunai, tolak 1 unit setiap bahan dan bagi Mata Ilmu', () => {
    const s = stockedState(econ);
    expect(s.money).toBe(econ.startMoney);
    const recipe = R('espresso', 'gula_melaka', 'cheese_foam', 'iced');
    const out = runLabTest(s, scorer, top90, recipe, econ);
    if (!out.ok) throw new Error('patut ok');
    expect(out.cost).toBe(labTestCost(scorer.cost(recipe), econ));
    expect(s.money).toBeCloseTo(econ.startMoney - out.cost, 2);
    expect(s.mataIlmu).toBe(econ.mataIlmu.perTest);
    expect(Object.keys(s.tested)).toHaveLength(1);
  });

  it('CRAZY > 60 bagi MI bonus', () => {
    const s = stockedState(econ);
    const out = runLabTest(s, scorer, top90, R('air_tebu', 'budu', 'keropok_lekor', 'iced'), econ);
    if (!out.ok) throw new Error('patut ok');
    expect(out.result.crazy).toBeGreaterThan(econ.mataIlmu.bonusIfCrazyAbove);
    expect(out.miGained).toBe(econ.mataIlmu.perTest + econ.mataIlmu.bonus);
  });

  it('jumpa Legendary -> discovery + pencapaian first_sss, sekali sahaja', () => {
    const s = stockedState(econ);
    const leg = R('air_kelapa', ['budu', 'limau_kasturi'], 'keropok_lekor', 'iced');
    const a = runLabTest(s, scorer, top90, leg, econ);
    if (!a.ok) throw new Error('patut ok');
    expect(a.discovery?.name).toBe('Pantai Timur Special');
    expect(a.radar.message).toBe('jumpa');
    expect(a.newAchievements).toContain('first_sss');
    expect(s.discovered).toHaveLength(1);

    const b = runLabTest(s, scorer, top90, leg, econ);
    if (!b.ok) throw new Error('patut ok');
    expect(b.discovery).toBeNull();
    expect(b.newAchievements).not.toContain('first_sss');
    expect(s.discovered).toHaveLength(1);
    expect(s.tested[recipeId(leg)].timesTested).toBe(2);
  });

  it('Signature bentuk betul pun dikira discovery', () => {
    const s = stockedState(econ);
    const out = runLabTest(s, scorer, top90, data.signatureS[0], econ);
    if (!out.ok) throw new Error('patut ok');
    expect(out.discovery?.tier).toBe('S');
  });

  it('5 gred F berturut-turut -> Chef Racun + bonus MI', () => {
    // Cari satu resepi gred F
    const f = data.ingredients;
    let bad: RecipeKey | null = null;
    outer: for (const b of f.filter((i) => i.slot === 'base'))
      for (const fl of f.filter((i) => i.slot === 'flavour'))
        for (const t of f.filter((i) => i.slot === 'topping')) {
          const r = R(b.id, fl.id, t.id, 'hot');
          if (scorer.score(r).gred === 'F') {
            bad = r;
            break outer;
          }
        }
    if (!bad) throw new Error('tiada resepi F?');
    const s = stockedState(econ);
    let lastGain = 0;
    for (let i = 0; i < econ.mataIlmu.failStreakForAchievement; i++) {
      const out = runLabTest(s, scorer, top90, bad, econ);
      if (!out.ok) throw new Error('patut ok');
      lastGain = out.miGained;
    }
    expect(s.achievements).toContain('chef_racun');
    expect(lastGain).toBeGreaterThanOrEqual(econ.mataIlmu.perTest + econ.mataIlmu.failStreakBonus);
  });

  it('duit tak cukup -> ditolak, state tak berubah', () => {
    const s = stockedState(econ);
    s.money = 0;
    const out = runLabTest(s, scorer, top90, R('espresso', 'gula_melaka', 'cheese_foam', 'iced'), econ);
    expect(out.ok).toBe(false);
    expect(s.mataIlmu).toBe(0);
    expect(Object.keys(s.tested)).toHaveLength(0);
  });
});

describe('Teks', () => {
  it('fmt isi pemboleh ubah', () => {
    expect(fmt('RM{n} untuk {nama}', { n: 3, nama: 'Kopi' })).toBe('RM3 untuk Kopi');
  });

  it('semua gred & mesej radar ada teks', () => {
    const t = new Texts(text);
    for (const g of ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F']) expect(t.baristaReaction(g, () => 0)).toBeTruthy();
    for (const m of ['0', '1', '2', '3_bentuk_salah', 'jumpa']) expect(t.radar(m, () => 0)).toBeTruthy();
  });
});

describe('Had test sehari & harga test', () => {
  const recipe = R('espresso', 'gula_melaka', 'cheese_foam', 'iced');

  it('bayaran tunai test = kos asas x labTestCashShare', () => {
    expect(labTestCost(scorer.cost(recipe), econ)).toBeCloseTo(scorer.cost(recipe) * econ.labTestCashShare, 2);
  });

  it(`hanya ${econ.labTestsPerDay} test sehari, kemudian ditolak tanpa ubah state`, () => {
    const s = stockedState(econ);
    for (let i = 0; i < econ.labTestsPerDay; i++) {
      expect(testsLeft(s, econ)).toBe(econ.labTestsPerDay - i);
      expect(runLabTest(s, scorer, top90, recipe, econ).ok).toBe(true);
    }
    expect(testsLeft(s, econ)).toBe(0);
    const money = s.money;
    const mi = s.mataIlmu;
    const out = runLabTest(s, scorer, top90, recipe, econ);
    expect(out).toMatchObject({ ok: false, reason: 'no_tests_left' });
    expect(s.money).toBe(money);
    expect(s.mataIlmu).toBe(mi);
  });

  it('hari baru (hujung hari kedai) reset had test', () => {
    const s = stockedState(econ);
    for (let i = 0; i < econ.labTestsPerDay; i++) runLabTest(s, scorer, top90, recipe, econ);
    const cust = readJson<CustomersData>('public/data/ccs_customers.json');
    const day = simulateDay({ menu: [], customers: cust, econ, hype: 0, reputation: 0, event: null, rng: seededRng(1) });
    applyDayEnd(s, day, econ, seededRng(1));
    expect(testsLeft(s, econ)).toBe(econ.labTestsPerDay);
  });

  it('save simpan bilangan test hari ini', () => {
    const s = stockedState(econ);
    runLabTest(s, scorer, top90, recipe, econ);
    expect(deserialize(serialize(s), econ)!.testsToday).toBe(1);
  });
});
