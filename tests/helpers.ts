// Pembantu test: state dengan stok banyak supaya test formula lama tak tersekat stok.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type GameState, newGameState } from '../src/core/lab';
import type { EconomyData, IngredientsData } from '../src/data/types';

const ings = JSON.parse(readFileSync(resolve(__dirname, '../public/data/ccs_ingredients.json'), 'utf8')) as IngredientsData;

/** Tambah `units` setiap bahan terus ke stor (lepas had kapasiti, tak luput). */
export function giveAllStock(s: GameState, units = 9999): GameState {
  for (const i of ings.ingredients) s.inventory.push({ ingredientId: i.id, units, boughtDay: s.day, lastDay: 1e9, unitCost: 0 });
  return s;
}

/** newGameState + stok banyak. */
export function stockedState(econ: EconomyData): GameState {
  return giveAllStock(newGameState(econ));
}
