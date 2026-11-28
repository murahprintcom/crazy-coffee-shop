// Bot simulasi ekonomi Prototype 2 (SPEC P2 §11, M11).
// Main N hari secara automatik ikut satu strategi, pulangkan laporan setiap hari.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyDayEnd, buildMenuDrinks, simulateDay } from '../src/core/daySim';
import { addToMenu } from '../src/core/economy';
import { type GameState, newGameState, runLabTest, testsLeft } from '../src/core/lab';
import { applyPlan, ensureDayOpen, refillPlan } from '../src/core/market';
import { buildTop90 } from '../src/core/radar';
import { seededRng } from '../src/core/random';
import { RecipeScorer, recipeId } from '../src/core/recipe';
import type { Bentuk, CustomersData, EconomyData, IngredientsData, LeagueData, MarketData, RecipeKey, UpgradesData } from '../src/data/types';
import { dayPoints, leagueDayEnd } from '../src/core/league';
import { weekdayOf } from '../src/core/market';
import { buyUpgrade, effectiveMarket, hypeDecayMult, nextLevel, visitorMult } from '../src/core/upgrades';
import { type PostKind, addRivalPosts, buyInfluencer, riuhDayEnd, riuhVisitorMult } from '../src/core/riuh';
import type { RiuhData, TextData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;

export const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
export const econ = readJson<EconomyData>('public/data/ccs_economy.json');
export const mkt = readJson<MarketData>('public/data/ccs_market.json');
export const customers = readJson<CustomersData>('public/data/ccs_customers.json');
export const league = readJson<LeagueData>('public/data/ccs_league.json');
export const upgradesData = readJson<UpgradesData>('public/data/ccs_upgrades.json');
export const riuhData = readJson<RiuhData>('public/data/ccs_riuh.json');
const textData = readJson<TextData>('public/data/ccs_text_bm.json');
const handleCounts = Object.fromEntries(Object.entries(textData.riuh.handles).map(([k, v]) => [k, v.length]));
const textCounts = Object.fromEntries(Object.entries(textData.riuh.posts).map(([k, v]) => [k, v.length])) as Record<PostKind, number>;
/** Susunan upgrade yang bot bijak beli dulu. */
const UPGRADE_PRIORITY = ['kerusi', 'stor', 'papan_tanda', 'peti_sejuk'];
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
  /** Liga & kedudukan selepas hari ni. */
  league: string;
  rank: number;
  /** Ada kalau minggu tamat hari ni: kedudukan akhir minggu. */
  weekRank: number | null;
  promoted: boolean;
  /** Upgrade dibeli hari ni. */
  bought: string[];
  /** Riuh hari ni. */
  posts: number;
  viral: boolean;
  influencer: 'good' | 'bad' | null;
}

/** Resepi terbaik (ikut SEDAP, bukan Viral Roast/Flop) yang boleh dibuat dari stok sekarang. */
function bestRecipes(s: GameState, n: number): RecipeKey[] {
  const have = (slot: string) => ings.filter((i) => i.slot === slot && s.inventory.some((b) => b.ingredientId === i.id && b.units > 0));
  const out: { r: RecipeKey; v: number }[] = [];
  for (const b of have('base'))
    for (const f of have('flavour'))
      for (const t of have('topping'))
        for (const bentuk of data.bentuk as Bentuk[]) {
          const r: RecipeKey = { base: b.id, flavours: [f.id], topping: t.id, bentuk };
          const res = scorer.score(r);
          if (res.kuadran === 'Flop' || res.kuadran === 'Viral Roast') continue;
          out.push({ r, v: econ.gradeDemand[res.gred] * res.sedap });
        }
  out.sort((a, b) => b.v - a.v);
  // Elak 3 resepi guna bahan sama persis: ambil yang berbeza flavour dulu
  const picked: RecipeKey[] = [];
  for (const { r } of out) {
    if (picked.length >= n) break;
    if (picked.some((p) => p.flavours[0] === r.flavours[0] && p.base === r.base)) continue;
    picked.push(r);
  }
  return picked;
}

export interface BotOptions {
  /** Bot beli upgrade bila duit lebih dari harga + simpanan. */
  upgrades?: boolean;
  /** Duit simpanan yang bot tak sentuh untuk upgrade (RM). */
  reserve?: number;
  /** Upah influencer bila duit lebih dari harga + simpanan (setiap N hari). */
  influencerEvery?: number;
}

export function runBot(strategy: Strategy, seed: number, days: number, menuSize = 3, opts: BotOptions = {}): BotDay[] {
  const s = newGameState(econ, seed);
  const M = () => effectiveMarket(mkt, s, upgradesData);
  ensureDayOpen(s, ings, M(), byId);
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
      const plan = refillPlan(s, s.market, recipes, strategy.cups, byId, M());
      applyPlan(s, s.market, plan, byId, M());
    }
    if (opts.influencerEvery && d % opts.influencerEvery === opts.influencerEvery - 1 && s.money >= riuhData.influencer.price + (opts.reserve ?? 150)) {
      buyInfluencer(s, riuhData);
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
      league: s.league.league,
      visitorMult: visitorMult(s, upgradesData) * riuhVisitorMult(s.riuh, riuhData),
    });
    const gained = dayPoints(result, s.tested, league);
    const sum = applyDayEnd(s, result, econ, rng, { hypeDecayMult: hypeDecayMult(s, upgradesData) });
    const rh = riuhDayEnd(s, result, sum.day, riuhData, handleCounts, textCounts, econ);
    const lg = leagueDayEnd(s.league, gained, sum.day, weekdayOf(sum.day, mkt), s.marketSeed, league, { net: sum.money.net, soldBy: result.soldBy });
    addRivalPosts(s, sum.day, league.leagues[s.league.league].rivals, lg.newsTomorrow, riuhData, textCounts);
    ensureDayOpen(s, ings, M(), byId);
    // Upgrade: beli yang paling diutamakan kalau duit cukup + simpanan
    const bought: string[] = [];
    if (opts.upgrades) {
      for (const id of UPGRADE_PRIORITY) {
        const next = nextLevel(s, id, upgradesData);
        if (next && s.money >= next.price + (opts.reserve ?? 150) && buyUpgrade(s, id, upgradesData).ok) {
          bought.push(id);
          break;
        }
      }
    }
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
      league: s.league.league,
      rank: lg.rank,
      weekRank: lg.week ? lg.week.rank : null,
      promoted: lg.week?.promotedTo != null,
      bought,
      posts: rh.posts.length,
      viral: rh.viral !== null && rh.viral.kind !== 'influencer_bad',
      influencer: rh.influencer ? (rh.influencer.kind === 'influencer_good' ? 'good' : 'bad') : null,
    });
  }
  return log;
}
