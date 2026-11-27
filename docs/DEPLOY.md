# Cara Upload Crazy Coffee Shop ke gilagames.com/ccs/

Panduan ringkas untuk Hemsem. Tak perlu faham code.

## 1. Sediakan fail (di komputer)

Buka Terminal dalam folder projek, jalankan satu-satu:

```
npm test
```
Pastikan keluar **Tests ... passed** (semua lulus). Kalau ada yang gagal, jangan upload — minta Claude Code betulkan dulu.

```
npm run build
```
Ini hasilkan folder **`dist/`**. Semua fail game ada dalam folder ni.

## 2. Semak sendiri sebelum upload (pilihan, tapi digalakkan)

```
npm run preview:ccs
```
Buka **http://localhost:4199/ccs/** di browser. Ini meniru keadaan sebenar di `gilagames.com/ccs/`. Main sekejap. Tekan `Ctrl + C` dalam Terminal untuk berhenti.

## 3. Upload

1. Login ke panel hosting gilagames.com (cPanel → **File Manager**, atau guna FTP seperti FileZilla).
2. Pergi ke folder laman web (biasanya `public_html`).
3. Buat folder baru bernama **`ccs`** (kalau belum ada).
4. Upload **ISI** folder `dist/` ke dalam `public_html/ccs/` — bukan folder `dist` itu sendiri.
   Selepas upload, dalam `public_html/ccs/` patut ada:
   ```
   index.html
   manifest.webmanifest
   icon-36.png, icon-180.png, icon-504.png
   assets/   (fail .js dan gambar sprite)
   data/     (fail JSON resepi, ekonomi, customer, teks)
   ```
5. Buka **https://gilagames.com/ccs/** di phone. Siap! 🎉

## 4. Bila update versi baru

- Ulang langkah 1 dan 3. **Padam fail lama dalam `assets/`** dulu sebelum upload yang baru (nama fail `.js` berubah setiap build, fail lama cuma membazir ruang).
- Save pemain (dalam browser mereka) **tidak hilang** bila update.
- Kalau phone masih tunjuk versi lama: tutup tab dan buka semula, atau refresh.

## 5. Tips phone

- **Add to Home Screen:** di Chrome (Android) tekan ⋮ → *Add to Home screen*; di Safari (iPhone) tekan butang Share → *Add to Home Screen*. Game akan ada ikon cawan sendiri dan buka skrin penuh.
- Game ni **portrait** (pegang phone tegak).
- Bunyi hanya keluar selepas tekan skrin kali pertama (peraturan browser phone). Boleh matikan dalam ⚙ → Bunyi.

## Masalah biasa

| Masalah | Punca & cara betulkan |
|---|---|
| Skrin hitam kosong | Fail tak lengkap. Pastikan folder `assets/` dan `data/` ikut di-upload. |
| "404" untuk fail `.json` | Upload folder `data/` sekali. |
| Game lama masih keluar | Refresh / buka tab baru. |
| Nak padam save sendiri | Dalam game: ⚙ → Reset game. |
