// M11: bot simulasi 14 hari (SPEC Prototype 2 §11).
// Laporan penuh: BOT_REPORT=1 npx vitest run tests/bot.test.ts
import { describe, expect, it } from 'vitest';
import { econ, runBot } from './bot';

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
