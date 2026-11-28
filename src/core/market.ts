// Pasar Borong (SPEC Prototype 2 §4): harga harian, stok, hari pembekal, tawaran, event, beli.
// TULEN: tiada Phaser, tiada DOM. Semua nombor dari ccs_market.json.

import type { Ingredient, MarketData, MarketEvent, RecipeKey } from '../data/types';
import { type Inventory, type WasteLine, addStock, freeSpace, removeExpired, unitsOf } from './inventory';
import type { GameState } from './lab';
import { randInt, seededRng } from './random';
import { recipeIngredients, roundHalfEven, roundTo } from './recipe';
import type { Rng } from './text';

/** Keadaan pasar untuk satu hari. Disimpan dalam save supaya refresh tak ubah harga. */
export interface MarketDay {
  day: number;
  weekday: number;
  /** Event pasar hari ini (kunci dalam ccs_market.json → events), atau null. */
  event: string | null;
  /** Faktor harga setiap bahan (bergerak sikit setiap hari). */
  priceFactor: Record<string, number>;
  /** Faktor harga semalam (untuk anak panah ▲▼). */
  prevFactor: Record<string, number>;
  /** Stok pasar yang masih boleh dibeli hari ini. */
  stock: Record<string, number>;
  /** Bahan tawaran istimewa hari ini. */
  deals: string[];
}

/** Hari dalam minggu (0 = Isnin). Hari 1 game = startWeekday. */
export function weekdayOf(day: number, mkt: MarketData): number {
  return (((mkt.startWeekday + day - 1) % 7) + 7) % 7;
}

export function weekdayName(day: number, mkt: MarketData): string {
  return mkt.weekdays[weekdayOf(day, mkt)];
}

/** Adakah pembekal bahan ni buka pada hari (minggu) tu? */
export function isSupplied(ing: Ingredient, weekday: number, mkt: MarketData): boolean {
  return mkt.supply[ing.source]?.days.includes(weekday) ?? false;
}

/** Hari-hari (minggu) bahan ni boleh dibeli, cth [1, 4] = Selasa & Jumaat. */
export function supplyDays(ing: Ingredient, mkt: MarketData): number[] {
  return mkt.supply[ing.source]?.days ?? [];
}

export function eventApplies(ev: MarketEvent | undefined, ing: Ingredient): boolean {
  if (!ev) return false;
  return Boolean(ev.ids?.includes(ing.id) || ev.sources?.includes(ing.source) || ev.families?.includes(ing.family));
}

/** Event ni ada kesan hari ni? (sekurang-kurangnya satu bahan terlibat dibekal hari tu) */
export function eventPossible(ev: MarketEvent, weekday: number, ingredients: readonly Ingredient[], mkt: MarketData): boolean {
  return ingredients.some((i) => eventApplies(ev, i) && isSupplied(i, weekday, mkt));
}

/**
 * Pilih event pasar untuk satu hari. Deterministik dari seed + hari, jadi teaser
 * semalam & pasar hari ni sentiasa sama (SPEC P2 §4.4).
 */
export function pickMarketEvent(seed: number, day: number, ingredients: readonly Ingredient[], mkt: MarketData): string | null {
  const rng = dayRng(seed ^ 0x5bd1e995, day);
  if (rng() >= mkt.eventChance) return null;
  const weekday = weekdayOf(day, mkt);
  const keys = Object.keys(mkt.events).filter((k) => eventPossible(mkt.events[k], weekday, ingredients, mkt));
  return keys.length ? keys[Math.floor(rng() * keys.length) % keys.length] : null;
}

/** RNG tetap untuk satu hari: seed save + hari (refresh = harga sama). */
export function dayRng(seed: number, day: number): Rng {
  return seededRng((seed ^ Math.imul(day, 0x9e3779b1)) >>> 0);
}

