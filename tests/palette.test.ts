import { describe, expect, it } from 'vitest';
import { HUES, PALETTE, tone } from '../src/ui/palette';

describe('Palette Pasar Malam', () => {
  const core = new Set<string>([PALETTE.outline, PALETTE.white, ...HUES.flatMap((h) => [-1, 0, 1].map((t) => PALETTE[tone(h, t as -1 | 0 | 1)]))]);

  it('14 hue x 3 tona + outline + putih', () => {
    expect(core.size).toBeLessThanOrEqual(44);
    expect(core.size).toBeGreaterThanOrEqual(42); // creamLight = putih
  });

  it('semua nama samaran lama guna warna dari palette teras sahaja', () => {
    for (const [name, value] of Object.entries(PALETTE)) expect(core.has(value), name).toBe(true);
  });
});
