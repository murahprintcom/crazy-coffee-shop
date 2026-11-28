# Crazy Coffee Shop — Spec Prototype 2 ("Pasar & Stok")

_v0.2 (muktamad) · 27 Nov 2026 · Rujukan: GDD v0.4 §5, Ekonomi & Ketagihan v0.2 §A6/B5/B6, SPEC Prototype 1_

> Prototype 1 dah buktikan **Lab seronok**. Prototype 2 tambah satu lapisan sahaja: **bahan ada harga, stok dan tarikh luput**, dan pemain beli bahan di **Pasar Borong** setiap pagi.

## 0. Matlamat prototype
Buktikan SATU benda: **adakah urus bahan (beli, simpan, guna sebelum luput) tambah strategi dan keseronokan, tanpa jadi kerja leceh?**

**Ujian kejayaan:** bagi 3 orang main 20 minit (sekurang-kurangnya 5 hari dalam game) tanpa diajar. Berjaya kalau:
- sekurang-kurangnya 2 orang kata beli bahan "seronok / kena fikir", bukan "leceh",
- sekurang-kurangnya 1 orang sengaja beli bahan rare atau tawaran murah untuk kejar resepi,
- tiada siapa tersekat (duit habis tanpa jalan keluar) sebelum hari ke-5.

## 1. Dalam skop / Luar skop
**Dalam skop**
- Skrin **Pasar Borong** (pagi): harga harian, stok terhad, tawaran istimewa, bahan ikut hari pembekal
- **Stor** (inventori): bilangan unit setiap bahan, tarikh luput, kapasiti terhad
- Lab & Kedai **guna stok sebenar**: test dan setiap cawan terjual tolak bahan
- Drink **HABIS** bila stok habis, jualan terlepas dikira
- Bahan **luput** dibuang automatik (rugi ditunjuk)
- Butang **"Isi semula menu"** (beli automatik bahan untuk menu) supaya tak leceh
- Ringkasan Hari baru: hasil jualan, belanja pasar, rugi luput, untung bersih, jualan terlepas
- Teaser pasar ("Esok: Jeti dapat tangkapan besar!") yang betul-betul berlaku
- Hari dalam minggu (Isnin–Ahad)

**Luar skop (prototype seterusnya)**
Mini-game cari bahan (memancing, hutan), **gred bahan** (C→S), kebun sendiri, upgrade peti sejuk, rival & ranking, liga, app Riuh, Cabaran Harian, staf, cawangan, pemain set harga jual, muzik.

## 2. Keputusan (dijawab Hemsem, 27 Nov 2026 — lihat §12)
1. **Hari 1 mula di Lab dengan stok permulaan percuma** (`starterStock`: 5 unit × 10 bahan biasa Pasar Borong) + RM200, supaya pemain terus boleh test. **Hari 2 dan seterusnya bermula di Pasar.** Pasar juga boleh dibuka dari Lab bila-bila sebelum kedai dibuka.
2. **Harga jual drink TIDAK ikut harga pasar.** Harga jual kekal = kos asas bahan (`basePrice`) × markup gred (macam P1), supaya harga menu stabil. Untung datang dari beli murah, jual stabil.
3. **Test di Lab:** guna **1 unit setiap bahan dari stor** + bayaran tunai **kos asas × 2** (jadi jumlah kos ≈ ×3 macam keputusan Hemsem). Had **5 test sehari** kekal.
4. **Satu cawan terjual** guna 1 unit base + 1 flavour + 1 topping dari stor. Kos cawan tak ditolak lagi masa jualan (dah dibayar di pasar).
5. **Bahan guna ikut FIFO:** unit paling lama (paling hampir luput) diguna dulu.
6. **Drink habis tiada penalti reputasi.** Cuma jualan terlepas + komen customer kecewa. (Pemain belajar dari angka "terlepas".)

## 3. Fail data (sumber kebenaran — JANGAN hardcode nombor)
- **BARU** `public/data/ccs_market.json` — harga harian, stok pasar, hari pembekal, jangka hayat bahan, kapasiti stor, tawaran istimewa
- `ccs_economy.json` — tambah: `labTestCashShare: 2.0` (ganti `labTestCostShare` bila test guna stok), event pasar dalam `dayEvents`
- `ccs_ingredients.json` — tiada ubah formula; guna medan `source` & `family` yang dah ada
- `ccs_text_bm.json` — semua teks baru (Pasar, Stor, luput, habis, nama hari)