/** Jana pasar untuk satu hari, sambung dari faktor harga semalam. */
export function rollMarketDay(
  prevFactors: Record<string, number>,
  day: number,
  ingredients: readonly Ingredient[],
  mkt: MarketData,
  eventKey: string | null,
  rng: Rng,
): MarketDay {
  const weekday = weekdayOf(day, mkt);
  const ev = eventKey ? mkt.events[eventKey] : undefined;
  const P = mkt.price;
  const priceFactor: Record<string, number> = {};
  const stock: Record<string, number> = {};
  for (const ing of ingredients) {
    const prev = prevFactors[ing.id] ?? 1;
    const step = (rng() * 2 - 1) * P.dailyStep;
    priceFactor[ing.id] = roundTo(Math.max(P.minFactor, Math.min(P.maxFactor, prev + step)), 3);
    if (isSupplied(ing, weekday, mkt)) {
      const [lo, hi] = mkt.supply[ing.source].stock;
      const mult = eventApplies(ev, ing) ? (ev?.stockMult ?? 1) : 1;
      stock[ing.id] = Math.max(0, Math.floor(randInt(rng, lo, hi) * mult));
    } else {
      stock[ing.id] = 0;
    }
  }
  // Tawaran: pilih rawak dari bahan yang ada stok hari ni
  const pool = ingredients.filter((i) => stock[i.id] > 0).map((i) => i.id);
  const deals: string[] = [];
  for (let k = 0; k < mkt.dailyDeal.count && pool.length; k++) {
    deals.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return { day, weekday, event: eventKey, priceFactor, prevFactor: { ...prevFactors }, stock, deals };
}

/** Harga seunit di pasar hari ini (RM), bundar ke `roundTo`. */
export function marketPrice(ing: Ingredient, md: MarketDay, mkt: MarketData): number {
  const ev = md.event ? mkt.events[md.event] : undefined;
  let p = ing.basePrice * (md.priceFactor[ing.id] ?? 1);
  if (eventApplies(ev, ing)) p *= ev?.priceMult ?? 1;
  if (md.deals.includes(ing.id)) p *= 1 - mkt.dailyDeal.discount;
  const step = mkt.price.roundTo;
  return Math.max(mkt.price.minPrice, roundTo(roundHalfEven(p / step) * step, 2));
}

/** Arah harga asas berbanding semalam (tanpa tawaran/event): 1 naik, -1 turun, 0 sama / hari pertama. */
export function priceTrend(ing: Ingredient, md: MarketDay, mkt: MarketData): -1 | 0 | 1 {
  const prev = md.prevFactor?.[ing.id];
  if (prev === undefined) return 0;
  const step = mkt.price.roundTo;
  const a = roundHalfEven((ing.basePrice * md.priceFactor[ing.id]) / step);
  const b = roundHalfEven((ing.basePrice * prev) / step);
  return a > b ? 1 : a < b ? -1 : 0;
}

export type BuyFail = 'not_supplied' | 'sold_out' | 'no_space' | 'no_money';
export type BuyResult = { ok: true; units: number; cost: number; limitedBy: BuyFail | null } | { ok: false; reason: BuyFail };

/**
 * Beli sehingga `units` unit. Kalau tak cukup stok/ruang/duit, beli setakat yang boleh
 * (`limitedBy` beritahu sebab). UBAH state & md.
 */
export function buy(state: GameState, md: MarketDay, ing: Ingredient, units: number, mkt: MarketData): BuyResult {
  if (!isSupplied(ing, md.weekday, mkt)) return { ok: false, reason: 'not_supplied' };
  const price = marketPrice(ing, md, mkt);
  const limits: [BuyFail, number][] = [
    ['sold_out', md.stock[ing.id] ?? 0],
    ['no_space', freeSpace(state.inventory, mkt)],
    ['no_money', Math.floor((state.money + 1e-9) / price)],
  ];
  let n = Math.floor(units);
  let limitedBy: BuyFail | null = null;
  for (const [why, max] of limits) {
    if (max < n) {
      n = max;
      limitedBy = why;
    }
  }
  if (n <= 0) return { ok: false, reason: limitedBy ?? 'sold_out' };
  const cost = roundTo(price * n, 2);
  addStock(state.inventory, ing, n, md.day, price, mkt);
  md.stock[ing.id] -= n;
  state.money = roundTo(state.money - cost, 2);
  state.daySpend = roundTo(state.daySpend + cost, 2);
  return { ok: true, units: n, cost, limitedBy };
}

export interface PlanLine {
  ingredientId: string;
  /** Unit yang perlu untuk capai sasaran cawan. */
  need: number;
  /** Unit yang akan dibeli (mungkin kurang dari need). */
  units: number;
  unitPrice: number;
  cost: number;
  /** Sebab beli kurang dari need, atau null. */
  short: BuyFail | null;
}

/**
 * "Isi semula menu": rancang beli supaya setiap drink dalam menu boleh buat `cups` cawan.
 * Tak ubah apa-apa; guna applyPlan() untuk beli.
 */
export function refillPlan(
  state: GameState,
  md: MarketDay,
  recipes: readonly Pick<RecipeKey, 'base' | 'flavours' | 'topping'>[],
  cups: number,
  byId: Map<string, Ingredient>,
  mkt: MarketData,
): PlanLine[] {
  /** Unit tambahan yang perlu supaya setiap drink boleh buat `c` cawan. */
  const needFor = (c: number) => {
    const want = new Map<string, number>();
    for (const r of recipes) for (const id of recipeIngredients(r)) want.set(id, (want.get(id) ?? 0) + c);
    return new Map([...want].map(([id, total]) => [id, Math.max(0, total - unitsOf(state.inventory, id))]));
  };
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);

  // Stor tak muat? Kurangkan sasaran cawan sama rata untuk SEMUA drink (bukan habiskan ruang pada drink pertama)
  let space = freeSpace(state.inventory, mkt);
  const full = needFor(cups);
  let fit = cups;
  while (fit > 0 && sum(needFor(fit)) > space) fit--;
  const fitted = needFor(fit);

  let money = state.money;
  const lines: PlanLine[] = [];
  for (const [id, need] of full) {
    if (need === 0) continue;
    const ing = byId.get(id)!;
    const price = marketPrice(ing, md, mkt);
    let units = need;
    let short: BuyFail | null = null;
    const cap = (why: BuyFail, max: number) => {
      if (max < units) {
        units = Math.max(0, max);
        short = why;
      }
    };
    if (!isSupplied(ing, md.weekday, mkt)) cap('not_supplied', 0);
    cap('sold_out', md.stock[id] ?? 0);
    cap('no_space', Math.min(space, fitted.get(id) ?? 0));
    cap('no_money', Math.floor((money + 1e-9) / price));
    const cost = roundTo(units * price, 2);
    space -= units;
    money = roundTo(money - cost, 2);
    lines.push({ ingredientId: id, need, units, unitPrice: price, cost, short });
  }
  return lines;
}

