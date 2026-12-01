# Crazy Coffee Shop (CCS) — Game Design Doc v0.4

_Status: Prototype 1–4 siap (menunggu playtest phone). Last update: 28 Nov 2026._

## 1. Ringkasan

- **Genre:** Management / simulation / resource management
- **Visual:** 16-bit pixel art (custom, dibuat oleh Claude Code)
- **Audio:** chiptune/SFX dijana oleh Claude Code
- **Platform:** Browser (desktop + mobile), akan masuk catalogue **gilagames.com**
- **Harga:** Free (tiada monetization buat masa ini)
- **Dev:** Vibe-code dengan AI (Claude Code)
- **Matlamat akhir pemain:** jadi chain kopi **No. 1 Malaysia**
- **Pitch:** Malaysia dah penuh kedai kopi. Nak survive, kau kena jadi LAIN: cipta drink paling gila (kopi petai, kopi sambal belacan, salmon mango ice choc), buat viral, kalahkan chain besar dalam ranking.

## 2. Inspirasi pasaran sebenar (research Nov 2026)

Chain besar Malaysia dah buat "local twist", tapi masih main selamat: gula melaka latte, buttercream latte, kurma milk tea, durian milk tea, drink apam balik / kaya toast, bandung lychee, kopi kaw latte, ais kepal frappé.
Semua drink ikut formula: **1 Base + 1–3 Flavour + 0–1 Topping + Bentuk** (sejak 28 Nov 2026). Ini jadi asas sistem recipe.
**Punchline game:** dunia sebenar berhenti di durian. Kita pergi sampai budu.

## 3. Core Loop (1 hari dalam game)

1. **Pagi: Cari bahan.** Pergi lokasi (laut, hutan, kebun, pasar borong) dan main mini-game untuk kumpul bahan (gaya Dave the Diver).
2. **Tengah hari: R&D.** Gabung bahan di Lab, test rasa, namakan drink, letak dalam menu.
3. **Petang: Buka kedai.** Customer datang, order, kau serve (simple tap/drag), dapat duit + reaksi.
4. **Malam: Social media + upgrade.** Tengok reaksi dalam app "Riuh" (parody social media), tengok hype, belanja duit untuk upgrade.
5. **Hujung minggu: Ranking.** Gred mingguan + kedudukan vs rival.

Satu hari dalam game ≈ 5–8 minit main supaya sesuai untuk mobile/browser.

## 4. Sistem Recipe

> Data penuh: `public/data/ccs_ingredients.json` · Formula: `src/core/recipe.ts` (sumber kebenaran; `reference/ccs_recipe_scorer.py` = dokumentasi) · Jana resepi rahsia & kes ujian: `npm run recipes`.

### Slot (36 bahan)
- **Base (11):** Espresso, Teh Hitam, Matcha, Susu Segar, Air Kelapa, Air Soda, Malt Coklat, Susu Soya, Santan, Air Tebu, Susu Kambing
- **Flavour (14):** Gula Melaka, Pandan, Durian, Mangga, Strawberry, Kurma, Cili Padi, Sambal Belacan, Petai, Salmon, Kimchi, Budu, Rempah Rendang, Limau Kasturi
- **Topping (11):** Cheese Foam, Buttercream, Pearl Gula Perang, Crystal Boba, Jeli Kopi, Keropok Lekor, Serunding, Kacang Tanah, Cendol, Ais Krim Vanila, Ikan Bilis Goreng
- **Bentuk (4):** Panas, Ais, Blended, Foam
- **Satu resepi:** 1 base, 1–3 flavour (susunan tak penting), 0–1 topping, 1 bentuk
- **Jumlah kombinasi:** 11 base × 469 set flavour (14 + 91 + 364) × 12 (11 topping + tiada) × 4 = **247,632**
- **Campur flavour:** setiap flavour dikira lebih kecil bila ramai (1 = 100%, 2 = 60% setiap satu, 3 = 45% setiap satu) untuk rasa & kos; markah asas guna purata flavour; setiap flavour tambahan −2 SEDAP ("susah nak seimbang").
- **Tanpa topping:** tiada penalti (markah asas guna nilai neutral).
- **Had gred formula (28 Nov 2026):** A ≥ 58, B ≥ 50, C ≥ 42, D ≥ 34 (dulu 64/57/49/40), supaya kombinasi "selamat" kebanyakannya dapat A/B.

