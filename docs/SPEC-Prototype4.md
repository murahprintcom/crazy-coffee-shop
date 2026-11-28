# Crazy Coffee Shop — Spec Prototype 4 ("App Riuh")

_v0.2 (muktamad, SIAP 28 Nov 2026 — tinggal playtest phone) · 28 Nov 2026 · Rujukan: GDD v0.4 §7, Ekonomi & Ketagihan v0.2 §A5/B5, SPEC Prototype 3_

> P1 Lab, P2 Pasar & Stok, P3 Rival & Liga dah siap. Prototype 4 tambah **media sosial dalam game — app "Riuh"** (nama original, bukan platform sebenar): customer post pasal drink kita, post boleh jadi **VIRAL**, dan pemain boleh **boost post** atau **upah influencer**.

## 0. Matlamat prototype
Buktikan SATU benda: **adakah tengok orang "post" pasal drink kita buat pemain rasa bangga / geram, dan nak cipta drink yang lebih gila?**

Sekarang "Hype" cuma satu nombor 🔥. P4 bagi Hype **muka**: post, like, komen, viral.

**Ujian kejayaan:** bagi 3 orang main 30 minit (≥ 7 hari dalam game) tanpa diajar. Berjaya kalau:
- sekurang-kurangnya 2 orang buka app Riuh sendiri lebih dari sekali dan ketawa / komen pasal post,
- sekurang-kurangnya 1 orang sengaja masukkan drink CRAZY tinggi dalam menu "sebab nak viral",
- sekurang-kurangnya 1 orang cuba boost post atau upah influencer dan faham risikonya.

## 1. Dalam skop / Luar skop
**Dalam skop**
- **Skrin app Riuh** (gaya phone dalam phone): feed post terkini (7 hari), ikon kecil di Lab / Ringkasan Hari dengan tanda bilangan post baru.
- **Post auto** setiap hujung hari, dari customer yang beli / tak puas hati:
  - JACKPOT → puji gila-gila, Steady → puji biasa, Viral Roast → meme / roast, Flop → kutuk, HABIS → merungut.
  - Setiap post: nama samaran customer (dijana, original), avatar jenis customer, drink, ayat (dari JSON), bilangan ❤️ like.
- **VIRAL:** setiap post ada peluang viral ikut CRAZY drink + Hype semasa. Post viral → Hype melonjak + pengunjung esok bertambah (§4).
- **Boost post** (duit): tolak satu post hari ni ke lebih ramai orang → peluang viral naik.
- **Upah influencer** (duit lebih besar): influencer datang esok & review drink terbaik dalam menu. Gred tinggi = post viral positif; gred rendah = roast teruk (reputasi jatuh). Duit vs risiko.
- **Rival pun post** dalam feed (drink baru mereka, sindiran ringan) — sambung teaser rival P3.
- Ringkasan Hari: baris "📱 Riuh: 4 post baru · 1 VIRAL! 🔥+12".

**Luar skop (prototype seterusnya)**
Copycat (rival tiru drink viral), balas komen, follower kekal, cerita/ending, staf, cawangan, mini-game, Liga Bandar, monetisasi sebenar.

## 2. Keputusan (dijawab Hemsem, 28 Nov 2026 — lihat §12)
1. **Viral** = Hype melonjak **dan** pengunjung esok bertambah (×1.15), supaya rasa betul-betul "laku".
2. **Boost post + upah influencer** dua-dua ada (duit kecil vs duit besar + risiko).
3. **Post kutuk** (Flop / HABIS) tolak sikit reputasi — kecil, supaya ada sebab jaga kualiti, tapi tak menghukum.
4. Feed simpan **7 hari** terakhir (lebih lama dibuang supaya save tak besar).

