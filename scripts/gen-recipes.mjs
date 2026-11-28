// npm run recipes — jana semula senarai resepi rahsia SS/S dalam public/data/ccs_ingredients.json
// dan kes ujian tests/ccs_test_cases.json, guna enjin formula game (src/core/recipe.ts).
// Legendary (SSS) tak dijana: ditulis tangan dalam JSON.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { generate, goldenCases } = await server.ssrLoadModule('/scripts/gen-recipes-core.ts');
  const path = 'public/data/ccs_ingredients.json';
  const data = JSON.parse(readFileSync(path, 'utf8'));
  const { signatureSS, signatureS, used } = generate(data);
  console.log('SS', signatureSS.length, JSON.stringify(used.SS), ' S', signatureS.length, JSON.stringify(used.S));
  if (signatureSS.length !== 30 || signatureS.length !== 50) throw new Error('Tak cukup resepi rahsia — longgarkan peraturan');
  data.signatureSS = signatureSS;
  data.signatureS = signatureS;

  // Tulis semula JSON: satu resepi / bahan sebaris (senang dibaca)
  const line = (x) => JSON.stringify(x);
  const list = (arr) => '[\n' + arr.map(line).join(',\n') + '\n]';
  const keys = Object.keys(data);
  const body = keys
    .map((k) => {
      const v = data[k];
      if (['ingredients', 'legendary', 'synergies', 'signatureSS', 'signatureS'].includes(k)) return `"${k}":${list(v)}`;
      if (k === 'scoring') return `"${k}":${JSON.stringify(v, null, 2)}`;
      return `"${k}":${line(v)}`;
    })
    .join(',\n');
  writeFileSync(path, '{\n' + body + '\n}\n');

  const cases = goldenCases(data);
  writeFileSync(
    'tests/ccs_test_cases.json',
    '{\n"version":"0.6",\n"note":"Golden test cases dijana dari enjin game (scripts/gen-recipes.mjs, formula v0.6: 1 base, 1-3 flavour, 0-1 topping). SEDAP & CRAZY integer (round half-to-even). Gred, kuadran, legendary, signature, kos mesti sama.",\n"cases":[\n' +
      cases.map(({ why, input, expect }) => JSON.stringify({ why, input, expect })).join(',\n') +
      '\n]\n}\n',
  );
  console.log('kes ujian:', cases.length);
} finally {
  await server.close();
}
