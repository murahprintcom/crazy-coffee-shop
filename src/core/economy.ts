// Harga, menu & novelty (SPEC §2, §6). TULEN: tiada Phaser, tiada DOM.

import type { EconomyData } from '../data/types';
import type { GameState } from './lab';
import { roundHalfEven } from './recipe';

/**
 * Harga jual = kos bahan × markup gred, dibundar KE ATAS ke RM x.90.
 * Contoh: 13.42 -> 13.90, 13.90 -> 13.90, 13.95 -> 14.90.
 * Dikira dalam sen supaya tiada ralat float.
 */
export function sellPrice(kos: number, gred: string, econ: EconomyData): number {
  const cents = roundHalfEven(kos * econ.gradeMarkup[gred] * 100);
  const price = Math.max(90, Math.ceil((cents - 90) / 100) * 100 + 90);
  return price / 100;
}

export type AddMenuResult = 'ok' | 'full' | 'already' | 'not_tested';

/** Masukkan drink yang dah ditest ke menu. Reset novelty kalau dah lama dibuang. */
export function addToMenu(state: GameState, id: string, econ: EconomyData): AddMenuResult {
  if (!state.tested[id]) return 'not_tested';
  if (state.menu.includes(id)) return 'already';
  if (state.menu.length >= econ.menuMaxDrinks) return 'full';
  state.menu.push(id);
  const removed = state.menuRemovedDay[id];
  if (state.novelty[id] === undefined || (removed !== undefined && state.day - removed >= econ.noveltyResetDays)) {
    state.novelty[id] = 1;
  }
  delete state.menuRemovedDay[id];
  return 'ok';
}

export function removeFromMenu(state: GameState, id: string): void {
  const i = state.menu.indexOf(id);
  if (i < 0) return;
  state.menu.splice(i, 1);
  state.menuRemovedDay[id] = state.day;
}

export function noveltyOf(state: GameState, id: string): number {
  return state.novelty[id] ?? 1;
}

/** Hujung hari: setiap drink dalam menu turun novelty (linear, ada minimum). */
export function decayNovelty(state: GameState, econ: EconomyData): void {
  for (const id of state.menu) {
    const n = noveltyOf(state, id) - econ.noveltyDecayPerDay;
    // Bundar 4 tempat perpuluhan supaya 1 - 0.05×3 jadi 0.85 tepat
    state.novelty[id] = Math.max(econ.noveltyMin, Math.round(n * 10000) / 10000);
  }
}
