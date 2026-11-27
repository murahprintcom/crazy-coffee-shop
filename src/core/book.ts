// Buku Resepi: statistik koleksi, petunjuk Legendary, nama drink.
// TULEN: tiada Phaser, tiada DOM.

import type { EconomyData, Ingredient, TextData } from '../data/types';
import type { GameState } from './lab';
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
export function drinkName(top: Pick<TopRecipe, 'id' | 'name' | 'flavour' | 'topping'>, byId: Map<string, Ingredient>, gen: TextData['drink_name_generator']): string {
  if (top.name) return top.name;
  const h = hash(top.id);
  const template = gen.templates[h % gen.templates.length];
  return fmt(template, {
    flavour: byId.get(top.flavour)?.name ?? top.flavour,
    topping: byId.get(top.topping)?.name ?? top.topping,
    prefix: gen.prefix[(h >>> 8) % gen.prefix.length],
    style: gen.style[(h >>> 16) % gen.style.length],
  });
}
