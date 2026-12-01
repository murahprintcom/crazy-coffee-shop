// Simulasi satu hari jualan (SPEC §6). TULEN: tiada Phaser, tiada DOM.
// Seluruh hari dikira sekali gus; scene Kedai cuma "main semula" senarai lawatan.

import type { Bentuk, CustomerType, CustomersData, DayEvent, EconomyData, ForageData, IngGrade, RecipeKey } from '../data/types';
import { decayNovelty, noveltyOf, sellPrice } from './economy';
import { type Inventory, canMake, takeRecipe } from './inventory';
import type { GameState } from './lab';
import { randInt, weightedIndex } from './random';
import { type Grade, type Kuadran, type RecipeScorer, roundHalfEven, roundTo } from './recipe';
import type { Rng } from './text';

export interface MenuDrink {
  id: string;
  recipe: RecipeKey;
  gred: Grade;
  kuadran: Kuadran;
  sedap: number;
  crazy: number;
  kos: number;
  price: number;
  novelty: number;
  profile: Record<string, number>;
}

/** Kumpul maklumat setiap drink dalam menu untuk hari ini. */
export function buildMenuDrinks(state: GameState, scorer: RecipeScorer, econ: EconomyData): MenuDrink[] {
  return state.menu
    .filter((id) => state.tested[id])
    .map((id) => {
      const recipe = state.tested[id].recipe;
      const r = scorer.score(recipe);
      return {
        id,
        recipe,
        gred: r.gred,
        kuadran: r.kuadran,
        sedap: r.sedap,
        crazy: r.crazy,
        kos: r.kos,
        price: sellPrice(r.kos, r.gred, econ),
        novelty: noveltyOf(state, id),
        profile: scorer.profileOf(recipe),
      };
    });
}

/** Selera customer terhadap satu drink (formula dalam ccs_customers.json). */
export function selera(c: CustomerType, profile: Record<string, number>, crazy: number, p: CustomersData['seleraParams']): number {
  let sum = 0;
  let norm = 0;
  for (const [tag, pref] of Object.entries(c.pref)) {
    sum += pref * ((profile[tag] ?? 0) / p.profileDiv);
    norm += Math.abs(pref);
  }
  const affinity = norm > 0 ? sum / norm : 0;
  const crazyFactor = (c.crazyPref * (crazy - p.crazyCenter)) / p.crazyDiv;
  return Math.max(p.min, Math.min(p.max, 1 + p.weight * (affinity + crazyFactor)));
}

/** Pengunjung = round(base × liga × (1 + Hype/100) × (1 + Reputasi/200)). */
export function visitorCount(hype: number, reputation: number, econ: EconomyData, leagueId: string = econ.league): number {
  const league = econ.leagueMult[leagueId] ?? 1;
  return Math.max(0, roundHalfEven(econ.visitorsBase * league * (1 + hype / 100) * (1 + reputation / 200)));
}

/** Faktor bajet: dalam bajet 1.0; sedikit lebih 0.5; terlalu mahal 0. */
export function budgetFactor(price: number, budget: number, p: CustomersData['budgetParams']): number {
  if (price <= budget) return 1;
  if (price <= budget * p.stretchLimit) return p.stretchMult;
  return 0;
}

export type VisitOutcome = 'bought' | 'budget' | 'no_buy' | 'no_menu' | 'habis';

export interface Visit {
  /** Masa tiba, 0 (buka) hingga 1 (tutup). */
  t: number;
  customerId: string;
  groupSize: number;
  /** Cawan yang betul-betul dijual (boleh kurang dari groupSize kalau stok tinggal sikit). */
  cups: number;
  drinkId: string | null;
  outcome: VisitOutcome;
  /** Kumpulan komen: kuadran drink kalau beli, atau 'tak_cukup_duit' / 'takde_menu_sesuai'. */
  commentGroup: string;
  /** Kunci emoji dalam day_summary.bubble. */
  bubble: string;
  price: number;
  revenue: number;
  cost: number;
}

