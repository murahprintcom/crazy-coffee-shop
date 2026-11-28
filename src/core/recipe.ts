// Formula resepi Crazy Coffee Shop (v0.6: 1 base, 1–3 flavour, 0–1 topping).
// Fail ini SUMBER KEBENARAN formula (sejak 28 Nov 2026). reference/ccs_recipe_scorer.py
// dikemas kini sebagai dokumentasi; kes ujian dijana oleh scripts/gen-recipes.ts.
// TULEN: tiada Phaser, tiada DOM. Semua nombor datang dari ccs_ingredients.json.

import type { Bentuk, Ingredient, IngredientsData, RecipeKey } from '../data/types';

export type Grade = 'SSS' | 'SS' | 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
export type Kuadran = 'JACKPOT' | 'Steady' | 'Viral Roast' | 'Flop';
export type SignatureTier = 'SS' | 'S';

/** Toleransi perbandingan float (sama macam `th - 1e-9` dalam Python). */
const FLOAT_EPS = 1e-9;

/** Sama macam Python round(x): bundar ke integer terdekat, kalau tepat .5 pilih nombor genap. */
export function roundHalfEven(x: number): number {
  const floor = Math.floor(x);
  const diff = x - floor;
  if (diff > 0.5) return floor + 1;
  if (diff < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** Bundar ke `digits` tempat perpuluhan (half-even). */
export function roundTo(x: number, digits: number): number {
  const f = 10 ** digits;
  return roundHalfEven(x * f) / f;
}

const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const inRange = (x: number, r: { min: number; max: number }) => x >= r.min && x <= r.max;

export interface RecipeResult {
  sedap: number;
  crazy: number;
  sedapFloat: number;
  crazyFloat: number;
  gred: Grade;
  skor: number;
  kuadran: Kuadran;
  /** Nama Legendary kalau resepi Legendary dibuat dengan bentuk betul. */
  legendary: string | null;
  /** Resepi Legendary tapi bentuk salah: bentuk yang betul. */
  legendaryWrongBentuk: Bentuk | null;
  signature: SignatureTier | null;
  /** Resepi Signature tapi bentuk salah: bentuk yang betul. */
  signatureWrongBentuk: Bentuk | null;
  synergies: string[];
  /** Kunci nota rasa (cth "manis-masin", "bau kuat"), untuk reaksi barista nanti. */
  notes: string[];
  kos: number;
}

/** Tanda "tiada topping" dalam id resepi. */
export const NO_TOPPING = '-';

/** Susun flavour ikut id & buang berganda (susunan flavour tak penting). */
export const normFlavours = (fl: readonly string[]): string[] => [...new Set(fl)].sort();

/** Kunci keluarga (bahan sahaja, tanpa bentuk). Satu flavour = format lama "base|flavour|topping". */
export const familyKey = (r: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>): string =>
  `${r.base}|${normFlavours(r.flavours).join('+')}|${r.topping ?? NO_TOPPING}`;

/** Kunci unik satu resepi penuh (termasuk bentuk), untuk simpan & banding. */
export const recipeId = (r: RecipeKey): string => `${familyKey(r)}|${r.bentuk}`;

/** Baca semula resepi dari id (format: base|f1+f2|topping|bentuk; topping "-" = tiada). */
export function parseRecipeId(id: string): RecipeKey {
  const [base, fl, top, bentuk] = id.split('|');
  return { base, flavours: fl.split('+'), topping: top === NO_TOPPING ? null : top, bentuk: bentuk as Bentuk };
}

/** Semua bahan dalam resepi (base, flavour..., topping kalau ada). Setiap satu guna 1 unit. */
export const recipeIngredients = (r: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>): string[] =>
  r.topping ? [r.base, ...r.flavours, r.topping] : [r.base, ...r.flavours];

/** Normalkan resepi (flavour disusun). */
export const normRecipe = <T extends RecipeKey>(r: T): T => ({ ...r, flavours: normFlavours(r.flavours) });

/** Enjin formula. Bina sekali dari data JSON, kemudian panggil score() berulang kali. */
export class RecipeScorer {
  private readonly byId = new Map<string, Ingredient>();
  private readonly legendaryByFamily = new Map<string, { bentuk: Bentuk; name: string }>();
  private readonly signatureByFamily = new Map<string, { tier: SignatureTier; bentuk: Bentuk }>();

  constructor(private readonly data: IngredientsData) {
    for (const ing of data.ingredients) this.byId.set(ing.id, ing);
    for (const l of data.legendary) {
      this.legendaryByFamily.set(familyKey(l), { bentuk: l.bentuk, name: l.name });
    }
    const addSig = (list: RecipeKey[], tier: SignatureTier) => {
      for (const r of list) this.signatureByFamily.set(familyKey(r), { tier, bentuk: r.bentuk });
    };
    addSig(data.signatureSS, 'SS');
    addSig(data.signatureS, 'S');
  }

  ingredient(id: string): Ingredient {
    const ing = this.byId.get(id);
    if (!ing) throw new Error(`Bahan tak wujud: ${id}`);
    return ing;
  }

  /** Berat setiap flavour bila ada n flavour (1 = penuh, 2–3 = dibahagi). */
  flavourWeight(n: number): number {
    const w = this.data.scoring.flavourWeights;
    return w[Math.min(n, w.length) - 1];
  }

  /**
   * Profil rasa = base + Σ(berat flavour × flavour) + toppingWeight × topping.
   * Tanpa topping: tiada sumbangan tag dari topping.
   */
  profile(b: Ingredient, fs: readonly Ingredient[], t: Ingredient | null): Record<string, number> {
    const { tags, toppingWeight } = this.data.scoring;
    const fw = this.flavourWeight(fs.length);
    const p: Record<string, number> = {};
    for (const k of tags) {
      let v = b.tags[k] ?? 0;
      for (const f of fs) v += fw * (f.tags[k] ?? 0);
      if (t) v += toppingWeight * (t.tags[k] ?? 0);
      p[k] = v;
    }
    return p;
  }

  /** Profil rasa untuk satu resepi. */
  profileOf(r: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>): Record<string, number> {
    return this.profile(
      this.ingredient(r.base),
      r.flavours.map((id) => this.ingredient(id)),
      r.topping ? this.ingredient(r.topping) : null,
    );
  }

  /** SEDAP mentah sebelum bonus Legendary. */
  private scoreRaw(b: Ingredient, fs: readonly Ingredient[], t: Ingredient | null, bentuk: Bentuk) {
    const S = this.data.scoring.sedap;
    const tw = this.data.scoring.toppingWeight;
    const p = this.profile(b, fs, t);
    const notes: string[] = [];
    // Tanpa topping: guna sedapAsas neutral supaya tiada penalti
    const tAsas = t ? t.sedapAsas : this.data.scoring.noTopping.sedapAsas;
    // Markah asas flavour = PURATA (campur flavour tak beri markah percuma; yang berubah ialah rasa/tag)
    const fAsas = fs.reduce((a, f) => a + f.sedapAsas, 0) / fs.length;
    let s = S.start + S.asasMult * (b.sedapAsas + fAsas + tw * tAsas);
    // Setiap flavour tambahan: lebih susah nak seimbang
    if (fs.length > 1) {
      s -= (fs.length - 1) * S.extraFlavourPenalty;
      notes.push('campur');
    }

    if (p.manis >= S.manisMasin.manisMin && inRange(p.masin, S.manisMasin.masin)) {
      s += S.manisMasin.bonus;
      notes.push('manis-masin');
    }
    if (p.manis >= S.manisPedas.manisMin && inRange(p.pedas, S.manisPedas.pedas)) {
      s += S.manisPedas.bonus;
      notes.push('manis-pedas');
    }
    if (p.pedas > S.terlaluPedas.above) {
      s -= (p.pedas - S.terlaluPedas.above) * S.terlaluPedas.perPoint;
      notes.push('terlalu pedas');
    }
    if (p.masin > S.terlaluMasin.above) {
      s -= (p.masin - S.terlaluMasin.above) * S.terlaluMasin.perPoint;
      notes.push('terlalu masin');
    }
    const busukPen =
      p.busuk * S.busuk.perPoint * S.busuk.bentukMult[bentuk] -
      Math.min(p.manis + p.creamy, S.busuk.offsetCap) * S.busuk.offsetMult;
    if (busukPen > 0) {
      s -= busukPen;
      notes.push('bau kuat');
    }
    if (p.umami > S.umami.tooMuchAbove) {
      s -= (p.umami - S.umami.tooMuchAbove) * S.umami.perPoint;
      notes.push('terlalu umami');
    } else if (inRange(p.umami, S.umami.sweet) && p.manis >= S.umami.sweetManisMin) {
      s += S.umami.sweetBonus;
      notes.push('umami-manis');
    }
    if (p.pahit > S.pahit.tooBitterAbove && p.manis < S.pahit.tooBitterManisBelow) {
      s -= S.pahit.tooBitterPenalty;
      notes.push('pahit');
    } else if (inRange(p.pahit, S.pahit.kopiManis) && p.manis >= S.pahit.kopiManisManisMin) {
      s += S.pahit.kopiManisBonus;
      notes.push('kopi manis');
    }
    if (p.masam >= S.susuPecah.masamMin && p.creamy >= S.susuPecah.creamyMin) {
      s -= S.susuPecah.penalty;
      notes.push('susu pecah');
    }
    if (p.masam >= S.segar.masamMin && p.manis >= S.segar.manisMin && p.segar >= S.segar.segarMin) {
      s += S.segar.bonus;
      notes.push('segar');
    }
    const strong = this.data.scoring.tags.filter((k) => p[k] >= S.berselerak.strongMin).length;
    if (strong > S.berselerak.allowed) {
      s -= (strong - S.berselerak.allowed) * S.berselerak.perExtra;
      notes.push('rasa berselerak');
    }

    const B = S.bentuk;
    if (bentuk === 'hot') {
      if (p.pahit >= B.hot.pahitMin || p.pedas >= B.hot.pedasMin) s += B.hot.bonus;
      if (b.id === B.hot.badBase) {
        s -= B.hot.badBasePenalty;
        notes.push('soda panas?!');
      }
    } else if (bentuk === 'iced') {
      s += B.iced.bonus;
    } else if (bentuk === 'blended') {
      if (p.manis + p.creamy >= B.blended.manisCreamyMin) s += B.blended.bonus;
      if (p.masin >= B.blended.masinMin || p.umami >= B.blended.umamiMin) {
        s -= B.blended.penalty;
        notes.push('blended masin');
      }
    } else if (bentuk === 'sparkling') {
      if (p.segar >= B.sparkling.segarMin || p.masam >= B.sparkling.masamMin) s += B.sparkling.bonus;
      if (p.creamy >= B.sparkling.creamyMin) {
        s -= B.sparkling.creamyPenalty;
        notes.push('buih + krim');
      }
      if (p.umami >= B.sparkling.umamiMin) s -= B.sparkling.umamiPenalty;
    }

    const synergies: string[] = [];
    for (const syn of this.data.synergies) {
      if (
        (syn.base === null || syn.base === b.id) &&
        fs.some((f) => f.id === syn.flavour) &&
        (syn.topping === null || syn.topping === t?.id) &&
        (syn.bentuk === null || syn.bentuk === bentuk)
      ) {
        s += syn.bonus;
        synergies.push(syn.name);
      }
    }
    return { s, notes, synergies };
  }

  private crazyRaw(b: Ingredient, fs: readonly Ingredient[], t: Ingredient | null, bentuk: Bentuk): number {
    const C = this.data.scoring.crazy;
    // Flavour: purata weirdness semua flavour; setiap flavour tambahan = lebih gila sikit
    const fWeird = fs.reduce((a, f) => a + f.weirdness, 0) / fs.length;
    const tWeird = t ? t.weirdness : this.data.scoring.noTopping.weirdness;
    let g = C.weights.base * b.weirdness + C.weights.flavour * fWeird + C.weights.topping * tWeird;
    g += (fs.length - 1) * C.extraFlavourBonus;
    const ids = t ? [...fs.map((f) => f.id), t.id] : fs.map((f) => f.id);
    const sav = ids.filter((id) => C.savoury.includes(id)).length;
    g += C.savouryBonus[Math.min(sav, C.savouryBonus.length - 1)];
    if (sav > 0 && C.savouryBentuk.includes(bentuk)) g += C.savouryBentukBonus;
    if (bentuk === 'hot' && b.id === C.hotBadBase) g += C.hotBadBaseBonus;
    return g;
  }

  kuadran(sedap: number, crazy: number): Kuadran {
    const K = this.data.scoring.kuadran;
    if (sedap >= K.sedapMin && crazy >= K.crazyMin) return 'JACKPOT';
    if (sedap >= K.sedapMin) return 'Steady';
    if (crazy >= K.crazyMin) return 'Viral Roast';
    return 'Flop';
  }

  /** Gred ikut formula (maksimum A). Pulangkan juga skor (3 tempat perpuluhan). */
  gradeByFormula(sedap: number, crazy: number): { gred: Grade; skor: number } {
    const G = this.data.gradeFormula;
    const x = sedap < G.lowSedapCutoff ? sedap * G.lowSedap.wSedap + crazy * G.lowSedap.wCrazy : sedap * G.wSedap + crazy * G.wCrazy;
    const T = this.data.gradeThresholds;
    const order: [Grade, number][] = [
      ['A', T.A],
      ['B', T.B],
      ['C', T.C],
      ['D', T.D],
    ];
    for (const [gred, th] of order) {
      if (x >= th - FLOAT_EPS) return { gred, skor: roundTo(x, 3) };
    }
    return { gred: 'F', skor: roundTo(x, 3) };
  }

  /** Kos bahan untuk satu cawan (RM, 2 tempat perpuluhan). */
  /**
   * Kos bahan untuk satu cawan (RM, 2 tempat perpuluhan). Untuk harga jual & bayaran test.
   * Drink 2–3 flavour: setiap flavour guna sukatan lebih kecil (berat sama macam rasa).
   */
  cost(r: Pick<RecipeKey, 'base' | 'flavours' | 'topping'>): number {
    const fw = this.flavourWeight(r.flavours.length);
    const flavours = r.flavours.reduce((a, id) => a + fw * this.ingredient(id).basePrice, 0);
    const topping = r.topping ? this.ingredient(r.topping).basePrice : 0;
    return roundTo(this.ingredient(r.base).basePrice + flavours + topping, 2);
  }

  /** Semak bentuk resepi: 1 base, 1–3 flavour unik, 0–1 topping, slot betul. Pulangkan mesej ralat atau null. */
  validate(r: RecipeKey): string | null {
    const C = this.data.scoring.flavourCount;
    if (this.byId.get(r.base)?.slot !== 'base') return `base salah: ${r.base}`;
    if (r.flavours.length < C.min || r.flavours.length > C.max) return `bilangan flavour ${r.flavours.length}`;
    if (new Set(r.flavours).size !== r.flavours.length) return 'flavour berganda';
    for (const f of r.flavours) if (this.byId.get(f)?.slot !== 'flavour') return `flavour salah: ${f}`;
    if (r.topping !== null && this.byId.get(r.topping)?.slot !== 'topping') return `topping salah: ${r.topping}`;
    return null;
  }

  /** Kira semua hasil untuk satu resepi. */
  score(r: RecipeKey): RecipeResult {
    const bad = this.validate(r);
    if (bad) throw new Error(`Resepi tak sah (${bad}): ${recipeId(r)}`);
    const b = this.ingredient(r.base);
    const f = normFlavours(r.flavours).map((id) => this.ingredient(id));
    const t = r.topping ? this.ingredient(r.topping) : null;
    const bentuk = r.bentuk;
    const fam = familyKey(r);

    let { s, notes, synergies } = this.scoreRaw(b, f, t, bentuk);

    // Legendary: bonus dikira supaya bentuk betul jatuh tepat pada sedapTarget
    let legendary: string | null = null;
    let legendaryWrongBentuk: Bentuk | null = null;
    const leg = this.legendaryByFamily.get(fam);
    if (leg) {
      const L = this.data.legendaryRules;
      const sLocked = this.scoreRaw(b, f, t, leg.bentuk).s;
      const bonus = Math.max(0, L.sedapTarget - sLocked);
      if (bentuk === leg.bentuk) {
        s += bonus;
        legendary = leg.name;
      } else {
        s += bonus * L.offBentukBonusShare;
        legendaryWrongBentuk = leg.bentuk;
      }
      synergies = [...synergies, leg.name];
    }

    const SC = this.data.scoring;
    const sedapFloat = clamp(s, SC.sedap.clamp.min, SC.sedap.clamp.max);
    const crazyFloat = clamp(this.crazyRaw(b, f, t, bentuk), SC.crazy.clamp.min, SC.crazy.clamp.max);
    let sedap = roundHalfEven(sedapFloat);
    const crazy = roundHalfEven(crazyFloat);

    let { gred, skor } = this.gradeByFormula(sedapFloat, crazyFloat);
    if (legendary) gred = this.data.legendaryRules.grade as Grade;

    // Signature SS/S: hanya kalau bentuk betul. Bentuk salah = gred formula biasa (maks A).
    let signature: SignatureTier | null = null;
    let signatureWrongBentuk: Bentuk | null = null;
    const sig = this.signatureByFamily.get(fam);
    if (sig && !legendary) {
      if (sig.bentuk === bentuk) {
        signature = sig.tier;
        gred = sig.tier;
        sedap = Math.max(sedap, this.data.signatureRules.sedapFloor[sig.tier]);
        skor = roundTo(sedap * this.data.gradeFormula.wSedap + crazy * this.data.gradeFormula.wCrazy, 3);
        synergies = [...synergies, `Signature ${sig.tier}`];
      } else {
        signatureWrongBentuk = sig.bentuk;
      }
    }

    return {
      sedap,
      crazy,
      sedapFloat,
      crazyFloat,
      gred,
      skor,
      kuadran: this.kuadran(sedap, crazy),
      legendary,
      legendaryWrongBentuk,
      signature,
      signatureWrongBentuk,
      synergies,
      notes,
      kos: this.cost(r),
    };
  }
}
