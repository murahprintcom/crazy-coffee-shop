# Crazy Coffee Shop — Art Direction v0.1

Panduan untuk Claude Code jana sprite secara programmatik (pixel grid → PNG). Ikut panduan ni supaya semua asset nampak satu keluarga.

## 1. Gaya
- **16-bit pixel art**, rasa SNES / Stardew Valley, tapi lebih cerah dan lawak.
- **Mood:** kedai kopi Malaysia yang meriah dan sedikit huru-hara. Hangat (kayu, kopi, lampu kuning) + warna pop untuk drink gila.
- **Outline:** 1px, guna warna gelap palette (bukan hitam tulen) — `#2b1d1a`.
- **Shading:** maksimum 3 tona bagi setiap warna (gelap, asas, terang). Cahaya datang dari **atas kiri**.
- **Tiada anti-aliasing, tiada gradient, tiada blur.** Scale pixel-perfect sahaja (nearest-neighbour).
- **Tiada logo, nama, maskot atau warna jenama sebenar** (termasuk rival dan bahan seperti malt coklat).

## 2. Palette (32 warna, guna INI SAHAJA)
```
Gelap & neutral : #2b1d1a #4a3228 #6b4a3a #8f6b55 #b8937a #e0c4a8 #f6eadb #ffffff
Kopi & kayu     : #3d2416 #5c3a21 #7d5230 #a8723f
Merah & oren    : #8c2a2a #c94a3a #f07a4a #ffb470
Kuning & krim   : #e0a82e #ffd75e #fff1a8
Hijau           : #2f5a3a #4f8a4a #8cc45a #cfe88a
Biru & teal     : #1f3d5c #2f6a8a #4fa8b8 #a8e0e0
Ungu & pink     : #5a2f6a #9a4a8a #e07aa8 #ffc4d8
UI gelap        : #1a1424
```
Simpan sebagai `assets/palette.json`. Skrip jana sprite mesti tolak warna luar palette.

## 3. Saiz standard
- **Resolusi game:** 480×270, scale integer (×2, ×3, ×4) ikut skrin.
- **Ikon bahan:** 16×16
- **Cawan/drink:** 24×32 (ada 4 variasi bentuk)
- **Karakter (barista, customer):** 16×32, 4 frame jalan + 1 frame idle + 1 frame reaksi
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
- **Berbuih:** gelas tinggi dengan gelembung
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