Cadangan isi `ccs_market.json` (nilai default):
```json
{
  "weekdays": ["Isnin","Selasa","Rabu","Khamis","Jumaat","Sabtu","Ahad"],
  "startWeekday": 0,
  "storageCapacity": 200,
  "price": { "minFactor": 0.7, "maxFactor": 1.4, "dailyStep": 0.15 },
  "supply": {
    "pasar_borong": { "days": [0,1,2,3,4,5,6], "stock": [20, 40] },
    "kampung":      { "days": [0,2,4,5],       "stock": [8, 15] },
    "jeti":         { "days": [1,4],           "stock": [5, 10] },
    "tanah_tinggi": { "days": [5,6],           "stock": [6, 12] }
  },
  "shelfLifeByFamily": {
    "kopi": 14, "teh": 14, "malt": 14, "manisan": 14, "rempah": 14, "jeli": 10, "kekacang": 14,
    "tenusu": 3, "tropika": 3, "soda": 10, "buah": 4, "buah_kuat": 4, "buah_masam": 4,
    "herba": 3, "pedas": 5, "fermentasi_laut": 21, "fermentasi": 10, "sayur_busuk": 4, "laut": 2
  },
  "shelfLifeOverride": { "ikan_bilis": 10, "keropok_lekor": 3 },
  "dailyDeal": { "count": 1, "discount": 0.5 },
  "starterStock": {
    "units": 5,
    "items": ["espresso", "teh_hitam", "susu_segar", "soda", "milo", "mangga", "kurma", "cheese_foam", "brown_sugar_pearl", "ais_krim"]
  },
  "refillOptions": [5, 10, 15]
}
```
(Hari: 0 = Isnin. Contoh: Jeti buka Selasa & Jumaat → budu, belacan, salmon, ikan bilis, keropok lekor hanya boleh dibeli hari tu.)

## 4. Sistem Pasar
### 4.1 Harga harian
- Setiap bahan ada **faktor harga** sendiri yang bergerak sikit setiap hari: `faktor = clamp(faktorSemalam ± rawak(dailyStep), minFactor, maxFactor)`.
- Harga pasar = `basePrice × faktor`, bundar ke 10 sen.
- Tunjuk anak panah ▲ / ▼ / ● berbanding semalam, supaya pemain nampak "trend" dan boleh tunggu harga turun.
- Semua rawak guna **seed dalam save** (refresh tak tukar harga hari tu).

### 4.2 Stok & hari pembekal
- Bahan hanya dijual pada hari pembekal (`source`) buka. Bahan yang tak ada hari ni ditunjuk kelabu dengan "Ada: Selasa, Jumaat".
- Stok pasar setiap bahan rawak dalam julat `stock` sumber tu. Bila habis dibeli, habis untuk hari tu.
- Pembahagian sumber (dari `ccs_ingredients.json`): **Pasar Borong** 20 bahan (setiap hari), **Kampung** 9 (air kelapa, santan, susu kambing, gula melaka, pandan, durian, cili padi, petai, limau kasturi), **Jeti** 5 (belacan, salmon, budu, keropok lekor, ikan bilis), **Tanah Tinggi** 2 (matcha, strawberry).
- **Kesan reka bentuk:** 4 daripada 10 Legendary perlukan bahan Jeti (Pantai Timur Special, Rojak Kelapa, Sushi Latte, Mango Lekor Smoothie), dan salmon/keropok lekor cepat luput. Pemain kena rancang: beli hari Jeti buka, test & jual sebelum luput. Ini strategi yang kita nak uji.

### 4.3 Tawaran istimewa
- Setiap hari 1 bahan (dari yang ada hari tu) diskaun 50%, ditanda ✨ **TAWARAN**.

### 4.4 Event pasar (teaser esok)
Ditakrif dalam `ccs_market.json → events` (M7), kemudian disambung ke sistem teaser P1 dalam M10 (mesti betul-betul berlaku):
- `jeti_tangkapan_besar`: bahan sumber `jeti` harga ×0.6, stok ×2
- `durian_runtuh`: Durian harga ×0.5, stok ×3
- `harga_susu_naik`: famili `tenusu` harga ×1.4
- `lori_pasar_lambat`: stok `pasar_borong` ×0.5

### 4.5 Isi semula menu (anti-leceh)
- Butang **"🛒 Isi semula menu"** → pilih 5 / 10 / 15 cawan → sistem beli bahan cukup untuk setiap drink dalam menu buat N cawan (tolak stok yang dah ada, ikut harga hari ni).
- Tunjuk jumlah harga sebelum sahkan. Kalau duit / stok pasar / ruang stor tak cukup, beli setakat yang boleh dan beritahu apa yang kurang.

## 5. Sistem Stor
- Setiap pembelian jadi **kelompok** (`{ ingredientId, units, boughtDay, expiresDay }`).
- **Kapasiti stor:** jumlah semua unit ≤ `storageCapacity` (200). Pasar tak benarkan beli lebih.
- **Luput:** awal setiap hari, kelompok dengan `expiresDay < hari ini` dibuang. Ringkasan: "🗑️ Luput: 3 Salmon, 2 Susu Segar (rugi RM21.60)".
- **Amaran:** bahan yang luput esok ditanda ⚠️ di Pasar, Lab dan Menu.

