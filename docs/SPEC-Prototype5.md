# Crazy Coffee Shop — Spec Prototype 5 ("Cari Bahan")

_v0.1 (draf, keputusan utama dijawab Hemsem 1 Dis 2026) · Rujukan: GDD v0.4 §5, SPEC Prototype 2 (Pasar & Stok), SPEC Prototype 4_

> P1 Lab, P2 Pasar & Stok, P3 Rival & Liga, P4 App Riuh dah siap. Prototype 5 tambah **mini-game cari bahan sendiri** (gaya "pergi ambil sendiri, bukan beli"): **🎣 Memancing di Jeti** dan **🌳 Kutip Bahan di Kampung**. Bahan yang dapat ada **gred C/B/A/S**, dan drink yang guna bahan gred tinggi **jual lebih mahal**.

## 0. Matlamat prototype
Buktikan SATU benda: **adakah pergi cari bahan sendiri (mini-game pendek) buat pagi dalam game lebih seronok, bukan jadi kerja harian yang leceh?**

Sekarang pagi = tekan butang beli di Pasar. P5 bagi pagi **aksi**: tap tepat masa, kejar gred S, cerita lucu ("Dapat tin budu terapung?!").

**Ujian kejayaan:** bagi 3 orang main 30 minit (≥ 7 hari dalam game) tanpa diajar. Berjaya kalau:
- sekurang-kurangnya 2 orang main mini-game **lebih dari sekali dengan rela** (bukan sebab dipaksa),
- sekurang-kurangnya 1 orang cuba lagi / sebut nak dapat **gred S**,
- tiada siapa kata mini-game "leceh" atau berhenti main lepas hari ke-3 (kalau ya → pendekkan / laras).

## 1. Dalam skop / Luar skop
**Dalam skop**
- **🎣 Memancing (Jeti)** — buka hari Jeti buka (Selasa & Jumaat). Sesi ±30 saat: baling joran → tunggu umpan dimakan → **tap tepat masa** bila jarum dalam zon hijau. Tepat di tengah = gred S. Setiap tangkapan = bahan Jeti (salmon, ikan bilis, budu, belacan, keropok lekor) + ayat lucu.
- **🌳 Kutip Bahan (Kampung)** — buka hari Kampung buka (Isnin, Rabu, Jumaat, Sabtu). Sesi ±30 saat: bahan jatuh dari pokok (durian runtuh, petai, kelapa, pandan, limau kasturi, cili padi), **tap kiri/kanan** gerak bakul. Elak sarang tebuan & ranting. Combo tangkap berturut-turut naikkan gred.
- **Kos sekali main** (tambang bot / upah pakcik kebun) — main teruk = boleh rugi sikit.
- **Had 1× sehari setiap lokasi**, ikut hari lokasi buka (sama macam pembekal Pasar).
- **Gred bahan C / B / A / S** dalam stor. Bahan beli di Pasar = **B** (biasa). Gred hanya dari mini-game.
- **Bonus jualan ikut gred:** setiap cawan terjual dapat bonus/penalti harga ikut purata gred bahan yang diguna (formula resepi **TIDAK** berubah).
- **Skrin Hasil** lepas mini-game: senarai bahan dapat + gred + nilai anggaran vs kos.
- **Stor** tunjuk gred (lencana kecil C/B/A/S).
- **Ringkasan Hari:** baris "⭐ Bonus bahan gred tinggi: +RM X".

**Luar skop (prototype seterusnya)**
Tanah Tinggi (petik strawberry/matcha), kebun sendiri, gred ubah SEDAP resepi, alat pancing/bakul boleh upgrade, post Riuh pasal tangkapan, harta karun/ikan legenda, Liga Bandar, staf, event bermusim, cawangan.

## 2. Keputusan (dijawab Hemsem, 1 Dis 2026 — lihat §12)
1. **Dua mini-game:** Memancing (Jeti) + Kutip Bahan (Kampung).
2. **Hadiah = stok + gred bahan.** Gred tinggi = drink jual lebih mahal. Formula resepi tak berubah.
3. **1× sehari setiap lokasi, ikut hari lokasi buka.**
4. **Bayar sikit** setiap kali main (ada risiko rugi kalau main teruk).

