// Satu objek "konteks" yang dikongsi semua scene: data JSON, enjin formula, state pemain.
import type Phaser from 'phaser';
import { type GameState, newGameState } from './core/lab';
import { type TopRecipe, buildTop90 } from './core/radar';
import { RecipeScorer } from './core/recipe';
import { type StorageLike, clearSave, loadGame, saveGame } from './core/save';
import { Texts } from './core/text';
import { drinkName } from './core/book';
import type { WasteLine } from './core/inventory';
import { ensureDayOpen } from './core/market';
import type { Bentuk, CustomersData, EconomyData, Ingredient, IngredientsData, MarketData, TextData } from './data/types';

export interface LabPick {
  base: Ingredient | null;
  flavour: Ingredient | null;
  topping: Ingredient | null;
  bentuk: Bentuk | null;
}

export interface GameContext {
  customers: CustomersData;
  market: MarketData;
  /** Bahan yang luput pagi ini (untuk papar di Pasar). */
  wasteToday: WasteLine[];
  /** Buka pasar hari ini kalau belum (hari baru / save lama). */
  openToday(): void;
  /** Nama drink untuk mana-mana resepi yang dah ditest. */
  drinkName(id: string): string;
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

/** Seed rawak untuk pasar save baru. */
const newSeed = () => Math.floor(Math.random() * 2 ** 31);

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
  const customers = scene.cache.json.get('customers') as CustomersData;
  const market = scene.cache.json.get('market') as MarketData;
  const ingredientById = new Map(ingredients.ingredients.map((i) => [i.id, i]));
  const top90 = buildTop90(ingredients);
  const topById = new Map(top90.map((t) => [t.id, t]));

  const ctx: GameContext = {
    customers,
    market,
    wasteToday: [],
    openToday: () => {
      const waste = ensureDayOpen(ctx.state, ingredients.ingredients, market, ingredientById);
      if (waste.length) ctx.wasteToday = waste;
      ctx.save();
    },
    drinkName: (id: string) => {
      const top = topById.get(id);
      if (top) return drinkName(top, ingredientById, text.drink_name_generator);
      const [, flavour, topping] = id.split('|');
      return drinkName({ id, name: null, flavour, topping }, ingredientById, text.drink_name_generator);
    },
    ingredients,
    ingredientById,
    economy,
    texts: new Texts(text),
    scorer: new RecipeScorer(ingredients),
    top90,
    state: loadGame(storage, economy) ?? newGameState(economy, newSeed()),
    labPick: { base: null, flavour: null, topping: null, bentuk: null },
    save: () => saveGame(storage, ctx.state),
    reset: () => {
      clearSave(storage);
      ctx.state = newGameState(economy, newSeed());
      ctx.wasteToday = [];
      ctx.openToday();
      ctx.labPick = { base: null, flavour: null, topping: null, bentuk: null };
    },
  };
  ctx.openToday();
  scene.registry.set(KEY, ctx);
  return ctx;
}

export function getContext(scene: Phaser.Scene): GameContext {
  return scene.registry.get(KEY) as GameContext;
}
