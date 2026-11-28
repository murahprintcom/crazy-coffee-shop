# Crazy Coffee Shop — Art Direction v0.2

Panduan untuk Claude Code jana sprite secara programmatik (pixel grid → PNG). Ikut panduan ni supaya semua asset nampak satu keluarga.

> **v0.2 (27 Nov 2026):** Hemsem pilih **Gaya C "Retro Hangat"** dari proposal (`docs/style-proposal/`) dan palette baru **"Pasar Malam"** yang lebih meriah. Watak kini 20×36.

## 1. Gaya — "Retro Hangat"
- **16-bit pixel art**, rasa SNES / Stardew Valley, tapi lebih cerah dan lawak. **Warna mesti vibrant dan meriah.**
- **Watak:** badan langsing (kepala ~1/3 tinggi), muka ringkas (mata 1×2, pipi merah jambu), aksesori jelas untuk kenal jenis customer.
- **Mood:** kedai kopi Malaysia yang meriah dan sedikit huru-hara. Hangat (kayu, kopi, lampu kuning) + warna pop untuk drink gila.
- **Outline:** 1px, warna gelap palette (bukan hitam tulen) — `#1a1024`.
- **Shading:** maksimum 3 tona bagi setiap warna (gelap, asas, terang). Cahaya datang dari **atas kiri**.
- **Tiada anti-aliasing, tiada gradient, tiada blur.** Scale pixel-perfect sahaja (nearest-neighbour).
- **Tiada logo, nama, maskot atau warna jenama sebenar** (termasuk rival dan bahan seperti malt coklat).

## 2. Palette "Pasar Malam" (guna INI SAHAJA)
14 warna asas × 3 tona (bayang / asas / terang) + outline + putih. Sumber kebenaran: `src/ui/palette.ts` (nama: `red`, `redDark`, `redLight`, ...).
```
Outline / UI gelap : #1a1024      Putih : #ffffff
            bayang   asas     terang
Merah     : #b0122f #ff2e4c #ff8a8a
Oren      : #c8500e #ff8a1f #ffc06b
Kuning    : #d49a00 #ffd81f #fff38a
Lime      : #3d9a1c #7be33a #c6ff7a
Hijau     : #0d6b3a #1fae4f #5fe08a
Teal      : #0a7f86 #18c6c0 #8af2ea
Biru      : #1a33a8 #2f6bff #8ab4ff
Ungu      : #4b1a9c #8a3cf0 #c79bff
Pink      : #c21f77 #ff5fb4 #ffc0e3
Kulit     : #d9814f #ffc08a #ffe3c4
Sawo      : #8a4a22 #c27a3c #e8aa6a
Coklat    : #3a1a0c #6b3418 #9a5a2c
Krim      : #e0b87a #fff1c9 #ffffff
Kelabu    : #4a4f66 #8b93ad #c9cfe0
```
`npm run sprites` simpan salinan ke `public/assets/palette.json` dan **tolak** apa-apa warna luar palette.

## 3. Saiz standard
- **Resolusi game:** 270×480 (portrait), scale ikut skrin.
- **Ikon bahan:** 16×16
- **Cawan/drink:** 24×32, 4 bentuk, setiap satu 3 lapisan: `_liquid` & `_topping` (topeng putih, diwarnakan dalam game) + `_front`
- **Karakter (barista, customer):** **20×36**, customer: idle + 4 frame jalan + reaksi; barista: idle, kacau ×4, minum, 5 reaksi
- **Bubble / ikon kecil:** 8×8
- **Tile lantai/dinding:** 16×16
- **UI panel:** 9-slice dari tile 8×8
- **Font:** pixel font 8px (cadangan: tulis bitmap font sendiri, atau guna font pixel berlesen OFL)

## 4. Senarai sprite untuk Prototype 1
### Ikon bahan (36 × 16×16)
- **Base (11):** cawan espresso kecil, uncang teh, serbuk matcha, kotak susu, kelapa terbelah, botol soda, tin malt (generic, tanpa jenama), kotak susu soya, mangkuk santan, batang tebu, botol susu kambing
- **Flavour (14):** botol gula melaka, daun pandan, durian, mangga, strawberry, kurma, cili padi, sambal belacan, petai, salmon, kimchi, botol budu, mangkuk rempah, limau kasturi
- **Topping (11):** krim keju, buttercream, pearl perang, crystal boba jernih, jeli kopi, keropok lekor, serunding, kacang tanah, cendol hijau, scoop ais krim, ikan bilis

