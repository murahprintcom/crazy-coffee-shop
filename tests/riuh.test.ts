// M19: App Riuh — post, like, viral, kesan (SPEC Prototype 4 §4).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DayResult, Visit } from '../src/core/daySim';
import { type GameState, newGameState } from '../src/core/lab';
import { type PostKind, RIVAL_PREFIX, addRivalPosts, buyBoost, buyInfluencer, fmtLikes, newRiuhState, riuhDayEnd, riuhVisitorMult, viralChance } from '../src/core/riuh';
import { deserialize, serialize } from '../src/core/save';
import type { EconomyData, RiuhData, TextData } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;
const data = readJson<RiuhData>('public/data/ccs_riuh.json');
const econ = readJson<EconomyData>('public/data/ccs_economy.json');
const text = readJson<TextData>('public/data/ccs_text_bm.json');
const handleCounts = Object.fromEntries(Object.entries(text.riuh.handles).map(([k, v]) => [k, v.length]));
const textCounts = Object.fromEntries(Object.entries(text.riuh.posts).map(([k, v]) => [k, v.length])) as Record<PostKind, number>;

const visit = (customerId: string, drinkId: string, outcome: Visit['outcome'], commentGroup: string): Visit => ({
  t: 0,
  customerId,
  groupSize: 1,
  cups: 1,
  drinkId,
  outcome,
  commentGroup,
  bubble: commentGroup,
  price: 10,
  revenue: 10,
  cost: 0,
});

/** State dengan 2 drink: 'jack' (JACKPOT, CRAZY tinggi) & 'flop' (Flop). */
function setup(hype = 20): GameState {
  const s = newGameState(econ, 11);
  s.hype = hype;
  const e = (gred: 'A' | 'D', crazy: number) => ({ gred, crazy, sedap: 60, kos: 3, timesTested: 1, recipe: null as never });
  s.tested = { jack: e('A', 80), flop: e('D', 10) };
  return s;
}

const dayOf = (visits: Visit[]): Pick<DayResult, 'visits'> => ({ visits });
const many = (n: number, mk: (i: number) => Visit) => Array.from({ length: n }, (_, i) => mk(i));

describe('Data & teks Riuh', () => {
  it('setiap jenis post ada sekurang-kurangnya 6 ayat; setiap customer ada nama samaran', () => {
    for (const k of ['JACKPOT', 'Steady', 'Viral Roast', 'Flop', 'habis']) {
      expect(text.riuh.posts[k]?.length, k).toBeGreaterThanOrEqual(6);
      expect(data.postChance[k], k).toBeGreaterThan(0);
    }
    for (const id of ['budak_office', 'student', 'makcik', 'mat_motor']) expect(text.riuh.handles[id]?.length).toBeGreaterThan(0);
  });
});

describe('Post harian', () => {
  it('3–6 post bila ramai customer; sama untuk seed + hari sama', () => {
    const visits = many(40, (i) => visit(['student', 'makcik'][i % 2], 'jack', 'bought', 'JACKPOT'));
    const a = setup();
    const b = setup();
    const ra = riuhDayEnd(a, dayOf(visits), 3, data, handleCounts, textCounts, econ);
    const rb = riuhDayEnd(b, dayOf(visits), 3, data, handleCounts, textCounts, econ);
    expect(ra.posts.length).toBeGreaterThanOrEqual(data.postsPerDay[0]);
    expect(ra.posts.length).toBeLessThanOrEqual(data.postsPerDay[1]);
    expect(ra.posts).toEqual(rb.posts);
    expect(a.riuh.unread).toBe(ra.posts.length);
    for (const p of ra.posts) {
      expect(p.text).toBeLessThan(textCounts[p.kind]);
      expect(p.handle).toBeLessThan(handleCounts[p.customerId]);
    }
  });

  it('tiada pelanggan = tiada post, tiada crash', () => {
    const s = setup();
    const r = riuhDayEnd(s, dayOf([]), 2, data, handleCounts, textCounts, econ);
    expect(r.posts).toHaveLength(0);
    expect(r.viral).toBeNull();
    expect(s.riuh.visitorMult).toBe(1);
  });

  it('post kutuk (Flop / HABIS) tolak reputasi sikit; tak pernah viral', () => {
    const s = setup(100);
    s.reputation = 10;
    const visits = [...many(10, () => visit('makcik', 'flop', 'bought', 'Flop')), ...many(10, () => visit('student', 'flop', 'habis', 'habis'))];
    const r = riuhDayEnd(s, dayOf(visits), 4, data, handleCounts, textCounts, econ);
    expect(r.viral).toBeNull();
    expect(r.reputationDelta).toBeCloseTo(r.posts.length * data.negative.reputationPerPost, 6);
    expect(s.reputation).toBeCloseTo(10 + r.reputationDelta, 6);
  });
});

