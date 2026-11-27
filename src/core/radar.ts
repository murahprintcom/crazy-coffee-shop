// Radar Rasa (SPEC §5): bagi petunjuk berapa dekat resepi yang ditest dengan
// resepi Top 90 yang BELUM dijumpai. TULEN: tiada Phaser, tiada DOM.

import type { IngredientsData, RecipeKey } from '../data/types';
import { recipeId } from './recipe';

export type TopTier = 'SSS' | 'SS' | 'S';

export interface TopRecipe extends RecipeKey {
  id: string;
  tier: TopTier;
  /** Hanya Legendary ada nama tetap dalam JSON. */
  name: string | null;
}

export type RadarMessage = '0' | '1' | '2' | '3_bentuk_salah' | 'jumpa';

export interface RadarResult {
  /** null kalau semua Top 90 dah dijumpai. */
  target: TopRecipe | null;
  padan: number;
  slots: { base: boolean; flavour: boolean; topping: boolean };
  bentukMatch: boolean;
  message: RadarMessage;
}

/** Senarai Top 90 ikut keutamaan: SSS, SS, S, kemudian susunan dalam JSON. */
export function buildTop90(data: IngredientsData): TopRecipe[] {
  const pick = (r: RecipeKey): RecipeKey => ({ base: r.base, flavour: r.flavour, topping: r.topping, bentuk: r.bentuk });
  return [
    ...data.legendary.map((r) => ({ ...pick(r), id: recipeId(r), tier: 'SSS' as const, name: r.name })),
    ...data.signatureSS.map((r) => ({ ...pick(r), id: recipeId(r), tier: 'SS' as const, name: null })),
    ...data.signatureS.map((r) => ({ ...pick(r), id: recipeId(r), tier: 'S' as const, name: null })),
  ];
}

/**
 * Kira Radar untuk resepi yang ditest.
 * `discovered` = id resepi Top 90 yang dah dijumpai SEBELUM test ini.
 */
export function radar(tested: RecipeKey, top90: readonly TopRecipe[], discovered: ReadonlySet<string>): RadarResult {
  let best: TopRecipe | null = null;
  let bestPadan = -1;
  for (const t of top90) {
    if (discovered.has(t.id)) continue;
    const padan = Number(t.base === tested.base) + Number(t.flavour === tested.flavour) + Number(t.topping === tested.topping);
    // Strictly lebih besar: kalau seri, yang awal dalam senarai (gred lebih tinggi) menang
    if (padan > bestPadan) {
      best = t;
      bestPadan = padan;
    }
  }

  if (!best) {
    return { target: null, padan: 0, slots: { base: false, flavour: false, topping: false }, bentukMatch: false, message: '0' };
  }

  const slots = {
    base: best.base === tested.base,
    flavour: best.flavour === tested.flavour,
    topping: best.topping === tested.topping,
  };
  const bentukMatch = best.bentuk === tested.bentuk;
  let message: RadarMessage;
  if (bestPadan === 3) message = bentukMatch ? 'jumpa' : '3_bentuk_salah';
  else message = String(bestPadan) as RadarMessage;

  return { target: best, padan: bestPadan, slots, bentukMatch, message };
}
