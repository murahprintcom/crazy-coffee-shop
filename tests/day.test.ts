import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stockedState } from './helpers';
import { describe, expect, it } from 'vitest';
import { applyDayEnd, budgetFactor, buildMenuDrinks, selera, simulateDay, visitorCount } from '../src/core/daySim';
import { addToMenu, decayNovelty, removeFromMenu, sellPrice } from '../src/core/economy';
import { type GameState, runLabTest } from '../src/core/lab';
import { buildTop90 } from '../src/core/radar';
import { seededRng } from '../src/core/random';
import { RecipeScorer, recipeId } from '../src/core/recipe';
import type { CustomersData, EconomyData, IngredientsData, RecipeKey } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const customers = readJson<CustomersData>('public/data/ccs_customers.json');
const scorer = new RecipeScorer(data);
const top90 = buildTop90(data);

/** Cari satu resepi dengan gred tertentu. */
function findGrade(gred: string): RecipeKey {
  const by = (s: string) => data.ingredients.filter((i) => i.slot === s);
  for (const b of by('base'))
    for (const f of by('flavour'))
      for (const t of by('topping'))
        for (const bentuk of data.bentuk) {
          const r = { base: b.id, flavour: f.id, topping: t.id, bentuk };
          if (scorer.score(r).gred === gred) return r;
        }
  throw new Error('tiada gred ' + gred);
}

function stateWith(recipes: RecipeKey[]): GameState {
  const s = stockedState(econ);
  s.money = 10000;
  for (const r of recipes) {
    s.testsToday = 0; // setup test: anggap setiap resepi ditest pada hari berlainan
    runLabTest(s, scorer, top90, r, econ);
    expect(addToMenu(s, recipeId(r), econ)).toBe('ok');
  }
  return s;
}

describe('Harga', () => {
  it('bundar ke atas ke x.90', () => {
    // kos × markup: cari markup A = 3.5
    expect(sellPrice(13.42 / econ.gradeMarkup.A, 'A', econ)).toBe(13.9);
    expect(sellPrice(13.9 / econ.gradeMarkup.A, 'A', econ)).toBe(13.9);
    expect(sellPrice(13.95 / econ.gradeMarkup.A, 'A', econ)).toBe(14.9);
    expect(sellPrice(0.1, 'F', econ)).toBe(0.9);
  });

  it('gred lebih tinggi = harga lebih tinggi untuk kos sama', () => {
    expect(sellPrice(3, 'SSS', econ)).toBeGreaterThan(sellPrice(3, 'C', econ));
  });
});

describe('Menu & novelty', () => {
  it('tak boleh masuk drink yang belum ditest / berganda / lebih maks', () => {
    const s = stockedState(econ);
    expect(addToMenu(s, 'x|y|z|hot', econ)).toBe('not_tested');
    const st = stateWith([data.legendary[0]]);
    expect(addToMenu(st, recipeId(data.legendary[0]), econ)).toBe('already');
    const many = data.signatureS.slice(0, econ.menuMaxDrinks);
    const s2 = stateWith(many);
    s2.testsToday = 0;
    runLabTest(s2, scorer, top90, data.signatureS[10], econ);
    expect(addToMenu(s2, recipeId(data.signatureS[10]), econ)).toBe('full');
  });

  it('novelty turun 5% sehari, minimum 0.5 (3 hari = 85%)', () => {
    const s = stateWith([data.legendary[0]]);
    const id = recipeId(data.legendary[0]);
    for (let i = 0; i < 3; i++) decayNovelty(s, econ);
    expect(s.novelty[id]).toBe(0.85);
    for (let i = 0; i < 20; i++) decayNovelty(s, econ);
    expect(s.novelty[id]).toBe(econ.noveltyMin);
  });

  it('novelty reset hanya kalau dibuang >= 3 hari', () => {
    const s = stateWith([data.legendary[0]]);
    const id = recipeId(data.legendary[0]);
    decayNovelty(s, econ);
    removeFromMenu(s, id);
    s.day += 1;
    addToMenu(s, id, econ);
    expect(s.novelty[id]).toBe(0.95);
    removeFromMenu(s, id);
    s.day += econ.noveltyResetDays;
    addToMenu(s, id, econ);
    expect(s.novelty[id]).toBe(1);
  });
});

