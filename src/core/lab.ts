// Logik Lab Rasa: satu "test" resepi. TULEN: tiada Phaser, tiada DOM.
// SPEC §2 (kos test), §5 (Radar), §7 (Mata Ilmu & pencapaian).

import type { EconomyData, RecipeKey } from '../data/types';
import { type Inventory, consumeRecipe, unitsOf } from './inventory';
import { type LeagueState, newLeagueState } from './league';
import { type RiuhState, newRiuhState } from './riuh';
import { type ForageState, newForageState } from './forage';
import type { MarketDay } from './market';
import { type Grade, type RecipeResult, type RecipeScorer, normRecipe, recipeId, recipeIngredients, roundTo } from './recipe';
import { type RadarResult, type TopRecipe, radar } from './radar';

export interface TestedEntry {
  recipe: RecipeKey;
  gred: Grade;
  sedap: number;
  crazy: number;
  kos: number;
  timesTested: number;
}

export interface GameState {
  day: number;
  money: number;
  hype: number;
  reputation: number;
  mataIlmu: number;
  /** Semua resepi yang pernah ditest, kunci = recipeId. */
  tested: Record<string, TestedEntry>;
  /** id resepi Top 90 yang dah dijumpai. */
  discovered: string[];
  /** Bilangan test gred F berturut-turut. */
  failStreak: number;
  achievements: string[];
  /** Bilangan petunjuk Legendary yang dah dibuka, kunci = id resepi Legendary. */
  hintsOpened: Record<string, number>;
  /** Menu kedai (id resepi), dipakai mulai M4. */
  menu: string[];
  /** Novelty setiap drink (0.5–1.0). Kekal walaupun dibuang dari menu. */
  novelty: Record<string, number>;
  /** Hari bila drink dibuang dari menu (untuk reset novelty). */
  menuRemovedDay: Record<string, number>;
  /** Event yang berlaku HARI INI (dipilih semalam sebagai teaser). */
  todayEvent: string | null;
  /** Tolakan reputasi yang akan dikenakan hujung hari ini (Viral Roast semalam). */
  pendingReputationHit: number;
  /** Bilangan test di Lab hari ini (reset bila hari baru). */
  testsToday: number;
  // ---- Prototype 2: Pasar & Stor
  /** Kelompok bahan dalam stor. */
  inventory: Inventory;
  /** Pasar hari ini (null sebelum hari pertama dibuka). */
  market: MarketDay | null;
  /** Seed rawak pasar untuk save ni (refresh = harga sama). */
  marketSeed: number;
  /** Belanja pasar hari ini (RM). */
  daySpend: number;
  /** Rugi bahan luput pagi ini (RM). */
  dayWaste: number;
  /** Tunai untuk test Lab hari ini (RM). */
  dayLabCost: number;
  /** Mata Ilmu yang didapati hari ini. */
  dayMI: number;
  // ---- Prototype 3: Liga & rival
  league: LeagueState;
  /** Tahap setiap upgrade kedai (tiada = 0). */
  upgrades: Record<string, number>;
  // ---- Prototype 4: App Riuh
  riuh: RiuhState;
  // ---- Prototype 5: Cari Bahan
  forage: ForageState;
}

export function newGameState(econ: EconomyData, marketSeed = 1): GameState {
  return {
    day: 1,
    money: econ.startMoney,
    hype: econ.hypeStart,
    reputation: econ.reputationStart,
    mataIlmu: 0,
    tested: {},
    discovered: [],
    failStreak: 0,
    achievements: [],
    hintsOpened: {},
    menu: [],
    novelty: {},
    menuRemovedDay: {},
    todayEvent: null,
    pendingReputationHit: 0,
    testsToday: 0,
    inventory: [],
    market: null,
    marketSeed,
    daySpend: 0,
    dayWaste: 0,
    dayLabCost: 0,
    dayMI: 0,
    league: newLeagueState(econ.league),
    upgrades: {},
    riuh: newRiuhState(),
    forage: newForageState(),
  };
}

/** Bayaran tunai satu test di Lab = kos asas bahan × labTestCashShare (RM). Bahan pula ditolak dari stor (SPEC P2 §2). */
export function labTestCost(kos: number, econ: EconomyData): number {
  return roundTo(kos * econ.labTestCashShare, 2);
}

/** Bahan resepi yang takde langsung dalam stor (ikut susunan base → flavour → topping). */
export function missingStock(inv: Inventory, recipe: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>): string[] {
  return recipeIngredients(recipe).filter((id) => unitsOf(inv, id) < 1);
}

export interface LabOutcome {
  ok: true;
  result: RecipeResult;
  radar: RadarResult;
  cost: number;
  miGained: number;
  /** Resepi Top 90 yang baru dijumpai dalam test ini. */
  discovery: TopRecipe | null;
  newAchievements: string[];
}