## 3. Fail data (sumber kebenaran — JANGAN hardcode nombor)
- **BARU** `public/data/ccs_riuh.json`:
  ```json
  {
    "postsPerDay": [3, 6],
    "postChance": {"JACKPOT": 0.35, "Steady": 0.08, "Viral Roast": 0.4, "Flop": 0.2, "habis": 0.15},
    "likes": {"base": [5, 40], "perHype": 2, "viralMult": 25},
    "viral": {"baseChance": 0.03, "perCrazy": 0.002, "perHype": 0.002, "maxChance": 0.4,
              "hypeGain": 12, "visitorMult": 1.15, "visitorDays": 1},
    "negative": {"reputationPerPost": -0.5},
    "boost": {"price": 40, "chanceMult": 2.5, "maxPerDay": 1},
    "influencer": {"price": 250, "visitorMult": 1.3, "goodGrades": ["SSS","SS","S","A"], "hypeGain": 20, "badReputation": -12},
    "feedDays": 7
  }
  ```
  _(Nombor awal; dilaras dengan bot dalam M23.)_
- `ccs_text_bm.json` — ayat post ikut kuadran (banyak variasi, BM santai + slang), nama samaran (gabungan rawak), ayat influencer, ayat rival.

## 4. Sistem Riuh
### 4.1 Post harian
- Hujung hari: untuk setiap lawatan, peluang jadi post = `postChance[kuadran]`; ambil paling banyak `postsPerDay` (rawak dari seed).
- Like = rawak(`likes.base`) + Hype × `perHype`; post viral × `viralMult`.

### 4.2 Viral
- Peluang viral setiap post = `baseChance + CRAZY × perCrazy + Hype × perHype` (had `maxChance`), × `boost.chanceMult` kalau di-boost.
- Paling banyak **1 post viral sehari**. Kesan: Hype + `hypeGain`, pengunjung esok × `visitorMult`.
- Post viral jenis roast (Viral Roast) tetap kena tolakan reputasi Viral Roast sedia ada (P1).

### 4.3 Boost post
- Di skrin Riuh, butang "🚀 Boost RM40" pada post hari ni (1 sehari). Kesan dikira masa post dibuat — jadi boost ialah untuk **post esok**: "Boost post esok" (bayar hari ni, peluang viral esok ×2.5).

### 4.4 Influencer
- Butang "🤳 Upah Influencer RM250" (sekali sehari, kesan esok). Esok: pengunjung × `visitorMult`; influencer pilih drink gred tertinggi dalam menu:
  - gred dalam `goodGrades` → post viral positif (Hype + `hypeGain`),
  - lain → roast (reputasi + `badReputation`), post viral negatif.

## 5. Skrin Riuh
```
┌ 📱 RIUH ──────── 🔥 Hype 34 ┐
│ [🚀 Boost esok RM40] [🤳 Influencer RM250] │
│ ───────────────────────────── │
│ 🟣 @kakmahJB · Makcik · 2j    │
│ "Mangga Cheese Foam ni sedap  │
│  macam kuih raya!"  ❤️ 128    │
│ 🔥 VIRAL ─────────────────── │
│ 🟢 @budakmotor99 · Mat Motor  │
│ "Budu dalam kopi?? 😂 korang  │
│  kena try"  ❤️ 2.4k           │
└───────────────────────────────┘
```
- Avatar = sprite kecil jenis customer. Post viral ada lencana 🔥 VIRAL & berkelip.
- Hari ni di atas; senarai boleh scroll (◀ ▶ halaman).

## 6. Perubahan pada skrin sedia ada
- **Lab:** butang 📱 di bar atas, dengan bulatan merah bilangan post belum dibaca.
- **Ringkasan Hari:** baris Riuh + kalau viral, banner kecil "🔥 VIRAL!".
- **Simulasi hari:** pengunjung × pengganda viral/influencer esok.

## 7. Aliran skrin
```
Pasar → Lab ⇄ 📱 Riuh → Menu → Kedai → Ringkasan Hari (📱 post baru) → [Ahad] Minggu → Pasar
```

## 8. Art & juice
- Bingkai "phone" pixel untuk skrin Riuh, avatar customer kecil (dari sprite sedia ada), ikon ❤️ & 🔥.
- Notifikasi "ting!" bila post viral; like bertambah dengan animasi.

## 9. Simpan (save)
Tambah ke `GameState`: `riuh` = { posts (7 hari), unread, boostTomorrow, influencerTomorrow, viralVisitorMult }. Save P3 lama: feed kosong.

