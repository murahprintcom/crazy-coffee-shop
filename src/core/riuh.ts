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

/** Jenis post: kuadran drink yang dibeli, 'habis', review influencer, atau post kedai rival. */
export type PostKind = 'JACKPOT' | 'Steady' | 'Viral Roast' | 'Flop' | 'habis' | 'influencer_good' | 'influencer_bad' | 'rival_news' | 'rival_taunt';

/** customerId post rival = "rival:<id rival>". */
export const RIVAL_PREFIX = 'rival:';

/** Id "customer" khas untuk post influencer. */
export const INFLUENCER = 'influencer';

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
  /** Pengganda pengunjung untuk HARI INI (dari viral semalam). */
  visitorMult: number;
  /** Boost dibeli untuk kedai hari ni (peluang viral × chanceMult). */
  boostToday: boolean;
  /** Influencer diupah untuk kedai hari ni (pengunjung × & review hujung hari). */
  influencerToday: boolean;
}

export function newRiuhState(): RiuhState {
  return { posts: [], unread: 0, visitorMult: 1, boostToday: false, influencerToday: false };
}

export interface RiuhDaySummary {
  /** Post baru hari ni. */
  posts: Post[];
  viral: Post | null;
  hypeGain: number;
  reputationDelta: number;
  /** Pengganda pengunjung esok. */
  visitorMultTomorrow: number;
  /** Review influencer hari ni (null kalau tak diupah). */
  influencer: Post | null;
}

export type RiuhBuyResult = { ok: true; price: number } | { ok: false; reason: 'already' | 'no_money' };

function buy(state: GameState, flag: 'boostToday' | 'influencerToday', price: number): RiuhBuyResult {
  if (state.riuh[flag]) return { ok: false, reason: 'already' };
  if (state.money < price) return { ok: false, reason: 'no_money' };
  state.money = roundTo(state.money - price, 2);
  state.riuh[flag] = true;
  return { ok: true, price };
}

/** Boost post untuk kedai hari ni. UBAH `state`. */
export function buyBoost(state: GameState, data: RiuhData): RiuhBuyResult {
  return buy(state, 'boostToday', data.boost.price);
}

/** Upah influencer untuk kedai hari ni. UBAH `state`. */
export function buyInfluencer(state: GameState, data: RiuhData): RiuhBuyResult {
  return buy(state, 'influencerToday', data.influencer.price);
}

/** Pengganda pengunjung hari ni dari Riuh (viral semalam × influencer hari ni). */
export function riuhVisitorMult(rs: RiuhState, data: RiuhData): number {
  return rs.visitorMult * (rs.influencerToday ? data.influencer.visitorMult : 1);
}

/** Drink gred paling tinggi dalam menu (untuk review influencer). */
const GRADE_RANK = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F'];
export function bestMenuDrink(state: Pick<GameState, 'menu' | 'tested'>): string | null {
  const ids = state.menu.filter((id) => state.tested[id]);
  ids.sort((a, b) => GRADE_RANK.indexOf(state.tested[a].gred) - GRADE_RANK.indexOf(state.tested[b].gred));
  return ids[0] ?? null;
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

  // Influencer: review drink terbaik dalam menu — gred tinggi = viral positif, rendah = roast
  let influencer: Post | null = null;
  let influencerRep = 0;
  const best = rs.influencerToday ? bestMenuDrink(state) : null;
  if (best) {
    const good = data.influencer.goodGrades.includes(state.tested[best].gred);
    const kind: PostKind = good ? 'influencer_good' : 'influencer_bad';
    influencer = {
      day,
      customerId: INFLUENCER,
      handle: Math.floor(rng() * Math.max(1, handleCounts[INFLUENCER] ?? 1)),
      handleNum: 0,
      kind,
      drinkId: best,
      text: Math.floor(rng() * Math.max(1, textCounts[kind] ?? 1)),
      likes: randInt(rng, data.likes.base[0], data.likes.base[1]) * data.likes.viralMult * 4,
      viral: true,
    };
    if (!good) influencerRep = data.influencer.badReputation;
  }

  // Viral: paling banyak satu sehari (review influencer dikira viral hari ni), hanya jenis positif / meme
  let viral: Post | null = influencer;
  const boost = rs.boostToday ? data.boost.chanceMult : 1;
  for (const p of posts) {
    if (viral || !data.viralKinds.includes(p.kind)) continue;
    const crazy = state.tested[p.drinkId]?.crazy ?? 0;
    if (rng() < Math.min(1, viralChance(crazy, state.hype, data) * boost)) {
      p.viral = true;
      p.likes *= data.likes.viralMult;
      viral = p;
    }
  }
  if (influencer) posts.unshift(influencer);

  // Kesan: hype viral, reputasi dari post kutuk & roast influencer, pengunjung esok
  const goodViral = viral !== null && viral.kind !== 'influencer_bad';
  const hypeGain = !goodViral ? 0 : viral!.kind === 'influencer_good' ? data.influencer.hypeGain : data.viral.hypeGain;
  state.hype = Math.min(econ.hypeMax, state.hype + hypeGain);
  const negatives = posts.filter((p) => data.negativeKinds.includes(p.kind)).length;
  const reputationDelta = roundTo(negatives * data.negative.reputationPerPost + influencerRep, 2);
  const [repMin, repMax] = econ.reputationRange;
  state.reputation = Math.max(repMin, Math.min(repMax, state.reputation + reputationDelta));
  const visitorMultTomorrow = goodViral ? data.viral.visitorMult : 1;
  rs.visitorMult = visitorMultTomorrow;
  // Boost & influencer cuma untuk satu hari
  rs.boostToday = false;
  rs.influencerToday = false;

  // Feed: post baru di depan; buang yang lebih lama dari feedDays
  rs.posts = [...posts, ...rs.posts].filter((p) => p.day > day - data.feedDays);
  rs.unread += posts.length;

  return { posts, viral, hypeGain, reputationDelta, visitorMultTomorrow, influencer };
}

/**
 * Post kedai rival (selepas liga dikira): pengumuman drink baru esok (kalau ada)
 * dan kadang-kadang sindiran. UBAH `state.riuh`. Pulangkan post yang ditambah.
 */
export function addRivalPosts(
  state: GameState,
  day: number,
  rivals: readonly string[],
  newsTomorrow: string | null,
  data: RiuhData,
  textCounts: Record<PostKind, number>,
): Post[] {
  const rng = dayRng(state.marketSeed ^ RIUH_SALT ^ 0x5151, day);
  const mk = (rival: string, kind: PostKind): Post => ({
    day,
    customerId: RIVAL_PREFIX + rival,
    handle: 0,
    handleNum: 0,
    kind,
    drinkId: '',
    text: Math.floor(rng() * Math.max(1, textCounts[kind] ?? 1)),
    likes: randInt(rng, data.likes.base[0], data.likes.base[1]) * 3,
    viral: false,
  });
  const out: Post[] = [];
  if (newsTomorrow) out.push(mk(newsTomorrow, 'rival_news'));
  const others = rivals.filter((r) => r !== newsTomorrow);
  if (others.length && rng() < data.rivalPostChance) out.push(mk(others[Math.floor(rng() * others.length)], 'rival_taunt'));
  state.riuh.posts = [...out, ...state.riuh.posts];
  state.riuh.unread += out.length;
  return out;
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
