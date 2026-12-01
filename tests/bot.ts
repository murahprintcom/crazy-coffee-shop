// Bot simulasi ekonomi Prototype 2 (SPEC P2 §11, M11).
// Main N hari secara automatik ikut satu strategi, pulangkan laporan setiap hari.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyDayEnd, buildMenuDrinks, simulateDay } from '../src/core/daySim';
import { addToMenu, removeFromMenu } from '../src/core/economy';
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
import type { ForageData, RiuhData, TextData } from '../src/data/types';
import { type HaulItem, fishingGrade, forageLocations, forageStatus, orchardGrade, pickCatch, startTrip, storeHaul } from '../src/core/forage';
import type { Rng } from '../src/core/text';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;

export const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
export const econ = readJson<EconomyData>('public/data/ccs_economy.json');
export const mkt = readJson<MarketData>('public/data/ccs_market.json');
export const customers = readJson<CustomersData>('public/data/ccs_customers.json');
export const league = readJson<LeagueData>('public/data/ccs_league.json');
export const upgradesData = readJson<UpgradesData>('public/data/ccs_upgrades.json');
export const riuhData = readJson<RiuhData>('public/data/ccs_riuh.json');
export const forageData = readJson<ForageData>('public/data/ccs_forage.json');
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
  /** Cari bahan hari ni: unit masuk stor, kos trip, bonus gred dalam jualan. */
  forageUnits: number;
  forageCost: number;
  gradeBonus: number;
}

/** Resepi terbaik (ikut SEDAP, bukan Viral Roast/Flop) yang boleh dibuat dari stok sekarang. */
function bestRecipes(s: GameState | null, n: number, mustUse?: (r: RecipeKey) => boolean): RecipeKey[] {
  // s = null: pilih dari SEMUA bahan (bukan stok sahaja)
  const have = (slot: string) => ings.filter((i) => i.slot === slot && (!s || s.inventory.some((b) => b.ingredientId === i.id && b.units > 0)));
  const out: { r: RecipeKey; v: number }[] = [];
  for (const b of have('base'))
    for (const f of have('flavour'))
      for (const t of have('topping'))
        for (const bentuk of data.bentuk as Bentuk[]) {
          const r: RecipeKey = { base: b.id, flavours: [f.id], topping: t.id, bentuk };
          const res = scorer.score(r);
          if (res.kuadran === 'Flop' || res.kuadran === 'Viral Roast') continue;
          if (mustUse && !mustUse(r)) continue;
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

/**
 * Kemahiran pemain mini-game (SPEC P5 M29).
 * fishSpread: sisihan jarak jarum dari tengah masa tap; earlyTap: peluang tap terlalu awal;
 * catchRate: peluang tangkap bahan di Kampung; hazardHit: peluang terkena hazard.
 */
export interface ForageSkill {
  fishSpread: number;
  earlyTap: number;
  catchRate: number;
  hazardHit: number;
}
export const SKILL: Record<'lemah' | 'sederhana' | 'pro', ForageSkill> = {
  lemah: { fishSpread: 0.35, earlyTap: 0.25, catchRate: 0.5, hazardHit: 0.3 },
  sederhana: { fishSpread: 0.25, earlyTap: 0.12, catchRate: 0.75, hazardHit: 0.15 },
  pro: { fishSpread: 0.08, earlyTap: 0.03, catchRate: 0.95, hazardHit: 0.03 },
};

/** Normal(0,1) ringkas (Box-Muller). */
const gauss = (rng: Rng) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

/** Simulasi satu trip mini-game ikut masa sebenar scene (anggaran). */
export function simTrip(loc: string, f: ForageData, sk: ForageSkill, rng: Rng): HaulItem[] {
  const L = f.locations[loc];
  const items: HaulItem[] = [];
  if (L.game === 'fishing') {
    const fz = f.fishing;
    let t = L.durationSec;
    while (t > 0) {
      t -= 0.4; // tekan baling
      t -= fz.biteWaitSec[0] + rng() * (fz.biteWaitSec[1] - fz.biteWaitSec[0]);
      if (t <= 0) break;
      if (rng() < sk.earlyTap) {
        t -= fz.missPauseSec;
        continue;
      }
      t -= 0.6; // tunggu jarum dekat tengah
      const g = fishingGrade(gauss(rng) * sk.fishSpread, f);
      if (!g) {
        t -= fz.missPauseSec;
        continue;
      }
      const c = pickCatch(loc, f, rng);
      items.push({ id: c.id, units: c.units, grade: g });
      t -= fz.catchPauseSec;
    }
  } else {
    const o = f.orchard;
    let combo = 0;
    for (let t = 0; t < L.durationSec; t += o.dropEverySec[0] + rng() * (o.dropEverySec[1] - o.dropEverySec[0])) {
      if (rng() < o.hazardChance) {
        if (rng() < sk.hazardHit) combo = 0;
        continue;
      }
      const c = pickCatch(loc, f, rng);
      if (rng() >= sk.catchRate) {
        combo = 0;
        continue;
      }
      combo++;
      items.push({ id: c.id, units: c.units, grade: orchardGrade(combo, f) });
    }
  }
  return items;
}

/** Drink terbaik yang guna sekurang-kurangnya satu bahan tangkapan Jeti/Kampung. */
const FORAGE_IDS = new Set(Object.values(forageData.locations).flatMap((l) => l.catches.map((c) => c.id)));
export const FORAGE_RECIPE = bestRecipes(null, 1, (r) => [r.base, ...r.flavours, r.topping].some((id) => id && FORAGE_IDS.has(id)))[0];

export interface BotOptions {
  /** Menu guna satu drink dengan bahan Jeti/Kampung (pemain yang suka cari bahan). */
  forageMenu?: boolean;
  /** Pergi cari bahan setiap kali lokasi buka (kemahiran pemain). */
  forage?: ForageSkill;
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

  const tripRand = seededRng(seed * 13 + 5);
  let forageDrink = false;
  const forageRecipe = opts.forageMenu ? FORAGE_RECIPE : null;
  for (let d = 0; d < days; d++) {
    let forageUnits = 0;
    let forageCost = 0;
    if (opts.forage) {
      for (const loc of forageLocations(forageData)) {
        if (forageStatus(s, loc, forageData, M()) !== 'ok') continue;
        if (s.money < forageData.locations[loc].cost + (opts.reserve ?? 30)) continue;
        startTrip(s, loc, forageData, M());
        forageCost += forageData.locations[loc].cost;
        forageUnits += storeHaul(s, simTrip(loc, forageData, opts.forage, tripRand), byId, M()).stored;
      }
    }
    // Menu cari bahan: test drink tetap yang guna bahan Jeti/Kampung bila stok ada (beli 1 cawan di Pasar kalau perlu)
    if (forageRecipe && !forageDrink && testsLeft(s, econ) > 0 && s.market) {
      applyPlan(s, s.market, refillPlan(s, s.market, [forageRecipe], 1, byId, M()), byId, M());
      const out = runLabTest(s, scorer, top90, forageRecipe, econ);
      if (out.ok) {
        if (s.menu.length >= menuSize) removeFromMenu(s, s.menu[s.menu.length - 1]);
        addToMenu(s, recipeId(forageRecipe), econ);
        forageDrink = true;
      }
    }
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
      forage: forageData,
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
      forageUnits,
      forageCost,
      gradeBonus: result.gradeBonus,
    });
  }
  return log;
}
