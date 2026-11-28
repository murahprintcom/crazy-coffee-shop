# Aset jenama Crazy Coffee Shop

- `ccs_logo_original.jpg` — **logo rasmi** (dari Hemsem, 28 Nov 2026), 2000×1091, latar terang. Simpan fail ini sebagai sumber untuk kegunaan masa hadapan (ikon app, banner gilagames.com, kad share, poster).
- `public/assets/brand/logo_title.png` — versi untuk skrin mula game: latar dibuang (telus) & dikecilkan ke 750 px lebar (= 250 px dunia × ZOOM 3, jadi 1 piksel gambar = 1 piksel skrin).

Jana semula versi game (contoh lepas tukar logo asal):
```
powershell -ExecutionPolicy Bypass -File scripts/make-logo.ps1
```
Pilihan: `-Width 750` (lebar), `-Tol 64` (toleransi buang latar).

Nota art: logo ni **bukan pixel art** dan tak ikut palette game — itu pengecualian yang diluluskan Hemsem untuk logo jenama sahaja. Semua sprite dalam game kekal pixel art + palette (lihat `docs/ART-DIRECTION.md`).
