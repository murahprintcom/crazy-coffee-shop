# Crazy Coffee Shop — Ekonomi & Sistem "Nak Cuba Lagi" v0.2

_Pelengkap kepada GDD v0.4. Last update: 28 Nov 2026. Istilah: meter "GILA" kini dipanggil **CRAZY**._

Dua prinsip:
1. **Lagi tinggi gred, lagi tinggi jualan.** Pemain mesti *rasa* beza antara drink C dan drink SSS dalam duit, queue dan hype.
2. **Setiap percubaan bagi sesuatu.** Gagal pun dapat ilmu, petunjuk atau lawak. Tak ada percubaan yang sia-sia, jadi pemain sentiasa nak "cuba satu lagi".

Pembahagian peranan meter:
- **SEDAP → gred → jualan & harga.** (Gred = 80% SEDAP + 20% CRAZY.)
- **CRAZY → hype & viral → pengunjung tambahan.**

---

## BAHAGIAN A — ENJIN EKONOMI

### A1. Pengunjung harian
```
Pengunjung = 30 × Liga × (1 + Hype/100) × (1 + Reputasi/200)
```
- **Liga:** Taman 1.0 · Daerah 1.8 · Bandar 3.0 · Negeri 5.0 · Nasional 8.0
- **Hype (0–100):** naik bila drink viral, turun 8% sehari
- **Reputasi (−100 hingga +100):** naik bila customer puas, turun bila kena "viral roast" atau drink teruk

### A2. Kebarangkalian beli (ikut gred)
```
Peluang beli = 0.25 × Pengganda Gred × Padanan Selera × Novelty × Faktor Harga   (maks 95%)
```
- **Pengganda Gred:** F 0.2 · D 0.4 · C 0.7 · B 1.0 · A 1.4 · S 2.0 · SS 2.7 · SSS 3.5
- **Padanan Selera:** 0.7–1.3, ikut tag rasa yang customer tu suka (Makcik suka manis/pandan, Mat Motor suka pedas, dll.)
- **Novelty:** drink baru = 1.0, turun 5% setiap hari dalam menu (minimum 0.5). Ini paksa pemain keluar menu baru.
- **Faktor Harga:** lihat A3

### A3. Harga yang customer sanggup bayar
```
Harga Maks = Kos Bahan × Markup Gred
```
- **Markup Gred:** F 1.5× · D 2× · C 2.4× · B 2.8× · A 3.1× · S 3.5× · SS 3.9× · SSS 4.3× _(diturunkan 27 Nov 2026 supaya Student & Mat Motor mampu beli drink gred tinggi; bajet customer juga dinaikkan: Office 25, Student 16, Makcik 20, Mat Motor 14)_
- Versi penuh: pemain set harga sendiri. Kalau harga ≤ Harga Maks, Faktor Harga = 1.0. Setiap 10% atas Harga Maks, peluang beli turun 15%. (Prototype 1: harga auto = Harga Maks.)
- Caj murah sangat (bawah kos × 1.5) pun ada kesan: customer anggap "murah = tak sedap", reputasi naik sikit je.

### A4. Contoh satu hari (Liga Taman, 40 pengunjung, kos bahan RM4)
- **F:** 2 cawan × RM5.90 → untung ≈ RM4
- **D:** 4 cawan × RM7.90 → untung ≈ RM16
- **C:** 7 cawan × RM9.90 → untung ≈ RM41
- **B:** 10 cawan × RM11.90 → untung ≈ RM79
- **A:** 14 cawan × RM13.90 → untung ≈ RM139
- **S:** 20 cawan × RM17.90 → untung ≈ RM278
- **SS:** 27 cawan × RM20.70 → untung ≈ RM451
- **SSS:** 35 cawan × RM23.90 → untung ≈ RM697

Drink SSS untung **lebih kurang 17 kali** drink C. Inilah yang buat pemain sanggup bertungkus-lumus cari resepi rahsia.

### A5. Hype & Viral
```
Hype harian += Σ (cawan dijual × CRAZY/100 × Faktor Hype Gred)
```
- **Faktor Hype Gred:** F–C 0.3 · B 0.5 · A 0.8 · S 1.2 · SS 1.6 · SSS 2.5
- **JACKPOT** (Sedap + Crazy): hype naik penuh, reputasi naik.
- **Viral Roast** (Tak sedap + Crazy): hype × 2 untuk 2 hari (orang beli sebab nak kutuk), lepas tu reputasi −15. Strategi berisiko yang sah.
- **Copycat rival:** bila drink kau jadi No. 1 hype selama 7 hari, rival tiru dan Novelty drink tu jatuh 30%.