export interface LabRefusal {
  ok: false;
  reason: 'no_money' | 'no_tests_left' | 'no_stock';
  cost: number;
  /** Bahan yang takde dalam stor (untuk 'no_stock'). */
  missing?: string[];
}

/** Baki test di Lab untuk hari ini. */
export function testsLeft(state: GameState, econ: EconomyData): number {
  return Math.max(0, econ.labTestsPerDay - state.testsToday);
}

/**
 * Jalankan satu test. UBAH `state` secara terus (duit, MI, dijumpai, pencapaian).
 */
export function runLabTest(
  state: GameState,
  scorer: RecipeScorer,
  top90: readonly TopRecipe[],
  recipe: RecipeKey,
  econ: EconomyData,
): LabOutcome | LabRefusal {
  const cost = labTestCost(scorer.cost(recipe), econ);
  if (testsLeft(state, econ) <= 0) return { ok: false, reason: 'no_tests_left', cost };
  const missing = missingStock(state.inventory, recipe);
  if (missing.length) return { ok: false, reason: 'no_stock', cost, missing };
  if (state.money < cost) return { ok: false, reason: 'no_money', cost };

  const result = scorer.score(recipe);
  const discoveredBefore = new Set(state.discovered);
  const rad = radar(recipe, top90, discoveredBefore);

  state.money = roundTo(state.money - cost, 2);
  state.dayLabCost = roundTo(state.dayLabCost + cost, 2);
  state.testsToday += 1;
  consumeRecipe(state.inventory, recipe, 1);

  // Rekod resepi yang ditest
  const id = recipeId(recipe);
  const prev = state.tested[id];
  state.tested[id] = {
    recipe: normRecipe(recipe),
    gred: result.gred,
    sedap: result.sedap,
    crazy: result.crazy,
    kos: result.kos,
    timesTested: (prev?.timesTested ?? 0) + 1,
  };

  // Discovery: resepi Top 90 dengan bentuk betul yang belum pernah dijumpai
  let discovery: TopRecipe | null = null;
  if (result.legendary !== null || result.signature !== null) {
    const top = top90.find((t) => t.id === id) ?? null;
    if (top && !discoveredBefore.has(id)) {
      discovery = top;
      state.discovered.push(id);
    }
  }

  // Mata Ilmu
  const MI = econ.mataIlmu;
  let miGained = MI.perTest;
  if (result.crazy > MI.bonusIfCrazyAbove) miGained += MI.bonus;

  // Pencapaian
  const newAchievements: string[] = [];
  const unlock = (a: string) => {
    if (!state.achievements.includes(a)) {
      state.achievements.push(a);
      newAchievements.push(a);
      return true;
    }
    return false;
  };

  state.failStreak = result.gred === 'F' ? state.failStreak + 1 : 0;
  if (state.failStreak >= MI.failStreakForAchievement && unlock('chef_racun')) miGained += MI.failStreakBonus;
  if (discovery?.tier === 'SSS') unlock('first_sss');
  if (result.crazy >= econ.achievementRules.beraniMatiCrazyMin) unlock('berani_mati');
  if (state.discovered.length >= econ.achievementRules.bukuSeparuhCount) unlock('buku_separuh');

  state.mataIlmu += miGained;
  state.dayMI += miGained;

  return { ok: true, result, radar: rad, cost, miGained, discovery, newAchievements };
}

/**
 * Save lama → formula v0.6 (1–3 flavour, topping pilihan):
 * tukar resepi format lama (flavour tunggal), kira semula gred/SEDAP/CRAZY/kos dengan formula baru,
 * dan "dijumpai" = resepi rahsia yang memang pernah ditest tepat. UBAH `state`.
 */
export function migrateTested(state: GameState, scorer: RecipeScorer, top90: readonly TopRecipe[]): void {
  const next: Record<string, TestedEntry> = {};
  for (const e of Object.values(state.tested)) {
    const old = e.recipe as unknown as { flavour?: string; flavours?: string[] } & RecipeKey;
    const recipe = normRecipe({
      base: old.base,
      flavours: old.flavours ?? (old.flavour ? [old.flavour] : []),
      topping: old.topping ?? null,
      bentuk: old.bentuk,
    });
    if (scorer.validate(recipe)) continue; // data rosak: buang
    const r = scorer.score(recipe);
    const id = recipeId(recipe);
    next[id] = { recipe, gred: r.gred, sedap: r.sedap, crazy: r.crazy, kos: r.kos, timesTested: (next[id]?.timesTested ?? 0) + e.timesTested };
  }
  state.tested = next;
  const topIds = new Set(top90.map((t) => t.id));
  state.discovered = Object.keys(next).filter((id) => topIds.has(id));
  state.menu = state.menu.filter((id) => next[id]);
}
