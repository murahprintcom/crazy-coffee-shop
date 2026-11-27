# Crazy Coffee Shop — Spec Prototype 1 ("Lab & Satu Hari")

_v0.2 · 27 Nov 2026 · Rujukan: GDD v0.3, Ekonomi & Ketagihan v0.1_

## 0. Matlamat prototype
Buktikan SATU benda: **adakah eksperimen resepi di Lab cukup seronok sampai orang nak cuba lagi dan lagi?**
Kalau ya, kita teruskan ke cari bahan, rival dan liga. Kalau tak, kita baiki Lab dulu.

**Ujian kejayaan:** bagi 3 orang main 15 minit tanpa diajar. Berjaya kalau sekurang-kurangnya 2 orang tak nak berhenti bila masa tamat, dan ada yang jumpa sekurang-kurangnya 1 resepi S ke atas.

## 1. Dalam skop / Luar skop
**Dalam skop**
- Lab Rasa: pilih 4 slot, test, keluar SEDAP/CRAZY/kuadran/gred, reaksi barista, Radar Rasa
- Buku Resepi: 90 slot, peratus siap, petunjuk untuk 10 Legendary
- Menu: pilih sehingga 6 drink yang dah ditest
- Kedai: satu hari jualan auto (60 saat), 4 jenis customer
- Ringkasan hari + teaser esok
- Duit, Hype, Reputasi, Mata Ilmu
- Save/load (localStorage)
- Mobile + desktop browser, **portrait** (270×480)

**Luar skop (prototype seterusnya)**
Cari bahan & mini-game, stok/luput bahan, rival & ranking, liga, app Riuh, Cabaran Harian, staf, upgrade, event, muzik, cutscene, kad share.

## 2. Keputusan default (boleh tukar kemudian)
1. **Hari jualan berjalan AUTO.** Pemain tengok customer datang dan beli. Ada butang laju 1×/2×/4×. (Sebab: fokus prototype ialah Lab, bukan kemahiran tap.)
2. **Harga AUTO ikut gred.** Harga = kos bahan × markup gred, dibundar ke atas ke RM x.90. Pemain tak set harga lagi.
3. **Bahan UNLIMITED.** Tak perlu beli stok. Tapi:
   - Setiap test di Lab kos **kos bahan × 3** dan hanya **5 test sehari** (reset bila hari baru). _(Ditukar 27 Nov 2026 oleh Hemsem; asalnya 10% kos bahan, tanpa had.)_
   - Setiap cawan terjual tolak kos bahan dari hasil jualan.
   - Duit mula: RM200.

## 3. Fail data (sumber kebenaran — JANGAN hardcode nombor)
- `data/ccs_ingredients.json` — 36 bahan, 10 Legendary, 80 Signature (SS & S), synergy, threshold gred
- `data/ccs_economy.json` — semua nombor ekonomi
- `data/ccs_customers.json` — 4 jenis customer + formula selera
- `data/ccs_text_bm.json` — semua teks UI, reaksi, komen, petunjuk
- `data/ccs_test_cases.json` — 39 golden test case untuk formula
- `reference/ccs_recipe_scorer.py` — formula asal (rujukan, bukan untuk dijalankan dalam game)

## 4. Formula resepi (port dari Python ke TypeScript)
Ikut `ccs_recipe_scorer.py` dengan tepat, KECUALI:
- **Senarai Signature (SS & S) dibaca dari JSON** (`signatureSS`, `signatureS`), BUKAN dikira semula dengan algoritma greedy.
- **Pembundaran:** Python `round()` ialah *round half to even*. Tulis helper `roundHalfEven()` dalam TS. Jangan guna `Math.round()` untuk SEDAP/CRAZY.
- Semua 39 test case dalam `ccs_test_cases.json` MESTI lulus (`npm test`).