### Tag rasa (setiap bahan ada nilai 0–10)
manis, masin, pedas, masam, umami, pahit, busuk, creamy, segar

### Dua meter utama
- **SEDAP (0–100):** dikira dari sedap asas bahan + keseimbangan tag + kesan bentuk + synergy (kemudian: gred bahan + skill barista)
- **CRAZY (0–100):** dikira dari weirdness bahan + bonus bahan savoury dalam drink
- **Peranan:** SEDAP tentukan **gred** (gred = 80% SEDAP + 20% CRAZY), jadi drink sedap tapi biasa pun boleh dapat gred tinggi. CRAZY tentukan **hype & viral** dalam ekonomi.

### Matriks hasil
- Sedap + Tak crazy → laku steady, hype rendah
- **Sedap + Crazy → JACKPOT** (viral, queue, gred tinggi)
- Tak sedap + Crazy → **Viral roast**: hype naik cepat, jual laju sekejap, tapi reputation turun
- Tak sedap + Tak crazy → flop

### Gred drink & Top 90 resepi
- **SSS = 10 Legendary.** Resepi rahsia yang direka tangan, contoh Pantai Timur Special (Air Kelapa + Budu + Keropok Lekor, Ais). SEDAP 99.
- **SS = 30 Signature** (SEDAP minimum 92). **S = 50 Signature** (SEDAP minimum 85). 24 daripada 80 Signature ialah resepi "klasik" (CRAZY < 30).
- **Drink lain** dikira guna formula, maksimum gred **A** (A ≥64, B ≥57, C ≥49, D ≥40).
- **Peraturan Top 90:** setiap resepi unik dan dikunci kepada satu bentuk. Tiada 2 resepi dalam Top 90 kongsi lebih dari 1 bahan. Setiap Legendary guna flavour berbeza, dan maksimum 7 Signature bagi setiap flavour.
- **Bentuk salah:** bahan betul tapi bentuk salah jadi "hampir Signature/Legendary" dan maksimum A. Ini boleh jadi petunjuk untuk pemain.
- **Prinsip jualan: gred lebih tinggi = jualan lebih tinggi.** Demand, harga yang customer sanggup bayar dan hype naik ikut gred.

### Discovery
Bila pemain jumpa resepi Top 90: animasi "DISCOVERY!" dan resepi masuk **Recipe Book**. Ini sumber utama replayability.

### Penamaan
Pemain bagi nama drink sendiri. Ada auto-suggest nama lawak (contoh "Petai Paradise Latte").

## 5. Bahan & Cari Bahan (gaya Dave the Diver)

### Lokasi (unlock berperingkat)
- **Pasar Borong:** beli bahan asas, harga berubah setiap hari
- **Jeti / Laut:** mini-game memancing (salmon, ikan bilis, bahan budu/belacan)
- **Kampung / Hutan:** panjat pokok petai, kutip durian runtuh, kelapa, santan, susu kambing
- **Tanah Tinggi:** strawberry, matcha
- **Kebun Sendiri (late game):** tanam bahan, gred lebih tinggi

### Gred bahan
C → B → A → S. Gred tinggi menambah SEDAP dan harga jual. Bahan ada **tarikh luput** (resource management).

## 6. Customer

### Jenis (setiap satu suka tag berbeza)
- Budak office: nak cepat, suka kopi kuat
- Student U: bajet rendah, suka manis, suka benda viral
- Makcik: suka rasa tradisional (pandan, gula melaka), bawa kawan
- Gym bro: kurang manis, tinggi protein
- Mat Motor: suka pedas, beli dalam kumpulan
- Tourist: suka "local flavour"
- **Food Influencer (boss customer):** review dia boleh lonjakkan atau jatuhkan hype

Data Prototype 1 (4 jenis): `claude/data/ccs_customers.json`.

### Reaksi
Emoji bubble + komen pendek di atas kepala customer (pixel style), contoh: "Gila ah 🤯", "Apa benda ni 🤢", "Nak lagi!".