describe('Customer', () => {
  it('pengunjung ikut formula', () => {
    expect(visitorCount(0, 0, econ)).toBe(30);
    expect(visitorCount(100, 0, econ)).toBe(60);
    expect(visitorCount(0, 100, econ)).toBe(45);
  });

  it('selera sentiasa dalam julat 0.7–1.3', () => {
    const p = customers.seleraParams;
    const leg = data.legendary[0];
    const prof = scorer.profile(scorer.ingredient(leg.base), scorer.ingredient(leg.flavour), scorer.ingredient(leg.topping));
    for (const c of customers.customers) {
      for (const crazy of [0, 50, 100]) {
        const v = selera(c, prof, crazy, p);
        expect(v).toBeGreaterThanOrEqual(p.min);
        expect(v).toBeLessThanOrEqual(p.max);
      }
    }
  });

  it('Student suka benda pelik lebih dari Makcik', () => {
    const p = customers.seleraParams;
    const st = customers.customers.find((c) => c.id === 'student')!;
    const mk = customers.customers.find((c) => c.id === 'makcik')!;
    const flat: Record<string, number> = {};
    expect(selera(st, flat, 100, p)).toBeGreaterThan(selera(mk, flat, 100, p));
  });

  it('faktor bajet', () => {
    const b = customers.budgetParams;
    expect(budgetFactor(10, 12, b)).toBe(1);
    expect(budgetFactor(15, 12, b)).toBe(b.stretchMult);
    expect(budgetFactor(19, 12, b)).toBe(0);
  });
});

describe('Simulasi hari', () => {
  const sim = (s: GameState, seed: number, event: string | null = null) =>
    simulateDay({
      menu: buildMenuDrinks(s, scorer, econ),
      customers,
      econ,
      hype: s.hype,
      reputation: s.reputation,
      event: event ? econ.dayEvents[event] : null,
      rng: seededRng(seed),
    });

  it('seed sama = keputusan sama', () => {
    const s = stateWith([data.legendary[0], findGrade('B')]);
    expect(sim(s, 42)).toEqual(sim(s, 42));
  });

  it('jumlah pengunjung tepat, Mat Motor datang 2-3 orang', () => {
    const s = stateWith([findGrade('A')]);
    for (let seed = 1; seed < 20; seed++) {
      const r = sim(s, seed);
      expect(r.visits.reduce((a, v) => a + v.groupSize, 0)).toBe(r.visitors);
      for (const v of r.visits) {
        if (v.customerId === 'mat_motor' && v.groupSize === 1) {
          // hanya dibenarkan kalau baki pengunjung tinggal 1 (lawatan terakhir)
          expect(v).toBe(r.visits[r.visits.length - 1]);
        }
      }
      expect(r.profit).toBeCloseTo(r.revenue - r.cost, 2);
    }
  });

  it('SSS jual lebih banyak & untung lebih dari C dalam hari yang sama (acceptance SPEC §12)', () => {
    const sss = data.legendary[1]; // Rendang Raya Latte
    const c = findGrade('C');
    const s = stateWith([sss, c]);
    let sssCups = 0;
    let cCups = 0;
    let sssProfit = 0;
    let cProfit = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const r = sim(s, seed);
      sssCups += r.soldBy[recipeId(sss)] ?? 0;
      cCups += r.soldBy[recipeId(c)] ?? 0;
      sssProfit += r.profitBy[recipeId(sss)] ?? 0;
      cProfit += r.profitBy[recipeId(c)] ?? 0;
    }
    expect(sssCups).toBeGreaterThan(cCups);
    expect(sssProfit).toBeGreaterThan(cProfit);
  });

  it('event "Mat Motor konvoi" betul-betul tambah Mat Motor', () => {
    const s = stateWith([findGrade('A')]);
    let normal = 0;
    let konvoi = 0;
    for (let seed = 1; seed <= 200; seed++) {
      normal += sim(s, seed).visits.filter((v) => v.customerId === 'mat_motor').reduce((a, v) => a + v.groupSize, 0);
      konvoi += sim(s, seed, 'mat_motor_konvoi').visits.filter((v) => v.customerId === 'mat_motor').reduce((a, v) => a + v.groupSize, 0);
    }
    // Mat Motor datang berkumpulan dan jumlah pengunjung tetap, jadi kesan sebenar ~1.5x
    expect(konvoi).toBeGreaterThan(normal * 1.3);
  });

  it('menu kosong: takde jualan, takde crash', () => {
    const s = stockedState(econ);
    const r = sim(s, 1);
    expect(r.sold).toBe(0);
    expect(r.visits.every((v) => v.outcome === 'no_menu')).toBe(true);
  });
});