Ringkasan logik gred:
1. Kira SEDAP & CRAZY (float) guna formula.
2. Kalau resepi = Legendary & bentuk betul → SEDAP 99, gred **SSS**.
3. Kalau resepi = Legendary & bentuk salah → tambah 25% bonus sahaja, gred ikut formula.
4. Kalau resepi = Signature & bentuk betul → SEDAP minimum 92 (SS) / 85 (S), gred **SS/S**.
5. Lain-lain → gred ikut skor, maksimum **A**.
- Skor: SEDAP ≥ 40 → 0.8×SEDAP + 0.2×CRAZY; SEDAP < 40 → 0.6×SEDAP + 0.2×CRAZY. Threshold: A ≥64, B ≥57, C ≥49, D ≥40, F <40.
- Nota reka bentuk (v0.5): **gred ikut rasa.** Drink sedap tapi biasa pun boleh dapat A, dan 24 daripada 80 Signature ialah resepi "klasik" (CRAZY < 30). CRAZY pula bagi **hype & viral** dalam ekonomi, jadi drink gila tetap ada kelebihan sendiri.

## 5. Radar Rasa
Selepas setiap test:
1. Senarai sasaran = semua resepi Top 90 (10 Legendary + 80 Signature) yang **belum dijumpai**.
2. Untuk setiap sasaran, kira `padan` = bilangan slot (base, flavour, topping) yang sama dengan resepi yang ditest (0–3).
3. Ambil sasaran dengan `padan` tertinggi. Kalau seri, pilih ikut keutamaan gred (SSS > SS > S), kemudian ikut susunan dalam JSON (supaya konsisten).
4. Paparan:
   - 3 kotak: Base / Flavour / Topping → 🟩 kalau slot tu padan dengan sasaran, ⬜ kalau tidak.
   - Kalau `padan` = 3 tapi bentuk salah → mesej `radar.3_bentuk_salah` + ikon bentuk berkelip.
   - Kalau `padan` = 3 dan bentuk betul → DISCOVERY.
   - Mesej dari `ccs_text_bm.json → radar.<padan>`.
   - Tunjuk warna sasaran (emas = SSS, perak = SS, gangsa = S) TANPA beritahu nama resepi.
5. Kerana tiada 2 resepi Top 90 kongsi lebih 1 bahan, bila `padan` = 2 sasaran tu unik. Ini disengajakan.

_(Prototype tunjuk slot mana yang betul terus. Versi penuh nanti: asas tunjuk bilangan sahaja, upgrade "Lidah Emas" tunjuk slot.)_

## 6. Simulasi satu hari kedai
- Panjang hari: 60 saat (×1), ikut `ccs_economy.json`.
- **Pengunjung** = round(30 × 1.0 × (1 + Hype/100) × (1 + Reputasi/200)). Disebar rata sepanjang hari, jenis ikut `share` customer. Mat Motor datang 2–3 orang sekali.
- Untuk setiap pengunjung:
  1. Untuk setiap drink dalam menu, kira `tarikan = gradeDemand × selera × novelty`.
  2. Pilih drink secara rawak berwajaran ikut `tarikan`.
  3. Peluang beli = min(0.95, 0.25 × gradeDemand × selera × novelty × faktorBajet).
     - `faktorBajet`: harga ≤ budget → 1.0; ≤ budget×1.5 → 0.5; lebih → 0 (komen `tak_cukup_duit`).
  4. Beli → duit += harga − kos bahan; reputasi +0.5 kalau kuadran JACKPOT/Steady; bubble 😋/❤️/🤯 + komen ikut kuadran.
  5. Tak beli → bubble 😐/💸 + komen.
- **Hype** hujung hari += Σ(cawan × CRAZY/100 × gradeHype). Viral Roast: hype ×2 hari tu, reputasi −15 hari esok. Hype turun 8% setiap hari, maks 100.
- **Novelty**: setiap drink turun 5% setiap hari dalam menu (min 0.5). Reset kalau dibuang dan dimasukkan semula selepas ≥3 hari.
- Selera customer: guna formula dalam `ccs_customers.json` (profil rasa = tag base + flavour + 0.7×topping).

## 7. Mata Ilmu & pencapaian (prototype)
- +1 setiap test, +1 lagi kalau CRAZY > 60.
- 5 test gred F berturut-turut → pencapaian "Chef Racun ☠️" + 5 Mata Ilmu.
- Mata Ilmu guna untuk **buka petunjuk** Legendary dalam Buku Resepi: petunjuk 1 = 3 MI, petunjuk 2 = 6 MI, petunjuk 3 = 10 MI.
- Pencapaian lain dari `ccs_text_bm.json → achievements`.