## 7. Social Media — app "Riuh"

- Feed post auto-generated dari customer: puji, kutuk, meme, quote.
- **Hype Meter:** naik bila viral, turun sendiri setiap hari, jadi kena keluar drink baru.
- Boleh bayar untuk "boost post" / upah influencer (duit vs risiko).
- Elak guna nama / logo platform sebenar.

## 8. Gred & Ranking

### Gred harian / mingguan kedai
F, D, C, B, A, S, SS, SSS. Dikira dari: purata gred drink dijual, hype, kepuasan customer, untung.

### Ranking vs rival
Rival ialah **archetype**, BUKAN parody nama brand sebenar (elak isu undang-undang):
- **KopiKilat:** chain murah & laju, outlet di mana-mana (boss terakhir, No. 1 semasa)
- **Velvet Bean:** premium gaya barat, mahal, aesthetic
- **Lady Teh:** milk tea premium gaya oriental, queue panjang
- **BobaBomb:** boba & manis melampau
- **Kafe Hipster Bangsar:** specialty kecil, snob, gred tinggi tapi pelanggan sikit

Peraturan: logo, warna, nama dan maskot rival mesti original. Tak boleh guna nama brand, menu signature yang spesifik, atau nama selebriti / influencer sebenar.

### Mekanik rival
- Rival keluar drink baru ikut musim.
- **Copycat:** kalau drink kau viral, rival akan copy dalam 1–2 minggu dalam game dan hype drink tu turun. Ini paksa pemain terus R&D.

## 9. Endgame — Jadi No. 1 Malaysia

Progression ranking ikut peringkat geografi. Setiap peringkat ialah satu "liga" dengan rival sendiri:

1. **Taman** (contoh: kedai pertama di taman perumahan). Lawan kedai-kedai kecil.
2. **Daerah** (contoh: setaraf satu kawasan macam Sentul / Setapak). Rival pertama mula muncul.
3. **Bandar** (KL). Semua 5 rival archetype bersaing.
4. **Negeri**. Kena ada beberapa cawangan.
5. **Nasional**. Final showdown dengan **KopiKilat**.

- Naik liga: kena top 1 dalam ranking bulanan liga semasa (atau capai syarat tertentu: gred purata A ke atas, jumlah cawangan, jumlah discovery).
- **Ending:** bila jadi No. 1 Nasional, keluar cutscene kemenangan + statistik (drink paling viral, drink paling teruk, jumlah discovery).
- **Selepas ending:** mod endless / New Game+ untuk pemain yang nak terus cari semua 90 resepi Top dan kumpul Recipe Book penuh.

## 10. Progression & Ekonomi

Butiran penuh: `claude/Ekonomi & Ketagihan - CCS.md` dan `claude/data/ccs_economy.json`.
- **Duit** guna untuk: bahan, upgrade, staf, deco, marketing.
- **Jualan ikut gred:** drink gred tinggi jual lebih banyak dan boleh jual lebih mahal.
- **Upgrade mesin:** blender, espresso machine, frother, peti sejuk (tambah tempoh bahan tahan).
- **Staf/barista:** ada skill (laju, rasa, charm) dan perangai.
- **Deco kedai:** tambah daya tarikan untuk jenis customer tertentu.
- **Cawangan baru:** syarat untuk naik ke liga Negeri & Nasional. Lokasi berbeza ada demografi berbeza.
- **Kedai printing (easter egg):** print sticker cawan, banner, signboard untuk naikkan branding.

## 11. Event bermusim

Ramadan (kurma, bazar), musim durian, Merdeka, CNY, Deepavali, Krismas, musim jerebu (drink "detox" laku), musim exam (student ramai malam).

## 12. Contoh drink dalam game

Pantai Timur Special · Rendang Raya Latte · Petai Keju Misteri · Sushi Latte · Malt Pedas Mexico · Durian Kaw Boba · Kimchi Fizz · Rojak Kelapa · Mango Lekor Smoothie · Teh Kurma Serunding (10 Legendary, lihat tab Top 90 dalam Sheet)

## 13. Art & Audio (dibuat oleh Claude Code)