### A6. Penahan supaya tak terlalu senang (anti-snowball)
- **Stok bahan rare terhad:** contohnya budu cuma ada di Jeti hari Jumaat, durian ikut musim, salmon mahal (RM6).
- **Novelty decay:** SSS pun turun nilai kalau duduk dalam menu terlalu lama.
- **Kos naik ikut liga:** sewa kedai, gaji staf, dan customer di liga tinggi lebih cerewet (Padanan Selera lebih ketat).
- **Menu maksimum 6 drink:** pemain kena pilih apa nak jual.

---

### A7. Prototype 2: Pasar, stor & untung bersih (28 Nov 2026)
- **Harga pasar** = harga asas × faktor harian (0.7–1.4, berubah ±0.15 sehari) × event × tawaran (−50%), bundar ke 10 sen. Harga **jual** drink tak ikut pasar (kekal ikut gred), jadi untung datang dari beli masa murah.
- **Stor** 200 unit (asal 80; dinaikkan oleh Hemsem 28 Nov 2026 sebab terlalu kecil). Setiap famili bahan ada jangka hayat (tenusu 3 hari, laut 2, kopi/teh 14...). Guna yang paling hampir luput dulu (FIFO). Bahan luput dibuang awal pagi.
- **Jualan** tak tolak kos bahan lagi (dah dibayar di Pasar). **Untung bersih = jualan − belanja pasar − kos test Lab.** Rugi luput dipapar sebagai amaran sahaja (dah termasuk dalam belanja hari ia dibeli).
- **HABIS:** customer yang pilih drink habis, 50% pilih drink lain (`habisSwitchChance`), selebihnya kecewa dan dikira "terlepas".
- **Event pasar:** 35% sehari (`eventChance`), hanya event yang ada kesan pada hari tu, dipilih dari seed jadi teaser semalam mesti betul.
- **Keputusan bot (14 hari, 20 seed):** pemain bijak (3 drink, isi semula 10 cawan sehari) RM200 → purata ~RM1,830, tiada bankrap. Semua nombor dalam `ccs_market.json` & `ccs_economy.json`; jalankan `BOT_REPORT=1 npx vitest run tests/bot.test.ts` untuk laporan penuh selepas ubah nombor.

### A8. Prototype 3: Liga & upgrade (28 Nov 2026)
- **Mata Liga** sehari = Σ cawan terjual × `gradePoints` (F 0.5, D 0.7, C 1, B 1.3, A 1.6, S 2, SS 2.5, SSS 3). Minggu tamat hari Ahad; No. 1 naik liga.
- **Rival** sehari = rawak(`basePoints`) × (1 + `growthPerWeek` × (minggu − 1)) × kekuatan liga × boost drink baru (×1.2–1.3 selama 3 hari, diumum sehari sebelum). Liga Taman: Kopi Sudut 14–20, Teh Bang Long 12–18, Kafe Kucing Oren 9–15, Warung Kak Yah 7–13, +4% seminggu. Liga Daerah ×2.
- **Upgrade** (`ccs_upgrades.json`): Stor +50/+120/+200 unit (RM250/600/1,200), Peti Sejuk bahan segar +1/+2/+3 hari (RM300/700/1,500), Kerusi pengunjung ×1.1/1.2/1.35 (RM200/500/1,100), Papan Tanda hype jatuh ×0.85/0.7/0.55 (RM150/400/900). Jumlah semua tahap RM7,800, jadi duit ada tempat guna untuk berminggu-minggu.
- **Bot 28 hari (20 seed):** pemain biasa (isi 5 cawan) No. 2–3 minggu pertama & tak naik; pemain bijak + upgrade naik Daerah dalam 14 hari ~45% seed, beli purata 7–8 tahap upgrade, tiada bankrap. Laporan: `BOT_REPORT=1 npx vitest run tests/bot.test.ts`.