## 8. Aliran skrin
```
[Title] → [Lab Rasa] ⇄ [Buku Resepi]
              ↓
          [Menu Kedai] → [Kedai: hari berjalan] → [Ringkasan Hari] → (hari seterusnya) → [Lab Rasa]
```
Lab Rasa ialah "rumah". Bar atas sentiasa tunjuk: Hari · Duit · Hype · Reputasi · Mata Ilmu.

## 9. Wireframe
> **Nota (27 Nov 2026):** game ditukar ke **portrait 270×480**. Wireframe di bawah asalnya untuk landscape — kandungan sama, tapi susunan jadi menegak (hasil di atas, pilih bahan di tengah, butang navigasi di bawah).
### 9.1 Lab Rasa
```
┌──────────────────────────────────────────────────────────────┐
│ Hari 3   RM 412   🔥Hype 24   ⭐Rep 12   📘MI 17      [⚙]      │
├───────────────────────────┬──────────────────────────────────┤
│  BASE    [ikon][ikon][ikon]▶│        (barista + meja)          │
│  FLAVOUR [ikon][ikon][ikon]▶│                                  │
│  TOPPING [ikon][ikon][ikon]▶│      ☕ cawan preview            │
│  BENTUK  [☕][🧊][🌀][🫧]     │                                  │
│                           │  SEDAP ░░░░░░░░░░ 3               │
│  Pilihan: Air Tebu +      │  CRAZY  ██████████ 96    GRED: F   │
│  Budu + Keropok (Ais)     │  RADAR: ⬜🟩🟩 (emas) "PANAS!"     │
│        [ TEST! RM0.32 ]   │  "Ni bukan air. Ni dosa." 🤢       │
├───────────────────────────┴──────────────────────────────────┤
│ [📘 Buku Resepi 12/90]   [➕ Masuk Menu]   [🏪 Buka Kedai ▶]   │
└──────────────────────────────────────────────────────────────┘
```
- Setiap slot: baris ikon boleh skrol mendatar (11/14/11 bahan). Tekan ikon untuk pilih. Butang minimum 32×32 px pada skala ×1 (cukup besar untuk jari).
- Tekan lama ikon → tooltip nama + tag rasa yang dah "diketahui".

### 9.2 Buku Resepi
```
┌──────────────────────────────────────────────────────────────┐
│ BUKU RESEPI            37/90 (41%)  ████████░░░░░░░░░░        │
│ [SSS 2/10] [SS 9/30] [S 26/50]                                │
├──────────────────────────────────────────────────────────────┤
│  [✨Kad] [❓] [❓] [✨Kad] [❓] [❓] [❓] [❓] [❓] [❓]  ← SSS    │
│  ...grid 10×9, skrol...                                       │
├──────────────────────────────────────────────────────────────┤
│ Slot ❓ dipilih: "Kelantan punya bangga."  [Buka petunjuk 6MI] │
│                                               [⬅ Balik Lab]   │
└──────────────────────────────────────────────────────────────┘
```
### 9.3 Menu Kedai
```
┌──────────────────────────────────────────────────────────────┐
│ MENU HARI 3 (maks 6)                                          │
│ 1. Rojak Kelapa          SSS  RM15.90  Novelty 100%  [Buang]  │
│ 2. Kurma Air Tebu...      A   RM10.90  Novelty 85%   [Buang]  │
│ 3. (kosong)                                                   │
│ ── Drink yang dah ditest (susun ikut gred) ──                 │
│ Petai Santan + Serunding (Ais)   SS  [+]                      │
│ ...                                                           │
│                       [⬅ Lab]            [🏪 BUKA KEDAI ▶]     │
└──────────────────────────────────────────────────────────────┘
```
### 9.4 Kedai (hari berjalan)
```
┌──────────────────────────────────────────────────────────────┐
│ Hari 3  ⏱ 0:42   RM +186   Terjual 19       [1×][2×][4×]      │
├──────────────────────────────────────────────────────────────┤
│  pintu → 🧍😋  🧍💸  🧍🤯 → kaunter [barista]                  │
│           "Gila ah nak lagi!"                                 │
│  papan menu: 6 drink + kiraan terjual                         │
└──────────────────────────────────────────────────────────────┘
```
### 9.5 Ringkasan Hari
```
┌──────────────────────────────────────────────────────────────┐
│ RINGKASAN HARI 3         "Hari yang power bos! 💰"            │
│ Pengunjung 42 · Terjual 27 · Untung RM 214                    │
│ Drink terlaris: Rojak Kelapa (14 cawan)                       │
│ Hype 24 → 31 🔥   Reputasi 12 → 18 ⭐   Mata Ilmu +0          │
│ Komen terbaik: "Pelik tapi SEDAP. Aku confused."              │
│ 📣 ESOK: Mat Motor konvoi lalu depan kedai!                   │
│                               [ Hari Seterusnya ▶ ]           │
└──────────────────────────────────────────────────────────────┘
```
Teaser esok mesti **betul-betul berlaku** (contoh: esok share Mat Motor ×2).