**Andaian Claude (nilai awal, boleh tukar — bagitahu kalau tak setuju):**
- a. Pasar **masih jual** bahan Jeti & Kampung macam biasa. Mini-game = pilihan, bukan wajib. Pemain yang tak suka mini-game tetap boleh main.
- b. Kos: Jeti **RM8**, Kampung **RM6** (asal RM15/RM10 — diturunkan masa M26 sebab bahan Jeti/Kampung murah, 1 trip cuma bernilai ±RM5–20). Sesi **30 saat**.
- c. Bonus harga ikut gred: C **−10%**, B **0**, A **+15%**, S **+30%** (purata bahan dalam cawan).
- d. Tangkapan masuk stor; kalau stor penuh, lebihan dibuang (amaran dulu sebelum main).
- e. Mini-game boleh **berhenti awal** (butang ✕) — dapat apa yang dah ditangkap, kos tak dipulangkan.

## 3. Fail data (sumber kebenaran — JANGAN hardcode nombor)
- **BARU** `public/data/ccs_forage.json`:
  ```json
  {
    "grades": ["C", "B", "A", "S"],
    "marketGrade": "B",
    "gradePriceBonus": { "C": -0.10, "B": 0, "A": 0.15, "S": 0.30 },
    "locations": {
      "jeti": {
        "game": "fishing", "cost": 15, "durationSec": 30,
        "catches": [
          { "id": "ikan_bilis", "weight": 30, "units": 3 },
          { "id": "salmon", "weight": 15, "units": 2 },
          { "id": "keropok_lekor", "weight": 20, "units": 2 },
          { "id": "budu", "weight": 15, "units": 2 },
          { "id": "belacan", "weight": 20, "units": 2 }
        ],
        "fishing": {
          "biteWaitSec": [1.5, 4], "needleSpeed": 1.6, "greenZone": 0.30,
          "gradeByAccuracy": { "S": 0.08, "A": 0.18, "B": 0.30 },
          "missEscapes": true
        }
      },
      "kampung": {
        "game": "orchard", "cost": 10, "durationSec": 30,
        "drops": [
          { "id": "durian", "weight": 15, "units": 1 },
          { "id": "petai", "weight": 20, "units": 2 },
          { "id": "air_kelapa", "weight": 20, "units": 2 },
          { "id": "pandan", "weight": 15, "units": 2 },
          { "id": "limau_kasturi", "weight": 15, "units": 2 },
          { "id": "cili_padi", "weight": 15, "units": 2 }
        ],
        "hazards": { "chance": 0.2, "types": ["sarang_tebuan", "ranting"] },
        "orchard": {
          "dropEverySec": [0.7, 1.2], "fallSpeed": [60, 110], "lanes": 3,
          "gradeByCombo": { "S": 10, "A": 6, "B": 3 }
        }
      }
    }
  }
  ```
  _(Nombor awal; dilaras dengan bot dalam M29.)_
- `ccs_text_bm.json` — nama mini-game, arahan ringkas, ayat lucu setiap tangkapan (≥ 3 setiap bahan), ayat hazard, skrin Hasil, label gred.
- `ccs_market.json` — tiada ubah (hari buka Jeti & Kampung guna `supply.*.days` sedia ada).

## 4. Sistem
### 4.1 Gred bahan dalam stor
- `Batch` dapat medan baru `grade` (C/B/A/S). Bahan dari Pasar & stok permulaan = `marketGrade` (B).
- Kelompok cuma digabung kalau gred sama. FIFO kekal (yang paling hampir luput dulu, tanpa kira gred).
- Save lama: semua kelompok jadi B.

### 4.2 Bonus jualan
- Bila satu cawan terjual, kelompok yang diguna (base + flavour + topping) dicatat gred.
- Harga cawan = harga menu × (1 + purata `gradePriceBonus` bahan cawan tu), bundar 10 sen.
- Harga **menu** yang ditunjuk tak berubah (stabil, macam keputusan P2). Bonus ditunjuk dalam Ringkasan Hari.
- Test di Lab tak kira gred.

### 4.3 Memancing (logik dalam `src/core/forage.ts`, skrin dalam `FishingScene`)
- Tap "Baling" → tunggu rawak `biteWaitSec` → "❗" + jarum bergerak ulang-alik atas bar.
- Tap: jarak jarum dari tengah (0 = tengah, 1 = hujung) → `≤ S` gred S, `≤ A` gred A, `≤ B` gred B, dalam zon hijau gred C, luar zon hijau = ikan lepas.
- Bahan tangkapan dipilih rawak ikut `weight` (dari seed). Ulang sampai masa habis.

### 4.4 Kutip Bahan (logik dalam `src/core/forage.ts`, skrin dalam `OrchardScene`)
- 3 lorong; bakul di bawah. Tap separuh kiri / kanan skrin = gerak bakul satu lorong.
- Bahan jatuh rawak; tangkap = combo +1. Gred bahan ikut combo masa ditangkap (`gradeByCombo`, bawah 3 = C).
- Hazard: sarang tebuan = combo jadi 0 + skrin bergegar; ranting = combo jadi 0. Terlepas bahan = combo jadi 0.

