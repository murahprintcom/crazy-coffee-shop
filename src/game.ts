// Satu objek "konteks" yang dikongsi semua scene: data JSON, enjin formula, state pemain.
import type Phaser from 'phaser';
import { type GameState, newGameState } from './core/lab';
import { type TopRecipe, buildTop90 } from './core/radar';
import { RecipeScorer } from './core/recipe';
import { Texts } from './core/text';
import type { EconomyData, IngredientsData, TextData } from './data/types';

export interface GameContext {
  ingredients: IngredientsData;
  economy: EconomyData;
  texts: Texts;
  scorer: RecipeScorer;
  top90: TopRecipe[];
  state: GameState;
}

const KEY = 'ctx';

/** Dipanggil sekali oleh BootScene selepas semua JSON dimuat. */
export function initContext(scene: Phaser.Scene): GameContext {
  const ingredients = scene.cache.json.get('ingredients') as IngredientsData;
  const economy = scene.cache.json.get('economy') as EconomyData;
  const text = scene.cache.json.get('text') as TextData;
  const ctx: GameContext = {
    ingredients,
    economy,
    texts: new Texts(text),
    scorer: new RecipeScorer(ingredients),
    top90: buildTop90(ingredients),
    // M3 akan muat dari localStorage
    state: newGameState(economy),
  };
  scene.registry.set(KEY, ctx);
  return ctx;
}

export function getContext(scene: Phaser.Scene): GameContext {
  return scene.registry.get(KEY) as GameContext;
}