### A9. Prototype 4: App Riuh (28 Nov 2026)
- **Post:** 3–6 sehari, dipilih berwajaran dari lawatan (JACKPOT 0.35, Viral Roast 0.4, Flop 0.2, HABIS 0.15, Steady 0.08). Like = rawak 5–40 + Hype × 2; viral × 25.
- **Viral** (JACKPOT / Steady / Viral Roast sahaja, maks 1 sehari): peluang = 0.01 + CRAZY × 0.0015 + Hype × 0.001 (had 0.25), × 2.5 kalau di-boost. Kesan: Hype +8, pengunjung esok ×1.15.
- **Kutuk** (Flop / HABIS): −0.5 reputasi setiap post.
- **Boost** RM40 & **Influencer** RM250 untuk kedai hari tu: influencer = pengunjung ×1.3; gred A ke atas → viral positif Hype +20; lebih rendah → roast reputasi −12.
- **Bot 28 hari (20 seed, influencer setiap 5 hari):** asal terlalu senang (viral 2.3×/minggu, Hype ~83, naik liga ≤14 hari 17/20) → dilaras: viral ~1.2×/minggu, Hype ~46 hari 28, naik liga 12/20, tiada bankrap.
### A10. Prototype 5: Cari Bahan (1 Dis 2026)
- **Trip:** Jeti RM8 (Selasa & Jumaat), Kampung RM6 (Isnin, Rabu, Jumaat, Sabtu), 1× sehari setiap lokasi, 30 saat. Tangkapan masuk stor dengan kos 0 (stor penuh = lebihan dibuang).
- **Gred bahan:** Pasar = B. Harga cawan = harga menu × (1 + purata bonus gred bahan cawan): C −10%, B 0, A +15%, S +30%, bundar RM0.10.
- **Memancing:** gred ikut jarak jarum dari tengah (S ≤0.08, A ≤0.18, B ≤0.30, C ≤0.40, lebih = terlepas). **Kampung:** gred ikut combo (B 2, A 5, S 8; tebuan/ranting/terlepas = combo 0).
- **Satu trip** (anggaran bot): Jeti ~17 unit ≈ RM23 nilai pasar, Kampung ~19 unit ≈ RM26 — berbaloi berbanding tiket, tapi cuma berguna kalau menu guna bahan tu.
- **Bot 28 hari (40 seed, menu sama dengan satu drink berbahan Jeti/Kampung):** untung bersih vs tak pergi: lemah +0.9%, sederhana +2.8%, pro +3.5% (had +25%), tiada bankrap. Dilaras: combo Kampung dari 3/6/10 → 2/5/8 (pemain sederhana asalnya 51% gred C = bonus negatif).

## BAHAGIAN B — SISTEM "NAK CUBA LAGI"

### B1. Lab Rasa: percubaan berharga, maklum balas segera
- **Dikemas kini 27 Nov 2026 (keputusan Hemsem selepas cuba prototype):** test **mahal dan terhad** — kos = **kos bahan × 3** (lebih kurang RM6–18) dan hanya **5 test sehari** (`labTestsPerDay` dalam `ccs_economy.json`). **Prototype 2 (M9):** test kini tolak 1 unit setiap bahan dari stor + tunai kos asas × 2 (`labTestCashShare`). Had reset bila mula hari baru selepas buka kedai.
- Hasil keluar dalam **2 saat**: animasi barista minum, muka berubah, bar SEDAP dan CRAZY naik.
- Reaksi barista lawak dan rawak ikut hasil: "Ya Allah apa ni 🤢", "Eh… sedap pulak?! 🤯".
- **Kenapa ketagih:** setiap test ada kejutan kecil, dan sebab terhad, setiap test rasa penting — pemain kena fikir guna Radar, kemudian "tak sabar nak esok" untuk test lagi.

### B2. Radar Rasa: petunjuk gaya Wordle (hook utama)
Lepas setiap test, Radar Rasa tunjuk betapa dekat resepi tu dengan **resepi rahsia (Top 90) yang belum dijumpai**, yang paling hampir:
- 🟩 bahan betul
- ⬜ bahan salah
- 🌡️ bentuk: betul / salah

Contoh: `Base 🟩 · Flavour 🟩 · Topping ⬜ · Bentuk ❌` → "Wah, dah dekat dengan satu resepi Signature!"

**Kenapa ni berkesan dengan database kita:** dalam Top 90, tak ada dua resepi yang kongsi lebih dari 1 bahan. Jadi bila pemain dapat 2 🟩, dia **pasti** sedang kejar SATU resepi tertentu. Petunjuk jadi jelas, dan pemain rasa "sikit lagi!". Inilah efek *near-miss* yang buat orang tak boleh berhenti.

- Radar asas: tunjuk berapa 🟩 sahaja (tanpa beritahu slot mana).
- Upgrade **"Lidah Emas"**: tunjuk slot mana yang betul.
- Upgrade **"Hidung Barista"**: tunjuk sama ada bentuk betul.

### B3. Recipe Book: koleksi 90 slot
- 90 slot siluet: 10 SSS (emas), 30 SS (perak), 50 S (gangsa).
- Setiap slot ada **petunjuk teka-teki** yang dibuka beransur-ansur. Contoh untuk Pantai Timur Special: "Orang Kelantan bangga… tapi kena sejuk."
- **Bar peratus** besar: "Recipe Book: 37/90 (41%)". Manusia memang susah nak tinggalkan koleksi yang separuh siap.
- **Hadiah milestone:** setiap 10 resepi dapat ganjaran (deco baru, bahan rare, slot menu tambahan, gelaran).