## 10. "Juice" wajib (rasa seronok)
- Test: barista kacau → minum → jeda 0.5s → reaksi. Screen shake kecil untuk F dan SSS.
- Bar SEDAP/CRAZY naik dengan easing, angka bergulung.
- DISCOVERY: kilat, confetti, kad terbang masuk Buku Resepi, bunyi khas.
- Duit: syiling melantun.
- SFX asas (dijana dengan Web Audio): klik, tuang, blender, minum, gred baik, gred teruk, DISCOVERY, cash register.

## 11. Save
- Auto-save ke localStorage selepas setiap test dan setiap hujung hari.
- Simpan: hari, duit, hype, reputasi, mata ilmu, resepi dah ditest (dengan gred), resepi Top 90 dah dijumpai, petunjuk dah dibuka, menu, novelty setiap drink, pencapaian.
- Butang "Reset game" dalam ⚙ (dengan pengesahan).

## 12. Syarat siap (acceptance)
- [x] `npm test` lulus semua 39 test case formula _(tests/recipe.test.ts)_
- [x] Boleh main 10 hari berturut-turut tanpa error _(tests/day.test.ts)_
- [x] Radar Rasa betul (uji: test 2 bahan Legendary → 2 🟩) _(tests/lab.test.ts + diuji di browser)_
- [x] Jumpa Legendary → DISCOVERY + masuk Buku Resepi + kekal selepas refresh _(diuji di browser)_
- [x] Drink SSS jual lebih banyak & untung lebih dari drink C dalam hari yang sama _(tests/day.test.ts, 50 hari simulasi)_
- [ ] Jalan lancar di phone Android (Chrome) dan iPhone (Safari), portrait, butang senang ditekan _(diuji saiz phone di browser; PERLU diuji di phone sebenar oleh Hemsem)_
- [x] Semua teks dari `ccs_text_bm.json`, semua nombor dari JSON _(audit M6)_
- [x] Build static (`npm run build`) boleh diletak di subfolder `gilagames.com/ccs/` _(diuji dengan `npm run preview:ccs`)_

## 13. Susunan kerja (milestone untuk Claude Code)
1. **M0 Setup:** Vite + Phaser 3 + TypeScript, Vitest, struktur folder, copy fail data.
2. **M1 Formula:** port scorer ke `src/core/recipe.ts` + `npm test` lulus 39 kes. (Tiada grafik lagi.)
3. **M2 Lab (placeholder):** skrin Lab dengan kotak warna sebagai ikon, test → SEDAP/CRAZY/gred/radar.
4. **M3 Buku Resepi + save.**
5. **M4 Menu + simulasi hari + ringkasan.**
6. **M5 Sprite & juice:** jana sprite ikut ART-DIRECTION.md, animasi, SFX.
7. **M6 Mobile polish & build** untuk gilagames.com.

Selepas setiap milestone: main sendiri 5 minit di phone, kemudian commit ke GitHub.
