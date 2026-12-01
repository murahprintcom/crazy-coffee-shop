# Crazy Coffee Shop (CCS)

Game browser 16-bit pixel art: urus kedai kopi di Malaysia dan cipta resepi drink paling gila (kopi petai, budu, rendang...). Matlamat akhir: jadi chain kopi No. 1 Malaysia. Akan diterbitkan di **gilagames.com/ccs/**.

Pemilik projek (Hemsem) **bukan programmer**. Terangkan apa yang kau buat dalam bahasa mudah (BM santai), tunjuk cara test, dan jangan anggap dia tahu istilah teknikal.

## Dokumen utama (baca dulu sebelum mula kerja besar)
- `docs/SPEC-Prototype5.md` — Prototype 5 ("Cari Bahan": mini-game Memancing Jeti + Kutip Bahan Kampung, gred bahan C/B/A/S, M25–M30, keputusan Hemsem dalam §12, andaian Claude dalam §2). **Siap 1 Dis 2026** (tinggal playtest di phone sebenar). Prototype seterusnya belum dirancang.
- `docs/SPEC-Prototype4.md` — Prototype 4 ("App Riuh", M19–M24, keputusan Hemsem dalam §12). **Siap 28 Nov 2026** (tinggal playtest di phone sebenar).
- `docs/SPEC-Prototype3.md` — Prototype 3 ("Rival & Liga Taman", M13–M18, keputusan Hemsem dalam §12). **Siap 28 Nov 2026** (tinggal playtest di phone sebenar).
- `docs/SPEC-Prototype2.md` — Prototype 2 ("Pasar & Stok", M7–M12, keputusan Hemsem dalam §12). **Siap 28 Nov 2026** (tinggal playtest di phone sebenar).
- `docs/SPEC-Prototype1.md` — Prototype 1 (M0–M6, **siap**). Rujukan untuk sistem sedia ada.
- `docs/GDD.md` — visi penuh game (untuk konteks, bukan untuk dibuat semua sekarang)
- `docs/Ekonomi-Ketagihan.md` — formula ekonomi & sistem engagement
- `docs/ART-DIRECTION.md` — palette, saiz sprite, gaya

## Tech stack
- **Phaser 3 + TypeScript + Vite**
- **Vitest** untuk unit test
- Tiada backend. Save guna **localStorage**.
- Output: static build, mesti jalan dari subfolder (`base: './'` dalam Vite config).

## Struktur folder
```
src/
  core/        # logik tulen, TIADA Phaser (recipe.ts, economy.ts, radar.ts, daySim.ts, save.ts)
  scenes/      # scene Phaser (Title, Lab, RecipeBook, Menu, Shop, DaySummary)
  ui/          # komponen UI boleh guna semula (Button, Panel, Bar, SlotPicker)
  data/        # loader + type untuk fail JSON
public/
  data/        # ccs_ingredients.json, ccs_economy.json, ccs_customers.json, ccs_text_bm.json
  assets/      # sprite PNG yang dijana
scripts/
  gen-sprites.ts
tests/
  ccs_test_cases.json
  recipe.test.ts
reference/
  ccs_recipe_scorer.py   # formula asal dalam Python (rujukan sahaja)
docs/
```

## Peraturan kerja
1. **Semua nombor & teks dari JSON.** Jangan hardcode harga, threshold, pengganda atau ayat dalam code. Kalau perlu nombor baru, tambah dalam JSON yang berkenaan.
2. **Logik dalam `src/core/` mesti tulen** (tiada Phaser, tiada DOM) supaya boleh di-test.
3. **Formula resepi: sumber kebenaran ialah `src/core/recipe.ts`** (sejak 28 Nov 2026, v0.6: 1 base + 1–3 flavour + 0–1 topping; komputer ni takde Python). `reference/ccs_recipe_scorer.py` cuma dokumentasi. Kalau ubah formula/nombor, jalankan `npm run recipes` (jana semula resepi rahsia SS/S + `tests/ccs_test_cases.json`) dan `npm test`. Guna `roundHalfEven()`, bukan `Math.round()`. Legendary (SSS) ditulis tangan dalam JSON.
4. **Jalankan `npm test` sebelum kata "siap".** Kalau ada test gagal, betulkan dulu.
5. **Mobile-first:** **portrait** (keputusan Hemsem, 27 Nov 2026), resolusi asas 270×480, di komputer keluar sebagai jalur tegak di tengah, butang minimum 32×32 px pada skala ×1, semua input tap/klik (tiada keyboard wajib).
6. **Pixel-perfect:** `pixelArt: true`, tiada smoothing, guna palette dalam `ART-DIRECTION.md` sahaja.
7. **Kerja ikut milestone** dalam SPEC (M0 → M6). Habiskan satu, test, commit, baru ke seterusnya.
8. **Commit kecil dan kerap** dengan mesej jelas dalam BM atau English.
9. **Jangan guna nama, logo atau warna jenama sebenar** (kedai kopi, platform sosial, minuman). Semua rival & bahan generic/original.
10. Kalau ada keputusan reka bentuk yang tak jelas dalam SPEC, **tanya Hemsem** — jangan teka diam-diam.

## Arahan biasa
- `npm install` — pasang dependency
- `npm run dev` — jalan game di komputer (buka link yang keluar). Untuk test di phone dalam WiFi sama: `npm run dev -- --host`
- `npm test` — jalan semua test
- `BOT_REPORT=1 npx vitest run tests/bot.test.ts --silent=false` — laporan bot ekonomi 14/28 hari termasuk Cari Bahan (jalankan selepas ubah nombor ekonomi)
- `npm run build` — hasilkan folder `dist/` untuk upload ke gilagames.com/ccs/
- `npm run recipes` — jana semula 80 resepi rahsia SS/S & kes ujian golden dari formula game
- `npm run sprites` — jana semula semua sprite (+ `docs/sprite-preview.png` & ikon app)
- `npm run preview:ccs` — uji hasil build macam di gilagames.com/ccs/ (buka http://localhost:4199/ccs/)
- Cara upload: lihat `docs/DEPLOY.md`