Butiran penuh: `claude/prototype/ART-DIRECTION.md`.

### Art — custom asset pack
- Claude Code akan jana sprite secara programmatik (pixel grid → PNG/spritesheet), bukan model penjana imej.
- **Palette terhad** (32 warna) supaya semua asset nampak konsisten.
- **Saiz standard:** karakter 16×32, bahan/ikon 16×16, tile 16×16, UI 9-slice.
- Simpan semua asset dalam folder `assets/` dengan skrip jana semula (`scripts/gen-sprites`) supaya senang ubah.
- Mula dengan asset ringkas/placeholder untuk prototype, kemas kemudian.

### Audio — dijana oleh Claude Code
- **SFX** (tuang air, blender, cash register, "DISCOVERY!", customer happy/jijik) dijana dengan synth gaya sfxr / Web Audio API.
- **Muzik chiptune** dijana dengan kod (Web Audio API atau tracker ringkas): tema kedai (santai), tema Lab (misteri/lawak), tema ranking (tegang), tema kemenangan.
- Semua audio original, jadi tiada isu lesen.

## 14. Teknikal (untuk Claude Code)

- **Engine:** Phaser 3 + TypeScript + Vite (ringan, sesuai browser, senang AI tulis)
- **Resolusi:** base 270×480 (9:16) di-scale pixel-perfect. **Portrait** (ditukar dari landscape, 27 Nov 2026). Di komputer keluar sebagai jalur tegak di tengah.
- **Input:** tap/click sahaja (tak perlu keyboard), butang besar untuk mobile
- **Save:** localStorage (auto-save hujung hari). Cloud save kemudian.
- **Data-driven:** semua bahan, resepi Top 90, customer, rival, liga, event dalam fail JSON supaya senang tambah tanpa ubah code.
- **Formula recipe:** port `ccs_recipe_scorer.py` ke TypeScript. Skor dikira masa pemain main, bukan disenarai manual.
- **Deploy:** static build, embed dalam gilagames.com (subfolder `/ccs/`)
- **Monetization:** tiada. Free to play. (Struktur code jangan halang tambah ads/IAP masa depan.)
- **Bahasa UI:** BM santai dulu, English kemudian

## 15. Prototype 1 & seterusnya

Skop Prototype 1 ("Lab & Satu Hari") ada dalam `claude/prototype/SPEC-Prototype1.md`. Ringkasnya: Lab Rasa + Radar Rasa + Buku Resepi + satu hari jualan auto + save. Matlamat: buktikan eksperimen resepi memang seronok.

**Prototype 2 ("Pasar & Stok", siap 28 Nov 2026):** skop dalam `docs/SPEC-Prototype2.md`. Pasar Borong dengan harga harian, hari pembekal (Pasar Borong setiap hari, Kampung, Jeti, Tanah Tinggi ikut hari), tawaran 50%, event pasar dalam teaser esok, stor 200 unit dengan tarikh luput, test Lab & jualan tolak stok, drink HABIS & jualan terlepas, ringkasan hari dengan untung bersih. Matlamat: tambah keputusan "beli apa, berapa banyak, bila".

**Pengajaran dari bot simulasi P2:** duit terkumpul cepat (RM200 → ~RM1,800 dalam 14 hari) sebab belum ada benda nak dibelanja selain bahan. Prototype seterusnya perlu **tempat belanja duit** (upgrade kedai, naik liga, staf).

**Prototype 3 ("Rival & Liga Taman", siap 28 Nov 2026):** skop dalam `docs/SPEC-Prototype3.md`. Minggu 7 hari (Isnin–Ahad), ranking mingguan vs 4 rival kecil (Kopi Sudut, Teh Bang Long, Kafe Kucing Oren, Warung Kak Yah) ikut **Mata Liga = cawan × gred**, rival keluar drink baru dengan teaser, No. 1 hujung minggu naik **Liga Daerah** (pengunjung ×1.8, rival 2× lebih kuat, BobaBomb & Lepak Corner). **Upgrade kedai** 4 jenis × 3 tahap (Stor, Peti Sejuk, Kerusi, Papan Tanda) jadi tempat belanja duit. Rival tak curi customer (P3). Liga Daerah ialah liga terakhir buat masa ni.

