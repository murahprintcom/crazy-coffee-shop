# Crazy Coffee Shop — Spec Prototype 3 ("Rival & Liga Taman")

_v0.2 (muktamad, SIAP 28 Nov 2026 — tinggal playtest phone) · 28 Nov 2026 · Rujukan: GDD v0.4 §8–§10, Ekonomi & Ketagihan v0.2 §B8, SPEC Prototype 2_

> Prototype 1 buktikan **Lab seronok**. Prototype 2 tambah **Pasar & Stok**. Prototype 3 tambah **matlamat jangka panjang**: lawan kedai lain dalam **ranking mingguan Liga Taman**, naik ke **Liga Daerah**, dan **guna duit** untuk upgrade kedai.

## 0. Matlamat prototype
Buktikan SATU benda: **adakah ranking mingguan vs rival + upgrade kedai buat pemain nak main "satu minggu lagi"?**

Bot P2 tunjuk duit terkumpul cepat (RM200 → ~RM1,300 dalam 14 hari) tanpa tempat guna. P3 bagi duit makna (upgrade) dan bagi setiap hari satu sebab (kejar rival).

**Ujian kejayaan:** bagi 3 orang main 30 minit (sekurang-kurangnya 1 minggu = 7 hari dalam game) tanpa diajar. Berjaya kalau:
- sekurang-kurangnya 2 orang tengok ranking & kata nak "kejar" rival di atas,
- sekurang-kurangnya 2 orang beli sekurang-kurangnya 1 upgrade dan faham kesannya,
- sekurang-kurangnya 1 orang naik ke Liga Daerah dalam 2 minggu (14 hari).

## 1. Dalam skop / Luar skop
**Dalam skop**
- **Minggu** = 7 hari (Isnin–Ahad, ikut hari dalam minggu P2). Hujung minggu (lepas Ahad) = **Ringkasan Minggu**.
- **Liga Taman**: pemain + 4 kedai rival kecil (nama & logo original). Ranking ikut **Mata Liga** minggu ni (§4).
- **Rival** ada "kekuatan" sendiri yang naik sikit setiap minggu, kadang **keluar drink baru** (teaser), dan jumlah mata harian yang dipapar.
- **Naik liga**: No. 1 di hujung minggu → **Liga Daerah** (pengunjung ×1.8 ikut `leagueMult`, rival lebih kuat, muncul rival archetype pertama).
- **Upgrade kedai** (guna duit): stor lebih besar, peti sejuk (bahan segar tahan lama), kerusi tambahan (pengunjung naik), papan tanda (hype tak cepat jatuh).
- **Skrin baru:** Ranking (dari Ringkasan / Lab), Upgrade ("Kedai Saya"), Ringkasan Minggu.
- Teaser rival dalam Ringkasan Hari ("KopiSudut keluar drink baru esok!").

**Luar skop (prototype seterusnya)**
App Riuh, copycat (rival tiru drink viral), staf/barista, deco, cawangan, Liga Bandar & ke atas, ending, mini-game cari bahan, gred bahan, pemain set harga jual, Cabaran Harian, muzik.

## 2. Keputusan (dijawab Hemsem, 28 Nov 2026 — lihat §12)
1. **Mata Liga** = cawan terjual hari ni × pengganda gred drink (F 0.5 … SSS 3) — supaya kedai yang jual drink bagus menang, bukan sekadar jual banyak.
2. **Naik liga** bila No. 1 di hujung minggu. Tiada turun liga dalam P3.
3. **Rival tak curi customer** dalam P3: pengunjung kita tak terjejas oleh rival (rival cuma lawan dalam ranking). Paling mudah difahami.
4. **Upgrade** ada 4 jenis × 3 tahap, harga naik setiap tahap; kesan kekal selamanya.
5. Liga Daerah ialah liga terakhir dalam P3. No. 1 di Daerah = mesej "Tahniah! Liga Bandar akan datang".

## 3. Fail data (sumber kebenaran — JANGAN hardcode nombor)
- **BARU** `public/data/ccs_league.json`:
  ```json
  {
    "weekLength": 7,
    "gradePoints": {"F":0.5,"D":0.7,"C":1,"B":1.3,"A":1.6,"S":2,"SS":2.5,"SSS":3},
    "leagues": {
      "taman":  {"next": "daerah", "strength": 1.0, "rivals": ["kopi_sudut","teh_bang_long","kafe_kucing_oren","warung_kak_yah"]},
      "daerah": {"next": null,     "strength": 2.0, "rivals": ["bobabomb","kopi_sudut","kafe_kucing_oren","lepak_corner"]}
    },
    "rivals": {
      "kopi_sudut":       {"name":"Kopi Sudut","basePoints":[14,22],"growthPerWeek":0.08,"newDrinkChance":0.15,"newDrinkBoost":1.25},
      "...": "..."
    }
  }
  ```
