// Liga & rival (SPEC Prototype 3 §4). TULEN: tiada Phaser, tiada DOM.
// Semua nombor dari ccs_league.json. Rawak dari seed save (refresh = keputusan sama).

import type { LeagueData } from '../data/types';
import type { DayResult } from './daySim';
import type { GameState } from './lab';
import { dayRng } from './market';
import { randInt } from './random';
import { roundHalfEven, roundTo } from './recipe';

/** Id khas untuk kedai pemain dalam senarai ranking. */
export const PLAYER = 'player';

/** Garam seed supaya rawak liga tak sama dengan rawak pasar. */
const LEAGUE_SALT = 0x2c1b3c6d;

export interface LeagueState {
  /** Liga semasa (cth "taman"). */
  league: string;
  /** Minggu ke berapa dalam liga ni (mula 1). */
  week: number;
  /** Mata Liga pemain minggu ni (belum dibundar). */
  points: number;
  /** Mata setiap rival minggu ni. */
  rivalPoints: Record<string, number>;
  /** Hari baki "drink baru" setiap rival (0 = tiada). */
  rivalBoost: Record<string, number>;
  /** Rival yang umum drink baru untuk ESOK (teaser), atau null. */
  rivalNews: string | null;
  /** Kedudukan pemain semalam (untuk anak panah naik/turun). 0 = belum ada. */
  lastRank: number;
  /** Untung bersih minggu ni (RM). */
  weekNet: number;
  /** Cawan terjual setiap drink minggu ni. */
  weekSold: Record<string, number>;
}

/** Liga baru. `start` = econ.league (liga permulaan, cth "taman"). */
export function newLeagueState(start: string): LeagueState {
  return { league: start, week: 1, points: 0, rivalPoints: {}, rivalBoost: {}, rivalNews: null, lastRank: 0, weekNet: 0, weekSold: {} };
}

export interface Standing {
  id: string;
  points: number;
}

/** Mata Liga satu hari = Σ cawan terjual × gradePoints[gred drink]. */
export function dayPoints(result: Pick<DayResult, 'soldBy'>, tested: GameState['tested'], data: LeagueData): number {
  let pts = 0;
  for (const [id, cups] of Object.entries(result.soldBy)) {
    const gred = tested[id]?.gred;
    pts += cups * (gred ? data.gradePoints[gred] : 0);
  }
  return pts;
}

/** Senarai ranking minggu ni, tinggi ke rendah. Seri: pemain di depan (lebih adil rasa). */
export function standings(ls: LeagueState, data: LeagueData): Standing[] {
  const rows: Standing[] = [{ id: PLAYER, points: roundHalfEven(ls.points) }];
  for (const id of data.leagues[ls.league].rivals) rows.push({ id, points: roundHalfEven(ls.rivalPoints[id] ?? 0) });
  return rows.sort((a, b) => b.points - a.points || Number(b.id === PLAYER) - Number(a.id === PLAYER));
}

export function playerRank(ls: LeagueState, data: LeagueData): number {
  return standings(ls, data).findIndex((s) => s.id === PLAYER) + 1;
}

export interface WeekResult {
  week: number;
  league: string;
  table: Standing[];
  rank: number;
  /** Naik ke liga ni (null kalau tak naik / dah liga terakhir). */
  promotedTo: string | null;
  /** Untung bersih sepanjang minggu (RM). */
  net: number;
  /** Drink paling laris minggu ni (id) & bilangan cawan. */
  bestSeller: string | null;
  bestSellerCups: number;
}

/** Statistik hari untuk ringkasan minggu (pilihan). */
export interface DayStats {
  net: number;
  soldBy: Record<string, number>;
}

export interface LeagueDaySummary {
  /** Mata pemain hari ni. */
  gained: number;
  /** Mata setiap rival hari ni. */
  rivalGained: Record<string, number>;
  rank: number;
  /** Beza mata dengan kedai di atas (0 kalau No. 1). */
  gapAbove: number;
  /** Rival yang umum drink baru untuk esok. */
  newsTomorrow: string | null;
  /** Ada kalau minggu tamat hari ni. */
  week: WeekResult | null;
}

/**
 * Hujung hari untuk liga. UBAH `ls`.
 * `day` = hari yang baru tamat; `weekday` = hari dalam minggu untuk hari tu (0 = Isnin).
 */
export function leagueDayEnd(
  ls: LeagueState,
  playerGained: number,
  day: number,
  weekday: number,
  seed: number,
  data: LeagueData,
  stats?: DayStats,
): LeagueDaySummary {
  const rng = dayRng(seed ^ LEAGUE_SALT, day);
  const lg = data.leagues[ls.league];
  if (stats) {
    ls.weekNet = (ls.weekNet ?? 0) + stats.net;
    ls.weekSold ??= {};
    for (const [id, n] of Object.entries(stats.soldBy)) ls.weekSold[id] = (ls.weekSold[id] ?? 0) + n;
  }

  // Drink baru yang diumum semalam mula hari ni
  if (ls.rivalNews && lg.rivals.includes(ls.rivalNews)) ls.rivalBoost[ls.rivalNews] = data.rivals[ls.rivalNews].newDrinkDays;
  ls.rivalNews = null;

  ls.points += playerGained;
  const rivalGained: Record<string, number> = {};
  for (const id of lg.rivals) {
    const r = data.rivals[id];
    const boosted = (ls.rivalBoost[id] ?? 0) > 0;
    const pts = randInt(rng, r.basePoints[0], r.basePoints[1]) * (1 + r.growthPerWeek * (ls.week - 1)) * lg.strength * (boosted ? r.newDrinkBoost : 1);
    rivalGained[id] = pts;
    ls.rivalPoints[id] = (ls.rivalPoints[id] ?? 0) + pts;
    if (boosted) ls.rivalBoost[id] -= 1;
  }

  const table = standings(ls, data);
  const rank = table.findIndex((s) => s.id === PLAYER) + 1;
  const gapAbove = rank > 1 ? table[rank - 2].points - table[rank - 1].points : 0;

  // Minggu tamat?
  let week: WeekResult | null = null;
  if (weekday === data.weekEndWeekday) {
    const promotedTo = rank === 1 ? lg.next : null;
    let bestSeller: string | null = null;
    for (const [id, n] of Object.entries(ls.weekSold ?? {})) if (bestSeller === null || n > ls.weekSold[bestSeller]) bestSeller = id;
    week = {
      week: ls.week,
      league: ls.league,
      table,
      rank,
      promotedTo,
      net: roundTo(ls.weekNet ?? 0, 2),
      bestSeller,
      bestSellerCups: bestSeller ? ls.weekSold[bestSeller] : 0,
    };
    // Minggu baru: reset mata; naik liga = mula minggu 1 di liga baru
    ls.points = 0;
    ls.weekNet = 0;
    ls.weekSold = {};
    ls.rivalPoints = {};
    ls.rivalBoost = {};
    ls.lastRank = 0;
    if (promotedTo) {
      ls.league = promotedTo;
      ls.week = 1;
    } else {
      ls.week += 1;
    }
  } else {
    ls.lastRank = rank;
  }

  // Teaser: rival mana keluar drink baru esok (paling banyak satu)
  const nextRivals = data.leagues[ls.league].rivals;
  for (const id of nextRivals) {
    if ((ls.rivalBoost[id] ?? 0) > 0) continue;
    if (rng() < data.rivals[id].newDrinkChance) {
      ls.rivalNews = id;
      break;
    }
  }

  return { gained: playerGained, rivalGained, rank, gapAbove, newsTomorrow: ls.rivalNews, week };
}
