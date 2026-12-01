// Type untuk fail JSON dalam public/data/

export type Slot = 'base' | 'flavour' | 'topping';
export type Bentuk = 'hot' | 'iced' | 'blended' | 'sparkling';

export interface Ingredient {
  id: string;
  name: string;
  slot: Slot;
  tags: Record<string, number>;
  sedapAsas: number;
  weirdness: number;
  basePrice: number;
  source: string;
  family: string;
  note: string;
}

/**
 * Satu resepi: 1 base, 1–3 flavour (disusun ikut id), 0–1 topping, 1 bentuk.
 * topping null = tanpa topping.
 */
export interface RecipeKey {
  base: string;
  flavours: string[];
  topping: string | null;
  bentuk: Bentuk;
}

export interface LegendaryRecipe extends RecipeKey {
  name: string;
}

export interface Synergy {
  base: string | null;
  /** Flavour yang mesti ada dalam resepi. */
  flavour: string;
  topping: string | null;
  bentuk: Bentuk | null;
  bonus: number;
  name: string;
}

export interface Range {
  min: number;
  max: number;
}

export interface ScoringRules {
  tags: string[];
  toppingWeight: number;
  /** Berat setiap flavour ikut bilangan flavour: [1 flavour, 2 flavour, 3 flavour]. */
  flavourWeights: number[];
  /** Had bilangan flavour dalam satu resepi. */
  flavourCount: Range;
  /** Drink tanpa topping: sedapAsas & weirdness ganti (supaya tiada penalti). */
  noTopping: { sedapAsas: number; weirdness: number };
  sedap: {
    start: number;
    asasMult: number;
    /** Tolak SEDAP untuk setiap flavour selepas yang pertama. */
    extraFlavourPenalty: number;
    clamp: Range;
    manisMasin: { manisMin: number; masin: Range; bonus: number };
    manisPedas: { manisMin: number; pedas: Range; bonus: number };
    terlaluPedas: { above: number; perPoint: number };
    terlaluMasin: { above: number; perPoint: number };
    busuk: { perPoint: number; bentukMult: Record<Bentuk, number>; offsetCap: number; offsetMult: number };
    umami: { tooMuchAbove: number; perPoint: number; sweet: Range; sweetManisMin: number; sweetBonus: number };
    pahit: {
      tooBitterAbove: number;
      tooBitterManisBelow: number;
      tooBitterPenalty: number;
      kopiManis: Range;
      kopiManisManisMin: number;
      kopiManisBonus: number;
    };
    susuPecah: { masamMin: number; creamyMin: number; penalty: number };
    segar: { masamMin: number; manisMin: number; segarMin: number; bonus: number };
    berselerak: { strongMin: number; allowed: number; perExtra: number };
    bentuk: {
      hot: { pahitMin: number; pedasMin: number; bonus: number; badBase: string; badBasePenalty: number };
      iced: { bonus: number };
      blended: { manisCreamyMin: number; bonus: number; masinMin: number; umamiMin: number; penalty: number };
      sparkling: {
        segarMin: number;
        masamMin: number;
        bonus: number;
        creamyMin: number;
        creamyPenalty: number;
        umamiMin: number;
        umamiPenalty: number;
      };
    };
  };
  crazy: {
    weights: Record<Slot, number>;
    /** CRAZY tambahan untuk setiap flavour selepas yang pertama. */
    extraFlavourBonus: number;
    clamp: Range;
    savoury: string[];
    savouryBonus: number[];
    savouryBentuk: Bentuk[];
    savouryBentukBonus: number;
    hotBadBase: string;
    hotBadBaseBonus: number;
  };
  kuadran: { sedapMin: number; crazyMin: number };
}

export interface IngredientsData {
  version: string;
  bentuk: Bentuk[];
  ingredients: Ingredient[];
  legendary: LegendaryRecipe[];
  legendaryRules: { sedapTarget: number; offBentukBonusShare: number; grade: string };
  synergies: Synergy[];
  signatureSS: RecipeKey[];
  signatureS: RecipeKey[];
  signatureRules: { sedapFloor: { SS: number; S: number }; otherBentuk: string; nonSignatureMaxGrade: string };
  gradeFormula: { wSedap: number; wCrazy: number; lowSedapCutoff: number; lowSedap: { wSedap: number; wCrazy: number } };
  gradeThresholds: { A: number; B: number; C: number; D: number };
  scoring: ScoringRules;
}

