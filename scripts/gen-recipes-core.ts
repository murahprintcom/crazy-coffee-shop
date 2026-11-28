// Jana senarai resepi rahsia SS & S + kes ujian "golden" dari enjin formula game.
// Dijalankan oleh scripts/gen-recipes.mjs (npm run recipes). Legendary (SSS) ditulis tangan dalam JSON.

import { RecipeScorer, familyKey, normFlavours, recipeId, recipeIngredients } from '../src/core/recipe';
import type { Bentuk, IngredientsData, RecipeKey } from '../src/data/types';

/** Kuota struktur resepi untuk setiap gred (keputusan Hemsem, 28 Nov 2026). */
const QUOTA: Record<'SS' | 'S', Record<Shape, number>> = {
  SS: { f1: 13, f2: 8, f3: 4, none: 5 },
  S: { f1: 23, f2: 12, f3: 8, none: 7 },
};
type Shape = 'f1' | 'f2' | 'f3' | 'none';
/** Had bilangan resepi rahsia yang guna satu flavour yang sama. */
const MAX_PER_FLAVOUR = 13;

const shapeOf = (r: Pick<RecipeKey, 'flavours' | 'topping'>): Shape =>
  r.topping === null ? 'none' : (`f${r.flavours.length}` as Shape);

function combos<T>(arr: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  const out: T[][] = [];
  arr.forEach((x, i) => {
    for (const rest of combos(arr.slice(i + 1), k - 1)) out.push([x, ...rest]);
  });
  return out;
}

export function generate(data: IngredientsData) {
  // Skor dikira tanpa senarai Signature lama (supaya gred formula sebenar)
  const plain: IngredientsData = { ...data, signatureSS: [], signatureS: [] };
  const scorer = new RecipeScorer(plain);
  const ids = (slot: string) => data.ingredients.filter((i) => i.slot === slot).map((i) => i.id);
  const bases = ids('base');
  const flavourSets = [1, 2, 3].flatMap((k) => combos(ids('flavour'), k));
  const toppings: (string | null)[] = [...ids('topping'), null];
  const bentuks = data.bentuk as Bentuk[];

  const legFams = new Set(data.legendary.map((l) => familyKey(l)));
  type Cand = { r: RecipeKey; skor: number; n: number };
  const cands: Cand[] = [];
  let n = 0;
  for (const base of bases)
    for (const flavours of flavourSets)
      for (const topping of toppings) {
        // Tanpa topping: hanya 1–2 flavour (3 flavour tanpa topping terlalu berselerak untuk rahsia)
        if (topping === null && flavours.length > 2) continue;
        const fam = { base, flavours, topping };
        if (legFams.has(familyKey(fam))) continue;
        let best: Cand | null = null;
        for (const bentuk of bentuks) {
          const r: RecipeKey = { base, flavours: normFlavours(flavours), topping, bentuk };
          const res = scorer.score(r);
          const c = { r, skor: res.skor, n: n++ };
          if (!best || c.skor > best.skor) best = c;
        }
        cands.push(best!);
      }
  cands.sort((a, b) => b.skor - a.skor || a.n - b.n);

  // Greedy: ambil yang skor tertinggi, setiap 2 resepi rahsia kongsi paling banyak 1 bahan
  const taken: string[][] = data.legendary.map((l) => recipeIngredients(l));
  const flavourUse = new Map<string, number>();
  const out = { SS: [] as RecipeKey[], S: [] as RecipeKey[] };
  const used = { SS: { f1: 0, f2: 0, f3: 0, none: 0 }, S: { f1: 0, f2: 0, f3: 0, none: 0 } };
  const total = (tier: 'SS' | 'S') => Object.values(QUOTA[tier]).reduce((a, b) => a + b, 0);
  // Pusingan 1 ikut kuota bentuk; pusingan 2 isi baki dengan apa-apa bentuk
  // (peraturan "kongsi ≤1 bahan" kadang-kadang tak benarkan cukup resepi 3 flavour)
  for (const [tier, strict] of [['SS', true], ['SS', false], ['S', true], ['S', false]] as const) {
    if (out[tier].length >= total(tier)) continue;
    for (const c of cands) {
      const shape = shapeOf(c.r);
      if (strict && used[tier][shape] >= QUOTA[tier][shape]) continue;
      if (out[tier].length >= total(tier)) break;
      const set = recipeIngredients(c.r);
      if (out.SS.includes(c.r) || out.S.includes(c.r)) continue;
      if (!taken.every((t) => t.filter((x) => set.includes(x)).length <= 1)) continue;
      if (c.r.flavours.some((f) => (flavourUse.get(f) ?? 0) >= MAX_PER_FLAVOUR)) continue;
      taken.push(set);
      for (const f of c.r.flavours) flavourUse.set(f, (flavourUse.get(f) ?? 0) + 1);
      used[tier][shape]++;
      out[tier].push(c.r);
      if (out[tier].length >= total(tier)) break;
    }
  }
  return { signatureSS: out.SS, signatureS: out.S, used };
}

