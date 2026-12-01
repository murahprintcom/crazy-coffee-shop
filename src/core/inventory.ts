// Stor bahan (SPEC Prototype 2 §5): kelompok, FIFO, luput, kapasiti.
// TULEN: tiada Phaser, tiada DOM. Semua nombor dari ccs_market.json.

import type { IngGrade, Ingredient, MarketData, RecipeKey } from '../data/types';
import { recipeIngredients, roundTo } from './recipe';

/** Satu kelompok bahan yang dibeli pada hari yang sama. */
export interface Batch {
  ingredientId: string;
  units: number;
  /** Hari dibeli. */
  boughtDay: number;
  /** Hari TERAKHIR boleh guna. Dibuang pada awal hari selepasnya. */
  lastDay: number;
  /** Harga seunit masa beli (RM). 0 untuk stok percuma. Untuk kira rugi luput. */
  unitCost: number;
  /** Gred bahan (SPEC P5). Tiada = gred Pasar (stok lama / beli di Pasar). */
  grade?: IngGrade;
}

export type Inventory = Batch[];

/** Jangka hayat bahan (hari). */
export function shelfLife(ing: Ingredient, mkt: MarketData): number {
  const life = mkt.shelfLifeOverride[ing.id] ?? mkt.shelfLifeByFamily[ing.family];
  if (life === undefined) throw new Error(`Tiada jangka hayat untuk bahan: ${ing.id} (famili ${ing.family})`);
  return life;
}

export function totalUnits(inv: Inventory): number {
  return inv.reduce((a, b) => a + b.units, 0);
}

export function unitsOf(inv: Inventory, id: string): number {
  return inv.reduce((a, b) => (b.ingredientId === id ? a + b.units : a), 0);
}

export function freeSpace(inv: Inventory, mkt: MarketData): number {
  return Math.max(0, mkt.storageCapacity - totalUnits(inv));
}

/**
 * Masukkan bahan ke stor. Terhad oleh ruang kosong.
 * Pulangkan bilangan unit yang betul-betul masuk.
 */
export function addStock(inv: Inventory, ing: Ingredient, units: number, day: number, unitCost: number, mkt: MarketData, grade?: IngGrade): number {
  const n = Math.max(0, Math.min(Math.floor(units), freeSpace(inv, mkt)));
  if (n === 0) return 0;
  const lastDay = day + shelfLife(ing, mkt) - 1;
  // Gabung dengan kelompok sama hari, harga & gred sama
  const same = inv.find((b) => b.ingredientId === ing.id && b.boughtDay === day && b.lastDay === lastDay && b.unitCost === unitCost && b.grade === grade);
  if (same) same.units += n;
  else inv.push(grade ? { ingredientId: ing.id, units: n, boughtDay: day, lastDay, unitCost, grade } : { ingredientId: ing.id, units: n, boughtDay: day, lastDay, unitCost });
  return n;
}

/** Kelompok untuk satu bahan, yang paling hampir luput dulu (FIFO). */
function batchesFIFO(inv: Inventory, id: string): Batch[] {
  return inv.filter((b) => b.ingredientId === id && b.units > 0).sort((a, b) => a.lastDay - b.lastDay || a.boughtDay - b.boughtDay);
}

function prune(inv: Inventory): void {
  for (let i = inv.length - 1; i >= 0; i--) if (inv[i].units <= 0) inv.splice(i, 1);
}

/**
 * Ambil `n` unit satu bahan (FIFO). Semua atau tiada: null kalau tak cukup.
 * Pulangkan gred setiap unit diambil (ikut susunan; undefined = gred Pasar).
 */
export function takeUnits(inv: Inventory, id: string, n: number): (IngGrade | undefined)[] | null {
  if (unitsOf(inv, id) < n) return null;
  const grades: (IngGrade | undefined)[] = [];
  let left = n;
  for (const b of batchesFIFO(inv, id)) {
    const take = Math.min(b.units, left);
    b.units -= take;
    left -= take;
    for (let i = 0; i < take; i++) grades.push(b.grade);
    if (left === 0) break;
  }
  prune(inv);
  return grades;
}

/** Guna `n` unit satu bahan (FIFO). Semua atau tiada: pulangkan false kalau tak cukup. */
export function consume(inv: Inventory, id: string, n: number): boolean {
  return takeUnits(inv, id, n) !== null;
}

/** Berapa cawan resepi ni boleh dibuat dengan stok sekarang. */
export function canMake(inv: Inventory, r: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>): number {
  return Math.min(...recipeIngredients(r).map((id) => unitsOf(inv, id)));
}

/** Guna bahan untuk `cups` cawan (1 unit setiap slot). Semua atau tiada. */
export function consumeRecipe(inv: Inventory, r: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>, cups = 1): boolean {
  return takeRecipe(inv, r, cups) !== null;
}

/**
 * Macam consumeRecipe, tapi pulangkan gred bahan setiap cawan:
 * hasil[cawan] = senarai gred (satu setiap bahan resepi). null kalau stok tak cukup.
 */
export function takeRecipe(inv: Inventory, r: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>, cups = 1): (IngGrade | undefined)[][] | null {
  if (canMake(inv, r) < cups) return null;
  const perCup: (IngGrade | undefined)[][] = Array.from({ length: cups }, () => []);
  for (const id of recipeIngredients(r)) {
    const g = takeUnits(inv, id, cups) ?? [];
    g.forEach((x, i) => perCup[i].push(x));
  }
  return perCup;
}

/** Gred bahan terbaik & bilangan unitnya dalam stor (untuk lencana). null kalau tiada stok. */
export function bestGradeOf(inv: Inventory, id: string, order: readonly IngGrade[], fallback: IngGrade): { grade: IngGrade; units: number } | null {
  let best: { grade: IngGrade; units: number } | null = null;
  for (const b of inv) {
    if (b.ingredientId !== id || b.units <= 0) continue;
    const g = b.grade ?? fallback;
    if (!best || order.indexOf(g) > order.indexOf(best.grade)) best = { grade: g, units: b.units };
    else if (g === best.grade) best.units += b.units;
  }
  return best;
}

export interface WasteLine {
  ingredientId: string;
  units: number;
  value: number;
}

/**
 * Awal hari: buang kelompok yang dah lepas hari terakhir.
 * Pulangkan senarai rugi (dikumpul ikut bahan).
 */
export function removeExpired(inv: Inventory, today: number): WasteLine[] {
  const byId = new Map<string, WasteLine>();
  for (let i = inv.length - 1; i >= 0; i--) {
    const b = inv[i];
    if (b.lastDay >= today) continue;
    const line = byId.get(b.ingredientId) ?? { ingredientId: b.ingredientId, units: 0, value: 0 };
    line.units += b.units;
    line.value = roundTo(line.value + b.units * b.unitCost, 2);
    byId.set(b.ingredientId, line);
    inv.splice(i, 1);
  }
  return [...byId.values()];
}

/** Unit bahan yang hari terakhirnya ialah hari ini (amaran ⚠️ "luput esok"). */
export function expiringToday(inv: Inventory, id: string, today: number): number {
  return inv.reduce((a, b) => (b.ingredientId === id && b.lastDay === today ? a + b.units : a), 0);
}
