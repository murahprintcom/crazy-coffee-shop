# Cara Mula Prototype 1 di Claude Code

## 1. Sediakan komputer (sekali sahaja)
1. Pasang **Node.js** (versi LTS) dari nodejs.org
2. Pasang **Claude Code** dan login dengan akaun Claude kau
3. Buat akaun **GitHub**, kemudian buat repo kosong bernama `crazy-coffee-shop`
4. Buat folder `crazy-coffee-shop` dalam komputer dan buka Claude Code dalam folder tu

## 2. Salin fail dari project ni ke folder repo
| Fail dalam project | Letak dalam repo |
|---|---|
| `claude/prototype/CLAUDE.md` | `CLAUDE.md` (root) |
| `claude/prototype/SPEC-Prototype1.md` | `docs/SPEC-Prototype1.md` |
| `claude/GDD - Crazy Coffee Shop.md` | `docs/GDD.md` |
| `claude/Ekonomi & Ketagihan - CCS.md` | `docs/Ekonomi-Ketagihan.md` |
| `claude/prototype/ART-DIRECTION.md` | `docs/ART-DIRECTION.md` |
| `claude/data/ccs_ingredients.json` | `public/data/ccs_ingredients.json` |
| `claude/data/ccs_economy.json` | `public/data/ccs_economy.json` |
| `claude/data/ccs_customers.json` | `public/data/ccs_customers.json` |
| `claude/data/ccs_text_bm.json` | `public/data/ccs_text_bm.json` |
| `claude/data/ccs_test_cases.json` | `tests/ccs_test_cases.json` |
| `claude/data/ccs_recipe_scorer.py` | `reference/ccs_recipe_scorer.py` |

## 3. Arahan pertama untuk Claude Code (copy-paste)
```
Baca CLAUDE.md dan docs/SPEC-Prototype1.md. Kita mula dengan milestone M0 dan M1 sahaja:
setup Vite + Phaser 3 + TypeScript + Vitest ikut struktur folder dalam CLAUDE.md,
kemudian port formula resepi dari reference/ccs_recipe_scorer.py ke src/core/recipe.ts.
Semua 39 test dalam tests/ccs_test_cases.json mesti lulus. Terangkan kepada aku
dalam BM santai apa yang kau buat, dan tunjuk cara aku boleh semak sendiri.
```

## 4. Lepas tu, satu milestone setiap sesi
- "Teruskan M2 (Lab dengan placeholder) ikut SPEC."
- "Teruskan M3 (Buku Resepi + save)."
- ... sampai M6.

Selepas setiap milestone: main 5 minit di phone (`npm run dev -- --host`), kemudian minta Claude Code commit ke GitHub.