/** Kes ujian golden: pelbagai bentuk resepi & gred, dari enjin game. */
export function goldenCases(data: IngredientsData) {
  const scorer = new RecipeScorer(data);
  const ids = (slot: string) => data.ingredients.filter((i) => i.slot === slot).map((i) => i.id);
  const cases: { why: string; input: RecipeKey; expect: Record<string, unknown> }[] = [];
  const add = (why: string, input: RecipeKey) => {
    const r = scorer.score(input);
    cases.push({
      why,
      input,
      expect: { sedap: r.sedap, crazy: r.crazy, gred: r.gred, kuadran: r.kuadran, legendary: r.legendary !== null, signature: r.signature !== null, kos: r.kos },
    });
  };
  const other = (b: Bentuk) => data.bentuk.find((x) => x !== b) as Bentuk;
  for (const l of data.legendary) add('Legendary, bentuk betul', { base: l.base, flavours: l.flavours, topping: l.topping, bentuk: l.bentuk });
  for (const l of data.legendary.slice(0, 3)) add('Legendary, bentuk salah (25% bonus)', { base: l.base, flavours: l.flavours, topping: l.topping, bentuk: other(l.bentuk) });
  for (const s of data.signatureSS.slice(0, 4)) add('Signature SS (SEDAP floor)', s);
  for (const s of data.signatureS.slice(0, 4)) add('Signature S (SEDAP floor)', s);
  for (const s of data.signatureS.slice(4, 6)) add('Resepi Signature, bentuk salah (maks A)', { ...s, bentuk: other(s.bentuk) });

  // Contoh formula biasa setiap gred & setiap bentuk resepi
  const top = new Set([...data.legendary, ...data.signatureSS, ...data.signatureS].map((r) => familyKey(r)));
  const wanted = new Map<string, number>();
  const shapes: [string, (b: string, f: string[], t: string[]) => Omit<RecipeKey, 'bentuk'>][] = [
    ['1 flavour', (b, f, t) => ({ base: b, flavours: [f[0]], topping: t[0] })],
    ['2 flavour', (b, f, t) => ({ base: b, flavours: normFlavours([f[0], f[1]]), topping: t[0] })],
    ['3 flavour', (b, f, t) => ({ base: b, flavours: normFlavours([f[0], f[1], f[2]]), topping: t[0] })],
    ['tanpa topping', (b, f) => ({ base: b, flavours: [f[0]], topping: null })],
  ];
  const B = ids('base');
  const F = ids('flavour');
  const T = ids('topping');
  outer: for (let i = 0; i < 4000; i++) {
    // Pilihan tetap (deterministik) merentas bahan
    const b = B[(i * 7) % B.length];
    const f = [F[(i * 3) % F.length], F[(i * 5 + 1) % F.length], F[(i * 11 + 2) % F.length]];
    if (new Set(f).size < 3) continue;
    const t = [T[(i * 13) % T.length]];
    for (const [label, mk] of shapes) {
      const bentuk = data.bentuk[i % data.bentuk.length] as Bentuk;
      const r = { ...mk(b, f, t), bentuk };
      if (top.has(familyKey(r))) continue;
      const g = scorer.score(r).gred;
      const key = `${g}|${label}`;
      if ((wanted.get(key) ?? 0) >= 1) continue;
      wanted.set(key, 1);
      add(`Formula biasa gred ${g} (${label})`, r);
      if (wanted.size >= 20) break outer;
    }
  }
  add('Soda panas (penalti)', { base: 'soda', flavours: ['mangga'], topping: 'crystal_boba', bentuk: 'hot' });
  add('Synergy kecil Pandan Kelapa Klasik', { base: 'air_kelapa', flavours: ['pandan'], topping: 'crystal_boba', bentuk: 'iced' });
  add('Synergy kekal bila tambah flavour', { base: 'air_kelapa', flavours: normFlavours(['pandan', 'gula_melaka']), topping: 'crystal_boba', bentuk: 'iced' });
  add('Santan + Durian + Ais Krim (Foam)', { base: 'santan', flavours: ['durian'], topping: 'ais_krim', bentuk: 'sparkling' });
  add('Santan + Durian + Ais Krim (Blended)', { base: 'santan', flavours: ['durian'], topping: 'ais_krim', bentuk: 'blended' });
  return cases.map((c) => ({ ...c, id: recipeId(c.input) }));
}
