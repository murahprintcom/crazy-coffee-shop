// Save/load ke localStorage (SPEC §11). TULEN: storage dihantar dari luar
// supaya boleh di-test tanpa browser.

import type { EconomyData } from '../data/types';
import { type GameState, newGameState } from './lab';

export const SAVE_KEY = 'ccs_save_v1';
export const SAVE_VERSION = 1;

/** Apa-apa yang ada getItem/setItem/removeItem (localStorage, atau palsu dalam test). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface SaveFile {
  v: number;
  savedAt: number;
  state: GameState;
}

export function serialize(state: GameState, now: number = Date.now()): string {
  const file: SaveFile = { v: SAVE_VERSION, savedAt: now, state };
  return JSON.stringify(file);
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/**
 * Baca save. Pulangkan null kalau rosak atau versi tak dikenali.
 * Medan yang tiada (save lama) diisi dengan nilai default.
 */
export function deserialize(raw: string | null, econ: EconomyData): GameState | null {
  if (!raw) return null;
  let file: unknown;
  try {
    file = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(file) || file.v !== SAVE_VERSION || !isObj(file.state)) return null;

  const base = newGameState(econ);
  const s = file.state;
  const num = (k: keyof GameState) => (typeof s[k] === 'number' && Number.isFinite(s[k]) ? (s[k] as number) : (base[k] as number));
  const arr = (k: keyof GameState) => (Array.isArray(s[k]) ? (s[k] as string[]).filter((x) => typeof x === 'string') : []);
  const rec = <T>(k: keyof GameState) => (isObj(s[k]) ? (s[k] as Record<string, T>) : {});

  return {
    day: num('day'),
    money: num('money'),
    hype: num('hype'),
    reputation: num('reputation'),
    mataIlmu: num('mataIlmu'),
    failStreak: num('failStreak'),
    tested: rec('tested'),
    discovered: arr('discovered'),
    achievements: arr('achievements'),
    hintsOpened: rec('hintsOpened'),
    menu: arr('menu'),
    novelty: rec('novelty'),
    menuRemovedDay: rec('menuRemovedDay'),
    todayEvent: typeof s.todayEvent === 'string' ? s.todayEvent : null,
    pendingReputationHit: num('pendingReputationHit'),
    testsToday: num('testsToday'),
    inventory: Array.isArray(s.inventory) ? (s.inventory as GameState['inventory']).filter((b) => isObj(b) && typeof b.ingredientId === 'string' && Number.isFinite(b.units)) : [],
    market: isObj(s.market) ? (s.market as unknown as GameState['market']) : null,
    marketSeed: num('marketSeed'),
    daySpend: num('daySpend'),
    dayWaste: num('dayWaste'),
    dayLabCost: num('dayLabCost'),
    dayMI: num('dayMI'),
    // Save P2 lama: tiada liga -> mula Liga Taman minggu 1
    league: isObj(s.league) ? { ...base.league, ...(s.league as Partial<GameState['league']>) } : base.league,
    upgrades: rec<number>('upgrades'),
    // Save P3 lama: feed kosong
    riuh: isObj(s.riuh) ? { ...base.riuh, ...(s.riuh as Partial<GameState['riuh']>) } : base.riuh,
    // Save P4 lama: belum pernah pergi cari bahan (stok tanpa gred = gred Pasar)
    forage: isObj(s.forage) && isObj(s.forage.lastTrip) ? { lastTrip: { ...(s.forage.lastTrip as Record<string, number>) } } : base.forage,
  };
}

/** Simpan. Pulangkan false kalau browser tak benarkan (cth mod private penuh). */
export function saveGame(storage: StorageLike, state: GameState): boolean {
  try {
    storage.setItem(SAVE_KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(storage: StorageLike, econ: EconomyData): GameState | null {
  try {
    return deserialize(storage.getItem(SAVE_KEY), econ);
  } catch {
    return null;
  }
}

export function clearSave(storage: StorageLike): void {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    // abaikan
  }
}
