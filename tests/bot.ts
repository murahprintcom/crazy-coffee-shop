// Bot simulasi ekonomi Prototype 2 (SPEC P2 §11, M11).
// Main N hari secara automatik ikut satu strategi, pulangkan laporan setiap hari.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyDayEnd, buildMenuDrinks, simulateDay } from '../src/core/daySim';
import { addToMenu } from '../src/core/economy';
import { canMake } from '../src/core/inventory';
import { type GameState, newGameState, runLabTest, testsLeft } from '../src/core/lab';
import { applyPlan, ensureDayOpen, refillPlan } from '../src/core/market';
import { buildTop90 } from '../src/core/radar';
import { seededRng } from '../src/core/random';
import { RecipeScorer, recipeId } from '../src/core/recipe';
import type { Bentuk, CustomersData, EconomyData, IngredientsData, MarketData, RecipeKey } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;

export const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
export const econ = readJson<EconomyData>('public/data/ccs_economy.json');
export const mkt = readJson<MarketData>('public/data/ccs_market.json');
export const customers = readJson<CustomersData>('public/data/ccs_customers.json');
const ings = data.ingredients;
const byId = new Map(ings.map((i) => [i.id, i]));
const scorer = new RecipeScorer(data);
const top90 = buildTop90(data);

/** 'bijak' = isi semula menu N cawan setiap hari; 'kedekut' = tak pernah beli. */
export type Strategy = { kind: 'bijak'; cups: number } | { kind: 'kedekut' };

export interface BotDay {
  day: number;
  money: number;
  revenue: number;
  spend: number;
  labCost: number;
  net: number;
  waste: number;
  sold: number;
  missed: number;
  visitors: number;
  hype: number;
  rep: number;
}

/** Resepi terbaik (ikut SEDAP, bukan Viral Roast/Flop) yang boleh dibuat dari stok sekarang. */
function bestRecipes(s: GameState, n: number): RecipeKey[] {
  const have = (slot: string) => ings.filter((i) => i.slot === slot && canMake(s.inventory, { base: i.id, flavour: i.id, topping: i.id }) >= 0)
    .filter((i) => s.inventory.some((b) => b.ingredientId === i.id && b.units > 0));
  const out: { r: RecipeKey; v: number }[] = [];
  for (const b of have('base'))
    for (const f of have('flavour'))
      for (const t of have('topping'))
        for (const bentuk of data.bentuk as Bentuk[]) {
          const r: RecipeKey = { base: b.id, flavour: f.id, topping: t.id, bentuk };
          const res = scorer.score(r);
          if (res.kuadran === 'Flop' || res.kuadran === 'Viral Roast') continue;
          out.push({ r, v: econ.gradeDemand[res.gred] * res.sedap });
        }
  out.sort((a, b) => b.v - a.v);
  // Elak 3 resepi guna bahan sama persis: ambil yang berbeza flavour dulu
  const picked: RecipeKey[] = [];
  for (const { r } of out) {
    if (picked.length >= n) break;
    if (picked.some((p) => p.flavour === r.flavour && p.base === r.base)) continue;
    picked.push(r);
  }
  return picked;
}

export function runBot(strategy: Strategy, seed: number, days: number, menuSize = 3): BotDay[] {
  const s = newGameState(econ, seed);
  ensureDayOpen(s, ings, mkt, byId);
  const rng = seededRng(seed * 7 + 1);
  const log: BotDay[] = [];

  // Hari 1: test resepi terbaik dari stok permulaan, masukkan menu
  for (const r of bestRecipes(s, Math.min(menuSize, testsLeft(s, econ)))) {
    const out = runLabTest(s, scorer, top90, r, econ);
    if (out.ok) addToMenu(s, recipeId(r), econ);
  }

  for (let d = 0; d < days; d++) {
    if (strategy.kind === 'bijak' && s.market) {
      const recipes = s.menu.map((id) => s.tested[id].recipe);
      const plan = refillPlan(s, s.market, recipes, strategy.cups, byId, mkt);
      applyPlan(s, s.market, plan, byId, mkt);
    }
    const result = simulateDay({
      menu: buildMenuDrinks(s, scorer, econ),
      customers,
      econ,
      hype: s.hype,
      reputation: s.reputation,
      event: s.todayEvent ? econ.dayEvents[s.todayEvent] ?? null : null,
      rng,
      inventory: s.inventory,
    });
    const sum = applyDayEnd(s, result, econ, rng);
    ensureDayOpen(s, ings, mkt, byId);
    log.push({
      day: sum.day,
      money: s.money,
      revenue: sum.money.revenue,
      spend: sum.money.spend,
      labCost: sum.money.labCost,
      net: sum.money.net,
      waste: sum.money.waste,
      sold: result.sold,
      missed: result.missed,
      visitors: result.visitors,
      hype: Math.round(s.hype),
      rep: Math.round(s.reputation),
    });
  }
  return log;
}