### Cawan (4 bentuk × warna dinamik)
- **Panas:** mug dengan wap
- **Ais:** cawan plastik lutsinar dengan ketulan ais
- **Blended:** cawan tinggi dengan kubah krim
- **Foam:** gelas tinggi dengan gelembung
- Warna air dalam cawan = campuran warna base + flavour (kira dalam code, ambil warna palette terdekat). Topping dilukis di atas.
- Gred SSS: cawan berkilau (2 frame sparkle).

### Karakter
- **Barista:** apron, 6 ekspresi reaksi (SSS teruja, SS/S gembira, A/B ok, C/D keliru, F muntah hijau 🤢)
- **4 customer:** Budak Office, Student U, Makcik, Mat Motor (rujuk `spriteHint` dalam `ccs_customers.json`)
- Bubble emoji 8×8 di atas kepala: ❤️ 😋 😐 🤢 💸 🤯

### Latar
- **Lab Rasa:** meja kerja, rak bahan, papan kapur
- **Kedai:** kaunter, 2 meja, pintu, papan menu, tingkap jalan
- **Recipe Book:** halaman buku lama, 90 slot (siluet ❓ / kad drink)

### UI
- Butang (normal/tekan), panel 9-slice, bar SEDAP (oren), bar CRAZY (ungu), ikon gred F–SSS (SSS emas berkilat, SS perak, S gangsa), ikon duit/hype/reputasi/Mata Ilmu, Radar Rasa (🟩/⬜ kotak 8×8).

## 5. Animasi & "juice" (penting untuk rasa seronok)
- Test di Lab: barista kacau (4 frame), minum, jeda 0.5s, reaksi + screen shake kecil untuk F dan SSS.
- DISCOVERY: kilat putih 2 frame, confetti pixel, kad resepi terbang masuk Recipe Book.
- Bar SEDAP/CRAZY naik dari 0 dengan easing (0.6s), angka bergulung.
- Duit masuk: syiling pixel melantun ke kaunter.

## 6. Cara kerja (untuk Claude Code)
- Semua sprite dijana oleh skrip `scripts/gen-sprites.ts` dari definisi pixel (array huruf → palette), output ke `public/assets/`.
- Satu fail definisi bagi setiap kumpulan (`ingredients.ts`, `cups.ts`, `characters.ts`), supaya senang ubah satu sprite tanpa sentuh yang lain.
- Mula dengan **placeholder** (bentuk ringkas + warna betul) untuk semua 36 bahan. Kemas yang paling kerap nampak dulu.


## Logo jenama (pengecualian)
Logo rasmi "Crazy Coffee Shop" (ilustrasi, bukan pixel art) diluluskan Hemsem pada 28 Nov 2026 untuk skrin mula & bahan promosi. Sumber: `docs/brand/ccs_logo_original.jpg`; versi game: `public/assets/brand/logo_title.png` (lihat `docs/brand/README.md`). Hanya logo dikecualikan dari peraturan palette — semua sprite lain kekal pixel art + palette.

## Gaya UI: "Sticker Komik"

Dipilih Hemsem pada 28 Nov 2026 daripada 5 cadangan (`docs/ui-proposal/index.html`). Kod: `src/ui/sticker.ts` + `src/ui/Button.ts`.
- **Butang & panel:** garis luar `outline` 2 px, bayang keras 2 px di kanan-bawah, jalur terang di atas & gelap di bawah (tona +1 / −1 hue yang sama). Semuanya dilukis di dalam kotak asal, jadi susun atur tak berubah.
- **Keadaan butang:** bila ditekan, muka butang turun ke tempat bayang. Bila dipilih, ada cincin kuning. Bila mati, jadi kelabu tanpa bayang. Teks butang ada garis luar 3 px.
- **Bar atas:** banner kuning dengan teks `outline`. **Bar bawah:** jalur ungu.
- **Latar:** jubin kopitiam versi gelap (`brownDark`, titik `brown`, bunga `tanDark`) supaya teks krim kekal jelas. Versi krim dalam cadangan ditukar kepada gelap atas sebab ini.
