// M13: Liga & rival (SPEC Prototype 3 §4).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { visitorCount } from '../src/core/daySim';
import { newGameState } from '../src/core/lab';
import { PLAYER, dayPoints, leagueDayEnd, newLeagueState, playerRank, standings } from '../src/core/league';
import { weekdayOf } from '../src/core/market';
import { deserialize, serialize } from '../src/core/save';
import type { EconomyData, LeagueData, MarketData, TextData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<LeagueData>('public/data/ccs_league.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const mkt = readJson<MarketData>('public/data/ccs_market.json');
const text = readJson<TextData>('public/data/ccs_text_bm.json');

/** Main `days` hari dengan mata pemain tetap setiap hari. Pulangkan ringkasan setiap hari. */
function play(days: number, perDay: number, seed = 7) {
  const ls = newLeagueState(econ.league);
  const out = [];
  for (let d = 1; d <= days; d++) out.push(leagueDayEnd(ls, perDay, d, weekdayOf(d, mkt), seed, data));
  return { ls, out };
}

describe('Data liga', () => {
  it('setiap liga & rival ada nama dalam teks; liga permulaan wujud', () => {
    expect(data.leagues[econ.league]).toBeDefined();
    for (const [id, lg] of Object.entries(data.leagues)) {
      expect(text.league.names[id]).toBeTruthy();
      expect(lg.rivals).toHaveLength(4);
      for (const r of lg.rivals) {
        expect(data.rivals[r], r).toBeDefined();
        expect(text.league.rivals[r], r).toBeTruthy();
      }
      if (lg.next) expect(data.leagues[lg.next]).toBeDefined();
      if (lg.next) expect(econ.leagueMult[lg.next]).toBeGreaterThan(econ.leagueMult[id]);
    }
  });
});

describe('Mata Liga', () => {
  it('cawan × gradePoints ikut gred drink', () => {
    const tested = {
      a: { gred: 'A' as const, recipe: null as never, sedap: 0, crazy: 0, kos: 0, timesTested: 1 },
      c: { gred: 'C' as const, recipe: null as never, sedap: 0, crazy: 0, kos: 0, timesTested: 1 },
    };
    expect(dayPoints({ soldBy: { a: 10, c: 4 } }, tested, data)).toBeCloseTo(10 * data.gradePoints.A + 4 * data.gradePoints.C, 6);
    expect(dayPoints({ soldBy: {} }, tested, data)).toBe(0);
  });

  it('rival sama untuk seed + hari sama (refresh tak ubah ranking)', () => {
    expect(play(10, 15).out).toEqual(play(10, 15).out);
    expect(play(10, 15, 8).out).not.toEqual(play(10, 15, 7).out);
  });

  it('ranking tinggi ke rendah; seri = pemain di depan', () => {
    const ls = newLeagueState(econ.league);
    const [r1, r2, r3, r4] = data.leagues.taman.rivals;
    ls.points = 50;
    ls.rivalPoints = { [r1]: 80, [r2]: 50, [r3]: 20, [r4]: 10 };
    const table = standings(ls, data);
    expect(table.map((s) => s.id)).toEqual([r1, PLAYER, r2, r3, r4]);
    expect(playerRank(ls, data)).toBe(2);
  });
});

describe('Minggu & naik liga', () => {
  it('minggu tamat tepat hari Ahad, mata reset, minggu++', () => {
    const { ls, out } = play(9, 5);
    const ends = out.map((o, i) => (o.week ? i + 1 : 0)).filter(Boolean);
    expect(ends).toEqual([7]); // hari 7 = Ahad (hari 1 = Isnin)
    expect(weekdayOf(7, mkt)).toBe(data.weekEndWeekday);
    expect(out[6].week!.week).toBe(1);
    expect(ls.week).toBe(2);
    // Lepas reset, cuma 2 hari mata
    expect(ls.points).toBe(10);
  });

  it('No. 1 hujung minggu -> naik ke liga seterusnya, minggu 1, rival liga baru', () => {
    const { ls, out } = play(7, 200);
    expect(out[6].week!.rank).toBe(1);
    expect(out[6].week!.promotedTo).toBe('daerah');
    expect(ls.league).toBe('daerah');
    expect(ls.week).toBe(1);
    expect(visitorCount(0, 0, econ, ls.league)).toBeGreaterThan(visitorCount(0, 0, econ, 'taman'));
  });

  it('bukan No. 1 -> kekal liga, beza mata dengan kedai di atas dikira', () => {
    const { ls, out } = play(7, 0);
    expect(out[6].week!.rank).toBe(5);
    expect(out[6].week!.promotedTo).toBeNull();
    expect(ls.league).toBe('taman');
    expect(out[3].gapAbove).toBeGreaterThan(0);
  });

  it('liga terakhir: No. 1 tak naik ke mana-mana', () => {
    const ls = newLeagueState('daerah');
    let last = null;
    for (let d = 1; d <= 7; d++) last = leagueDayEnd(ls, 500, d, weekdayOf(d, mkt), 3, data);
    expect(last!.week!.rank).toBe(1);
    expect(last!.week!.promotedTo).toBeNull();
    expect(ls.league).toBe('daerah');
  });

  it('drink baru rival: diumum semalam, mata rival naik hari berikutnya', () => {
    // Cari seed di mana ada pengumuman
    for (let seed = 1; seed < 200; seed++) {
      const ls = newLeagueState(econ.league);
      for (let d = 1; d <= 5; d++) {
        const r = leagueDayEnd(ls, 10, d, weekdayOf(d, mkt), seed, data);
        if (r.newsTomorrow && weekdayOf(d, mkt) !== data.weekEndWeekday) {
          const id = r.newsTomorrow;
          const next = leagueDayEnd(ls, 10, d + 1, weekdayOf(d + 1, mkt), seed, data);
          const rv = data.rivals[id];
          const growth = 1 + rv.growthPerWeek * (ls.week - 1);
          // Mata hari tu mesti dalam julat yang dah didarab boost
          expect(next.rivalGained[id]).toBeGreaterThanOrEqual(rv.basePoints[0] * growth * rv.newDrinkBoost - 1e-9);
          expect(ls.rivalBoost[id]).toBe(rv.newDrinkDays - 1);
          return;
        }
      }
    }
    throw new Error('tiada pengumuman drink baru dalam 200 seed');
  });
});

describe('Statistik minggu', () => {
  it('untung & drink terlaris dikumpul sepanjang minggu, reset minggu baru', () => {
    const ls = newLeagueState(econ.league);
    let wk = null;
    for (let d = 1; d <= 7; d++) {
      const r = leagueDayEnd(ls, 10, d, weekdayOf(d, mkt), 5, data, { net: 20.5, soldBy: { a: 3, b: d } });
      if (r.week) wk = r.week;
    }
    expect(wk!.net).toBeCloseTo(7 * 20.5, 2);
    // b: 1+2+...+7 = 28 cawan, a: 21 cawan
    expect(wk!.bestSeller).toBe('b');
    expect(wk!.bestSellerCups).toBe(28);
    expect(ls.weekNet).toBe(0);
    expect(ls.weekSold).toEqual({});
  });
});

describe('Save', () => {
  it('liga disimpan; save P2 lama (tiada liga) mula Liga Taman minggu 1', () => {
    const s = newGameState(econ);
    s.league.week = 3;
    s.league.points = 42;
    const back = deserialize(serialize(s), econ)!;
    expect(back.league.week).toBe(3);
    expect(back.league.points).toBe(42);
    const raw = JSON.parse(serialize(s));
    delete raw.state.league;
    const old = deserialize(JSON.stringify(raw), econ)!;
    expect(old.league).toEqual(newLeagueState(econ.league));
  });
});