describe('Viral', () => {
  it('peluang naik ikut CRAZY & Hype, ada had', () => {
    expect(viralChance(80, 50, data)).toBeGreaterThan(viralChance(10, 0, data));
    expect(viralChance(100, 100, data)).toBe(data.viral.maxChance);
  });

  it('paling banyak satu viral sehari; viral tambah hype, like & pengunjung esok', () => {
    let seen = 0;
    for (let day = 1; day <= 200; day++) {
      const s = setup(60);
      const hype0 = s.hype;
      const r = riuhDayEnd(s, dayOf(many(40, () => visit('student', 'jack', 'bought', 'JACKPOT'))), day, data, handleCounts, textCounts, econ);
      const v = r.posts.filter((p) => p.viral);
      expect(v.length).toBeLessThanOrEqual(1);
      if (r.viral) {
        seen++;
        expect(s.hype).toBeCloseTo(Math.min(econ.hypeMax, hype0 + data.viral.hypeGain), 6);
        expect(s.riuh.visitorMult).toBe(data.viral.visitorMult);
        const normal = r.posts.find((p) => !p.viral);
        if (normal) expect(r.viral.likes).toBeGreaterThan(normal.likes);
      } else {
        expect(s.riuh.visitorMult).toBe(1);
      }
    }
    // Drink CRAZY 80 + Hype 60: viral kerap, tapi bukan setiap hari
    expect(seen).toBeGreaterThan(50);
    expect(seen).toBeLessThan(200);
  });
});

describe('Boost & influencer', () => {
  it('beli tolak duit, sekali sehari; duit tak cukup ditolak; reset lepas hujung hari', () => {
    const s = setup();
    s.money = 300;
    expect(buyBoost(s, data)).toMatchObject({ ok: true, price: data.boost.price });
    expect(buyBoost(s, data)).toMatchObject({ ok: false, reason: 'already' });
    expect(s.money).toBeCloseTo(300 - data.boost.price, 2);
    s.money = data.influencer.price - 1;
    expect(buyInfluencer(s, data)).toMatchObject({ ok: false, reason: 'no_money' });
    s.money = 1000;
    expect(buyInfluencer(s, data).ok).toBe(true);
    expect(riuhVisitorMult(s.riuh, data)).toBe(data.influencer.visitorMult);
    s.menu = ['jack'];
    riuhDayEnd(s, dayOf([]), 3, data, handleCounts, textCounts, econ);
    expect(s.riuh.boostToday).toBe(false);
    expect(s.riuh.influencerToday).toBe(false);
  });

  it('boost: lebih banyak hari viral berbanding tanpa boost', () => {
    let a = 0;
    let b = 0;
    for (let day = 1; day <= 150; day++) {
      const visits = many(30, () => visit('student', 'flop', 'bought', 'Steady'));
      const s1 = setup(10);
      if (riuhDayEnd(s1, dayOf(visits), day, data, handleCounts, textCounts, econ).viral) a++;
      const s2 = setup(10);
      s2.money = 999;
      buyBoost(s2, data);
      if (riuhDayEnd(s2, dayOf(visits), day, data, handleCounts, textCounts, econ).viral) b++;
    }
    expect(b).toBeGreaterThan(a);
  });

  it('influencer + drink gred A = review viral positif, hype naik', () => {
    const s = setup(10);
    s.money = 999;
    s.menu = ['flop', 'jack'];
    buyInfluencer(s, data);
    const r = riuhDayEnd(s, dayOf([]), 4, data, handleCounts, textCounts, econ);
    expect(r.influencer?.kind).toBe('influencer_good');
    expect(r.influencer?.drinkId).toBe('jack');
    expect(r.viral).toBe(r.influencer);
    expect(r.hypeGain).toBe(data.influencer.hypeGain);
    expect(s.riuh.visitorMult).toBe(data.viral.visitorMult);
  });

  it('influencer + menu gred rendah = kena roast, reputasi jatuh, tiada hype', () => {
    const s = setup(10);
    s.money = 999;
    s.reputation = 20;
    s.menu = ['flop'];
    buyInfluencer(s, data);
    const r = riuhDayEnd(s, dayOf([]), 4, data, handleCounts, textCounts, econ);
    expect(r.influencer?.kind).toBe('influencer_bad');
    expect(r.hypeGain).toBe(0);
    expect(s.reputation).toBeCloseTo(20 + data.influencer.badReputation, 6);
    expect(s.riuh.visitorMult).toBe(1);
  });
});