export interface EconomyData {
  startMoney: number;
  hypeStart: number;
  reputationStart: number;
  /** Peluang customer pilih drink lain bila drink pilihannya HABIS (0–1). */
  habisSwitchChance: number;
  /** Berapa kali boleh test di Lab dalam satu hari. */
  labTestsPerDay: number;
  /** Bayaran tunai satu test = kos asas × nilai ini (bahan ditolak dari stor). */
  labTestCashShare: number;
  mataIlmu: {
    perTest: number;
    bonusIfCrazyAbove: number;
    bonus: number;
    failStreakForAchievement: number;
    failStreakBonus: number;
  };
  achievementRules: { beraniMatiCrazyMin: number; makcikApprovedCount: number; bukuSeparuhCount: number };
  /** Kos Mata Ilmu untuk petunjuk ke-1, ke-2, ke-3 Legendary. */
  hintCostMI: number[];
  visitorsBase: number;
  leagueMult: Record<string, number>;
  league: string;
  buyBase: number;
  buyCap: number;
  gradeDemand: Record<string, number>;
  gradeMarkup: Record<string, number>;
  gradeHype: Record<string, number>;
  hypeMax: number;
  hypeDecayPerDay: number;
  reputationRange: [number, number];
  reputationPerHappyCustomer: number;
  reputationPerUnhappyCustomer: number;
  noveltyDecayPerDay: number;
  noveltyMin: number;
  noveltyResetDays: number;
  viralRoast: { hypeMult: number; days: number; reputationHit: number };
  menuMaxDrinks: number;
  menuMinDrinks: number;
  /** Jenis animasi keputusan Lab ikut gred. */
  revealTier: Record<string, RevealTier>;
  dayLengthSeconds: number;
  daySpeedOptions: number[];
  dayEvents: Record<string, DayEvent>;
  [key: string]: unknown;
}

/** Kesan event pada pasar (ccs_market.json → events). Sasaran: sumber, famili atau id bahan. */
export interface MarketEvent {
  sources?: string[];
  families?: string[];
  ids?: string[];
  priceMult?: number;
  stockMult?: number;
}

export interface LeagueRival {
  basePoints: [number, number];
  growthPerWeek: number;
  newDrinkChance: number;
  newDrinkBoost: number;
  newDrinkDays: number;
}

export interface LeagueData {
  weekLength: number;
  /** Hari dalam minggu bila minggu tamat (6 = Ahad). */
  weekEndWeekday: number;
  gradePoints: Record<string, number>;
  leagues: Record<string, { next: string | null; strength: number; rivals: string[] }>;
  rivals: Record<string, LeagueRival>;
}

export interface RiuhData {
  postsPerDay: [number, number];
  postChance: Record<string, number>;
  viralKinds: string[];
  negativeKinds: string[];
  likes: { base: [number, number]; perHype: number; viralMult: number };
  viral: { baseChance: number; perCrazy: number; perHype: number; maxChance: number; hypeGain: number; visitorMult: number };
  negative: { reputationPerPost: number };
  boost: { price: number; chanceMult: number };
  influencer: { price: number; visitorMult: number; goodGrades: string[]; hypeGain: number; badReputation: number };
  feedDays: number;
  /** Peluang satu rival post sindiran sehari (selain pengumuman drink baru). */
  rivalPostChance: number;
}

/** Gred bahan (SPEC P5): C < B < A < S. */
export type IngGrade = 'C' | 'B' | 'A' | 'S';

export interface ForageCatch {
  id: string;
  weight: number;
  units: number;
}

export interface ForageLocation {
  game: 'fishing' | 'orchard';
  icon: string;
  cost: number;
  durationSec: number;
  catches: ForageCatch[];
}