### 4.5 Had & kos
- Butang mini-game dalam skrin **Pasar** pagi tu: "🎣 Pergi Jeti (RM15)" / "🌳 Pergi Kampung (RM10)", kelabu kalau lokasi tutup hari tu, atau dah pergi hari ni, atau duit tak cukup.
- Duit ditolak bila mula main.

## 5. Skrin
```
┌ 🐟 PASAR BORONG ─── Selasa ┐      ┌ 🎣 JETI ────── ⏱ 18s ┐
│ [🎣 Pergi Jeti RM15]       │      │   ~~~~~~~~~~~~~~~~    │
│ [🌳 Kampung (tutup)]       │      │        ❗              │
│ ...senarai harga...        │      │ [====|==▓▓▓==|====]   │
└────────────────────────────┘      │       ▲ jarum         │
                                    │  [ TAP! ]             │
┌ 🧺 HASIL ────────────────┐        └───────────────────────┘
│ Salmon ×2      [S] ⭐     │
│ Budu ×2        [A]       │   "Dapat tin budu terapung?!"
│ Ikan Bilis ×3  [C]       │
│ Nilai pasar ±RM28 · Kos RM15 │
│ [Masuk Stor]             │
└──────────────────────────┘
```
- Gaya Sticker Komik macam skrin lain. Butang TAP besar (≥ 64 px tinggi) di bawah supaya ibu jari senang.

## 6. Perubahan pada skrin sedia ada
- **Pasar:** 2 butang mini-game di atas senarai.
- **Stor / Lab:** lencana gred kecil pada bahan (kalau ada lebih dari satu gred, tunjuk yang terbaik + bilangan).
- **Ringkasan Hari:** baris bonus gred.
- **Simulasi hari:** harga cawan ikut gred (§4.2).

## 7. Aliran skrin
```
Pasar ⇄ 🎣 Memancing / 🌳 Kampung → 🧺 Hasil → Pasar → Lab → Menu → Kedai → Ringkasan Hari → Pasar
```

## 8. Art & audio
- Latar Jeti (laut, jeti kayu, bot) & Kampung (pokok durian, rumah kayu) 270×480, sprite ikan/bahan jatuh guna ikon bahan sedia ada.
- Jarum & zon pixel, kesan "splash", bakul, sarang tebuan.
- SFX: baling joran, umpan dimakan, tangkap, terlepas, buah jatuh, tebuan. Bunyi istimewa bila dapat gred S.

## 9. Simpan (save)
Tambah ke `GameState`: `forage` = { `lastTrip`: { jeti: hari, kampung: hari } }. `Batch.grade`. Save P4 lama: tiada trip, semua stok gred B.

## 10. Syarat siap (acceptance)
- [x] Semua test P1–P4 lulus + test baru (gred, bonus jualan, hasil mini-game, had & kos)
- [x] Mini-game hanya boleh dimain hari lokasi buka, 1× sehari, duit ditolak
- [x] Hasil sama selepas refresh di skrin Hasil (seed)
- [x] Gred tinggi betul-betul naikkan hasil jualan; Ringkasan tunjuk bonus
- [x] Boleh main dengan tap sahaja di phone, butang TAP ≥ 64 px
- [x] **Bot 28 hari:** pemain "sederhana" yang main mini-game tak jadi kaya melampau (untung ≤ +25% vs tak main); tiada bankrap
- [x] Semua teks & nombor dari JSON
- [x] Pautan main dikemas kini
- [ ] Main 1–2 minggu di phone sebenar tanpa error _(Hemsem)_

## 11. Risiko
- **Jadi kerja harian (chore):** sesi pendek 30 s, boleh skip (Pasar masih jual), boleh berhenti awal.
- **Duit terlalu senang** (masalah lama P2): kos tiket + bonus gred kecil + laras dengan bot.
- **Kawalan susah di phone:** satu tap sahaja (memancing), separuh skrin kiri/kanan (kampung) — uji di phone awal (hujung M27).

## 12. Keputusan Hemsem (dijawab 1 Dis 2026)
| # | Soalan | Jawapan |
|---|---|---|
| 0 | Fokus Prototype 5 | **Mini-game cari bahan** |
| 1 | Mini-game mana | **Memancing (Jeti) + Kutip Bahan (Kampung)** |
| 2 | Hadiah | **Stok + gred bahan** (gred tinggi = jual lebih mahal, formula resepi tak ubah) |
| 3 | Kekerapan | **1× sehari setiap lokasi, ikut hari lokasi buka** |
| 4 | Kos | **Bayar sikit** setiap kali main |