## 10. Syarat siap (acceptance)
- [x] Semua test P1–P3 lulus + test baru Riuh
- [x] Post sama selepas refresh (seed); feed simpan 7 hari sahaja
- [x] Viral betul-betul tambah Hype & pengunjung esok
- [x] Boost & influencer tolak duit, kesan hari tu betul (keputusan M21); influencer roast bila gred rendah
- [x] Post kutuk tolak reputasi sikit (−0.5 setiap post)
- [x] **Bot 28 hari:** ekonomi P3 tak rosak (tiada bankrap, naik liga masih munasabah)
- [x] Semua teks dari JSON; tiada nama/logo platform sebenar
- [x] Pautan main dikemas kini

- [ ] Main 1–2 minggu di phone sebenar tanpa error _(Hemsem)_

## 11. Risiko
- Post berulang → bosan: perlukan banyak variasi ayat (sekurang-kurangnya 6 setiap kuadran).
- Viral terlalu kerap → Hype maksimum cepat: had 1 viral sehari + laras dengan bot.

## 12. Keputusan Hemsem (dijawab 28 Nov 2026)
| # | Soalan | Jawapan |
|---|---|---|
| 0 | Fokus Prototype 4 | **App Riuh** (media sosial dalam game) |
| 1 | Kesan post VIRAL | **Hype +12 dan pengunjung esok ×1.15** |
| 2 | Guna duit untuk Riuh | **Boost post (RM40) + upah influencer (RM250, risiko roast)** |
| 3 | Kesan post kutuk | **Tolak reputasi sikit** (−0.5 setiap post) |
| 4 | Bilangan post | **3–6 sehari**, feed simpan 7 hari |

## 13. Susunan kerja (milestone)
Sambung dari P3 (M13–M18):
1. **M19 Data & teras Riuh:** `ccs_riuh.json`, `src/core/riuh.ts` (post, like, viral, kesan) + test. _(Siap 28 Nov 2026. Hanya post JACKPOT/Steady/Viral Roast boleh viral; post kutuk (Flop/HABIS) tak viral. 6–7 ayat setiap jenis post. Skrin dalam M20.)_
2. **M20 Skrin Riuh:** feed, avatar, lencana viral, butang 📱 & tanda belum baca. _(Siap 28 Nov 2026. Butang 📱 terapung di kiri atas Lab dengan bulatan merah; 5 post sehalaman; post kutuk merah, viral ungu berkelip, post baru tanda "BARU". Ruang butang Boost/Influencer disediakan untuk M21.)_
3. **M21 Boost & influencer:** beli, kesan esok, roast + test. _(Siap 28 Nov 2026. Diubah sikit: boost & influencer dibeli di Riuh pada waktu pagi dan berkesan untuk **kedai hari tu** (bukan esok) — lebih mudah difahami. Review influencer dikira sebagai viral hari tu; roast tak bagi hype atau pengunjung tambahan.)_
4. **M22 Ringkasan & rival post:** baris Riuh dalam ringkasan, post rival, notifikasi viral. _(Siap 28 Nov 2026. Rival post pengumuman drink baru esok (sambung teaser P3) + sindiran ~35% sehari; kad teal dengan logo rival. Ringkasan: "📱 Riuh: N post baru · 🔥 VIRAL! (+12 hype)", baris keputusan influencer, bunyi bila viral.)_
5. **M23 Imbang & juice:** bot 28 hari, laras nombor, banyak ayat post, animasi. _(Siap 28 Nov 2026. Nombor asal terlalu murah hati: viral 2.3×/minggu, Hype ~83 hari 28, naik liga ≤14 hari 17/20. Dilaras: viral baseChance 0.01, perCrazy 0.0015, perHype 0.001, maxChance 0.25, hypeGain 8 → viral ~1.2×/minggu, Hype ~46, naik liga 12/20, tiada bankrap walaupun upah influencer setiap 5 hari. Juice: kad meluncur masuk, like naik dari 0, bingkai viral berkilau.)_
6. **M24 Polish & terbit:** ujian phone, pautan main, kemas kini GDD/Ekonomi. _(Siap 28 Nov 2026: Claude main 14 hari dalam browser (Lab dramatik, Riuh setiap hari, boost & influencer, 2 Ringkasan Minggu) tanpa ralat — 4 viral, influencer puji; build /ccs/ muat 24 fail; tinggal Hemsem uji di phone sebenar.)_
