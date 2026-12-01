// Satu objek "konteks" yang dikongsi semua scene: data JSON, enjin formula, state pemain.
import type Phaser from 'phaser';
import { type GameState, migrateTested, newGameState } from './core/lab';
import { type TopRecipe, buildTop90 } from './core/radar';
import { RecipeScorer, parseRecipeId } from './core/recipe';
import { type StorageLike, clearSave, loadGame, saveGame } from './core/save';
import { Texts } from './core/text';
import { drinkName } from './core/book';
import type { WasteLine } from './core/inventory';
import { type Cart, ensureDayOpen } from './core/market';
import type { Bentuk, CustomersData, EconomyData, ForageData, Ingredient, IngredientsData, LeagueData, MarketData, RecipeKey, RiuhData, TextData, UpgradesData } from './data/types';
import { effectiveMarket } from './core/upgrades';

export interface LabPick {
  base: Ingredient | null;
  /** 1–3 flavour. */
  flavours: Ingredient[];
  /** null = tanpa topping. */
  topping: Ingredient | null;
  bentuk: Bentuk | null;
}

export interface GameContext {
  customers: CustomersData;
  /** Data pasar BERKESAN (termasuk upgrade stor & peti sejuk). */
  readonly market: MarketData;
  /** Data upgrade kedai (ccs_upgrades.json). */
  upgrades: UpgradesData;
  /** Data app Riuh (ccs_riuh.json). */
  riuh: RiuhData;
  /** Data mini-game cari bahan (ccs_forage.json). */
  forage: ForageData;
  /** Troli pasar (dikongsi skrin Pasar & "Beli bahan ikut menu"). Kosong bila hari bertukar. */
  cart: Cart;
  cartDay: number;
  /** Data liga & rival (ccs_league.json). */
  league: LeagueData;
  /** Bahan yang luput pagi ini (untuk papar di Pasar). */
  wasteToday: WasteLine[];
  /** Buka pasar hari ini kalau belum (hari baru / save lama). */
  openToday(): void;
  /** Nama drink untuk mana-mana resepi yang dah ditest. */
  drinkName(id: string): string;
  /** Teks resepi: "Espresso + Mangga + Kurma + Cheese Foam (Ais)". */
  recipeText(r: RecipeKey): string;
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
  const marketBase = scene.cache.json.get('market') as MarketData;
  const upgrades = scene.cache.json.get('upgrades') as UpgradesData;
  const riuh = scene.cache.json.get('riuh') as RiuhData;
  const league = scene.cache.json.get('league') as LeagueData;
  const forage = scene.cache.json.get('forage') as ForageData;
  const ingredientById = new Map(ingredients.ingredients.map((i) => [i.id, i]));
  const top90 = buildTop90(ingredients);
  const topById = new Map(top90.map((t) => [t.id, t]));
  const scorer = new RecipeScorer(ingredients);
  // Save lama: tukar ke format resepi v0.6 & kira semula gred dengan formula baru
  const loaded = loadGame(storage, economy);
  if (loaded) migrateTested(loaded, scorer, top90);

  const ctx: GameContext = {
    customers,
    get market() {
      return effectiveMarket(marketBase, ctx.state, upgrades);
    },
    upgrades,
    riuh,
    forage,
    cart: new Map(),
    cartDay: 0,
    league,
    wasteToday: [],
    openToday: () => {
      const waste = ensureDayOpen(ctx.state, ingredients.ingredients, ctx.market, ingredientById);
      if (waste.length) ctx.wasteToday = waste;
      ctx.save();
    },
    recipeText: (r: RecipeKey) => {
      const t = ctx.texts;
      const nm = (id: string) => ingredientById.get(id)?.name ?? id;
      const parts = [nm(r.base), ...r.flavours.map(nm), r.topping ? nm(r.topping) : t.ui('no_topping')];
      return t.ui('recipe_text', { bahan: parts.join(' + '), bentuk: t.bentuk(r.bentuk) });
    },
    drinkName: (id: string) => {
      const top = topById.get(id);
      if (top) return drinkName(top, ingredientById, text.drink_name_generator);
      const { flavours, topping } = parseRecipeId(id);
      return drinkName({ id, name: null, flavours, topping }, ingredientById, text.drink_name_generator);
    },
    ingredients,
    ingredientById,
    economy,
    texts: new Texts(text),
    scorer,
    top90,
    state: loaded ?? newGameState(economy, newSeed()),
    labPick: { base: null, flavours: [], topping: null, bentuk: null },
    save: () => saveGame(storage, ctx.state),
    reset: () => {
      clearSave(storage);
      ctx.state = newGameState(economy, newSeed());
      ctx.wasteToday = [];
      ctx.openToday();
      ctx.labPick = { base: null, flavours: [], topping: null, bentuk: null };
    },
  };
  ctx.openToday();
  scene.registry.set(KEY, ctx);
  return ctx;
}

export function getContext(scene: Phaser.Scene): GameContext {
  return scene.registry.get(KEY) as GameContext;
}