## 6. Perubahan pada Lab, Menu & Kedai
### 6.1 Lab
- Setiap ikon bahan tunjuk **bilangan unit** di bucu (contoh "×4"). Bahan 0 unit: kelabu, boleh pilih tapi tak boleh test.
- Butang TEST: `TEST! RM{kos} ({baki}/5)`; kalau stok kurang: "Stok tak cukup: Budu".
- Butang kecil **"🛒 Pasar"** untuk balik ke Pasar (Pasar hanya buka sebelum kedai dibuka hari tu).

### 6.2 Menu
- Setiap drink tunjuk **"Boleh buat: 12 cawan"** (stok terendah antara 3 bahan) dan ⚠️ kalau ada bahan hampir luput.
- Butang "Isi semula menu" juga ada di sini.

### 6.3 Kedai (simulasi hari)
- Simulasi P1 kekal, tapi sebelum "beli" disahkan: semak stok. Kalau tak cukup → drink **HABIS**:
  - customer tu tak beli, bubble 😢, komen dari `customer_comment.habis`,
  - kira `terlepas` (jualan terlepas) untuk drink tu,
  - papan menu tunjuk cop **HABIS**.
- Customer yang nampak drink HABIS pilih drink lain dalam menu (drink habis dikeluarkan dari pilihan tarikan).

### 6.4 Ringkasan Hari (tambah)
```
Pengunjung 42 · Terjual 27
Hasil jualan     RM 412.30
Belanja pasar   −RM 168.40
Rugi luput      −RM  21.60
Untung bersih    RM 222.30
😢 Terlepas 9 jualan (Pantai Timur Special habis jam 0:31)
📣 ESOK (Jumaat): Jeti dapat tangkapan besar! Bahan laut murah.
```

## 7. Aliran skrin
Hari 1: `[Title] → [Lab Rasa]` (ada stok permulaan). Hari 2+: `[Ringkasan] → [Pasar Borong] → [Lab Rasa]`.
```
[Title] → [Pasar Borong] → [Lab Rasa] ⇄ [Buku Resepi]
                ↑               ↓
                └──────── [Menu Kedai] → [Kedai] → [Ringkasan Hari] → (hari baru) → [Pasar Borong]
```
Bar atas: `Hari 3 · Rabu · RM412 · 🔥24 · ⭐12 · 📘17 · 📦46/80`.

## 8. Wireframe Pasar (portrait 270×480)
```
┌───────────────────────────────┐
│ Hari 3 · Rabu   RM412  📦46/80 │
│ 🏪 PASAR BORONG                │
│ ✨ TAWARAN: Mangga −50%         │
├───────────────────────────────┤
│ [Base] [Flavour] [Topping]     │  ← tab
│ 🥛 Susu Segar  RM1.10▲  ada 32 │
│    Stor ×4 (⚠️ luput esok)  [+1][+5] │
│ 🥥 Air Kelapa  RM1.30▼  ada 12 │
│    Stor ×0               [+1][+5] │
│ 🐟 Salmon   (Ada: Sel, Jum)    │  ← kelabu
│ ...skrol / ◀ 1/3 ▶ ...         │
├───────────────────────────────┤
│ Troli: 7 unit · RM 9.40  [Bayar]│
│ [🛒 Isi semula menu]  [Lab ▶]   │
└───────────────────────────────┘
```
Butang minimum 32×32 px pada skala ×1 (sama macam P1).

## 9. Art & juice (gaya C "Retro Hangat", palette Pasar Malam)
- **Latar Pasar:** gerai kanvas berjalur, peti ais, papan harga kapur, lampu mentol.
- Ikon kecil 8×8: ⚠️ luput, ✨ tawaran, 📦 stor, cop **HABIS** (merah).
- Juice: bunyi syiling bila beli, troli melantun, anak panah harga berkelip, bahan luput "reput" (frame hijau) dalam ringkasan.
- Semua dijana `npm run sprites`, hanya warna palette.

## 10. Simpan (save)
Tambah ke `GameState` (dan `deserialize` isi default untuk save P1):
- `inventory`: senarai kelompok
- `market`: `{ seed, day, priceFactor: {id: n}, stock: {id: n}, deal: id }`
- `weekday` (atau dikira dari `day`)
- `daySpend`, `dayWaste` (untuk ringkasan)
- Save P1 lama mesti boleh dimuat (stor kosong, mula di Pasar).

