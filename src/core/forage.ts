// Cari Bahan: mini-game Memancing (Jeti) & Kutip Bahan (Kampung) — SPEC Prototype 5 §4.
// TULEN: tiada Phaser, tiada DOM. Semua nombor dari ccs_forage.json; hari buka dari ccs_market.json.

import type { ForageCatch, ForageData, IngGrade, Ingredient, MarketData } from '../data/types';
import { addStock, freeSpace } from './inventory';
import type { GameState } from './lab';
import { dayRng, weekdayOf } from './market';
import { weightedIndex } from './random';
import { roundTo } from './recipe';
import type { Rng } from './text';

/** Garam seed supaya rawak mini-game tak sama dengan pasar, liga & Riuh. */
const FORAGE_SALT = 0x2c1b3c6d;

export interface ForageState {
  /** Hari terakhir pergi setiap lokasi (tiada = belum pernah). */
  lastTrip: Record<string, number>;
}

export function newForageState(): ForageState {
  return { lastTrip: {} };
}

/** 'ok' boleh pergi; 'closed' lokasi tutup hari ni; 'done' dah pergi hari ni; 'no_money' duit tak cukup. */
export type ForageStatus = 'ok' | 'closed' | 'done' | 'no_money';

/** Lokasi mini-game ikut susunan dalam JSON. */
export function forageLocations(data: ForageData): string[] {
  return Object.keys(data.locations);
}

/** Adakah lokasi buka pada hari game ni (ikut hari pembekal Pasar). */
export function isLocationOpen(loc: string, day: number, mkt: MarketData): boolean {
  return mkt.supply[loc]?.days.includes(weekdayOf(day, mkt)) ?? false;
}

export function forageStatus(state: GameState, loc: string, data: ForageData, mkt: MarketData): ForageStatus {
  const L = data.locations[loc];
  if (!L || !isLocationOpen(loc, state.day, mkt)) return 'closed';
  if (state.forage.lastTrip[loc] === state.day) return 'done';
  if (state.money < L.cost) return 'no_money';
  return 'ok';
}

/** Mula trip: tolak kos (dikira sebagai belanja pasar hari ni) & tanda dah pergi. Pulangkan false kalau tak boleh. */
export function startTrip(state: GameState, loc: string, data: ForageData, mkt: MarketData): boolean {
  if (forageStatus(state, loc, data, mkt) !== 'ok') return false;
  const cost = data.locations[loc].cost;
  state.money = roundTo(state.money - cost, 2);
  state.daySpend = roundTo(state.daySpend + cost, 2);
  state.forage.lastTrip[loc] = state.day;
  return true;
}

/** RNG tetap untuk satu trip (seed save + hari + lokasi). */
export function tripRng(state: GameState, loc: string): Rng {
  let h = FORAGE_SALT;
  for (let i = 0; i < loc.length; i++) h = Math.imul(h ^ loc.charCodeAt(i), 0x01000193);
  return dayRng((state.marketSeed ^ h) >>> 0, state.day);
}

/** Pilih tangkapan rawak ikut `weight`. */
export function pickCatch(loc: string, data: ForageData, rng: Rng): ForageCatch {
  const list = data.locations[loc].catches;
  return list[weightedIndex(list.map((c) => c.weight), rng)];
}

/**
 * Memancing: gred ikut jarak jarum dari tengah (0 = tengah, 1 = hujung bar).
 * Luar zon hijau = null (ikan lepas).
 */
export function fishingGrade(distance: number, data: ForageData): IngGrade | null {
  const d = Math.abs(distance);
  const g = data.fishing.gradeByDistance;
  if (d <= g.S) return 'S';
  if (d <= g.A) return 'A';
  if (d <= g.B) return 'B';
  if (d <= data.fishing.greenZone) return 'C';
  return null;
}

/** Kutip Bahan: gred ikut combo masa bahan ditangkap (combo termasuk tangkapan ni). */
export function orchardGrade(combo: number, data: ForageData): IngGrade {
  const g = data.orchard.gradeByCombo;
  if (combo >= g.S) return 'S';
  if (combo >= g.A) return 'A';
  if (combo >= g.B) return 'B';
  return 'C';
}

export interface HaulItem {
  id: string;
  units: number;
  grade: IngGrade;
}

/** Gabung tangkapan sama bahan & gred; susun gred tinggi dulu. */
export function mergeHaul(items: readonly HaulItem[], data: ForageData): HaulItem[] {
  const map = new Map<string, HaulItem>();
  for (const it of items) {
    const k = `${it.id}|${it.grade}`;
    const m = map.get(k);
    if (m) m.units += it.units;
    else map.set(k, { ...it });
  }
  return [...map.values()].sort((a, b) => data.grades.indexOf(b.grade) - data.grades.indexOf(a.grade) || a.id.localeCompare(b.id));
}

/** Anggaran nilai pasar tangkapan (harga asas × unit), untuk skrin Hasil. */
export function haulValue(items: readonly HaulItem[], byId: Map<string, Ingredient>): number {
  return roundTo(items.reduce((a, it) => a + (byId.get(it.id)?.basePrice ?? 0) * it.units, 0), 2);
}

/**
 * Masukkan tangkapan ke stor (kos 0 seunit — kos dah dibayar sebagai tiket trip).
 * Stor penuh: lebihan dibuang. Pulangkan unit masuk & unit terbuang.
 */
export function storeHaul(state: GameState, items: readonly HaulItem[], byId: Map<string, Ingredient>, mkt: MarketData): { stored: number; lost: number } {
  let stored = 0;
  let lost = 0;
  for (const it of items) {
    const ing = byId.get(it.id);
    if (!ing) throw new Error(`Bahan tak wujud dalam tangkapan: ${it.id}`);
    const n = addStock(state.inventory, ing, it.units, state.day, 0, mkt, it.grade);
    stored += n;
    lost += it.units - n;
  }
  return { stored, lost };
}

/** Ruang stor kosong (untuk amaran sebelum trip). */
export function forageSpace(state: GameState, mkt: MarketData): number {
  return freeSpace(state.inventory, mkt);
}