### B4. Gagal pun untung: Mata Ilmu
- Setiap test, walaupun gagal, bagi **Mata Ilmu** (lebih banyak kalau CRAZY tinggi, sebab berani).
- Mata Ilmu guna untuk beli petunjuk Recipe Book dan upgrade Radar.
- **"Combo Kegagalan":** 5 drink F berturut-turut → pencapaian lawak "Chef Racun ☠️" + bonus Mata Ilmu.
- Pemain tak pernah rasa sia-sia, jadi dia terus bereksperimen.

### B5. Ganjaran tak dijangka (variable reward)
- **Customer istimewa rawak:** food influencer, makcik viral, pelancong, "Pak Menteri" (generic, bukan orang sebenar). Kalau dia suka, hype melonjak.
- **Event harian rawak:** "Hujan lebat: drink panas laku 2×", "Jerebu: drink segar laku", "Bazar Ramadan buka di depan kedai".
- **Bahan rare muncul rawak** di pasar ("Hari ni ada Durian Musang King! Stok 5 sahaja").

### B6. Hook "satu hari lagi"
Penghujung setiap hari dalam game tunjuk ringkasan dan **teaser esok**:
- "Esok: Food influencer @MakanGila datang!"
- "Esok: Budu ada di Jeti (Jumaat)"
- "Drink 'Petai Keju Misteri' kau tinggal 2 hari sebelum rival tiru"

Pemain tutup game dengan sebab untuk main esok.

### B7. Cabaran Harian (untuk gilagames.com)
- Setiap hari ada **satu permintaan customer yang sama untuk semua pemain**. Contoh: "Mak Cik Senah nak drink masin-manis, Ais, gred B ke atas. 5 cubaan."
- Lepas siap, pemain dapat **grid emoji** untuk share, macam Wordle:
  ```
  CCS Cabaran #42 ☕ 3/5
  ⬜🟩⬜❌
  🟩🟩⬜❌
  🟩🟩🟩✅
  gilagames.com
  ```
- Ini enjin viral percuma untuk gilagames.com. Orang share, kawan dia klik, main.

### B8. Ranking mingguan & rival
- Ranking mingguan reset setiap Isnin, jadi pemain baru pun ada peluang naik.
- Rival "hampir kalahkan kau" dengan beza tipis ("KopiKilat cuma 120 cawan di depan!"). Beza tipis lebih memotivasi dari beza besar.

### B9. Kad Drink untuk share
- Setiap drink yang pemain cipta boleh jadi **kad pixel**: nama drink, gred, SEDAP/CRAZY, reaksi customer terbaik.
- Butang share ke WhatsApp / Threads / Instagram. Drink SSS dapat kad berkilat.

### B10. Rentak progression (target)
- **Hari 1–3:** tutorial, dapat gred B/A pertama, faham Lab & Radar.
- **Hari 5–8:** S pertama (Signature).
- **Hari 10–15:** SSS pertama (Legendary). Momen "WOW" besar.
- **Hari 30–40:** naik ke liga Bandar.
- **Hari 60–80:** Recipe Book penuh, jadi No. 1 Nasional.
- Satu hari dalam game ≈ 6 minit, jadi 80 hari ≈ 8 jam main. Sesuai untuk game browser percuma.

---

## BAHAGIAN C — GARIS PANDUAN (ketagih yang sihat)

Game ni free di gilagames.com, jadi "ketagih" datang dari keseronokan, bukan perangkap:
- **Tiada loot box atau gacha** guna duit sebenar.
- **Tiada pay-to-win.** Semua resepi boleh dijumpai dengan bermain.
- **Tiada hukuman sebab tak main.** Contohnya, kedai tak rugi kalau pemain tak buka game seminggu.
- **Sesi ada titik berhenti semula jadi** (hujung hari dalam game), jadi pemain boleh berhenti bila-bila.
- Kalau nanti nak tambah monetization: iklan pilihan ("tengok iklan untuk 1 petunjuk"), atau kosmetik sahaja.

---

## BAHAGIAN D — NILAI UNTUK CLAUDE CODE

Semua nombor dalam dokumen ni dah ada dalam **`claude/data/ccs_economy.json`**. Itu sumber kebenaran; kalau nombor dalam dokumen ni dan JSON berbeza, ikut JSON.