## 13. Susunan kerja (milestone)
Sambung dari P4 (M19–M24):
1. **M25 Data & teras:** `ccs_forage.json`, gred dalam `Batch`, bonus jualan dalam simulasi hari, `src/core/forage.ts` (kira gred, pilih tangkapan, had & kos) + test. _(Siap 1 Dis 2026. Gred disimpan dalam kelompok stor (tiada = gred Pasar B); simulasi hari kira harga setiap cawan ikut gred bahan dan catat `gradeBonus`; kos trip masuk belanja pasar hari tu; tangkapan masuk stor dengan kos 0 seunit. 16 test baru.)_
2. **M26 Mini-game Memancing:** `FishingScene` (baling, tunggu, jarum, tap), skrin Hasil. _(Siap 1 Dis 2026. Panel pengenalan (kos, status tutup/dah pergi/duit tak cukup, amaran stor); tap awal = ikan lari; jarum lalu bar 3× tanpa tap = ikan lari; setiap tangkapan terus masuk stor & save. Butang 🎣 sementara di bar atas Pasar — susun atur muktamad dalam M28 (bertindih sikit dengan teks 📦 stor). Dilaras: kos Jeti RM8 / Kampung RM6, unit tangkapan 3–4, tunggu umpan 1–3 s.)_
3. **M27 Mini-game Kampung:** `OrchardScene` (lorong, bakul, bahan jatuh, combo, hazard). Hemsem cuba di phone. _(Siap 1 Dis 2026. 3 lorong, tap separuh kiri/kanan (ada petunjuk ◀ ▶ di bawah); bahan Kampung 1 unit setiap tangkapan (bot sempurna dapat ±23 tangkapan, ±RM30 vs kos RM6 — laras M29); tebuan/ranting = combo 0 + skrin bergegar; masa tamat = tiada bahan baru, tunggu yang masih jatuh. Skrin Hasil kini satu baris setiap bahan dengan kiraan gred (S×4 A×2…). Butang masuk dari Pasar dalam M28 — ujian phone selepas M28.)_
4. **M28 Sambung ke game:** butang di Pasar, lencana gred di Stor/Lab, baris bonus di Ringkasan, save. _(Siap 1 Dis 2026. Butang 🎣 & 🌳 di bar bawah Pasar (teal = boleh pergi, kelabu = tutup/dah pergi — tekan untuk tengok sebab). Baris Pasar: "⭐S×30" lepas "Stor ×N". Lab: kiraan stor jadi "34S" berwarna gred. Ringkasan: baris "⭐ termasuk bonus gred bahan +RM X" di bawah Hasil jualan. Kos trip masuk "Belanja pasar". Pautan main v23.)_
5. **M29 Imbang & juice:** bot 28 hari dengan pemain mini-game, laras nombor, ayat lucu, SFX, animasi. _(Siap 1 Dis 2026. Bot baru: simulasi trip ikut masa scene untuk 3 tahap kemahiran (lemah/sederhana/pro) + menu yang guna satu drink berbahan Jeti/Kampung; banding dengan menu sama tanpa trip, 40 seed × 28 hari. Hasil: untung bersih lemah +0.9%, sederhana +2.8%, pro +3.5% (had +25%), tiada bankrap, gred tinggi = bonus jualan lebih. Dilaras: gred combo Kampung B2/A5/S8 (dulu 3/6/10 — pemain sederhana dapat 51% gred C, bonus jadi negatif). Juice: kilat kuning bila gred S, ayat "Gred A/S sekarang! 🔥" bila combo naik gred, nilai hasil naik berdetik + bunyi duit di skrin Hasil. Ayat lucu: 3 setiap bahan (sedia ada).)_
6. **M30 Polish & terbit:** main dalam browser 14 hari, pautan main, kemas kini GDD/Ekonomi/CLAUDE.md. _(Siap 1 Dis 2026. Main 14 hari dalam browser: 10 trip (Jeti & Kampung), setiap hasil RM19–42 nilai pasar, bonus gred dalam Ringkasan, save betul selepas hari 14, tiada error. Polish: butang TAP 64 px, kiraan Lab 3 digit jadi "99+" berwarna gred, teks TAP & jeda memancing & amaran stor dari JSON, bonus gred negatif tertulis "potongan bahan gred C". Pautan main v25.)_