export interface DayResult {
  visits: Visit[];
  visitors: number;
  sold: number;
  revenue: number;
  cost: number;
  profit: number;
  soldBy: Record<string, number>;
  profitBy: Record<string, number>;
  /** Pelanggan puas (beli JACKPOT/Steady) ikut jenis. */
  happyBy: Record<string, number>;
  hypeGain: number;
  reputationDelta: number;
  roastSold: boolean;
  /** Cawan terlepas sebab drink HABIS (P2 §6.3). */
  missed: number;
  missedBy: Record<string, number>;
  /** Indeks lawatan bila drink habis (-1 = takde stok dari awal). */
  soldOutAtVisit: Record<string, number>;
  /** Masa (0–1) drink habis. */
  soldOutAt: Record<string, number>;
  /** Stor selepas hari ni (null kalau simulasi tanpa stok). */
  inventoryAfter: Inventory | null;
  /** P5: tambahan (atau tolakan) hasil jualan sebab gred bahan (RM, dah termasuk dalam revenue). */
  gradeBonus: number;
}

export interface SimInput {
  menu: MenuDrink[];
  customers: CustomersData;
  econ: EconomyData;
  hype: number;
  reputation: number;
  event: DayEvent | null;
  rng: Rng;
  /** Stor semasa. Disalin, bukan diubah. Tiada = stok tak terhad (untuk test formula lama). */
  inventory?: Inventory;
  /** Liga semasa (pengganda pengunjung). Tiada = econ.league. */
  league?: string;
  /** Pengganda pengunjung dari upgrade (cth kerusi). Tiada = 1. */
  visitorMult?: number;
  /** P5: data gred bahan. Tiada = harga cawan tak ikut gred. */
  forage?: ForageData;
}

/** Harga satu cawan ikut gred bahannya (SPEC P5 §4.2). undefined = gred Pasar. */
export function gradedCupPrice(price: number, grades: readonly (IngGrade | undefined)[], forage: ForageData): number {
  if (!grades.length) return price;
  const avg = grades.reduce((a, g) => a + forage.gradePriceBonus[g ?? forage.marketGrade], 0) / grades.length;
  if (avg === 0) return price;
  const step = forage.priceRoundTo;
  return roundTo(roundHalfEven((price * (1 + avg)) / step) * step, 2);
}

const HAPPY: Kuadran[] = ['JACKPOT', 'Steady'];