- **BARU** `public/data/ccs_upgrades.json`:
  ```json
  {
    "upgrades": {
      "stor":       {"levels":[{"price":250,"storageBonus":50},{"price":600,"storageBonus":120},{"price":1200,"storageBonus":200}]},
      "peti_sejuk": {"levels":[{"price":300,"shelfLifeBonus":1},{"price":700,"shelfLifeBonus":2},{"price":1500,"shelfLifeBonus":3}]},
      "kerusi":     {"levels":[{"price":200,"visitorMult":1.1},{"price":500,"visitorMult":1.2},{"price":1100,"visitorMult":1.35}]},
      "papan_tanda":{"levels":[{"price":150,"hypeDecayMult":0.85},{"price":400,"hypeDecayMult":0.7},{"price":900,"hypeDecayMult":0.55}]}
    }
  }
  ```
  _(Nombor awal; dilaras dengan bot dalam M17.)_
- `ccs_text_bm.json` — semua teks baru (nama rival, mesej ranking, upgrade, ringkasan minggu).

## 4. Sistem Liga & Ranking
### 4.1 Mata Liga
- Setiap cawan terjual: `+ gradePoints[gred drink]` (§2.1).
- Mata dikumpul Isnin–Ahad. Reset awal minggu baru.
- Papar sebagai bilangan bulat (bundar half-even).

### 4.2 Rival
- Setiap rival: mata harian = `rawak(basePoints) × (1 + growthPerWeek × minggu) × strength liga`, seed dari save (refresh = sama).
- `newDrinkChance` setiap hari: kalau berlaku, mata rival tu ×`newDrinkBoost` untuk 3 hari, dan teaser semalam dah umumkan ("Esok: Kafe Kucing Oren keluar drink baru!").
- Rival tak tahu menu kita & tak curi customer (P3).
- Nombor `basePoints` ditetapkan supaya pemain "biasa" (bot P2) jadi No. 2–3 minggu pertama, dan pemain "bijak" boleh No. 1 dalam minggu 1–2.

### 4.3 Ringkasan Minggu (lepas Ahad, sebelum Pasar Isnin)
```
🏆 MINGGU 1 · LIGA TAMAN
1. Kopi Sudut          412
2. ⭐ KEDAI KAU         398   (−14 dari No.1!)
3. Teh Bang Long       351
4. Kafe Kucing Oren    290
5. Warung Kak Yah      244
Untung minggu ni: RM 612.40 · Drink terlaris: Mangga Cheese Foam Viral
[ Minggu Seterusnya ▶ ]
```
- No. 1 → animasi naik liga + skrin "LIGA DAERAH DIBUKA!".
- Bukan No. 1 → mesej semangat + beza mata dengan rival di atas.

### 4.4 Ranking harian (skrin Ranking)
- Boleh dibuka dari Ringkasan Hari & Lab (butang 🏆).
- Senarai 5 kedai, mata minggu ni, anak panah naik/turun berbanding semalam, hari tinggal ("Tinggal 3 hari").

## 5. Upgrade kedai ("Kedai Saya")
| Upgrade | Kesan | Kenapa |
|---|---|---|
| Stor | +kapasiti stor | beli pukal masa harga murah |
| Peti Sejuk | +hari jangka hayat bahan segar (tenusu, buah, laut) | kurang rugi luput |
| Kerusi | ×pengunjung | lebih jualan & mata liga |
| Papan Tanda | hype jatuh lebih perlahan | drink viral tahan lama |
- Beli di skrin "Kedai Saya" (dari Lab / Pasar). Kesan serta-merta. Tak boleh jual balik.
- Upgrade kekal bila naik liga.

## 6. Perubahan pada skrin sedia ada
- **Ringkasan Hari:** tambah baris "🏆 Liga: No. 2 (−14 mata)" + teaser rival.
- **Lab / Pasar:** butang 🏆 Ranking & 🏪 Kedai Saya (bar atas).
- **Simulasi hari:** pengunjung × `visitorMult` upgrade kerusi; hype decay × `hypeDecayMult`.
- **Pasar/Stor:** kapasiti + `storageBonus`; jangka hayat + `shelfLifeBonus` (bahan segar sahaja).

## 7. Aliran skrin
```
Pasar (pagi) → Lab → Menu → Kedai → Ringkasan Hari → [Ahad?] Ringkasan Minggu → Pasar
                 ↘ 🏆 Ranking   ↘ 🏪 Kedai Saya (upgrade)
```

## 8. Art & juice (gaya C "Retro Hangat")
- Logo kecil 16×16 setiap rival (original, palette sahaja), papan ranking gaya papan kenyataan taman.
- Ringkasan Minggu: piala, confetti bila No. 1, bunyi.
- Ikon upgrade 16×16 (kotak stor, peti sejuk, kerusi, papan tanda).