describe('Post rival', () => {
  const rivals = ['kopi_sudut', 'teh_bang_long', 'kafe_kucing_oren', 'warung_kak_yah'];
  it('pengumuman drink baru rival sentiasa jadi post; ada ayat untuk post rival', () => {
    expect(text.riuh.posts.rival_news.length).toBeGreaterThanOrEqual(6);
    expect(text.riuh.posts.rival_taunt.length).toBeGreaterThanOrEqual(6);
    const s = setup();
    const out = addRivalPosts(s, 5, rivals, 'teh_bang_long', data, textCounts);
    expect(out[0]).toMatchObject({ customerId: RIVAL_PREFIX + 'teh_bang_long', kind: 'rival_news', viral: false });
    expect(s.riuh.posts[0]).toEqual(out[0]);
    expect(s.riuh.unread).toBe(out.length);
  });

  it('sindiran rival kadang-kadang sahaja (ikut rivalPostChance), sama untuk seed + hari sama', () => {
    let taunts = 0;
    for (let d = 1; d <= 200; d++) {
      const a = setup();
      const b = setup();
      const ra = addRivalPosts(a, d, rivals, null, data, textCounts);
      expect(ra).toEqual(addRivalPosts(b, d, rivals, null, data, textCounts));
      taunts += ra.filter((p) => p.kind === 'rival_taunt').length;
    }
    expect(taunts / 200).toBeGreaterThan(data.rivalPostChance * 0.6);
    expect(taunts / 200).toBeLessThan(data.rivalPostChance * 1.4);
  });
});

describe('Format like', () => {
  it('950, 2.4k, 15k', () => {
    expect(fmtLikes(950)).toBe('950');
    expect(fmtLikes(2400)).toBe('2.4k');
    expect(fmtLikes(15000)).toBe('15k');
  });
});

describe('Feed & save', () => {
  it('feed simpan feedDays hari sahaja, terbaru di depan', () => {
    const s = setup();
    for (let d = 1; d <= 12; d++) riuhDayEnd(s, dayOf(many(20, () => visit('makcik', 'jack', 'bought', 'Steady'))), d, data, handleCounts, textCounts, econ);
    expect(Math.min(...s.riuh.posts.map((p) => p.day))).toBeGreaterThan(12 - data.feedDays);
    expect(s.riuh.posts[0].day).toBe(12);
  });

  it('save simpan Riuh; save P3 lama dapat feed kosong', () => {
    const s = setup();
    riuhDayEnd(s, dayOf(many(20, () => visit('makcik', 'jack', 'bought', 'JACKPOT'))), 5, data, handleCounts, textCounts, econ);
    expect(deserialize(serialize(s), econ)!.riuh).toEqual(s.riuh);
    const raw = JSON.parse(serialize(s));
    delete raw.state.riuh;
    expect(deserialize(JSON.stringify(raw), econ)!.riuh).toEqual(newRiuhState());
  });
});
