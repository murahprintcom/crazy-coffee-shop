import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stockedState } from './helpers';
import { describe, expect, it } from 'vitest';
import { bookStats, buyHint, drinkName, nextHintCost } from '../src/core/book';
import { runLabTest } from '../src/core/lab';
import { buildTop90 } from '../src/core/radar';
import { RecipeScorer } from '../src/core/recipe';
import { SAVE_KEY, type StorageLike, clearSave, deserialize, loadGame, saveGame, serialize } from '../src/core/save';
import type { EconomyData, IngredientsData, TextData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const text = readJson<TextData>('public/data/ccs_text_bm.json');
const scorer = new RecipeScorer(data);
const top90 = buildTop90(data);
const byId = new Map(data.ingredients.map((i) => [i.id, i]));

class MemStorage implements StorageLike {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

describe('Save / load', () => {
  it('simpan dan muat balik sama tepat', () => {
    const s = stockedState(econ);
    runLabTest(s, scorer, top90, data.legendary[0], econ);
    s.hintsOpened[top90[1].id] = 2;
    const st = new MemStorage();
    expect(saveGame(st, s)).toBe(true);
    expect(loadGame(st, econ)).toEqual(s);
  });

  it('Legendary yang dijumpai kekal selepas "refresh" (acceptance SPEC §12)', () => {
    const st = new MemStorage();
    const s = stockedState(econ);
    runLabTest(s, scorer, top90, data.legendary[0], econ);
    saveGame(st, s);
    const again = loadGame(st, econ)!;
    expect(again.discovered).toContain(top90[0].id);
  });

  it('tiada save / save rosak / versi lain -> null', () => {
    expect(deserialize(null, econ)).toBeNull();
    expect(deserialize('bukan json{', econ)).toBeNull();
    expect(deserialize(JSON.stringify({ v: 999, state: {} }), econ)).toBeNull();
  });

  it('save lama tanpa medan baru diisi default', () => {
    const old = JSON.stringify({ v: 1, savedAt: 0, state: { day: 3, money: 150, discovered: ['x'] } });
    const s = deserialize(old, econ)!;
    expect(s.day).toBe(3);
    expect(s.money).toBe(150);
    expect(s.hintsOpened).toEqual({});
    expect(s.menu).toEqual([]);
    expect(s.mataIlmu).toBe(0);
  });

  it('nilai pelik (bukan nombor) diganti default', () => {
    const bad = JSON.stringify({ v: 1, savedAt: 0, state: { money: 'banyak', day: null } });
    const s = deserialize(bad, econ)!;
    expect(s.money).toBe(econ.startMoney);
    expect(s.day).toBe(1);
  });

  it('clearSave buang save', () => {
    const st = new MemStorage();
    st.setItem(SAVE_KEY, serialize(stockedState(econ)));
    clearSave(st);
    expect(loadGame(st, econ)).toBeNull();
  });

  it('storage yang baling error tak crash', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
      removeItem: () => {
        throw new Error('x');
      },
    };
    expect(saveGame(broken, stockedState(econ))).toBe(false);
    expect(loadGame(broken, econ)).toBeNull();
    expect(() => clearSave(broken)).not.toThrow();
  });
});

describe('Buku Resepi', () => {
  it('statistik peratus & ikut gred', () => {
    const st = bookStats(top90, [top90[0].id, top90[10].id, top90[89].id]);
    expect(st.found).toBe(3);
    expect(st.total).toBe(90);
    expect(st.pct).toBe(3);
    expect(st.byTier.SSS).toEqual({ found: 1, total: 10 });
    expect(st.byTier.SS).toEqual({ found: 1, total: 30 });
    expect(st.byTier.S).toEqual({ found: 1, total: 50 });
  });

  it('37/90 = 41% (contoh SPEC)', () => {
    expect(bookStats(top90, top90.slice(0, 37).map((t) => t.id)).pct).toBe(41);
  });

  it('semua Legendary ada 3 petunjuk dalam teks', () => {
    for (const l of data.legendary) expect(text.recipe_book_hints[l.name]).toHaveLength(3);
  });

  it('petunjuk dibeli ikut urutan 3 / 6 / 10 MI', () => {
    const s = stockedState(econ);
    s.mataIlmu = 100;
    const leg = top90[0];
    expect(nextHintCost(s, leg, 3, econ)).toBe(econ.hintCostMI[0]);
    const costs: number[] = [];
    for (let i = 0; i < 3; i++) {
      const r = buyHint(s, leg, 3, econ);
      if (!r.ok) throw new Error(r.reason);
      expect(r.index).toBe(i);
      costs.push(r.cost);
    }
    expect(costs).toEqual(econ.hintCostMI);
    expect(s.mataIlmu).toBe(100 - econ.hintCostMI.reduce((a, b) => a + b, 0));
    expect(buyHint(s, leg, 3, econ)).toEqual({ ok: false, reason: 'all_open' });
  });

  it('MI tak cukup -> ditolak, MI tak berubah', () => {
    const s = stockedState(econ);
    s.mataIlmu = econ.hintCostMI[0] - 1;
    expect(buyHint(s, top90[0], 3, econ)).toEqual({ ok: false, reason: 'no_mi' });
    expect(s.mataIlmu).toBe(econ.hintCostMI[0] - 1);
  });

  it('Signature tiada petunjuk; Legendary yang dah dijumpai tak perlu petunjuk', () => {
    const s = stockedState(econ);
    s.mataIlmu = 100;
    expect(buyHint(s, top90[20], 3, econ)).toEqual({ ok: false, reason: 'not_legendary' });
    s.discovered.push(top90[0].id);
    expect(buyHint(s, top90[0], 3, econ)).toEqual({ ok: false, reason: 'already_found' });
  });

  it('nama drink: Legendary guna nama sendiri, lain-lain tetap & tidak kosong', () => {
    expect(drinkName(top90[0], byId, text.drink_name_generator)).toBe(data.legendary[0].name);
    const a = drinkName(top90[30], byId, text.drink_name_generator);
    expect(a).toBe(drinkName(top90[30], byId, text.drink_name_generator));
    expect(a).not.toMatch(/\{|\}/);
    // Kebanyakan nama berbeza
    const names = new Set(top90.slice(10).map((t) => drinkName(t, byId, text.drink_name_generator)));
    expect(names.size).toBeGreaterThan(60);
  });
});
