// Satu objek "konteks" yang dikongsi semua scene: data JSON, enjin formula, state pemain.
import type Phaser from 'phaser';
import { type GameState, newGameState } from './core/lab';
import { type TopRecipe, buildTop90 } from './core/radar';
import { RecipeScorer } from './core/recipe';
import { type StorageLike, clearSave, loadGame, saveGame } from './core/save';
import { Texts } from './core/text';
import type { Bentuk, EconomyData, Ingredient, IngredientsData, TextData } from './data/types';

export interface LabPick {
  base: Ingredient | null;
  flavour: Ingredient | null;
  topping: Ingredient | null;
  bentuk: Bentuk | null;
}

export interface GameContext {
  ingredients: IngredientsData;
  ingredientById: Map<string, Ingredient>;
  economy: EconomyData;
  texts: Texts;
  scorer: RecipeScorer;
  top90: TopRecipe[];
  state: GameState;
  /** Pilihan semasa di Lab (tak disimpan, cuma kekal bila tukar skrin). */
  labPick: LabPick;
  /** Simpan state sekarang. Pulangkan false kalau gagal. */
  save(): boolean;
  /** Padam save dan mula baru. */
  reset(): void;
}

const KEY = 'ctx';

/** localStorage kalau ada; kalau tak (mod private dsb.) guna memori sahaja. */
function browserStorage(): StorageLike {
  try {
    const ls = window.localStorage;
    const probe = '__ccs_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    const m = new Map<string, string>();
    return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  }
}

/** Dipanggil sekali oleh BootScene selepas semua JSON dimuat. */
export function initContext(scene: Phaser.Scene): GameContext {
  const ingredients = scene.cache.json.get('ingredients') as IngredientsData;
  const economy = scene.cache.json.get('economy') as EconomyData;
  const text = scene.cache.json.get('text') as TextData;
  const storage = browserStorage();

  const ctx: GameContext = {
    ingredients,
    ingredientById: new Map(ingredients.ingredients.map((i) => [i.id, i])),
    economy,
    texts: new Texts(text),
    scorer: new RecipeScorer(ingredients),
    top90: buildTop90(ingredients),
    state: loadGame(storage, economy) ?? newGameState(economy),
    labPick: { base: null, flavour: null, topping: null, bentuk: null },
    save: () => saveGame(storage, ctx.state),
    reset: () => {
      clearSave(storage);
      ctx.state = newGameState(economy);
      ctx.labPick = { base: null, flavour: null, topping: null, bentuk: null };
    },
  };
  scene.registry.set(KEY, ctx);
  return ctx;
}

export function getContext(scene: Phaser.Scene): GameContext {
  return scene.registry.get(KEY) as GameContext;
}
