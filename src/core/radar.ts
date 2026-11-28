// Radar Rasa (SPEC §5): bagi petunjuk berapa dekat resepi yang ditest dengan
// resepi Top 90 yang BELUM dijumpai. TULEN: tiada Phaser, tiada DOM.
// v0.6: resepi ada 2–5 bahan; Radar kira berapa bahan sasaran yang ada dalam resepi ditest.

import type { IngredientsData, RecipeKey } from '../data/types';
import { normRecipe, recipeId, recipeIngredients } from './recipe';

export type TopTier = 'SSS' | 'SS' | 'S';

export interface TopRecipe extends RecipeKey {
  id: string;
  tier: TopTier;
  /** Hanya Legendary ada nama tetap dalam JSON. */
  name: string | null;
}

/**
 * 0 = langsung tak dekat; 1 = sikit (bawah separuh); 2 = panas (separuh atau lebih);
 * 3_bentuk_salah = semua bahan betul, bentuk salah; lebih = semua bahan sasaran ada tapi ada bahan lebih;
 * jumpa = tepat.
 */
export type RadarMessage = '0' | '1' | '2' | '3_bentuk_salah' | 'lebih' | 'jumpa';

export interface RadarResult {
  /** null kalau semua Top 90 dah dijumpai. */
  target: TopRecipe | null;
  /** Bilangan bahan sasaran yang ada dalam resepi ditest. */
  padan: number;
  /** Jumlah bahan dalam resepi sasaran (2–5). */
  total: number;
  /** Bahan lebih (dalam resepi ditest tapi bukan dalam sasaran). */
  lebih: number;
  bentukMatch: boolean;
  message: RadarMessage;
}

/** Senarai Top 90 ikut keutamaan: SSS, SS, S, kemudian susunan dalam JSON. */
export function buildTop90(data: IngredientsData): TopRecipe[] {
  const pick = (r: RecipeKey): RecipeKey => normRecipe({ base: r.base, flavours: r.flavours, topping: r.topping, bentuk: r.bentuk });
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
  const mine = new Set(recipeIngredients(tested));
  let best: TopRecipe | null = null;
  let bestScore = -1;
  let bestPadan = 0;
  for (const t of top90) {
    if (discovered.has(t.id)) continue;
    const ings = recipeIngredients(t);
    const padan = ings.filter((id) => mine.has(id)).length;
    // Kedekatan = peratus bahan sasaran yang dah ada. Seri: yang awal dalam senarai (gred lebih tinggi) menang
    const score = padan / ings.length;
    if (score > bestScore) {
      best = t;
      bestScore = score;
      bestPadan = padan;
    }
  }

  if (!best) {
    return { target: null, padan: 0, total: 0, lebih: 0, bentukMatch: false, message: '0' };
  }

  const total = recipeIngredients(best).length;
  const lebih = mine.size - bestPadan;
  const bentukMatch = best.bentuk === tested.bentuk;
  let message: RadarMessage;
  if (bestPadan === total && lebih === 0) message = bentukMatch ? 'jumpa' : '3_bentuk_salah';
  else if (bestPadan === total) message = 'lebih';
  else if (bestPadan === 0) message = '0';
  else message = bestPadan * 2 >= total ? '2' : '1';

  return { target: best, padan: bestPadan, total, lebih, bentukMatch, message };
}
