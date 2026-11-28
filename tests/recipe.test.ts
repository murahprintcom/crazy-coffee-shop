import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RecipeScorer, familyKey, recipeIngredients, roundHalfEven } from '../src/core/recipe';
import type { IngredientsData, RecipeKey } from '../src/data/types';

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(resolve(__dirname, '..', rel), 'utf8')) as T;

const data = readJson<IngredientsData>('public/data/ccs_ingredients.json');
const golden = readJson<{
  cases: { why: string; input: RecipeKey; expect: Record<string, unknown> }[];
}>('tests/ccs_test_cases.json');

const scorer = new RecipeScorer(data);

describe('roundHalfEven (macam Python round)', () => {
  it.each([
    [0.5, 0],
    [1.5, 2],
    [2.5, 2],
    [3.5, 4],
    [2.4999, 2],
    [2.5001, 3],
    [-1.5, -2],
    [99, 99],
  ])('round(%d) = %d', (x, want) => {
    expect(roundHalfEven(x)).toBe(want);
  });
});

describe('Golden test cases (dari ccs_recipe_scorer.py)', () => {
  it('ada sekurang-kurangnya 40 kes, termasuk 2–3 flavour & tanpa topping', () => {
    expect(golden.cases.length).toBeGreaterThanOrEqual(40);
    expect(golden.cases.some((c) => c.input.flavours.length === 3)).toBe(true);
    expect(golden.cases.some((c) => c.input.topping === null)).toBe(true);
  });

  it.each(golden.cases.map((c, i) => [i + 1, c.why, c] as const))('#%d %s', (_n, _why, c) => {
    const r = scorer.score(c.input);
    const got = {
      sedap: r.sedap,
      crazy: r.crazy,
      gred: r.gred,
      kuadran: r.kuadran,
      legendary: r.legendary !== null,
      signature: r.signature !== null,
      kos: r.kos,
    };
    expect(got).toEqual(c.expect);
  });
});

describe('Integriti data', () => {
  it('36 bahan, 10 Legendary, 30 SS, 50 S', () => {
    expect(data.ingredients).toHaveLength(36);
    expect(data.legendary).toHaveLength(10);
    expect(data.signatureSS).toHaveLength(30);
    expect(data.signatureS).toHaveLength(50);
  });

  it('tiada 2 resepi Top 90 kongsi lebih dari 1 bahan', () => {
    const top = [...data.legendary, ...data.signatureSS, ...data.signatureS];
    for (let i = 0; i < top.length; i++) {
      for (let j = i + 1; j < top.length; j++) {
        const a = top[i];
        const b = top[j];
        const sa = recipeIngredients(a);
        const shared = recipeIngredients(b).filter((x) => sa.includes(x)).length;
        expect(shared, `${JSON.stringify(a)} vs ${JSON.stringify(b)}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('semua Top 90 dengan bentuk betul dapat gred sendiri', () => {
    for (const l of data.legendary) expect(scorer.score(l).gred).toBe('SSS');
    for (const s of data.signatureSS) expect(scorer.score(s).gred).toBe('SS');
    for (const s of data.signatureS) expect(scorer.score(s).gred).toBe('S');
  });

  it('resepi biasa (bukan Top 90) tak pernah lebih dari A', () => {
    const top = new Set(
      [...data.legendary, ...data.signatureSS, ...data.signatureS].map((r) => familyKey(r)),
    );
    const bySlot = (slot: string) => data.ingredients.filter((i) => i.slot === slot).map((i) => i.id);
    const F = bySlot('flavour');
    const flavourSets: string[][] = [];
    for (let a = 0; a < F.length; a++) {
      flavourSets.push([F[a]]);
      for (let b = a + 1; b < F.length; b++) {
        flavourSets.push([F[a], F[b]]);
        for (let c = b + 1; c < F.length; c++) flavourSets.push([F[a], F[b], F[c]]);
      }
    }
    let count = 0;
    for (const base of bySlot('base'))
      for (const flavours of flavourSets)
        for (const topping of [...bySlot('topping'), null])
          for (const bentuk of data.bentuk) {
            count++;
            if (top.has(familyKey({ base, flavours, topping })) ) continue;
            const r = scorer.score({ base, flavours, topping, bentuk });
            expect(['A', 'B', 'C', 'D', 'F']).toContain(r.gred);
            expect(r.sedap).toBeGreaterThanOrEqual(0);
            expect(r.sedap).toBeLessThanOrEqual(100);
          }
    // 11 base × (14 + 91 + 364 set flavour) × (11 topping + tiada) × 4 bentuk
    expect(count).toBe(11 * 469 * 12 * 4);
  }, 120000);
});