export function simulateDay(input: SimInput): DayResult {
  const { menu, customers, econ, event, rng } = input;
  const total = roundHalfEven(visitorCount(input.hype, input.reputation, econ, input.league) * (input.visitorMult ?? 1));
  const shareMult = event?.shareMult ?? {};
  const shares = customers.customers.map((c) => c.share * (shareMult[c.id] ?? 1));
  const bentukMult = (b: Bentuk) => event?.bentukDemandMult?.[b] ?? 1;

  const res: DayResult = {
    visits: [],
    visitors: 0,
    sold: 0,
    revenue: 0,
    cost: 0,
    profit: 0,
    soldBy: {},
    profitBy: {},
    happyBy: {},
    hypeGain: 0,
    reputationDelta: 0,
    roastSold: false,
    missed: 0,
    missedBy: {},
    soldOutAtVisit: {},
    soldOutAt: {},
    inventoryAfter: null,
    gradeBonus: 0,
  };

  // Stok: salin stor supaya state asal tak berubah sampai hujung hari
  const inv: Inventory | null = input.inventory ? input.inventory.map((b) => ({ ...b })) : null;
  const stockOf = (d: MenuDrink) => (inv ? canMake(inv, d.recipe) : Infinity);
  if (inv) for (const d of menu) if (stockOf(d) === 0) res.soldOutAtVisit[d.id] = -1;

  let remaining = total;
  while (remaining > 0) {
    const c = customers.customers[weightedIndex(shares, rng)];
    const group = c.groupSize ? Math.min(remaining, randInt(rng, c.groupSize[0], c.groupSize[1])) : 1;
    remaining -= group;

    const visit: Visit = {
      t: 0,
      customerId: c.id,
      groupSize: group,
      cups: 0,
      drinkId: null,
      outcome: 'no_menu',
      commentGroup: 'takde_menu_sesuai',
      bubble: 'no_buy',
      price: 0,
      revenue: 0,
      cost: 0,
    };

    // 1–2. Pilih drink ikut tarikan = gradeDemand × selera × novelty
    const demand = menu.map((d) => econ.gradeDemand[d.gred] * bentukMult(d.recipe.bentuk));
    const sel = menu.map((d) => selera(c, d.profile, d.crazy, customers.seleraParams));
    const pull = menu.map((d, i) => demand[i] * sel[i] * d.novelty);
    let idx = weightedIndex(pull, rng);
    // Drink pilihan HABIS: sebahagian customer pilih drink lain, selebihnya kecewa 😢
    if (idx >= 0 && stockOf(menu[idx]) === 0) {
      const wanted = menu[idx];
      idx = rng() < econ.habisSwitchChance ? weightedIndex(pull.map((p, i) => (stockOf(menu[i]) > 0 ? p : 0)), rng) : -1;
      if (idx < 0) {
        visit.drinkId = wanted.id;
        visit.price = wanted.price;
        visit.outcome = 'habis';
        visit.commentGroup = 'habis';
        visit.bubble = 'habis';
        res.missed += group;
        res.missedBy[wanted.id] = (res.missedBy[wanted.id] ?? 0) + group;
        res.visits.push(visit);
        continue;
      }
    }
    if (idx >= 0) {
      const d = menu[idx];
      visit.drinkId = d.id;
      visit.price = d.price;
      // 3. Peluang beli
      const bf = budgetFactor(d.price, c.budget, customers.budgetParams);
      const chance = Math.min(econ.buyCap, econ.buyBase * pull[idx] * bf);
      if (bf > 0 && rng() < chance) {
        // 4. Beli (seluruh kumpulan order drink sama)
        // Stok tinggal sikit: jual setakat yang ada, selebihnya terlepas
        const cups = Math.min(group, stockOf(d));
        let revenue = d.price * cups;
        if (inv) {
          const grades = takeRecipe(inv, d.recipe, cups) ?? [];
          if (input.forage) {
            const f = input.forage;
            revenue = grades.reduce((a, g) => a + gradedCupPrice(d.price, g, f), 0) + d.price * (cups - grades.length);
            res.gradeBonus += revenue - d.price * cups;
          }
          if (stockOf(d) === 0 && res.soldOutAtVisit[d.id] === undefined) res.soldOutAtVisit[d.id] = res.visits.length;
        }
        if (cups < group) {
          res.missed += group - cups;
          res.missedBy[d.id] = (res.missedBy[d.id] ?? 0) + group - cups;
        }
        visit.outcome = 'bought';
        visit.cups = cups;
        visit.commentGroup = d.kuadran;
        visit.bubble = d.kuadran;
        visit.revenue = roundTo(revenue, 2);
        // P2: bahan dah dibayar di Pasar, jadi tiada kos per cawan masa jual
        visit.cost = 0;
        res.sold += cups;
        res.revenue += visit.revenue;
        res.cost += visit.cost;
        res.soldBy[d.id] = (res.soldBy[d.id] ?? 0) + cups;
        res.profitBy[d.id] = roundTo((res.profitBy[d.id] ?? 0) + visit.revenue - visit.cost, 2);
        if (HAPPY.includes(d.kuadran)) {
          res.reputationDelta += econ.reputationPerHappyCustomer * cups;
          res.happyBy[c.id] = (res.happyBy[c.id] ?? 0) + cups;
        } else if (d.kuadran === 'Flop') {
          res.reputationDelta += econ.reputationPerUnhappyCustomer * cups;
        } else {
          res.roastSold = true;
        }
      } else if (bf === 0) {
        visit.outcome = 'budget';
        visit.commentGroup = 'tak_cukup_duit';
        visit.bubble = 'budget';
      } else {
        visit.outcome = 'no_buy';
        visit.commentGroup = 'takde_menu_sesuai';
        visit.bubble = 'no_buy';
      }
    }
    res.visits.push(visit);
  }

  // Sebar lawatan rata sepanjang hari
  res.visits.forEach((v, i) => (v.t = (i + 0.5) / res.visits.length));
  for (const [id, i] of Object.entries(res.soldOutAtVisit)) res.soldOutAt[id] = i < 0 ? 0 : res.visits[i].t;
  res.inventoryAfter = inv;
  res.visitors = total;
  res.revenue = roundTo(res.revenue, 2);
  res.gradeBonus = roundTo(res.gradeBonus, 2);
  res.cost = roundTo(res.cost, 2);
  res.profit = roundTo(res.revenue - res.cost, 2);

  // Hype: Σ(cawan × CRAZY/100 × gradeHype), Viral Roast ×hypeMult
  for (const d of menu) {
    const cups = res.soldBy[d.id] ?? 0;
    const mult = d.kuadran === 'Viral Roast' ? econ.viralRoast.hypeMult : 1;
    res.hypeGain += cups * (d.crazy / 100) * econ.gradeHype[d.gred] * mult;
  }
  return res;
}