export function planTotal(plan: readonly PlanLine[]): number {
  return roundTo(
    plan.reduce((a, l) => a + l.cost, 0),
    2,
  );
}

/** Beli ikut rancangan. Pulangkan jumlah dibelanja. */
export function applyPlan(state: GameState, md: MarketDay, plan: readonly PlanLine[], byId: Map<string, Ingredient>, mkt: MarketData): number {
  let spent = 0;
  for (const l of plan) {
    if (l.units <= 0) continue;
    const r = buy(state, md, byId.get(l.ingredientId)!, l.units, mkt);
    if (r.ok) spent += r.cost;
  }
  return roundTo(spent, 2);
}

/** Stok permulaan percuma (Hari 1). Kos seunit 0 → luput tak dikira rugi. */
export function giveStarterStock(inv: Inventory, day: number, byId: Map<string, Ingredient>, mkt: MarketData): void {
  for (const id of mkt.starterStock.items) {
    const ing = byId.get(id);
    if (!ing) throw new Error(`starterStock: bahan tak wujud ${id}`);
    addStock(inv, ing, mkt.starterStock.units, day, 0, mkt);
  }
}

/**
 * Awal hari baru: buang bahan luput, jana pasar hari ini, reset belanja harian.
 * UBAH state. Pulangkan senarai bahan yang luput.
 */
export function openDay(
  state: GameState,
  ingredients: readonly Ingredient[],
  mkt: MarketData,
  eventKey: string | null = pickMarketEvent(state.marketSeed, state.day, ingredients, mkt),
): WasteLine[] {
  const waste = removeExpired(state.inventory, state.day);
  state.dayWaste = roundTo(
    waste.reduce((a, w) => a + w.value, 0),
    2,
  );
  state.daySpend = 0;
  state.dayLabCost = 0;
  state.dayMI = 0;
  state.market = rollMarketDay(state.market?.priceFactor ?? {}, state.day, ingredients, mkt, eventKey, dayRng(state.marketSeed, state.day));
  return waste;
}