**Prototype 4 ("App Riuh", siap 28 Nov 2026):** skop dalam `docs/SPEC-Prototype4.md`. Customer post 3–6 sehari pasal drink kita (puji, meme, kutuk, merungut HABIS) dengan nama samaran & like; paling banyak 1 post VIRAL sehari (Hype +8, pengunjung esok ×1.15); post kutuk −0.5 reputasi; 🚀 Boost RM40 & 🤳 Influencer RM250 untuk kedai hari tu (influencer puji gred A ke atas, roast kalau rendah); rival pun post. Juga: Lab ada babak dramatik sebelum keputusan & animasi ikut gred, flavour dikunci 🔒.

**Prototype 5 ("Cari Bahan", siap 1 Dis 2026):** skop dalam `docs/SPEC-Prototype5.md`. Mini-game 🎣 Memancing (Jeti) & 🌳 Kutip Bahan (Kampung), 1× sehari ikut hari lokasi buka, bayar sikit; tangkapan dapat gred C/B/A/S, gred tinggi = cawan jual lebih mahal (formula resepi tak berubah).

**Fasa seterusnya (lama):** mini-game memancing/hutan → liga Daerah & Bandar → staf → event → cawangan → liga Negeri & Nasional + ending → influencer boss → muzik penuh.

## 16. Keputusan yang dah dibuat

- Platform: browser (desktop + mobile), untuk gilagames.com
- Dev: vibe-code dengan Claude Code
- Rival: archetype original, bukan parody brand (elak isu undang-undang)
- Art: custom asset pack dijana oleh Claude Code
- Audio: dijana oleh Claude Code
- Monetization: free dulu
- Endgame: ada, jadi No. 1 Malaysia (+ mod endless selepas tamat)
- Bahan: 36 (11 Base, 14 Flavour, 11 Topping) + 4 bentuk. Resepi: 1 base + 1–3 flavour + 0–1 topping = 247,632 kombinasi (dulu 6,776)
- 90 resepi rahsia direka semula (28 Nov 2026): 10 Legendary (5 kekal, 5 guna 2–3 flavour / tanpa topping, "Teh Kurma Serunding" jadi "Teh Tarik Raya"), 30 SS + 50 S dijana auto (~45% 1 flavour, ~25% 2 flavour, ~10–15% 3 flavour, ~15% tanpa topping), mana-mana 2 resepi rahsia kongsi paling banyak 1 bahan
- Bentuk "Berbuih" kini dipanggil **Foam**
- Gred drink: SSS 10 Legendary, SS 30, S 50. Semua 90 resepi unik, tiada 2 kongsi lebih 1 bahan
- Signature SEDAP minimum: SS 92, S 85. Gred lebih tinggi = jualan lebih tinggi
- Gred ikut rasa (80% SEDAP + 20% CRAZY). CRAZY bagi hype & viral
- Istilah: meter kedua dipanggil **CRAZY** (dulu "GILA"). Topping "Kanten" ditukar jadi **Crystal Boba**
- Prototype 1: hari jualan auto, harga auto ikut gred, bahan unlimited (ada kos setiap test & cawan)
- Prototype 5: Cari Bahan — 🎣 Jeti RM8 & 🌳 Kampung RM6, 1× sehari ikut hari buka, gred bahan C/B/A/S ubah harga cawan −10% hingga +30%, untung lebih cuma sikit (bot: +1% hingga +3.5%)
- Prototype 4: App Riuh — viral ~1–2 kali seminggu, boost & influencer berkesan untuk kedai hari tu, post rival sambung teaser liga
- Prototype 3: ranking mingguan ikut cawan × gred, No. 1 naik liga, rival tak curi customer, 4 upgrade × 3 tahap (RM150–1,500), Liga Taman → Daerah
- Prototype 2: bahan dari Pasar (stok terhad, luput), harga jual kekal ikut gred (tak ikut harga pasar), test Lab = 1 unit setiap bahan + tunai kos asas × 2, 5 test sehari, stor 200 (asal 80, dinaikkan 28 Nov 2026), Hari 1 dapat stok percuma, drink habis cuma hilang jualan (tiada denda reputasi)