export interface ForageData {
  grades: IngGrade[];
  marketGrade: IngGrade;
  gradePriceBonus: Record<IngGrade, number>;
  priceRoundTo: number;
  /** Amaran stor hampir penuh bila ruang kosong kurang dari ini. */
  storageWarnBelow: number;
  locations: Record<string, ForageLocation>;
  fishing: {
    biteWaitSec: [number, number];
    /** Laju jarum (unit bar sesaat; bar = -1..1). */
    needleSpeed: number;
    /** Berapa kali jarum lalu bar (kiri→kanan) sebelum ikan lari. */
    biteWindowSweeps: number;
    /** Jeda (saat) selepas dapat ikan / selepas terlepas. */
    catchPauseSec: number;
    missPauseSec: number;
    /** Separuh lebar zon hijau (0–1, jarak dari tengah). */
    greenZone: number;
    /** Jarak maksimum dari tengah untuk gred tu (lain dalam zon hijau = C). */
    gradeByDistance: Record<'S' | 'A' | 'B', number>;
  };
  orchard: {
    dropEverySec: [number, number];
    fallSpeed: [number, number];
    lanes: number;
    hazardChance: number;
    hazards: string[];
    /** Combo minimum untuk gred tu (bawah B = C). */
    gradeByCombo: Record<'S' | 'A' | 'B', number>;
  };
}

export interface UpgradeLevel {
  price: number;
  storageBonus?: number;
  shelfLifeBonus?: number;
  visitorMult?: number;
  hypeDecayMult?: number;
}

export interface UpgradesData {
  order: string[];
  /** Famili bahan yang dapat bonus peti sejuk. */
  freshFamilies: string[];
  upgrades: Record<string, { levels: UpgradeLevel[] }>;
}

export interface MarketData {
  weekdays: string[];
  startWeekday: number;
  storageCapacity: number;
  price: { minFactor: number; maxFactor: number; dailyStep: number; roundTo: number; minPrice: number };
  supply: Record<string, { days: number[]; stock: [number, number] }>;
  shelfLifeByFamily: Record<string, number>;
  shelfLifeOverride: Record<string, number>;
  dailyDeal: { count: number; discount: number };
  starterStock: { units: number; items: string[] };
  refillOptions: number[];
  /** Peluang ada event pasar pada satu hari (0–1). */
  eventChance: number;
  events: Record<string, MarketEvent>;
}

export interface DayEvent {
  shareMult?: Record<string, number>;
  bentukDemandMult?: Partial<Record<Bentuk, number>>;
}

export interface CustomerType {
  id: string;
  name: string;
  share: number;
  budget: number;
  pref: Record<string, number>;
  crazyPref: number;
  groupSize?: [number, number];
  spriteHint: string;
}

export interface CustomersData {
  seleraParams: { profileDiv: number; crazyCenter: number; crazyDiv: number; weight: number; min: number; max: number };
  budgetParams: { stretchLimit: number; stretchMult: number };
  customers: CustomerType[];
}

export type RevealTier = 'high' | 'mid' | 'low';

export interface TextData {
  lab_drama: string[];
  lab_reveal: Record<RevealTier, string[]>;
  lab_skip_hint: string;
  ui: Record<string, unknown> & { bentuk: Record<Bentuk, string> };
  barista_reaction: Record<string, string[]>;
  radar: Record<string, string[]>;
  achievements: Record<string, { name: string; desc: string }>;
  recipe_book_hints: Record<string, string[]>;
  drink_name_generator: { prefix: string[]; style: string[]; templates: string[] };
  customer_comment: Record<string, string[]>;
  league: { names: Record<string, string>; rivals: Record<string, string>; player: string; rival_news: string };
  upgrades: Record<string, { name: string; icon: string; desc: string }>;
  riuh: {
    handles: Record<string, string[]>;
    posts: Record<string, string[]>;
    viral_badge: string;
    likes: string;
    day: string;
    title: string;
    hype: string;
    subtitle: string;
    empty: string;
    go: string;
    influencer_badge: string;
    boost_button: string;
    boost_active: string;
    influencer_button: string;
    influencer_active: string;
    bought_boost: string;
    bought_influencer: string;
    no_money: string;
    rival_badge: string;
  };
  forage: {
    locations: Record<string, { name: string; action: string; desc: string }>;
    grades: Record<string, string>;
    [key: string]: unknown;
  };
  day_summary: {
    title: string;
    good: string[];
    bad: string[];
    teaser: Record<string, string>;
    today_event: Record<string, string>;
    market_teaser: Record<string, string>;
    market_today: Record<string, string>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}