/**
 * Pastikan pasar hari ini dah dibuka. Panggil masa muat game & selepas hari berakhir.
 * Save baru / save Prototype 1 (tiada pasar): beri stok permulaan percuma dulu.
 * Pulangkan senarai bahan yang luput (kosong kalau pasar dah dibuka).
 */
export function ensureDayOpen(state: GameState, ingredients: readonly Ingredient[], mkt: MarketData, byId: Map<string, Ingredient>): WasteLine[] {
  if (!state.market) {
    giveStarterStock(state.inventory, state.day, byId, mkt);
    return openDay(state, ingredients, mkt);
  }
  if (state.market.day !== state.day) return openDay(state, ingredients, mkt);
  return [];
}

// ---------------------------------------------------------------- troli (dikongsi Pasar & "Beli bahan ikut menu")

/** Troli pasar: id bahan -> unit. */
export type Cart = Map<string, number>;

export function cartUnits(cart: Cart): number {
  let n = 0;
  for (const v of cart.values()) n += v;
  return n;
}

export function cartCost(cart: Cart, md: MarketDay, byId: Map<string, Ingredient>, mkt: MarketData): number {
  let c = 0;
  for (const [id, n] of cart) c += marketPrice(byId.get(id)!, md, mkt) * n;
  return roundTo(c, 2);
}

export interface RecipeCartLimit {
  /** Cawan paling banyak yang boleh ditambah ke troli sekarang. */
  cups: number;
  /** Sebab terhad (null kalau tak terhad dalam had yang diminta). */
  why: BuyFail | null;
  /** Bahan yang menyekat (tutup hari ni / habis di pasar). */
  blocked: string[];
  /** Harga bahan untuk satu cawan di pasar hari ni (RM). */
  pricePerCup: number;
}

/**
 * Berapa cawan resepi ni boleh dibeli bahannya sekarang (1 unit setiap bahan / cawan),
 * ikut stok pasar, ruang stor & duit — selepas ambil kira apa yang dah ada dalam troli.
 */
export function recipeCartLimit(
  state: GameState,
  md: MarketDay,
  mkt: MarketData,
  cart: Cart,
  recipe: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>,
  byId: Map<string, Ingredient>,
): RecipeCartLimit {
  const ids = recipeIngredients(recipe);
  const blocked: string[] = [];
  let cups = Infinity;
  let why: BuyFail | null = null;
  const cap = (max: number, w: BuyFail) => {
    if (max < cups) {
      cups = Math.max(0, max);
      why = w;
    }
  };
  let pricePerCup = 0;
  for (const id of ids) {
    const ing = byId.get(id)!;
    if (!isSupplied(ing, md.weekday, mkt)) {
      blocked.push(id);
      cap(0, 'not_supplied');
      continue;
    }
    pricePerCup += marketPrice(ing, md, mkt);
    const left = (md.stock[id] ?? 0) - (cart.get(id) ?? 0);
    if (left <= 0) blocked.push(id);
    cap(left, 'sold_out');
  }
  pricePerCup = roundTo(pricePerCup, 2);
  cap(Math.floor((freeSpace(state.inventory, mkt) - cartUnits(cart)) / ids.length), 'no_space');
  if (pricePerCup > 0) cap(Math.floor((state.money - cartCost(cart, md, byId, mkt) + 1e-9) / pricePerCup), 'no_money');
  return { cups: Number.isFinite(cups) ? cups : 0, why, blocked, pricePerCup };
}

/** Tambah bahan untuk `cups` cawan ke troli. */
export function addRecipeToCart(cart: Cart, recipe: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>, cups: number): void {
  if (cups <= 0) return;
  for (const id of recipeIngredients(recipe)) cart.set(id, (cart.get(id) ?? 0) + cups);
}

/** Bayar semua dalam troli. UBAH `state` & kosongkan troli. Pulangkan unit & jumlah. */
export function payCart(state: GameState, md: MarketDay, mkt: MarketData, cart: Cart, byId: Map<string, Ingredient>): { units: number; total: number } {
  let units = 0;
  let total = 0;
  for (const [id, n] of cart) {
    const r = buy(state, md, byId.get(id)!, n, mkt);
    if (r.ok) {
      units += r.units;
      total += r.cost;
    }
  }
  cart.clear();
  return { units, total: roundTo(total, 2) };
}
