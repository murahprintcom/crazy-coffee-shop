// Buku Resepi: statistik koleksi, petunjuk Legendary, nama drink.
// TULEN: tiada Phaser, tiada DOM.

import type { EconomyData, Ingredient, RecipeKey, TextData } from '../data/types';
import type { GameState } from './lab';
import type { Grade } from './recipe';
import type { TopRecipe, TopTier } from './radar';
import { fmt } from './text';

export const TIERS: TopTier[] = ['SSS', 'SS', 'S'];

export interface BookStats {
  found: number;
  total: number;
  /** Peratus dibundar ke bawah (100% hanya bila betul-betul penuh). */
  pct: number;
  byTier: Record<TopTier, { found: number; total: number }>;
}

export function bookStats(top90: readonly TopRecipe[], discovered: readonly string[]): BookStats {
  const found = new Set(discovered);
  const byTier = { SSS: { found: 0, total: 0 }, SS: { found: 0, total: 0 }, S: { found: 0, total: 0 } };
  let n = 0;
  for (const t of top90) {
    byTier[t.tier].total++;
    if (found.has(t.id)) {
      byTier[t.tier].found++;
      n++;
    }
  }
  return { found: n, total: top90.length, pct: Math.floor((n * 100) / top90.length), byTier };
}

/** Kos MI untuk petunjuk seterusnya, atau null kalau semua dah dibuka. */
export function nextHintCost(state: GameState, top: TopRecipe, hintsAvailable: number, econ: EconomyData): number | null {
  const opened = state.hintsOpened[top.id] ?? 0;
  const max = Math.min(hintsAvailable, econ.hintCostMI.length);
  if (opened >= max) return null;
  return econ.hintCostMI[opened];
}

export type BuyHintResult = { ok: true; cost: number; index: number } | { ok: false; reason: 'not_legendary' | 'all_open' | 'no_mi' | 'already_found' };

/** Beli petunjuk seterusnya untuk satu Legendary. UBAH `state` kalau berjaya. */
export function buyHint(state: GameState, top: TopRecipe, hintsAvailable: number, econ: EconomyData): BuyHintResult {
  if (top.tier !== 'SSS') return { ok: false, reason: 'not_legendary' };
  if (state.discovered.includes(top.id)) return { ok: false, reason: 'already_found' };
  const cost = nextHintCost(state, top, hintsAvailable, econ);
  if (cost === null) return { ok: false, reason: 'all_open' };
  if (state.mataIlmu < cost) return { ok: false, reason: 'no_mi' };
  state.mataIlmu -= cost;
  const index = state.hintsOpened[top.id] ?? 0;
  state.hintsOpened[top.id] = index + 1;
  return { ok: true, cost, index };
}

// ---------------------------------------------------------------- senarai & tapisan buku

/** Susunan gred dalam buku (tinggi ke rendah). */
export const BOOK_GRADES: Grade[] = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F'];

/** Satu slot dalam buku: resepi Top 90 (mungkin masih rahsia) atau drink gred A–F yang dah ditest. */
export interface BookEntry {
  id: string;
  grade: Grade;
  /** Resepi Top 90 (null untuk drink gred A–F). */
  top: TopRecipe | null;
  /** Dah dijumpai / dah ditest (resepi boleh dilihat). */
  found: boolean;
  /** Resepi penuh kalau dah diketahui; null kalau masih rahsia. */
  recipe: RecipeKey | null;
}

export type StockFilter = 'all' | 'can' | 'cannot';

/**
 * Semua slot buku ikut tapisan:
 * - gred SSS/SS/S = slot Top 90 (yang belum jumpa jadi "?")
 * - gred A–F = drink yang dah ditest dengan gred tu (SEDAP tinggi dulu)
 * - stok: 'can' / 'cannot' hanya tunjuk resepi yang diketahui (rahsia disembunyikan)
 */
export function bookEntries(
  top90: readonly TopRecipe[],
  state: Pick<GameState, 'discovered' | 'tested'>,
  grade: Grade | null,
  stock: StockFilter,
  cupsOf: (r: RecipeKey) => number,
): BookEntry[] {
  const found = new Set(state.discovered);
  const topIds = new Set(top90.map((t) => t.id));
  const out: BookEntry[] = [];
  for (const g of BOOK_GRADES) {
    if (grade && g !== grade) continue;
    if (g === 'SSS' || g === 'SS' || g === 'S') {
      for (const t of top90) {
        if (t.tier !== g) continue;
        const f = found.has(t.id);
        const { base, flavours, topping, bentuk } = t;
        out.push({ id: t.id, grade: g, top: t, found: f, recipe: f ? { base, flavours: [...flavours], topping, bentuk } : null });
      }
    } else {
      Object.entries(state.tested)
        .filter(([id, e]) => e.gred === g && !topIds.has(id))
        .sort((a, b) => b[1].sedap - a[1].sedap)
        .forEach(([id, e]) => out.push({ id, grade: g, top: null, found: true, recipe: { ...e.recipe, flavours: [...e.recipe.flavours] } }));
    }
  }
  if (stock === 'all') return out;
  return out.filter((e) => e.recipe !== null && (cupsOf(e.recipe) > 0) === (stock === 'can'));
}

/** Hash ringkas & stabil (FNV-1a) supaya nama drink sama setiap kali. */
function hash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Nama drink. Legendary guna nama tetap; lain-lain dijana dari
 * `drink_name_generator` secara tetap (resepi sama = nama sama).
 */
export function drinkName(top: Pick<TopRecipe, 'id' | 'name' | 'flavours' | 'topping'>, byId: Map<string, Ingredient>, gen: TextData['drink_name_generator']): string {
  if (top.name) return top.name;
  const h = hash(top.id);
  const template = gen.templates[h % gen.templates.length];
  const nm = (id: string) => byId.get(id)?.name ?? id;
  // Flavour utama dipilih tetap dari id; tanpa topping: guna flavour lain (atau flavour sama)
  const fl = top.flavours;
  const main = fl[h % fl.length];
  const second = top.topping ?? fl[(h + 1) % fl.length];
  return fmt(template, {
    flavour: nm(main),
    topping: second === main ? (gen.style[(h >>> 4) % gen.style.length] ?? nm(main)) : nm(second),
    prefix: gen.prefix[(h >>> 8) % gen.prefix.length],
    style: gen.style[(h >>> 16) % gen.style.length],
  });
}