## 11. Syarat siap (acceptance)
- [x] Semua test P1 masih lulus (formula, radar, ekonomi) + test baru untuk pasar & stor
- [x] Harga & stok pasar sama selepas refresh pada hari yang sama (seed)
- [x] Bahan hanya dijual pada hari pembekal; event pasar betul-betul ubah harga/stok
- [x] Hari 1 ada stok permulaan dan terus boleh test; save P1 lama dapat stok permulaan juga
- [x] Stor tak boleh lebih kapasiti; FIFO betul; bahan luput dibuang dan rugi dikira
- [x] Test Lab & setiap cawan terjual tolak stok; drink HABIS bila stok habis; jualan terlepas dikira
- [x] "Isi semula menu" beli jumlah betul dan tak lebih duit / ruang / stok pasar
- [x] **Bot simulasi:** pemain "bijak" (isi semula menu 10 cawan setiap hari) untung dan tak bankrap dalam 14 hari; pemain "tak beli apa-apa" tak crash
- [ ] Main 10 hari berturut-turut di phone tanpa error _(Claude dah main 10 hari dalam browser saiz phone tanpa ralat, 28 Nov 2026. Tinggal Hemsem uji di phone sebenar.)_
- [x] Semua teks dari `ccs_text_bm.json`, semua nombor dari JSON
- [x] Pautan main dikemas kini

## 12. Keputusan Hemsem (dijawab 27 Nov 2026)
| # | Soalan | Jawapan |
|---|---|---|
| 1 | Test Lab tolak apa? | **1 unit setiap bahan dari stor + tunai kos asas × 2** (jumlah ≈ ×3, test kekal mahal) |
| 2 | Kapasiti stor | **80 unit** → ditukar ke **200 unit** (Hemsem, 28 Nov 2026: 80 terlalu kecil) |
| 3 | Hari 1 | **Stok permulaan percuma** (5 unit × 10 bahan biasa), mula di Lab |
| 4 | Harga jual | **Ikut harga asas, stabil** (tak ikut harga pasar) |
| 5 | Drink HABIS | **Jualan terlepas sahaja**, tiada penalti reputasi |

## 13. Susunan kerja (milestone untuk Claude Code)
Sambung nombor dari P1 (M0–M6):
1. **M7 Data & teras stok:** `ccs_market.json`, `src/core/market.ts` (harga, stok, pembekal, tawaran, event), `src/core/inventory.ts` (kelompok, FIFO, luput, kapasiti) + test.
2. **M8 Skrin Pasar:** tab, troli, beli, isi semula menu, amaran luput, hari dalam minggu.
3. **M9 Lab & Kedai guna stok:** bilangan unit di ikon, test tolak stok, jualan tolak stok, HABIS, jualan terlepas. _(Siap 28 Nov 2026. Customer yang pilih drink HABIS: `habisSwitchChance` (50%) pilih drink lain, selebihnya kecewa 😢 dan dikira terlepas. Jualan tak lagi tolak kos bahan per cawan — bahan dah dibayar di Pasar.)_
4. **M10 Ringkasan & teaser pasar:** perakaunan baru (belanja, luput, untung bersih), event pasar dalam teaser. _(Siap 28 Nov 2026. Untung bersih = jualan − belanja pasar − kos test Lab, iaitu perubahan duit hari tu. Rugi luput dipapar berasingan dan **tidak** ditolak lagi, sebab bahan tu dah dikira dalam belanja hari ia dibeli — elak tolak dua kali. Event pasar: peluang `eventChance` (35%) sehari, hanya event yang ada kesan pada hari minggu tu; dipilih dari seed, jadi teaser semalam mesti sama dengan pasar hari ni.)_
5. **M11 Imbang ekonomi:** bot simulasi 14 hari, laras nombor dalam JSON, latar Pasar + ikon + juice. _(Siap 28 Nov 2026. Bot `tests/bot.ts`: pemain bijak (3 drink, isi semula 10 cawan sehari) berakhir hari 14 dengan purata ~RM1,830 (min ~RM1,600) dari RM200, tiada bankrap, hampir tiada jualan terlepas; pemain kedekut tak crash. Masalah dijumpai & dibetulkan: "Isi semula" dulu habiskan ruang stor pada drink pertama, sekarang dikurangkan sama rata untuk semua drink. Tiada nombor JSON ditukar — stor 80 & harga kekal ikut keputusan Hemsem. Catatan: duit terkumpul cepat kerana belum ada benda untuk dibelanja selain bahan; perlu "duit keluar" (upgrade/liga) dalam prototype akan datang.)_
6. **M12 Polish & terbit:** ujian phone, kemas kini pautan main, kemas kini GDD/Ekonomi. _(Siap 28 Nov 2026, kecuali ujian phone sebenar oleh Hemsem.)_

Selepas setiap milestone: main sendiri 5 minit di pautan main, kemudian commit & push.