describe('Hujung hari', () => {
  const sim = (s: GameState, seed: number) =>
    simulateDay({ menu: buildMenuDrinks(s, scorer, econ), customers, econ, hype: s.hype, reputation: s.reputation, event: null, rng: seededRng(seed) });

  it('duit, hari, hype, novelty dikemas kini', () => {
    const s = stateWith([data.legendary[1]]);
    const money = s.money;
    const r = sim(s, 7);
    const sum = applyDayEnd(s, r, econ, seededRng(1));
    expect(s.day).toBe(2);
    expect(s.money).toBeCloseTo(money + r.profit, 2);
    expect(sum.hypeAfter).toBeCloseTo(Math.min(econ.hypeMax, r.hypeGain), 5);
    expect(s.novelty[recipeId(data.legendary[1])]).toBe(1 - econ.noveltyDecayPerDay);
    expect(Object.keys(econ.dayEvents)).toContain(s.todayEvent);
  });

  it('hype turun 8% sehari bila takde jualan, maks 100', () => {
    const s = stockedState(econ);
    s.hype = 50;
    applyDayEnd(s, sim(s, 1), econ, seededRng(1));
    expect(s.hype).toBeCloseTo(50 * (1 - econ.hypeDecayPerDay), 5);
    s.hype = 99;
    const fake = { ...sim(s, 1), hypeGain: 500 };
    applyDayEnd(s, fake, econ, seededRng(1));
    expect(s.hype).toBe(econ.hypeMax);
  });

  it('Viral Roast: reputasi -15 dikenakan HARI ESOK', () => {
    const s = stockedState(econ);
    s.reputation = 20;
    const roast = { ...sim(s, 1), roastSold: true, reputationDelta: 0 };
    applyDayEnd(s, roast, econ, seededRng(1));
    expect(s.reputation).toBe(20);
    const quiet = { ...sim(s, 2), roastSold: false, reputationDelta: 0 };
    const sum = applyDayEnd(s, quiet, econ, seededRng(1));
    expect(sum.roastHitApplied).toBe(econ.viralRoast.reputationHit);
    expect(s.reputation).toBe(20 + econ.viralRoast.reputationHit);
  });

  it('boleh main 10 hari berturut-turut tanpa error (acceptance SPEC §12)', () => {
    const s = stateWith([data.legendary[0], data.legendary[1], findGrade('C'), findGrade('A')]);
    s.money = econ.startMoney;
    const rng = seededRng(123);
    for (let i = 0; i < 10; i++) {
      const r = simulateDay({
        menu: buildMenuDrinks(s, scorer, econ),
        customers,
        econ,
        hype: s.hype,
        reputation: s.reputation,
        event: s.todayEvent ? econ.dayEvents[s.todayEvent] : null,
        rng,
      });
      applyDayEnd(s, r, econ, rng);
      expect(Number.isFinite(s.money)).toBe(true);
      expect(s.hype).toBeGreaterThanOrEqual(0);
      expect(s.hype).toBeLessThanOrEqual(econ.hypeMax);
    }
    expect(s.day).toBe(11);
  });
});

describe('Keseimbangan harga vs bajet', () => {
  it('Student mampu beli (sekurang-kurangnya separuh peluang) kebanyakan drink SSS/SS/S', () => {
    const student = customers.customers.find((c) => c.id === 'student')!;
    const limit = student.budget * customers.budgetParams.stretchLimit;
    for (const [gred, list, minShare] of [
      ['SSS', data.legendary, 0.7],
      ['SS', data.signatureSS, 0.7],
      ['S', data.signatureS, 0.8],
    ] as const) {
      const ok = list.filter((r) => sellPrice(scorer.cost(r), gred, econ) <= limit).length;
      expect(ok / list.length, `${gred}: ${ok}/${list.length}`).toBeGreaterThanOrEqual(minShare);
    }
  });
});