## 9. Simpan (save)
Tambah ke `GameState` (dan `deserialize` isi default untuk save P2): `league`, `week`, `weekPoints`, `rivalPoints`, `rivalBoost`, `upgrades` (tahap setiap upgrade), `leagueSeed`.

## 10. Syarat siap (acceptance)
- [x] Semua test P1/P2 masih lulus + test baru liga, rival, upgrade
- [x] Mata liga & rival sama selepas refresh (seed)
- [x] Ringkasan Minggu keluar tepat lepas hari Ahad; mata reset awal minggu
- [x] No. 1 → naik Liga Daerah; pengunjung ikut `leagueMult`; rival liga baru
- [x] Setiap upgrade betul-betul ubah stor / luput / pengunjung / hype
- [x] **Bot 28 hari:** pemain bijak naik Daerah dalam 7–14 hari; beli sekurang-kurangnya 2 upgrade; tak bankrap. Pemain kedekut tak crash.
- [x] Save P2 lama boleh dimuat (mula Liga Taman, minggu 1)
- [x] Semua teks dari JSON; tiada nama/logo jenama sebenar
- [x] Pautan main dikemas kini

- [ ] Main 1–2 minggu di phone sebenar tanpa error _(Hemsem)_

## 11. Risiko
- Ranking terasa "tak adil" kalau rival terlalu rawak → had naik turun rival harian.
- Upgrade terlalu murah → duit tak bermakna lagi; terlalu mahal → tak dibeli. Laras dengan bot.

## 12. Keputusan Hemsem (dijawab 28 Nov 2026)
| # | Soalan | Jawapan |
|---|---|---|
| 0 | Fokus Prototype 3 | **Rival & Liga Taman** (+ upgrade sebagai tempat belanja duit) |
| 1 | Ranking dikira ikut apa? | **Cawan × gred** (Mata Liga ikut `gradePoints`) |
| 2 | Syarat naik liga | **No. 1 di hujung minggu** |
| 3 | Rival curi customer? | **Tak**, rival cuma lawan dalam ranking |
| 4 | Upgrade | **4 jenis × 3 tahap**: Stor, Peti Sejuk, Kerusi, Papan Tanda |

## 13. Susunan kerja (milestone)
Sambung nombor dari P2 (M7–M12):
1. **M13 Data & teras liga:** `ccs_league.json`, `src/core/league.ts` (mata, rival, minggu, naik liga) + test. _(Siap 28 Nov 2026. Liga permulaan = `econ.league`; mata dikira setiap hujung hari kedai; UI dalam M15/M16.)_
2. **M14 Upgrade:** `ccs_upgrades.json`, `src/core/upgrades.ts`, sambung ke stor/luput/pengunjung/hype + test. _(Siap 28 Nov 2026. Peti sejuk cuma untuk famili bahan segar (`freshFamilies`) dan bahan yang dibeli selepas upgrade; bahan dengan `shelfLifeOverride` (ikan bilis, keropok lekor) tak terkesan. Skrin beli dalam M15.)_
3. **M15 Skrin Ranking & Kedai Saya:** UI, butang dari Lab/Pasar/Ringkasan. _(Siap 28 Nov 2026. 🏆 di Lab & Pasar, 🏪 di Pasar & dari skrin Ranking; Ringkasan Hari tunjuk kedudukan liga & teaser drink baru rival.)_
4. **M16 Ringkasan Minggu & naik liga:** skrin, animasi, Liga Daerah. _(Siap 28 Nov 2026. Hari Ahad: Ringkasan Hari → butang "Keputusan Minggu" → papan ranking akhir, untung minggu & drink terlaris; No. 1 = confetti + banner liga baru.)_
5. **M17 Imbang:** bot 28 hari, laras nombor, logo rival & ikon upgrade. _(Siap 28 Nov 2026. Rival Taman dinaikkan (mata sehari ~17/15/12/10, pertumbuhan 4%/minggu) sebab asal terlalu senang. Bot 28 hari, 20 seed: pemain biasa (5 cawan) No. 2–3 minggu pertama & tak naik; pemain bijak + upgrade naik Daerah dalam 14 hari ~45% seed (bot tak cipta resepi baru, pemain sebenar patut lebih mudah); tiada bankrap; harga upgrade kekal.)_
6. **M18 Polish & terbit:** ujian phone, pautan main, kemas kini GDD/Ekonomi. _(Siap 28 Nov 2026: Claude main 14 hari dalam browser (2 Ringkasan Minggu, Ranking & Kedai Saya setiap hari, beli upgrade) tanpa ralat; build subfolder /ccs/ muat semua 22 fail; tinggal Hemsem uji di phone sebenar.)_

Selepas setiap milestone: commit; push bila Hemsem minta.