export interface DayEndSummary {
  day: number;
  result: DayResult;
  hypeBefore: number;
  hypeAfter: number;
  repBefore: number;
  repAfter: number;
  /** Tolakan Viral Roast semalam yang dikenakan hari ini (0 kalau tiada). */
  roastHitApplied: number;
  bestSellerId: string | null;
  nextEvent: string;
  newAchievements: string[];
  /** Perakaunan hari (SPEC P2 §6.4). */
  money: DayMoney;
}

export interface DayMoney {
  /** Hasil jualan. */
  revenue: number;
  /** Belanja di Pasar hari ini. */
  spend: number;
  /** Tunai test Lab hari ini. */
  labCost: number;
  /** Nilai bahan luput pagi ini (dah dibayar hari lain, jadi bukan tolakan tunai). */
  waste: number;
  /** Untung bersih = jualan − belanja pasar − kos test (perubahan duit hari ini). */
  net: number;
  /** Mata Ilmu hari ini. */
  mi: number;
}

/** Hujung hari: kemas kini duit, hype, reputasi, novelty, event esok, hari++. UBAH `state`. */
/** Pilihan hujung hari dari upgrade. */
export interface DayEndOptions {
  /** Pengganda kadar hype jatuh (papan tanda). Tiada = 1. */
  hypeDecayMult?: number;
}

export function applyDayEnd(state: GameState, result: DayResult, econ: EconomyData, rng: Rng, opts: DayEndOptions = {}): DayEndSummary {
  const hypeBefore = state.hype;
  const repBefore = state.reputation;
  const [repMin, repMax] = econ.reputationRange;

  state.money = roundTo(state.money + result.profit, 2);
  if (result.inventoryAfter) state.inventory = result.inventoryAfter.map((b) => ({ ...b }));
  state.hype = Math.max(0, Math.min(econ.hypeMax, state.hype * (1 - econ.hypeDecayPerDay * (opts.hypeDecayMult ?? 1)) + result.hypeGain));
  const roastHitApplied = state.pendingReputationHit;
  state.reputation = Math.max(repMin, Math.min(repMax, state.reputation + result.reputationDelta + roastHitApplied));
  state.pendingReputationHit = result.roastSold ? econ.viralRoast.reputationHit : 0;

  decayNovelty(state, econ);

  // Pencapaian
  const newAchievements: string[] = [];
  if ((result.happyBy['makcik'] ?? 0) >= econ.achievementRules.makcikApprovedCount && !state.achievements.includes('makcik_approved')) {
    state.achievements.push('makcik_approved');
    newAchievements.push('makcik_approved');
  }

  let bestSellerId: string | null = null;
  for (const [id, n] of Object.entries(result.soldBy)) {
    if (bestSellerId === null || n > result.soldBy[bestSellerId]) bestSellerId = id;
  }

  // Event esok (teaser mesti betul-betul berlaku)
  const keys = Object.keys(econ.dayEvents);
  const nextEvent = keys[Math.floor(rng() * keys.length) % keys.length];
  state.todayEvent = nextEvent;

  const money: DayMoney = {
    revenue: result.revenue,
    spend: state.daySpend,
    labCost: state.dayLabCost,
    waste: state.dayWaste,
    net: roundTo(result.revenue - state.daySpend - state.dayLabCost, 2),
    mi: state.dayMI,
  };

  const day = state.day;
  state.day += 1;
  state.testsToday = 0; // hari baru: had test Lab penuh semula
  return {
    day,
    result,
    hypeBefore,
    hypeAfter: state.hype,
    repBefore,
    repAfter: state.reputation,
    roastHitApplied,
    bestSellerId,
    nextEvent,
    newAchievements,
    money,
  };
}
