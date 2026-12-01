// M11: bot simulasi 14 hari (SPEC Prototype 2 §11).
// Laporan penuh: BOT_REPORT=1 npx vitest run tests/bot.test.ts
import { describe, expect, it } from 'vitest';
import { SKILL, econ, runBot } from './bot';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const report = process.env.BOT_REPORT === '1';

describe('Bot simulasi 14 hari', () => {
  it('pemain bijak (isi semula 10 cawan setiap hari) untung & tak bankrap', () => {
    const finals: number[] = [];
    for (const seed of SEEDS) {
      const log = runBot({ kind: 'bijak', cups: 10 }, seed, 14);
      for (const d of log) expect(d.money).toBeGreaterThanOrEqual(0);
      finals.push(log[log.length - 1].money);
      if (report && seed === 1) console.table(log);
    }
    const avg = finals.reduce((a, b) => a + b, 0) / finals.length;
    if (report) console.log('bijak: purata duit hari 14 =', avg.toFixed(2), 'min', Math.min(...finals).toFixed(2), 'max', Math.max(...finals).toFixed(2));
    // Untung: kebanyakan seed berakhir lebih kaya dari duit mula
    expect(finals.filter((m) => m > econ.startMoney).length).toBeGreaterThanOrEqual(SEEDS.length * 0.9);
    expect(avg).toBeGreaterThan(econ.startMoney);
  });

  it('pemain kedekut (tak beli apa-apa) tak crash; stok habis, jualan jadi 0', () => {
    for (const seed of SEEDS.slice(0, 5)) {
      const log = runBot({ kind: 'kedekut' }, seed, 14);
      expect(log).toHaveLength(14);
      expect(log[log.length - 1].sold).toBe(0);
      if (report && seed === 1) console.table(log);
    }
  });

  it('isi semula lebih banyak (15) kurang jualan terlepas berbanding sikit (5)', () => {
    let missed5 = 0;
    let missed15 = 0;
    for (const seed of SEEDS.slice(0, 10)) {
      missed5 += runBot({ kind: 'bijak', cups: 5 }, seed, 14).reduce((a, d) => a + d.missed, 0);
      missed15 += runBot({ kind: 'bijak', cups: 15 }, seed, 14).reduce((a, d) => a + d.missed, 0);
    }
    expect(missed15).toBeLessThan(missed5);
  });
});

describe('Bot 28 hari: liga & upgrade (SPEC Prototype 3 §10)', () => {
  it('bijak + upgrade: beli >= 2 upgrade, tak bankrap, ramai naik Liga Daerah dalam 14 hari', () => {
    let promoted = 0;
    for (const seed of SEEDS) {
      const log = runBot({ kind: 'bijak', cups: 10 }, seed, 28, 3, { upgrades: true });
      for (const d of log) expect(d.money).toBeGreaterThanOrEqual(0);
      expect(log.reduce((a, d) => a + d.bought.length, 0)).toBeGreaterThanOrEqual(2);
      const p = log.find((d) => d.promoted);
      if (p && p.day <= 14) promoted++;
      if (report && seed === 1) console.log(log.map((d) => `${d.day}:${d.league[0]}${d.rank}${d.bought.length ? '+' + d.bought.join(',') : ''}`).join(' '));
    }
    if (report) console.log('naik liga dalam 14 hari:', promoted, '/', SEEDS.length);
    // Bot tak cipta resepi baru (lebih lemah dari pemain sebenar), jadi sasaran sederhana
    expect(promoted).toBeGreaterThanOrEqual(SEEDS.length * 0.3);
  });

  it('pemain biasa (isi 5 cawan, tiada upgrade) jarang No. 1 minggu pertama', () => {
    let first = 0;
    for (const seed of SEEDS) if (runBot({ kind: 'bijak', cups: 5 }, seed, 7)[6].weekRank === 1) first++;
    expect(first).toBeLessThanOrEqual(SEEDS.length * 0.25);
  });

  it('kedekut 28 hari (termasuk hujung minggu) tak crash', () => {
    const log = runBot({ kind: 'kedekut' }, 3, 28, 3, { upgrades: true });
    expect(log).toHaveLength(28);
    expect(log.filter((d) => d.weekRank !== null)).toHaveLength(4);
  });
});

describe('Bot 28 hari: App Riuh (SPEC Prototype 4 §10)', () => {
  it('viral ~1-2 kali seminggu, hype tak melekat di maksimum, influencer tak bankrapkan, naik liga masih munasabah', () => {
    let viral = 0;
    let days = 0;
    let hype = 0;
    let promoted = 0;
    for (const seed of SEEDS) {
      const log = runBot({ kind: 'bijak', cups: 10 }, seed, 28, 3, { upgrades: true, influencerEvery: 5 });
      for (const d of log) expect(d.money).toBeGreaterThanOrEqual(0);
      viral += log.filter((d) => d.viral).length;
      days += log.length;
      hype += log[27].hype;
      const p = log.find((d) => d.promoted);
      if (p && p.day <= 14) promoted++;
    }
    const perWeek = (viral / days) * 7;
    if (report) console.log('viral/minggu', perWeek.toFixed(2), 'hype hari28', (hype / SEEDS.length).toFixed(1), 'naik<=14', promoted);
    expect(perWeek).toBeGreaterThan(0.5);
    expect(perWeek).toBeLessThan(2.5);
    expect(hype / SEEDS.length).toBeLessThan(80);
    expect(promoted).toBeLessThanOrEqual(SEEDS.length * 0.8);
  });
});

describe('Bot 28 hari: Cari Bahan (SPEC Prototype 5 §10)', () => {
  const seeds = Array.from({ length: 40 }, (_, i) => i + 1);
  /** Purata untung bersih 28 hari (jumlah net harian, tak kira beli upgrade); gagal kalau mana-mana hari bankrap. */
  const avgProfit = (forage?: (typeof SKILL)[keyof typeof SKILL]) => {
    let total = 0;
    let bonus = 0;
    for (const seed of seeds) {
      const log = runBot({ kind: 'bijak', cups: 10 }, seed, 28, 3, { upgrades: true, forageMenu: true, forage });
      for (const d of log) expect(d.money).toBeGreaterThanOrEqual(0);
      total += log.reduce((a, d) => a + d.net, 0);
      bonus += log.reduce((a, d) => a + d.gradeBonus, 0);
    }
    return { profit: total / seeds.length, bonus: bonus / seeds.length };
  };

  it('pemain sederhana untung lebih tapi tak melampau (<= +25%); lemah tak rugi teruk; tiada bankrap', () => {
    const none = avgProfit();
    const lemah = avgProfit(SKILL.lemah);
    const mid = avgProfit(SKILL.sederhana);
    const pro = avgProfit(SKILL.pro);
    if (report) console.log('untung 28 hari: tak main', none.profit.toFixed(0), '| lemah', lemah.profit.toFixed(0), '| sederhana', mid.profit.toFixed(0), '| pro', pro.profit.toFixed(0), '| bonus gred sederhana', mid.bonus.toFixed(1), 'pro', pro.bonus.toFixed(1));
    expect(mid.profit).toBeGreaterThan(none.profit);
    expect(mid.profit).toBeLessThanOrEqual(none.profit * 1.25);
    expect(pro.profit).toBeLessThanOrEqual(none.profit * 1.25);
    expect(lemah.profit).toBeGreaterThan(none.profit * 0.85);
    // Main elok = gred tinggi = bonus jualan lebih
    expect(pro.bonus).toBeGreaterThan(mid.bonus);
    expect(mid.bonus).toBeGreaterThan(lemah.bonus);
  });
});
