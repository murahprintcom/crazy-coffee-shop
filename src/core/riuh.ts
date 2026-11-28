// App Riuh (SPEC Prototype 4 §4). TULEN: tiada Phaser, tiada DOM.
// Post dijana setiap hujung hari dari lawatan customer; ada peluang VIRAL.
// Semua nombor dari ccs_riuh.json; ayat & nama samaran dipilih ikut indeks (teks dalam ccs_text_bm.json).

import type { RiuhData } from '../data/types';
import type { DayResult } from './daySim';
import type { GameState } from './lab';
import { dayRng } from './market';
import { randInt, weightedIndex } from './random';
import { roundHalfEven, roundTo } from './recipe';

/** Garam seed supaya rawak Riuh tak sama dengan pasar & liga. */
const RIUH_SALT = 0x7a3d91c5;

/** Jenis post: kuadran drink yang dibeli, atau 'habis'. */
export type PostKind = 'JACKPOT' | 'Steady' | 'Viral Roast' | 'Flop' | 'habis';

export interface Post {
  /** Hari post dibuat. */
  day: number;
  customerId: string;
  /** Indeks nama samaran (riuh.handles[customerId]) + nombor di belakang. */
  handle: number;
  handleNum: number;
  kind: PostKind;
  drinkId: string;
  /** Indeks ayat dalam riuh.posts[kind]. */
  text: number;
  likes: number;
  viral: boolean;
}

export interface RiuhState {
  /** Post 7 hari terakhir, terbaru di depan. */
  posts: Post[];
  /** Bilangan post belum dibaca (untuk bulatan merah 📱). */
  unread: number;
  /** Pengganda pengunjung untuk HARI INI (dari viral / influencer semalam). */
  visitorMult: number;
}

export function newRiuhState(): RiuhState {
  return { posts: [], unread: 0, visitorMult: 1 };
}

export interface RiuhDaySummary {
  /** Post baru hari ni. */
  posts: Post[];
  viral: Post | null;
  hypeGain: number;
  reputationDelta: number;
  /** Pengganda pengunjung esok. */
  visitorMultTomorrow: number;
}

/** Peluang satu post jadi viral (had maxChance). */
export function viralChance(crazy: number, hype: number, data: RiuhData): number {
  const V = data.viral;
  return Math.min(V.maxChance, V.baseChance + crazy * V.perCrazy + hype * V.perHype);
}

/**
 * Hujung hari: jana post dari lawatan hari ni, tentukan viral, kira kesan.
 * UBAH `state` (riuh.posts, unread, hype, reputasi, pengunjung esok).
 * Panggil SELEPAS applyDayEnd (hype dah dikemas kini); `day` = hari yang baru tamat.
 */
export function riuhDayEnd(
  state: GameState,
  result: Pick<DayResult, 'visits'>,
  day: number,
  data: RiuhData,
  handleCounts: Record<string, number>,
  textCounts: Record<PostKind, number>,
  econ: { hypeMax: number; reputationRange: [number, number] },
): RiuhDaySummary {
  const rng = dayRng(state.marketSeed ^ RIUH_SALT, day);
  const rs = state.riuh;

  // Calon: lawatan yang beli (ikut kuadran) atau kecewa sebab HABIS
  const cands = result.visits
    .filter((v) => v.drinkId && (v.outcome === 'bought' || v.outcome === 'habis'))
    .map((v) => ({ v, kind: (v.outcome === 'habis' ? 'habis' : v.commentGroup) as PostKind }));
  const weights = cands.map((c) => data.postChance[c.kind] ?? 0);

  // Pilih N post (berwajaran, tanpa ulang)
  const n = randInt(rng, data.postsPerDay[0], data.postsPerDay[1]);
  const posts: Post[] = [];
  for (let k = 0; k < n; k++) {
    const i = weightedIndex(weights, rng);
    if (i < 0) break;
    weights[i] = 0;
    const { v, kind } = cands[i];
    const base = randInt(rng, data.likes.base[0], data.likes.base[1]);
    posts.push({
      day,
      customerId: v.customerId,
      handle: Math.floor(rng() * Math.max(1, handleCounts[v.customerId] ?? 1)),
      handleNum: randInt(rng, 1, 99),
      kind,
      drinkId: v.drinkId!,
      text: Math.floor(rng() * Math.max(1, textCounts[kind] ?? 1)),
      likes: base + roundHalfEven(state.hype * data.likes.perHype),
      viral: false,
    });
  }

  // Viral: paling banyak satu sehari, hanya jenis positif / meme
  let viral: Post | null = null;
  for (const p of posts) {
    if (viral || !data.viralKinds.includes(p.kind)) continue;
    const crazy = state.tested[p.drinkId]?.crazy ?? 0;
    if (rng() < viralChance(crazy, state.hype, data)) {
      p.viral = true;
      p.likes *= data.likes.viralMult;
      viral = p;
    }
  }

  // Kesan: hype viral, reputasi dari post kutuk, pengunjung esok
  const hypeGain = viral ? data.viral.hypeGain : 0;
  state.hype = Math.min(econ.hypeMax, state.hype + hypeGain);
  const negatives = posts.filter((p) => data.negativeKinds.includes(p.kind)).length;
  const reputationDelta = roundTo(negatives * data.negative.reputationPerPost, 2);
  const [repMin, repMax] = econ.reputationRange;
  state.reputation = Math.max(repMin, Math.min(repMax, state.reputation + reputationDelta));
  const visitorMultTomorrow = viral ? data.viral.visitorMult : 1;
  rs.visitorMult = visitorMultTomorrow;

  // Feed: post baru di depan; buang yang lebih lama dari feedDays
  rs.posts = [...posts, ...rs.posts].filter((p) => p.day > day - data.feedDays);
  rs.unread += posts.length;

  return { posts, viral, hypeGain, reputationDelta, visitorMultTomorrow };
}

/** Tandakan semua post dah dibaca. */
export function markRead(rs: RiuhState): void {
  rs.unread = 0;
}

/** Format bilangan like: 950 -> "950", 2400 -> "2.4k", 15000 -> "15k". */
export function fmtLikes(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return k < 10 ? `${roundTo(k, 1)}k` : `${roundHalfEven(k)}k`;
}
