// Upgrade kedai (SPEC Prototype 3 §5). TULEN: tiada Phaser, tiada DOM.
// Semua nombor dari ccs_upgrades.json. Tahap 0 = belum beli.

import type { MarketData, UpgradeLevel, UpgradesData } from '../data/types';
import type { GameState } from './lab';
import { roundTo } from './recipe';

/** Tahap semasa satu upgrade (0 = belum beli). */
export function levelOf(state: Pick<GameState, 'upgrades'>, id: string): number {
  return state.upgrades[id] ?? 0;
}

/** Kesan tahap semasa, atau null kalau belum beli. */
export function currentLevel(state: Pick<GameState, 'upgrades'>, id: string, data: UpgradesData): UpgradeLevel | null {
  const n = levelOf(state, id);
  return n > 0 ? data.upgrades[id].levels[n - 1] : null;
}

/** Tahap seterusnya (harga & kesan), atau null kalau dah maksimum. */
export function nextLevel(state: Pick<GameState, 'upgrades'>, id: string, data: UpgradesData): UpgradeLevel | null {
  return data.upgrades[id].levels[levelOf(state, id)] ?? null;
}

export type BuyUpgradeResult = { ok: true; level: number; price: number } | { ok: false; reason: 'max' | 'no_money' | 'unknown' };

/** Beli tahap seterusnya. UBAH `state` kalau berjaya. */
export function buyUpgrade(state: GameState, id: string, data: UpgradesData): BuyUpgradeResult {
  if (!data.upgrades[id]) return { ok: false, reason: 'unknown' };
  const next = nextLevel(state, id, data);
  if (!next) return { ok: false, reason: 'max' };
  if (state.money < next.price) return { ok: false, reason: 'no_money' };
  state.money = roundTo(state.money - next.price, 2);
  state.upgrades[id] = levelOf(state, id) + 1;
  return { ok: true, level: state.upgrades[id], price: next.price };
}

/** Pengganda pengunjung dari upgrade (1 = tiada kesan). */
export function visitorMult(state: Pick<GameState, 'upgrades'>, data: UpgradesData): number {
  let m = 1;
  for (const id of data.order) m *= currentLevel(state, id, data)?.visitorMult ?? 1;
  return m;
}

/** Pengganda kadar hype jatuh dari upgrade (1 = tiada kesan, 0.7 = jatuh 30% lebih perlahan). */
export function hypeDecayMult(state: Pick<GameState, 'upgrades'>, data: UpgradesData): number {
  let m = 1;
  for (const id of data.order) m *= currentLevel(state, id, data)?.hypeDecayMult ?? 1;
  return m;
}

/**
 * Data pasar "berkesan" untuk save ni: kapasiti stor + bonus, jangka hayat bahan segar + bonus.
 * Semua fungsi pasar/stor guna ini, jadi upgrade terus terkesan tanpa ubah fungsi lain.
 */
export function effectiveMarket(mkt: MarketData, state: Pick<GameState, 'upgrades'>, data: UpgradesData): MarketData {
  let storage = 0;
  let shelf = 0;
  for (const id of data.order) {
    const lv = currentLevel(state, id, data);
    storage += lv?.storageBonus ?? 0;
    shelf += lv?.shelfLifeBonus ?? 0;
  }
  if (storage === 0 && shelf === 0) return mkt;
  const fresh = new Set(data.freshFamilies);
  const byFamily = Object.fromEntries(Object.entries(mkt.shelfLifeByFamily).map(([f, d]) => [f, fresh.has(f) ? d + shelf : d]));
  return { ...mkt, storageCapacity: mkt.storageCapacity + storage, shelfLifeByFamily: byFamily };
}
